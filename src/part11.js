
// ---------- sales channels on journal lines (new entries carry l.ch; older ones are read from the line text)
function chByName(b, n) {
  const s = String(n || '').replace(/^(إيراد|عمولة) /, '');
  const c = b.channels.slice().sort((x, y) => y.name.length - x.name.length).find((ch) => s === ch.name || s.startsWith(ch.name + ' '));
  return c ? c.id : null;
}
function lineCh(b, l) { return l.ch || (/^(إيراد|عمولة) /.test(l.n || '') ? chByName(b, l.n) : null); }
const chName = (b, id) => { const c = b.channels.find((x) => x.id === id); return c ? c.name : 'بدون قناة'; };
function revGross(b, e) { // {chId: gross} for a daily revenue entry
  const com = (sysAcc(b, 'commission') || {}).id, g = {};
  e.lines.forEach((l) => { if (l.dr > 0 && l.a !== com && /^إيراد /.test(l.n || '') || (l.ch && l.dr > 0 && l.a !== com && !l.sec)) { const k = lineCh(b, l); if (k) g[k] = (g[k] || 0) + l.dr; } });
  if (!Object.keys(g).length && e.meta && e.meta.amts) Object.keys(e.meta.amts).forEach((k) => { const v = num(e.meta.amts[k]); if (v) g[k] = v; });
  return g;
}
function lineParts(b, e, l, a) { // split a line by channel: [{ch, f}]
  if (e.kind === 'rev' && a.type === 'revenue') {
    const g = revGross(b, e); const t = Object.values(g).reduce((x, y) => x + y, 0);
    if (t) return Object.keys(g).map((k) => ({ ch: k, f: g[k] / t }));
  }
  return [{ ch: lineCh(b, l) || '_', f: 1 }];
}

// ---------- saved custom reports
function savedReps(b) { b.settings = b.settings || {}; return (b.settings.savedReps = b.settings.savedReps || []); }
function saveRepDialog(cid) {
  const P = UI.rep;
  modal('<h2>حفظ التقرير</h2><p class="sub" style="margin:0">يُحفظ شكل التقرير (القيمة والصفوف والأعمدة والتصنيف) ونوع المدة، فترجع له بضغطة.</p><label class="f">اسم التقرير<input class="in" id="srN" placeholder="مثال: مصروفات الفروع الشهرية"></label><div class="row"><button class="btn p" id="srOk">حفظ</button><button class="btn" id="srNo">إلغاء</button></div>', (m) => {
    const n = $('#srN', m); n.focus();
    $('#srNo', m).onclick = closeModal;
    $('#srOk', m).onclick = () => {
      const name = n.value.trim(); if (!name) return toast('اكتب اسمًا للتقرير');
      const list = savedReps(book(cid)); const per = Object.assign({}, UI.per || { p: 'cur' });
      const ex = list.find((x) => x.name === name); const cfg = { meas: P.meas, rows: P.rows, cols: P.cols, cat: P.cat };
      if (ex) { ex.cfg = cfg; ex.per = per; } else list.push({ id: uid(), name, cfg, per });
      save(); closeModal(); toast('تم حفظ التقرير ✓'); render();
    };
  });
}
function openSavedRep(cid, id) {
  const s = savedReps(book(cid)).find((x) => x.id === id); if (!s) return;
  UI.rep = Object.assign({ cid, from: '', to: '' }, s.cfg); UI.rep.cid = cid; UI.per = Object.assign({}, s.per || { p: 'cur' });
  go('#/c/' + cid + '/reports'); render();
}
function savedRepsStrip(cid, withDel) {
  const list = savedReps(book(cid));
  return '<div class="card grid noprint" style="gap:10px"><div class="row" style="justify-content:space-between"><b>تقاريري المحفوظة</b>' + (withDel ? '<button class="btn" id="srSave">' + ic('plus', 16) + 'حفظ هذا التقرير</button>' : '') + '</div>' +
    (list.length ? '<div class="chips">' + list.map((x) => '<span class="chip on" style="gap:6px"><a href="javascript:void 0" data-sr="' + x.id + '" style="color:inherit;text-decoration:none">' + esc(x.name) + '</a>' + (withDel ? '<button class="iconbtn" data-srdel="' + x.id + '" title="حذف" aria-label="حذف" style="width:22px;height:22px">' + ic('x', 12) + '</button>' : '') + '</span>').join('') + '</div>' : '<span class="sub">لا توجد تقارير محفوظة بعد. صمّم تقريرًا من "صمّم تقريرك" واضغط "حفظ هذا التقرير".</span>') + '</div>';
}
function bindSavedReps(cid) {
  $$('[data-sr]').forEach((x) => x.onclick = () => openSavedRep(cid, x.dataset.sr));
  $$('[data-srdel]').forEach((x) => x.onclick = () => { const s = savedReps(book(cid)).find((y) => y.id === x.dataset.srdel); confirmBox('حذف التقرير المحفوظ "' + esc(s.name) + '"؟ (البيانات نفسها لا تتأثر)', 'حذف', () => { const b = book(cid); b.settings.savedReps = savedReps(b).filter((y) => y.id !== s.id); save(); render(); }, true); });
  const sv = $('#srSave'); if (sv) sv.onclick = () => saveRepDialog(cid);
}

// ---------- ready-made reports (from his Excel pivots)
const READY = [
  ['a', 'الإيرادات والمصروفات حسب الفرع'],
  ['b', 'الإيرادات حسب الفرع والقناة'],
  ['c', 'العمولات والرسوم حسب الفرع والقناة'],
  ['d', 'المصروفات حسب النوع'],
  ['e', 'المصروفات حسب الفرع والبند']
];
function rTable(head, rows, opt) { // rows: [{l, v:[...], cls, ind, pct}]
  const o = opt || {};
  const fmt = (r, v, i) => v === '' || v === null || (r.cls !== 'tot' && !r.pct && !(o.keep0 && o.keep0(i)) && Math.abs(v) < 0.5) ? '' : (o.int && o.int(i)) ? String(Math.round(v)) : (o.chg && o.chg(i)) ? (v > 0 ? '↑ ' : v < 0 ? '↓ ' : '') + Math.abs(+v).toFixed(0) + '%' : (r.pct || (o.pct && o.pct(i))) ? (+v).toFixed(r.pct ? 0 : 1) + '%' : f0(v);
  return '<div class="tw"><table><thead><tr>' + head.map((h, i) => '<th' + (i ? ' class="l"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map((r) => '<tr class="' + (r.cls === 'tot' ? 'tot' : r.cls === 'grp' ? 'rgrp' : r.ind ? 'rdet' : '') + '"><td' + (r.ddL ? dd(r.ddL) : r.dd && r.dd[r.v.length - 1] ? dd(r.dd[r.v.length - 1]) : '') + ' style="white-space:normal;' + (r.ind ? 'padding-right:24px' : r.pct ? 'color:var(--mute)' : 'font-weight:' + (r.cls === 'grp' ? 700 : 600)) + '">' + esc(r.l) + '</td>' + r.v.map((v, i) => '<td' + (r.dd && r.dd[i] && Math.abs(v) >= 0.005 ? dd(r.dd[i]) : '') + ' class="l num" style="' + (r.pct ? 'color:var(--mute);' : '') + (i === r.v.length - 1 && o.boldLast || r.cls === 'grp' ? 'font-weight:700' : '') + '">' + fmt(r, v, i) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
}
const brOrder = (b) => allBranches(b).map((x) => x.id).concat(['_']);
const brLbl = (b, k) => k === '_' ? 'بدون فرع' : branchName(b, k);
function readyData(b, tab, PR) {
  const lines = iterLines(b, { from: PR.from, to: PR.to });
  const ord = brOrder(b); const out = { tables: [], sheets: [], kpis: [] };
  const add = (title, head, rows, opt) => { out.tables.push({ title, head, rows, opt }); out.sheets.push({ name: title.slice(0, 30).replace(/[\\\/\?\*\[\]:]/g, ' '), rows: [head].concat(rows.map((r) => [r.l].concat(r.v.map((v) => v === '' ? '' : r2(v))))), widths: [28].concat(head.slice(1).map(() => 15)) }); };
  const sumBy = (keyFn, valFn) => { const m = {}; lines.forEach(({ e, l }) => { const a = acc(b, l.a); if (!a) return; const v = valFn(e, l, a); if (!v) return; const k = keyFn(e, l, a); if (k === null) return; m[k] = (m[k] || 0) + v; }); return m; };
  const brs = (m) => ord.filter((k) => Object.keys(m).some((x) => x.split('|')[1] === k));
  const RV = (e, l, a) => a.type === 'revenue' ? l.cr - l.dr : 0, EX = (e, l, a) => a.type === 'expense' ? l.dr - l.cr : 0, NT = (e, l, a) => RV(e, l, a) - EX(e, l, a);
  const S = (t, f, x, m, br) => ({ t, from: PR.from, to: PR.to, x: x, f: (e, l, a) => (ddMonth(m)(e) && ddBr(br)(e, l)) ? f(e, l, a) : 0 });
  if (tab === 'a') {
    const months = monthRange(ym(PR.from), ym(PR.to));
    const rev = sumBy((e, l) => ym(e.date) + '|' + (l.b || '_'), (e, l, a) => a.type === 'revenue' ? l.cr - l.dr : 0);
    const exp = sumBy((e, l) => ym(e.date) + '|' + (l.b || '_'), (e, l, a) => a.type === 'expense' ? l.dr - l.cr : 0);
    const mk = (m, cols, F, nm) => { const rows = months.map((k) => { const v = cols.map((c) => m[k + '|' + c] || 0); const tv = v.reduce((x, y) => x + y, 0); return { l: ymLabel(k), v: v.concat([tv]), dd: cols.map((c, i) => S(nm + ' · ' + brLbl(b, c) + ' · ' + ymLabel(k), F, v[i], k, c)).concat([S(nm + ' · ' + ymLabel(k), F, tv, k, '*')]) }; }); const t = cols.map((c) => months.reduce((x, k) => x + (m[k + '|' + c] || 0), 0)); const g = t.reduce((x, y) => x + y, 0); rows.push({ l: 'الإجمالي', v: t.concat([g]), cls: 'tot', dd: cols.map((c, i) => S(nm + ' · ' + brLbl(b, c), F, t[i], null, c)).concat([S(nm + ' · كل الفروع', F, g, null, '*')]) }); return rows; };
    const rc = brs(rev), ec = brs(exp);
    const allB = ord.filter((k) => rc.includes(k) || ec.includes(k));
    const tr = (k) => months.reduce((x, m) => x + (rev[m + '|' + k] || 0), 0), te = (k) => months.reduce((x, m) => x + (exp[m + '|' + k] || 0), 0);
    const sRows = allB.map((k) => ({ l: brLbl(b, k), v: [tr(k), te(k), tr(k) - te(k)], dd: [S('المبيعات · ' + brLbl(b, k), RV, tr(k), null, k), S('المصروفات · ' + brLbl(b, k), EX, te(k), null, k), S('الصافي · ' + brLbl(b, k), NT, tr(k) - te(k), null, k)] }));
    const T = [sRows.reduce((x, r) => x + r.v[0], 0), sRows.reduce((x, r) => x + r.v[1], 0)]; sRows.push({ l: 'الإجمالي', v: [T[0], T[1], T[0] - T[1]], cls: 'tot', dd: [S('المبيعات · كل الفروع', RV, T[0], null, '*'), S('المصروفات · كل الفروع', EX, T[1], null, '*'), S('الصافي · كل الفروع', NT, T[0] - T[1], null, '*')] });
    out.kpis = [['المبيعات', T[0], S('المبيعات · كل الفروع', RV, T[0], null, '*')], ['المصروفات', T[1], S('المصروفات · كل الفروع', EX, T[1], null, '*')], ['الصافي', T[0] - T[1], S('الصافي · كل الفروع', NT, T[0] - T[1], null, '*')]];
    add('ملخص الفروع', ['الفرع', 'المبيعات', 'المصروفات', 'الصافي'], sRows, { boldLast: true });
    add('المبيعات حسب الشهر والفرع', ['الشهر'].concat(rc.map((k) => brLbl(b, k)), ['الإجمالي']), mk(rev, rc, RV, 'المبيعات'), { boldLast: true });
    add('المصروفات حسب الشهر والفرع', ['الشهر'].concat(ec.map((k) => brLbl(b, k)), ['الإجمالي']), mk(exp, ec, EX, 'المصروفات'), { boldLast: true });
    out.note = 'المبيعات بدون ضريبة. مصروفات "الرئيسي" تظهر وحدها ولا توزَّع على الفروع.';
  }
  if (tab === 'b' || tab === 'c') {
    const com = (sysAcc(b, 'commission') || {}).id; const comA = acc(b, com);
    const m = {}; const chs = new Set();
    lines.forEach(({ e, l }) => {
      const a = acc(b, l.a); if (!a) return; const br = l.b || '_';
      if (tab === 'b') { if (e.kind !== 'rev' || !(l.dr > 0) || l.a === com) return; const k = lineCh(b, l); if (!k) return; m[br + '|' + k] = (m[br + '|' + k] || 0) + l.dr; chs.add(k); }
      else {
        if (a.type !== 'expense') return; const v = l.dr - l.cr; if (!v) return;
        if (l.a === com) { const k = lineCh(b, l) || '_'; m[br + '|' + k] = (m[br + '|' + k] || 0) + v; chs.add(k); }
        else if (comA && a.parent === comA.parent) { m[br + '|fee'] = (m[br + '|fee'] || 0) + v; chs.add('fee'); }
      }
    });
    const cols = b.channels.map((x) => x.id).filter((k) => chs.has(k)).concat(chs.has('_') ? ['_'] : [], chs.has('fee') ? ['fee'] : []);
    const rowsB = ord.filter((br) => cols.some((k) => m[br + '|' + k]));
    const FK = (k) => tab === 'b' ? ((e, l, a) => e.kind === 'rev' && l.dr > 0 && l.a !== com && (k === '*' ? cols.includes(lineCh(b, l)) : lineCh(b, l) === k) ? l.dr : 0)
      : ((e, l, a) => { if (a.type !== 'expense') return 0; const v = l.dr - l.cr; const kk = l.a === com ? (lineCh(b, l) || '_') : (comA && a.parent === comA.parent ? 'fee' : null); return kk && (k === '*' || kk === k) ? v : 0; });
    const nmK = (k) => k === '*' ? 'كل القنوات' : k === 'fee' ? 'رسوم بنكية وأخرى' : chName(b, k); const ttl = tab === 'b' ? 'المبيعات' : 'العمولات';
    const rows = rowsB.map((br) => { const v = cols.map((k) => m[br + '|' + k] || 0); const tv = v.reduce((x, y) => x + y, 0); return { l: brLbl(b, br), v: v.concat([tv]), dd: cols.map((k, i) => S(ttl + ' · ' + nmK(k) + ' · ' + brLbl(b, br), FK(k), v[i], null, br)).concat([S(ttl + ' · ' + brLbl(b, br), FK('*'), tv, null, br)]) }; });
    const t = cols.map((k) => rowsB.reduce((x, br) => x + (m[br + '|' + k] || 0), 0)); const g = t.reduce((x, y) => x + y, 0);
    rows.push({ l: 'الإجمالي', v: t.concat([g]), cls: 'tot', dd: cols.map((k, i) => S(ttl + ' · ' + nmK(k), FK(k), t[i], null, '*')).concat([S(ttl + ' · الكل', FK('*'), g, null, '*')]) });
    const head = [tab === 'b' ? 'الفرع' : 'الفرع'].concat(cols.map((k) => k === 'fee' ? 'رسوم بنكية وأخرى' : chName(b, k)), ['الإجمالي']);
    if (tab === 'b') {
      rows.push({ l: 'نسبة كل قناة', v: t.map((x) => g ? x / g * 100 : 0).concat([100]), pct: true });
      add('الإيرادات حسب الفرع والقناة', head, rows, { boldLast: true });
      out.kpis = cols.slice(0, 4).map((k, i) => [chName(b, k), t[i], S('المبيعات · ' + chName(b, k), FK(k), t[i], null, '*')]);
      out.note = 'المبالغ إجمالية كما دخلت في كل قناة (قبل خصم العمولة). صافي ما يصل للبنك = الإجمالي − العمولة.';
    } else {
      add('العمولات والرسوم حسب الفرع والقناة', head, rows, { boldLast: true });
      // effective commission rate per channel
      const gross = {}; lines.forEach(({ e, l }) => { if (e.kind === 'rev' && l.dr > 0 && l.a !== com) { const k = lineCh(b, l); if (k) gross[k] = (gross[k] || 0) + l.dr; } });
      const rc = cols.filter((k) => k !== 'fee' && k !== '_');
      if (rc.length) add('نسبة العمولة الفعلية', ['القناة', 'المبيعات', 'العمولة', 'النسبة %'], rc.map((k, i) => ({ l: chName(b, k), v: [gross[k] || 0, t[cols.indexOf(k)], gross[k] ? t[cols.indexOf(k)] / gross[k] * 100 : 0], dd: [S('مبيعات ' + chName(b, k), (e, l, a) => e.kind === 'rev' && l.dr > 0 && l.a !== com && lineCh(b, l) === k ? l.dr : 0, gross[k] || 0, null, '*'), S('عمولة ' + chName(b, k), FK(k), t[cols.indexOf(k)], null, '*'), null] })), { pct: (i) => i === 2 });
      out.kpis = [['إجمالي العمولات والرسوم', g, S('العمولات والرسوم', FK('*'), g, null, '*')]];
      out.note = 'العمولات تُخصم تلقائيًا من قيد الإيراد اليومي. "رسوم بنكية وأخرى" = باقي بنود مجموعة العمولات والرسوم.';
    }
  }
  if (tab === 'd') {
    const TYP = [['paid', 'مدفوع'], ['accrued', 'مستحق'], ['prepaid', 'مقدم (استهلاك الفترة)'], ['payroll', 'مرتبات مُرحّلة'], ['rev', 'من قيد الإيراد'], ['other', 'قيود أخرى']];
    const cls = (e) => { if (e.kind === 'exp') return (e.meta && e.meta.etype) || 'paid'; if (e.kind === 'amort') return 'prepaid'; if (e.kind === 'payroll') return 'payroll'; if (e.kind === 'rev') return 'rev';
      if (e.meta && e.meta.imp) { const mm = e.memo || ''; if (e.meta.src || /^مصروفات اليوم/.test(mm)) return 'paid'; if (/^مصروف مستحق|^عكس مستحق/.test(mm)) return 'accrued'; if (/^من المدفوع مقدمًا/.test(mm)) return 'prepaid'; if (/^قفل السلف/.test(mm)) return 'payroll'; if (/الخزينة/.test(mm) && /^(زيادة|عجز)/.test(mm)) return 'rev'; }
      return 'other'; };
    const m = {}; const used = new Set(), accs = new Set();
    lines.forEach(({ e, l }) => { const a = acc(b, l.a); if (!a || a.type !== 'expense') return; const v = l.dr - l.cr; if (!v) return; const t = cls(e); m[a.id + '|' + t] = (m[a.id + '|' + t] || 0) + v; used.add(t); accs.add(a.id); });
    const cols = TYP.filter(([k]) => used.has(k));
    const tot = (id) => cols.reduce((x, [k]) => x + (m[id + '|' + k] || 0), 0);
    const ids = Array.from(accs).sort((x, y) => tot(y) - tot(x));
    const FD = (id, k) => (e, l, a) => a.type === 'expense' && (id === '*' || l.a === id) && (k === '*' || cls(e) === k) ? l.dr - l.cr : 0;
    const rows = ids.map((id) => { const v = cols.map(([k]) => m[id + '|' + k] || 0); const tv = v.reduce((x, y) => x + y, 0); return { l: acc(b, id).name, v: v.concat([tv]), dd: cols.map(([k, lb], i) => Object.assign(S(acc(b, id).name + ' · ' + lb, FD(id, k), v[i]), { acc: id })).concat([Object.assign(S(acc(b, id).name, FD(id, '*'), tv), { acc: id })]) }; });
    const t = cols.map(([k]) => ids.reduce((x, id) => x + (m[id + '|' + k] || 0), 0)); rows.push({ l: 'الإجمالي', v: t.concat([t.reduce((x, y) => x + y, 0)]), cls: 'tot', dd: cols.map(([k, lb], i) => S('المصروفات · ' + lb, FD('*', k), t[i])).concat([S('كل المصروفات', FD('*', '*'), t.reduce((x, y) => x + y, 0))]) });
    add('المصروفات حسب النوع', ['البند'].concat(cols.map((x) => x[1]), ['الإجمالي']), rows, { boldLast: true });
    const bal = (s) => { const A = sysAcc(b, s); return A ? accBalance(b, A.id, PR.to) : 0; };
    const BAL = (keys) => { const ids = keys.map((s2) => (sysAcc(b, s2) || {}).id).filter(Boolean); return { t: keys.length > 1 ? 'المستحق غير المسدَّد' : 'المدفوع مقدمًا غير المستهلك', to: PR.to, f: ddAccs(ids, keys[0] === 'prepaid' ? 1 : -1), x: keys.reduce((x2, s2) => x2 + bal(s2), 0), acc: ids.length === 1 ? ids[0] : null }; };
    out.kpis = cols.slice(0, 3).map(([k, l], i) => [l, t[i], S('المصروفات · ' + l, FD('*', k), t[i])]).concat([['مستحق لم يُسدَّد حتى ' + PR.to, bal('accrued') + bal('salPay'), BAL(['accrued', 'salPay'])], ['مقدم لم يُستهلك بعد', bal('prepaid'), BAL(['prepaid'])]]);
    out.note = '"مستحق" = مصروف سُجّل ولم يُدفع وقتها. "مقدم" = نصيب الفترة من مصروف دُفع مقدمًا (مثل الإيجار السنوي). "من قيد الإيراد" = العمولات وعجز الخزينة.';
  }
  if (tab === 'e') {
    const m = {}; const accs = new Set(), bset = new Set();
    lines.forEach(({ l }) => { const a = acc(b, l.a); if (!a || a.type !== 'expense') return; const v = l.dr - l.cr; if (!v) return; const br = l.b || '_'; m[a.id + '|' + br] = (m[a.id + '|' + br] || 0) + v; accs.add(a.id); bset.add(br); });
    const cols = ord.filter((k) => bset.has(k));
    const rt = (id) => cols.reduce((x, k) => x + (m[id + '|' + k] || 0), 0);
    const rows = []; const grand = cols.map(() => 0);
    Object.keys(CATS).concat(['_']).forEach((cat) => {
      const ids = Array.from(accs).filter((id) => (acc(b, id).cat || '_') === cat).sort((x, y) => rt(y) - rt(x)); if (!ids.length) return;
      const sub = cols.map((k) => ids.reduce((x, id) => x + (m[id + '|' + k] || 0), 0));
      const FC = (e, l, a) => a.type === 'expense' && (a.cat || '_') === cat ? l.dr - l.cr : 0, FA = (id) => (e, l, a) => l.a === id ? l.dr - l.cr : 0;
      rows.push({ l: CATS[cat] || 'أخرى', v: sub.concat([sub.reduce((x, y) => x + y, 0)]), cls: 'grp', dd: cols.map((k, i) => S((CATS[cat] || 'أخرى') + ' · ' + brLbl(b, k), FC, sub[i], null, k)).concat([S(CATS[cat] || 'أخرى', FC, sub.reduce((x, y) => x + y, 0), null, '*')]) });
      ids.forEach((id) => { const v = cols.map((k) => m[id + '|' + k] || 0); rows.push({ l: acc(b, id).name, v: v.concat([rt(id)]), ind: true, dd: cols.map((k, i) => Object.assign(S(acc(b, id).name + ' · ' + brLbl(b, k), FA(id), v[i], null, k), { acc: id })).concat([Object.assign(S(acc(b, id).name, FA(id), rt(id), null, '*'), { acc: id })]) }); });
      sub.forEach((v, i) => grand[i] += v);
    });
    rows.push({ l: 'الإجمالي العام', v: grand.concat([grand.reduce((x, y) => x + y, 0)]), cls: 'tot', dd: cols.map((k, i) => S('المصروفات · ' + brLbl(b, k), EX, grand[i], null, k)).concat([S('كل المصروفات', EX, grand.reduce((x, y) => x + y, 0), null, '*')]) });
    add('المصروفات حسب الفرع والبند', ['البند'].concat(cols.map((k) => brLbl(b, k)), ['الإجمالي']), rows, { boldLast: true });
    out.kpis = cols.map((k, i) => [brLbl(b, k), grand[i], S('المصروفات · ' + brLbl(b, k), EX, grand[i], null, k)]);
  }
  return out;
}
function vReady(r) {
  const c = company(r.cid), b = book(r.cid);
  const tab = UI.readyTab || 'a'; const PR = perRange(); const D = readyData(b, tab, PR);
  const title = READY.find((x) => x[0] === tab)[1];
  UI._readyExport = () => saveBytes(c.name + ' - ' + title + ' - ' + perLabel() + '.xlsx', buildXlsx(D.sheets), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const empty = !D.tables.length || D.tables.every((t) => t.rows.length <= 1 && !t.rows.some((x) => x.v.some((v) => v)));
  return layout(r, 'تقارير جاهزة',
    '<div class="head"><div><div class="sub">' + esc(c.name) + ' · تقارير جاهزة</div><h1>' + esc(title) + '</h1></div><div class="row noprint"><button class="btn" id="rdX">' + ic('dl', 16) + 'Excel</button><button class="btn a" onclick="window.print()">' + ic('print', 16) + 'PDF / طباعة</button></div></div>' +
    '<div class="card noprint" style="padding:12px 14px"><div class="chips">' + READY.map(([k, l]) => '<button class="chip' + (k === tab ? ' on' : '') + '" data-rd="' + k + '">' + l + '</button>').join('') + '</div></div>' +
    periodBar() +
    (empty ? '<div class="card"><div class="empty">لا توجد أرقام في هذه الفترة</div></div>' :
      (D.kpis.length ? '<div class="grid g-kpi">' + D.kpis.map(([l, v, sp]) => '<div class="card kpi' + (sp ? ' ddk' : '') + '"' + (sp ? dd(sp) : '') + '><span class="sub">' + esc(l) + '</span><span class="v num"' + (v < 0 ? ' style="color:var(--bad)"' : '') + '>' + f0(v) + '</span></div>').join('') + '</div>' : '') +
      D.tables.map((t) => '<div class="card"><div style="border-bottom:2px solid var(--dark);padding-bottom:10px;margin-bottom:10px"><div class="sub">' + esc(c.name) + ' · ' + perLabel() + ' · ' + esc(c.currency) + '</div><h2 style="font-size:19px">' + esc(t.title) + '</h2></div>' +
        rTable(t.head, t.rows, t.opt) + '</div>').join('') +
      (D.note ? '<div class="note">' + esc(D.note) + '</div>' : '')) +
    savedRepsStrip(r.cid, false));
}
AFTER.ready = (r) => {
  $$('[data-rd]').forEach((x) => x.onclick = () => { UI.readyTab = x.dataset.rd; render(); });
  $('#rdX').onclick = () => UI._readyExport();
  bindSavedReps(r.cid);
};

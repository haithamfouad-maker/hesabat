
// ======================================================================
// v4.0 — items report · pivot report builder · drafts in nav · follow-up (prepaid/accrued) screen
// ======================================================================

// ---------- 1) ready report "f": purchases by grocery item
READY.push(['f', 'مشتريات الأصناف']);
readyData = hook('readyData', readyData, function (next, b, tab, PR) {
  if (tab !== 'f') return next.apply(this, [].slice.call(arguments, 1));
  const out = { tables: [], kpis: [], sheets: [], note: '' };
  const tagAccs = b.accounts.filter((a) => a.tags && !a.group && (!UI.rdTagAcc || a.id === UI.rdTagAcc)); const TA = new Set(tagAccs.map((a) => a.id));
  const nm = (k) => k === '_' ? '(بدون صنف)' : k;
  const months = monthRange(ym(PR.from), ym(PR.to)); const n = months.length;
  const pFrom = addMonths(ym(PR.from), -n) + '-01', pTo = lastDay(addMonths(ym(PR.to), -n));
  const S = (t, x, f, from, to) => ({ t, from: from || PR.from, to: to || PR.to, x, f });
  const FT = (tag, br, m) => (e, l, a) => TA.has(l.a) && (tag === '*' || (l.tag || '_') === tag) && (!br || br === '*' || (l.b || '_') === br) && (!m || ym(e.date) === m) ? l.dr - l.cr : 0;
  const cur = {}, cnt = {}, prev = {}, byM = {}; const brs = new Set();
  iterLines(b, { from: PR.from, to: PR.to }).forEach(({ e, l }) => { if (!TA.has(l.a)) return; const k = l.tag || '_', br = l.b || '_'; const v = l.dr - l.cr; brs.add(br);
    cur[k] = cur[k] || {}; cur[k][br] = (cur[k][br] || 0) + v; cnt[k] = (cnt[k] || 0) + 1; const mk = ym(e.date); byM[k] = byM[k] || {}; byM[k][mk] = (byM[k][mk] || 0) + v; });
  iterLines(b, { from: pFrom, to: pTo }).forEach(({ l }) => { if (!TA.has(l.a)) return; const k = l.tag || '_'; prev[k] = (prev[k] || 0) + l.dr - l.cr; });
  const tot = (k) => Object.values(cur[k] || {}).reduce((t, v) => t + v, 0);
  const keys = Object.keys(cur).filter((k) => Math.abs(tot(k)) >= 0.005).sort((x, y) => (x === '_') - (y === '_') || tot(y) - tot(x));
  const G = keys.reduce((t, k) => t + tot(k), 0); const GP = Object.values(prev).reduce((t, v) => t + v, 0);
  const cols = brOrder(b).filter((k) => brs.has(k));
  const accName = UI.rdTagAcc ? (acc(b, UI.rdTagAcc) || {}).name : tagAccs.map((a) => a.name).join(' + ');
  if (UI.rdTagView === 'months') {
    const rows = keys.map((k) => { const v = months.map((m) => (byM[k] || {})[m] || 0); return { l: nm(k), v: v.concat([tot(k)]), dd: months.map((m, i) => S(nm(k) + ' · ' + ymLabel(m), v[i], FT(k, '*', m))).concat([S(nm(k), tot(k), FT(k, '*'))]) }; });
    const mt = months.map((m) => keys.reduce((t, k) => t + ((byM[k] || {})[m] || 0), 0));
    rows.push({ l: 'الإجمالي', cls: 'tot', v: mt.concat([G]), dd: months.map((m, i) => S('كل الأصناف · ' + ymLabel(m), mt[i], FT('*', '*', m))).concat([S('كل الأصناف', G, FT('*', '*'))]) });
    out.tables.push({ title: 'مشتريات الأصناف بالشهور — ' + accName, head: ['الصنف'].concat(months.map(ymLabel), ['الإجمالي']), rows, opt: { boldLast: true } });
    out.sheets.push({ name: 'الأصناف بالشهور', rows: [['الصنف'].concat(months.map(ymLabel), ['الإجمالي'])].concat(rows.map((x) => [x.l].concat(x.v.map(r2)))), widths: [20].concat(months.map(() => 13), [14]), bold: [rows.length] });
  } else {
    const head = ['الصنف'].concat(cols.map((k) => brLbl(b, k)), ['الإجمالي', '% من الإجمالي', 'عدد المرات', 'الفترة السابقة', 'التغيّر']);
    const rows = keys.map((k) => { const t = tot(k), p = prev[k] || 0;
      return { l: nm(k), v: cols.map((c) => (cur[k] || {})[c] || 0).concat([t, G ? t / G * 100 : 0, cnt[k] || 0, p, p ? (t - p) / Math.abs(p) * 100 : 0]),
        dd: cols.map((c) => S(nm(k) + ' · ' + brLbl(b, c), (cur[k] || {})[c] || 0, FT(k, c))).concat([S(nm(k), t, FT(k, '*')), null, null, S(nm(k) + ' · الفترة السابقة', p, FT(k, '*'), pFrom, pTo), null]), ddL: S(nm(k), t, FT(k, '*')) }; });
    const ct = cols.map((c) => keys.reduce((t, k) => t + ((cur[k] || {})[c] || 0), 0));
    rows.push({ l: 'الإجمالي', cls: 'tot', v: ct.concat([G, 100, keys.reduce((t, k) => t + (cnt[k] || 0), 0), GP, GP ? (G - GP) / Math.abs(GP) * 100 : 0]), dd: cols.map((c, i) => S('كل الأصناف · ' + brLbl(b, c), ct[i], FT('*', c))).concat([S('كل الأصناف', G, FT('*', '*')), null, null, S('كل الأصناف · الفترة السابقة', GP, FT('*', '*'), pFrom, pTo), null]) });
    const nc = cols.length;
    out.tables.push({ title: 'مشتريات الأصناف — ' + accName, head, rows, opt: { pct: (i) => i === nc + 1, int: (i) => i === nc + 2, chg: (i) => i === nc + 4 } });
    out.sheets.push({ name: 'مشتريات الأصناف', rows: [head].concat(rows.map((x) => [x.l].concat(x.v.map((v, i) => i === nc + 2 ? Math.round(v) : r2(v))))), widths: [20].concat(cols.map(() => 13), [14, 12, 11, 14, 10]), bold: [rows.length] });
    out.note = 'الفترة السابقة = نفس عدد الشهور قبل الفترة المختارة (' + ymLabel(ym(pFrom)) + (n > 1 ? ' – ' + ymLabel(ym(pTo)) : '') + '). "(بدون صنف)" = مشتريات على البند من غير ما يتحدد الصنف.';
  }
  const top = keys.filter((k) => k !== '_').slice(0, 3);
  out.kpis = [['إجمالي المشتريات', G, S('كل الأصناف', G, FT('*', '*'))]].concat(top.map((k) => ['الأعلى: ' + k, tot(k), S(k, tot(k), FT(k, '*'))]));
  return out;
});
vReady = hook('vReady', vReady, function (next, r) {
  let h = next(r); if ((UI.readyTab || 'a') !== 'f') return h; const b = book(r.cid);
  const ctl = '<div class="card row noprint" style="gap:10px;flex-wrap:wrap;padding:12px 14px"><label class="row" style="gap:6px">البند<select class="in" id="rfAcc" style="width:auto"><option value="">كل البنود اللي ليها أصناف</option>' + b.accounts.filter((a) => a.tags && !a.group).map((a) => '<option value="' + a.id + '"' + (a.id === UI.rdTagAcc ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</select></label><div class="chips"><button class="chip' + (UI.rdTagView !== 'months' ? ' on' : '') + '" data-rfv="br">حسب الفرع</button><button class="chip' + (UI.rdTagView === 'months' ? ' on' : '') + '" data-rfv="months">حسب الشهور</button></div></div>';
  const i = h.indexOf('<div class="card noprint per'); return i < 0 ? h.replace('<div class="grid g-kpi">', ctl + '<div class="grid g-kpi">') : h.slice(0, i) + ctl + h.slice(i);
});
AFTER.ready = hook('AFTER.ready', AFTER.ready, (next, r) => { next(r); const s = $('#rfAcc'); if (s) s.onchange = () => { UI.rdTagAcc = s.value; render(); }; $$('[data-rfv]').forEach((x) => x.onclick = () => { UI.rdTagView = x.dataset.rfv; render(); }); });

// ---------- 2) pivot report builder ("صمّم تقريرك")
const PV_DIMS = [['branch', 'الفرع'], ['month', 'الشهر'], ['week', 'الأسبوع'], ['day', 'اليوم'], ['group', 'مجموعة البنود'], ['acc', 'البند'], ['tag', 'الصنف'], ['channel', 'قناة البيع'], ['src', 'المصدر (اتدفع منين)'], ['kind', 'نوع القيد'], ['emp', 'الموظف']];
const PV_MEAS = [['exp', 'المصروفات'], ['rev', 'المبيعات'], ['net', 'الصافي (مبيعات − مصروفات)'], ['cnt', 'عدد مرات الصرف'], ['avg', 'متوسط المصروف']];
const PV_FILT = [['br', 'الفرع'], ['ch', 'قناة البيع'], ['grp', 'مجموعة البنود'], ['acc', 'البند'], ['tag', 'الصنف'], ['src', 'المصدر']];
const pvDimName = (k) => (PV_DIMS.find((x) => x[0] === k) || [k, k])[1];
function pvDefault(cid) { return { cid, meas: 'exp', r: ['acc'], c: 'month', f: {}, pct: '', sort: 'tot', hide0: true, heat: false, title: '', open: {} }; }
function weekKey(d) { const t = new Date(d + 'T00:00:00Z'); const wd = (t.getUTCDay() + 1) % 7; t.setUTCDate(t.getUTCDate() - wd); return t.toISOString().slice(0, 10); } // weeks start Saturday
function pvSrc(b, e) { if (e._src !== undefined) return e._src; const W = pvSrc.W || new Set(); const l = e.lines.find((x) => W.has(x.a) && x.cr > 0); Object.defineProperty(e, '_src', { value: l ? l.a : '', enumerable: false, configurable: true, writable: true }); return e._src; }
function pvKey(b, dim, e, l, a, ch) {
  switch (dim) {
    case 'branch': return [l.b || '_', l.b ? branchName(b, l.b) : 'بدون فرع'];
    case 'month': return [ym(e.date), ymLabel(ym(e.date))];
    case 'week': { const w = weekKey(e.date); return [w, 'أسبوع ' + w.slice(8, 10) + '/' + w.slice(5, 7)]; }
    case 'day': return [e.date, e.date];
    case 'group': { const g = acc(b, a.parent); return [g ? g.code : '_', g ? g.name : '—']; }
    case 'acc': return [a.code + '|' + a.id, a.name];
    case 'tag': return [l.tag || '_', l.tag || '(بدون صنف)'];
    case 'channel': return [ch || '_', ch && ch !== '_' ? chName(b, ch) : 'بدون قناة'];
    case 'src': { const s = pvSrc(b, e); return [s || '_', s ? (acc(b, s) || {}).name || '?' : '—']; }
    case 'kind': return [e.kind, (KIND[e.kind] || [e.kind])[0]];
    case 'emp': { const x = l.emp && (b.employees || []).find((y) => y.id === l.emp); return [l.emp || '_', x ? x.name : '—']; }
    case 'none': return ['*', 'الإجمالي'];
  }
  return ['_', '—'];
}
function pvContrib(b, P) { // → function(e,l,a) returning [{rk:[keys], rl:[labels], ck, cl, v, n}]
  const F = P.f || {}; const has = (k) => F[k] && F[k].length;
  pvSrc.W = new Set(wallets(b).map((x) => x.id));
  const useCh = P.r.includes('channel') || P.c === 'channel' || has('ch');
  return (e, l, a) => {
    let v = 0, n = 0;
    if (P.meas === 'rev') { if (a.type !== 'revenue') return []; v = l.cr - l.dr; }
    else if (P.meas === 'net') { if (a.type === 'revenue') v = l.cr - l.dr; else if (a.type === 'expense') v = -(l.dr - l.cr); else return []; }
    else { if (a.type !== 'expense') return []; v = l.dr - l.cr; n = 1; }
    if (has('br') && !F.br.includes(l.b || '_')) return [];
    if (has('grp') && !F.grp.includes(a.parent)) return [];
    if (has('acc') && !F.acc.includes(a.id)) return [];
    if (has('tag') && !F.tag.includes(l.tag || '_')) return [];
    if (has('src') && !F.src.includes(pvSrc(b, e) || '_')) return [];
    let parts = useCh ? lineParts(b, e, l, a) : [{ ch: null, f: 1 }];
    if (has('ch')) parts = parts.filter((pt) => F.ch.includes(pt.ch || '_'));
    return parts.map((pt) => { const R = P.r.map((d) => pvKey(b, d, e, l, a, pt.ch)); const C = pvKey(b, P.c || 'none', e, l, a, pt.ch); return { rk: R.map((x) => x[0]), rl: R.map((x) => x[1]), ck: C[0], cl: C[1], v: v * pt.f, n: n * pt.f }; });
  };
}
function pvBuild(b, P, PR) {
  const fn = pvContrib(b, P); const nodes = new Map(); const colL = {}; const colT = {}, colN = {}; let GT = 0, GN = 0;
  iterLines(b, { from: PR.from, to: PR.to }).forEach(({ e, l }) => { const a = acc(b, l.a); if (!a) return;
    fn(e, l, a).forEach((x) => { colL[x.ck] = x.cl; colT[x.ck] = (colT[x.ck] || 0) + x.v; colN[x.ck] = (colN[x.ck] || 0) + x.n; GT += x.v; GN += x.n;
      for (let d = 0; d < x.rk.length; d++) { const path = x.rk.slice(0, d + 1).join('\u0001'); let nd = nodes.get(path); if (!nd) { nd = { path, lvl: d, key: x.rk[d], lab: x.rl[d], parent: d ? x.rk.slice(0, d).join('\u0001') : '', v: {}, n: {}, t: 0, tn: 0 }; nodes.set(path, nd); }
        nd.v[x.ck] = (nd.v[x.ck] || 0) + x.v; nd.n[x.ck] = (nd.n[x.ck] || 0) + x.n; nd.t += x.v; nd.tn += x.n; } }); });
  const timeDim = (d) => ['month', 'week', 'day'].includes(d);
  const cols = Object.keys(colL).sort((x, y) => timeDim(P.c) ? x.localeCompare(y) : P.c === 'branch' ? brOrder(b).indexOf(x) - brOrder(b).indexOf(y) : (colT[y] || 0) - (colT[x] || 0));
  return { nodes, cols, colL, colT, colN, GT, GN, fn };
}
function pvVal(P, v, n) { return P.meas === 'cnt' ? n : P.meas === 'avg' ? (n ? v / n : 0) : v; }
function vPivot(r) {
  const c = company(r.cid), b = book(r.cid);
  if (!UI.pv || UI.pv.cid !== r.cid) UI.pv = pvDefault(r.cid);
  const P = UI.pv; const PR = perRange(); const D = pvBuild(b, P, PR); UI._pvD = D;
  const sel = (id, opts, v, extra) => '<select class="in" id="' + id + '" style="width:auto"' + (extra || '') + '>' + opts.map(([k, l]) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>';
  const saved = ((b.settings || {}).pivots || []);
  const fOpts = { br: brOrder(b).map((k) => [k, brLbl(b, k)]), grp: b.accounts.filter((a) => a.group && a.level === 3).map((a) => [a.id, a.name]), acc: leafAccs(b).filter((a) => a.type === 'expense' || a.type === 'revenue').map((a) => [a.id, a.name]), tag: b.tags.map((t) => [t, t]).concat([['_', '(بدون صنف)']]), src: wallets(b).map((a) => [a.id, a.name]), ch: (b.channels || []).map((x) => [x.id, x.name]).concat([['_', 'بدون قناة']]) };
  const fLab = (k, v) => ((fOpts[k] || []).find((x) => x[0] === v) || [v, v])[1];
  const chips = Object.keys(P.f || {}).filter((k) => P.f[k] && P.f[k].length).map((k) => P.f[k].map((v) => '<span class="ddpill" style="display:inline-flex;gap:6px;align-items:center">' + esc(PV_FILT.find((x) => x[0] === k)[1]) + ': ' + esc(fLab(k, v)) + '<button class="pvfx" data-pvfx="' + k + '|' + esc(v) + '" aria-label="إزالة">×</button></span>').join('')).join('');
  // table
  const cols = D.cols; const multi = P.c && P.c !== 'none';
  const nodeVal = (nd, ck) => ck === null ? pvVal(P, nd.t, nd.tn) : pvVal(P, nd.v[ck] || 0, nd.n[ck] || 0);
  const G = pvVal(P, D.GT, D.GN); const colG = (ck) => pvVal(P, D.colT[ck] || 0, D.colN[ck] || 0);
  const kids = {}; D.nodes.forEach((nd) => { (kids[nd.parent] = kids[nd.parent] || []).push(nd); });
  const timeDim = (lvl) => ['month', 'week', 'day'].includes(P.r[lvl]);
  const sortK = (arr, lvl) => arr.sort((x, y) => P.sort === 'lab' || (P.sort === 'tot' && timeDim(lvl)) ? (timeDim(lvl) ? x.key.localeCompare(y.key) : x.lab.localeCompare(y.lab, 'ar')) : P.sort === 'tot' ? Math.abs(nodeVal(y, null)) - Math.abs(nodeVal(x, null)) : (nodeVal(y, P.sort) - nodeVal(x, P.sort)));
  let maxLeaf = 0; D.nodes.forEach((nd) => { if (nd.lvl === P.r.length - 1) cols.forEach((ck) => { maxLeaf = Math.max(maxLeaf, Math.abs(nodeVal(nd, ck))); }); });
  const pctOf = (v, nd, ck) => P.pct === 'g' ? (G ? v / G * 100 : 0) : P.pct === 'r' ? (nodeVal(nd, null) ? v / nodeVal(nd, null) * 100 : 0) : P.pct === 'c' ? (ck === null ? (G ? v / G * 100 : 0) : (colG(ck) ? v / colG(ck) * 100 : 0)) : null;
  const fmt = (v) => P.meas === 'cnt' ? String(Math.round(v)) : f2(v);
  const pathMatch = (path) => { const ks = path ? path.split('\u0001') : []; return (x) => ks.every((k, i) => x.rk[i] === k); };
  const ddFor = (nd, ck, lab, val) => dd({ t: lab + (ck !== null && multi ? ' · ' + D.colL[ck] : ''), sub: (PV_MEAS.find((x) => x[0] === P.meas) || [])[1], from: PR.from, to: PR.to, x: P.meas === 'cnt' || P.meas === 'avg' ? undefined : val,
    f: (e, l, a) => { const m = nd ? pathMatch(nd.path) : () => true; return D.fn(e, l, a).reduce((t, x) => t + (m(x) && (ck === null || x.ck === ck) ? (P.meas === 'cnt' || P.meas === 'avg' ? x.v : x.v) : 0), 0); } });
  const cell = (nd, ck, isLeaf) => { const v = nd ? nodeVal(nd, ck) : (ck === null ? G : colG(ck)); if (P.hide0 && Math.abs(v) < 0.005 && nd) return '<td class="l num"></td>';
    const p = pctOf(v, nd, ck); const heat = P.heat && isLeaf && maxLeaf ? 'background:rgba(14,107,99,' + (Math.abs(v) / maxLeaf * 0.45).toFixed(3) + ');' : '';
    return '<td class="l num" style="' + heat + (ck === null ? 'font-weight:700;' : '') + '"' + ddFor(nd, ck, nd ? nd.lab : 'الإجمالي', v) + '>' + fmt(v) + (p !== null ? '<div class="sub">' + p.toFixed(1) + '%</div>' : '') + '</td>'; };
  const rowsH = []; const walk = (parent, lvl) => {
    (sortK(kids[parent] || [], lvl)).forEach((nd) => { if (P.hide0 && Math.abs(nd.t) < 0.005 && P.meas !== 'cnt') return;
      const leaf = lvl === P.r.length - 1; const open = !leaf && (P.open[nd.path] !== undefined ? P.open[nd.path] : false);
      rowsH.push('<tr class="' + (leaf ? (lvl ? 'pvl2' : '') : 'pvl' + lvl + ' pvp') + '"' + (leaf ? '' : ' data-pvo="' + esc(nd.path) + '"') + '><td style="padding-right:' + (10 + lvl * 22) + 'px">' + (leaf ? '' : '<span class="plar">' + (open ? '▾' : '▸') + '</span>') + esc(nd.lab) + (leaf ? '' : ' <span class="sub">(' + (kids[nd.path] || []).length + ')</span>') + '</td>' + (multi ? cols.map((ck) => cell(nd, ck, leaf)).join('') : '') + cell(nd, null, leaf) + '</tr>');
      if (open) walk(nd.path, lvl + 1); });
  };
  walk('', 0);
  const head = '<tr><th>' + P.r.map(pvDimName).join(' ← ') + '</th>' + (multi ? cols.map((ck) => '<th class="l" data-pvs="' + esc(ck) + '" style="cursor:pointer">' + esc(D.colL[ck]) + (P.sort === ck ? ' ▾' : '') + '</th>').join('') : '') + '<th class="l" data-pvs="tot" style="cursor:pointer">الإجمالي' + (P.sort === 'tot' ? ' ▾' : '') + '</th></tr>';
  const totRow = '<tr class="tot"><td>الإجمالي</td>' + (multi ? cols.map((ck) => cell(null, ck)).join('') : '') + cell(null, null) + '</tr>';
  const title = P.title || ((PV_MEAS.find((x) => x[0] === P.meas) || [])[1] + ' حسب ' + P.r.map(pvDimName).join(' ثم ') + (multi ? ' × ' + pvDimName(P.c) : ''));
  return layout(r, 'صمّم تقريرك',
    '<div class="head"><div><div class="sub">' + esc(c.name) + ' · صمّم تقريرك</div><h1>' + esc(title) + '</h1></div><div class="row noprint" style="flex-wrap:wrap"><button class="btn" id="pvSave">' + ic('plus', 16) + 'حفظ التقرير</button><button class="btn" id="pvX">' + ic('dl', 16) + 'Excel</button><button class="btn" id="pvRaw">' + ic('dl', 16) + 'البيانات الخام</button><button class="btn a" onclick="window.print()">' + ic('print', 16) + 'PDF</button></div></div>' +
    (saved.length ? '<div class="card noprint" style="padding:12px 14px"><div class="sub" style="margin-bottom:6px">تقاريرك المحفوظة</div><div class="chips">' + saved.map((x) => '<span class="chip" style="display:inline-flex;gap:8px;align-items:center"><span data-pvl="' + x.id + '" style="cursor:pointer">' + esc(x.name) + '</span><button class="pvfx" data-pvd="' + x.id + '" aria-label="حذف">×</button></span>').join('') + '</div></div>' : '') +
    '<div class="card grid noprint" style="gap:12px"><div class="row" style="gap:10px;flex-wrap:wrap;align-items:end">' +
    '<label class="f" style="width:auto">المقياس' + sel('pvM', PV_MEAS, P.meas) + '</label>' +
    P.r.map((d, i) => '<label class="f" style="width:auto">' + (i ? 'ثم' : 'الصفوف') + sel('pvR' + i, (i ? [['', '— شيل —']] : []).concat(PV_DIMS.filter((x) => x[0] === d || !P.r.includes(x[0]))), d, ' data-pvr="' + i + '"') + '</label>').join('') +
    (P.r.length < 3 ? '<button class="btn sm" id="pvAddR">+ مستوى</button>' : '') +
    '<label class="f" style="width:auto">الأعمدة' + sel('pvC', [['none', 'من غير أعمدة']].concat(PV_DIMS.filter((x) => !P.r.includes(x[0]))), P.c || 'none') + '</label></div>' +
    '<div class="row" style="gap:10px;flex-wrap:wrap;align-items:end"><label class="f" style="width:auto">فلتر' + sel('pvFk', [['', 'اختر نوع الفلتر…']].concat(PV_FILT), UI.pvFk || '') + '</label>' + (UI.pvFk ? '<label class="f" style="width:auto">القيمة' + sel('pvFv', [['', '— اختر —']].concat(fOpts[UI.pvFk] || []), '') + '</label>' : '') +
    '<label class="f" style="width:auto">النسبة' + sel('pvP', [['', 'من غير نسب'], ['g', '% من الإجمالي'], ['r', '% من السطر'], ['c', '% من العمود']], P.pct) + '</label>' +
    '<label class="row" style="gap:6px"><input type="checkbox" id="pvH0"' + (P.hide0 ? ' checked' : '') + '>إخفاء الأصفار</label><label class="row" style="gap:6px"><input type="checkbox" id="pvHt"' + (P.heat ? ' checked' : '') + '>تلوين الأرقام الكبيرة</label>' +
    '<label class="f sp" style="min-width:160px">عنوان التقرير<input class="in" id="pvT" value="' + esc(P.title || '') + '" placeholder="اختياري"></label></div>' +
    (chips ? '<div class="row" style="gap:6px;flex-wrap:wrap">' + chips + '<button class="btn sm" id="pvFclr">مسح الفلاتر</button></div>' : '') + '</div>' +
    periodBar() +
    '<div class="card"><div class="row noprint" style="margin-bottom:8px;gap:8px;flex-wrap:wrap"><span class="sub sp">اضغط على ▸ لفتح المستوى · اضغط على عنوان العمود للترتيب · اضغط على أي رقم لتفاصيله</span>' + (P.r.length > 1 ? '<button class="btn sm" id="pvOA">فتح الكل</button><button class="btn sm" id="pvOC">قفل الكل</button>' : '') + '<button class="btn sm" id="pvSL">' + (P.sort === 'lab' ? '✓ ' : '') + 'ترتيب أبجدي</button></div>' +
    (D.nodes.size ? '<div class="tw pvt"><table><thead>' + head + '</thead><tbody>' + rowsH.join('') + totRow + '</tbody></table></div>' : '<div class="empty">مفيش أرقام بالاختيارات دي في الفترة دي</div>') + '</div>');
}
function pvExcel(cid) {
  const b = book(cid), P = UI.pv, D = UI._pvD; if (!D) return; const multi = P.c && P.c !== 'none';
  const kids = {}; D.nodes.forEach((nd) => { (kids[nd.parent] = kids[nd.parent] || []).push(nd); });
  const rows = [[P.r.map(pvDimName).join(' ← ')].concat(multi ? D.cols.map((ck) => D.colL[ck]) : [], ['الإجمالي'])]; const bold = [];
  const walk = (parent, lvl) => (kids[parent] || []).sort((x, y) => Math.abs(y.t) - Math.abs(x.t)).forEach((nd) => { if (P.hide0 && Math.abs(nd.t) < 0.005 && P.meas !== 'cnt') return; const leaf = lvl === P.r.length - 1; if (!leaf) bold.push(rows.length);
    rows.push(['    '.repeat(lvl) + nd.lab].concat(multi ? D.cols.map((ck) => r2(pvVal(P, nd.v[ck] || 0, nd.n[ck] || 0))) : [], [r2(pvVal(P, nd.t, nd.tn))])); if (!leaf) walk(nd.path, lvl + 1); });
  walk('', 0); bold.push(rows.length);
  rows.push(['الإجمالي'].concat(multi ? D.cols.map((ck) => r2(pvVal(P, D.colT[ck] || 0, D.colN[ck] || 0))) : [], [r2(pvVal(P, D.GT, D.GN))]));
  const name = (P.title || 'تقرير') + ' - ' + perLabel();
  saveBytes(company(cid).name + ' - ' + name.replace(/[\\\/\?\*\[\]:]/g, ' ') + '.xlsx', buildXlsx([{ name: 'التقرير', rows, widths: [34].concat(multi ? D.cols.map(() => 13) : [], [15]), bold }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
function pvRaw(cid) {
  const b = book(cid), PR = perRange(); pvSrc.W = new Set(wallets(b).map((x) => x.id));
  const rows = [['التاريخ', 'الشهر', 'الأسبوع', 'رقم القيد', 'نوع القيد', 'البيان', 'كود الحساب', 'الحساب', 'نوع الحساب', 'المجموعة', 'الصنف', 'الفرع', 'المصدر', 'القناة', 'الموظف', 'مدين', 'دائن', 'مصروف', 'إيراد']];
  const TY = { asset: 'أصول', liability: 'خصوم', equity: 'حقوق ملكية', revenue: 'إيرادات', expense: 'مصروفات' };
  iterLines(b, { from: PR.from, to: PR.to }).forEach(({ e, l }) => { const a = acc(b, l.a); if (!a) return; const s = pvSrc(b, e); const x = l.emp && (b.employees || []).find((y) => y.id === l.emp);
    rows.push([e.date, ym(e.date), weekKey(e.date), e.no, (KIND[e.kind] || [e.kind])[0], entryDesc(b, e), a.code, a.name, TY[a.type] || a.type, (acc(b, a.parent) || {}).name || '', l.tag || '', l.b ? branchName(b, l.b) : '', s ? (acc(b, s) || {}).name : '', l.ch ? chName(b, l.ch) : '', x ? x.name : '', l.dr || '', l.cr || '', a.type === 'expense' ? r2(l.dr - l.cr) : '', a.type === 'revenue' ? r2(l.cr - l.dr) : '']); });
  saveBytes(company(cid).name + ' - البيانات الخام - ' + perLabel() + '.xlsx', buildXlsx([{ name: 'البيانات', rows, widths: [11, 9, 11, 8, 12, 34, 9, 24, 11, 20, 12, 11, 18, 12, 14, 12, 12, 12, 12] }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast('اتنزّل ' + (rows.length - 1) + ' سطر — تقدر تعمل منه Pivot في الإكسيل');
}
vReports = vPivot;
AFTER.reports = (r) => {
  bindPeriod(); const b = book(r.cid); const P = UI.pv;
  const set = (fn) => { fn(); render(); };
  $('#pvM').onchange = (e) => set(() => { P.meas = e.target.value; });
  $$('[data-pvr]').forEach((x) => x.onchange = () => set(() => { const i = +x.dataset.pvr; if (!x.value) P.r.splice(i, 1); else P.r[i] = x.value; if (P.r.includes(P.c)) P.c = 'none'; P.open = {}; }));
  const ar = $('#pvAddR'); if (ar) ar.onclick = () => set(() => { const nx = PV_DIMS.find((d) => !P.r.includes(d[0]) && d[0] !== P.c); if (nx) P.r.push(nx[0]); });
  $('#pvC').onchange = (e) => set(() => { P.c = e.target.value; if (P.sort !== 'tot' && P.sort !== 'lab') P.sort = 'tot'; });
  $('#pvFk').onchange = (e) => set(() => { UI.pvFk = e.target.value; });
  const fv = $('#pvFv'); if (fv) fv.onchange = () => set(() => { P.f = P.f || {}; const k = UI.pvFk; P.f[k] = P.f[k] || []; if (fv.value && !P.f[k].includes(fv.value)) P.f[k].push(fv.value); });
  $$('[data-pvfx]').forEach((x) => x.onclick = () => set(() => { const [k, v] = x.dataset.pvfx.split('|'); P.f[k] = (P.f[k] || []).filter((y) => y !== v); }));
  const fc = $('#pvFclr'); if (fc) fc.onclick = () => set(() => { P.f = {}; });
  $('#pvP').onchange = (e) => set(() => { P.pct = e.target.value; });
  $('#pvH0').onchange = (e) => set(() => { P.hide0 = e.target.checked; });
  $('#pvHt').onchange = (e) => set(() => { P.heat = e.target.checked; });
  $('#pvT').onchange = (e) => set(() => { P.title = e.target.value.trim(); });
  $$('[data-pvo]').forEach((x) => x.onclick = () => set(() => { const k = x.dataset.pvo; P.open[k] = !P.open[k]; }));
  $$('[data-pvs]').forEach((x) => x.onclick = () => set(() => { P.sort = x.dataset.pvs; }));
  const sl = $('#pvSL'); if (sl) sl.onclick = () => set(() => { P.sort = P.sort === 'lab' ? 'tot' : 'lab'; });
  const oa = $('#pvOA'); if (oa) oa.onclick = () => set(() => { (UI._pvD ? Array.from(UI._pvD.nodes.values()) : []).forEach((nd) => { if (nd.lvl < P.r.length - 1) P.open[nd.path] = true; }); });
  const oc = $('#pvOC'); if (oc) oc.onclick = () => set(() => { P.open = {}; });
  $('#pvX').onclick = () => pvExcel(r.cid); $('#pvRaw').onclick = () => pvRaw(r.cid);
  $('#pvSave').onclick = () => modal('<h2>حفظ التقرير</h2><p class="sub" style="margin:0">يتحفظ الشكل كله (الصفوف والأعمدة والفلاتر والنسب) ونوع الفترة، وتفتحه بضغطة بالأرقام الجديدة.</p><label class="f">اسم التقرير<input class="in" id="pvN" value="' + esc(P.title || '') + '"></label><div class="row"><button class="btn p" id="pvNok">حفظ</button><button class="btn" id="pvNno">إلغاء</button></div>', (m) => {
    $('#pvNno', m).onclick = closeModal; const n = $('#pvN', m); n.focus();
    $('#pvNok', m).onclick = () => { const name = n.value.trim(); if (!name) return toast('اكتب اسم للتقرير'); b.settings = b.settings || {}; const L = (b.settings.pivots = b.settings.pivots || []);
      const cfg = JSON.parse(JSON.stringify(Object.assign({}, P, { cid: undefined, open: {} }))); if (!cfg.title) cfg.title = name; const ex = L.find((x) => x.name === name);
      if (ex) { ex.P = cfg; ex.per = Object.assign({}, UI.per || {}); } else L.push({ id: uid(), name, P: cfg, per: Object.assign({}, UI.per || {}) }); save(); closeModal(); toast('اتحفظ التقرير ✓'); render(); };
  });
  $$('[data-pvl]').forEach((x) => x.onclick = () => { const s = ((b.settings || {}).pivots || []).find((y) => y.id === x.dataset.pvl); if (!s) return; UI.pv = Object.assign(pvDefault(r.cid), JSON.parse(JSON.stringify(s.P)), { cid: r.cid, open: {} }); if (s.per && s.per.p) UI.per = Object.assign({}, s.per); render(); });
  $$('[data-pvd]').forEach((x) => x.onclick = () => confirmBox('حذف التقرير المحفوظ؟', 'حذف', () => { b.settings.pivots = b.settings.pivots.filter((y) => y.id !== x.dataset.pvd); save(); render(); }, true));
};
// old saved reports (simple form) become pivots once
function migrateSavedReps(b) {
  try { const old = (b.settings || {}).savedReps; if (!old || !old.length || (b.settings.pivots && b.settings.pivotsMig)) return;
    b.settings.pivots = b.settings.pivots || []; old.forEach((x) => { const c = x.cfg || {}; if (b.settings.pivots.find((y) => y.name === x.name)) return; b.settings.pivots.push({ id: x.id || uid(), name: x.name, per: x.per, P: { meas: c.meas || 'exp', r: [c.rows === 'none' ? 'acc' : (c.rows || 'acc')], c: c.cols || 'none', f: {}, pct: '', sort: 'tot', hide0: true, heat: false, title: x.name, open: {} } }); });
    b.settings.pivotsMig = 1; } catch (e) { logErr(e, 'part19:220'); }
}
ensureSys2 = hook('ensureSys2', ensureSys2, function (next, b) { const o = next.apply(this, [].slice.call(arguments, 1)); migrateSavedReps(b); return o; });

// ---------- 4) drafts: nav item with a count, and a dashboard notice
NAV.splice(NAV.findIndex((x) => x[0] === 'journal') + 1, 0, ['drafts', 'list', 'مسودات القيود']);
function navDraftsFix() {
  const r = route(); if (!r.cid) return; const b = book(r.cid); const n = ((b && b.jdrafts) || []).length;
  $$('a.nav').forEach((a) => { if (!/\/drafts$/.test(a.getAttribute('href') || '')) return; if (!n && r.page !== 'drafts') a.style.display = 'none'; else if (!a.querySelector('.navbadge')) a.insertAdjacentHTML('beforeend', '<span class="navbadge">' + n + '</span>'); });
}

// ---------- 7) follow-up: prepaid & accrued that still need settling
function fuData(b) {
  const t = today(); const out = { pre: [], unsched: [], acc: [], sal: [], adv: [] };
  const pp = sysAcc(b, 'prepaid'); const preAccs = pp ? ddLeaves(b, pp.parent).map((id) => acc(b, id)).filter((a) => a && a.type === 'asset') : [];
  // scheduled: parents with linked amort entries still in the future
  const byLink = {}; b.entries.forEach((e) => { if (e.kind === 'amort' && e.link) (byLink[e.link] = byLink[e.link] || []).push(e); });
  Object.keys(byLink).forEach((pid) => { const L = byLink[pid].sort((x, y) => x.date.localeCompare(y.date)); const fut = L.filter((e) => e.date > t); if (!fut.length) return; const par = b.entries.find((e) => e.id === pid);
    const amt = (e) => e.lines.reduce((s, l) => s + (+l.dr || 0), 0); out.pre.push({ par, done: L.length - fut.length, n: L.length, left: r2(fut.reduce((s, e) => s + amt(e), 0)), next: fut[0].date, nextAmt: r2(amt(fut[0])) }); });
  // unscheduled: final balance of each prepaid account (after every scheduled installment) that nothing will release
  preAccs.forEach((a) => { const v = r2(b.entries.reduce((s, e) => s + e.lines.reduce((s2, l) => s2 + (l.a === a.id ? l.dr - l.cr : 0), 0), 0)); if (Math.abs(v) >= 0.005) out.unsched.push({ a, v }); });
  // accrued: open accrual lines, oldest settled first (FIFO per account)
  const ac = sysAcc(b, 'accrued'); const accAccs = ac ? ddLeaves(b, ac.parent).map((id) => acc(b, id)).filter((a) => a && a.type === 'liability' && a.sys !== 'salPay' && a.sys !== 'vatOut' && !/ضريب/.test(a.name)) : [];
  accAccs.forEach((a) => { const cr = [], dr = []; b.entries.slice().sort((x, y) => x.date.localeCompare(y.date)).forEach((e) => e.lines.forEach((l) => { if (l.a !== a.id) return; if (l.cr) cr.push({ e, l, left: l.cr }); if (l.dr) dr.push(l.dr); }));
    let pay = dr.reduce((s, v) => s + v, 0); cr.forEach((x) => { const u = Math.min(pay, x.left); x.left = r2(x.left - u); pay -= u; });
    cr.filter((x) => x.left >= 0.005).forEach((x) => { const exp = x.e.lines.find((l) => l.dr && (acc(b, l.a) || {}).type === 'expense'); out.acc.push({ a, e: x.e, left: x.left, age: Math.round((Date.parse(t) - Date.parse(x.e.date)) / 86400000), item: exp ? (acc(b, exp.a) || {}).name : entryDesc(b, x.e), br: (exp || x.l).b }); }); });
  (b.employees || []).forEach((e) => { const p = r2(empPayable(b, e.id)); if (p >= 0.005) out.sal.push({ e, v: p }); const ad = r2(empAdvance(b, e.id)); if (ad >= 0.005) out.adv.push({ e, v: ad }); });
  const m = ym(t); const P = (b.payrolls || {})[addMonths(m, -1)]; const usesPay = Object.values(b.payrolls || {}).some((x) => x.posted && b.entries.find((e) => e.id === x.posted)); out.prevPayrollOpen = (b.employees || []).length && (P || usesPay) && !(P && P.posted && b.entries.find((e) => e.id === P.posted)) && (P && Object.keys(P.rows || P.o || {}).length || usesPay) ? addMonths(m, -1) : null;
  return out;
}
function vFollow(r) {
  const c = company(r.cid), b = book(r.cid); const F = fuData(b); const t = today();
  const sec = (title, n, body, tip) => '<div class="card grid" style="gap:10px"><div class="row"><h2 class="sp">' + title + ' <span class="sub">(' + n + ')</span></h2></div>' + (tip ? '<div class="sub">' + tip + '</div>' : '') + (n ? body : '<div class="empty" style="padding:14px">✓ مفيش حاجة مفتوحة</div>') + '</div>';
  const preT = '<div class="tw"><table><thead><tr><th>الدفعة</th><th>اتدفعت</th><th class="l">اتحمّل</th><th class="l">الباقي</th><th>القسط الجاي</th></tr></thead><tbody>' + F.pre.map((x) => '<tr class="click" data-view="' + x.par.id + '"><td style="white-space:normal">' + esc(entryDesc(b, x.par)) + '</td><td class="num">' + x.par.date + '</td><td class="l num">' + x.done + ' من ' + x.n + '</td><td class="l num" style="font-weight:600">' + f2(x.left) + '</td><td class="num">' + x.next + ' · ' + f2(x.nextAmt) + '</td></tr>').join('') + '</tbody></table></div>';
  const unT = '<div class="tw"><table><thead><tr><th>الحساب</th><th class="l">رصيد مالوش أقساط</th><th></th></tr></thead><tbody>' + F.unsched.map((x) => '<tr><td>' + esc(x.a.name) + '</td><td class="l num" style="font-weight:700;color:#9A5B00"' + dd({ t: x.a.name, sub: 'كل حركات الحساب', x: x.v, acc: x.a.id, f: ddAccs([x.a.id], 1) }) + '>' + f2(x.v) + '</td><td class="l"><button class="btn sm p" data-fuamort="' + x.a.id + '" data-v="' + x.v + '">سجّل التحميل</button></td></tr>').join('') + '</tbody></table></div>';
  const acT = '<div class="tw"><table><thead><tr><th>البند</th><th>الفرع</th><th>تاريخ الاستحقاق</th><th class="l">بقاله</th><th class="l">الباقي</th><th></th></tr></thead><tbody>' + F.acc.sort((x, y) => y.age - x.age).map((x) => '<tr' + (x.age > 30 ? ' class="bad"' : '') + '><td style="white-space:normal">' + esc(x.item) + '<div class="sub">' + esc(x.a.name) + ' · قيد ' + x.e.no + '</div></td><td>' + esc(x.br ? branchName(b, x.br) : '—') + '</td><td class="num">' + x.e.date + '</td><td class="l num"' + (x.age > 30 ? ' style="color:var(--bad);font-weight:700"' : '') + '>' + x.age + ' يوم</td><td class="l num" style="font-weight:600">' + f2(x.left) + '</td><td class="l"><button class="btn sm" data-fupay="' + x.a.id + '" data-v="' + x.left + '" data-br="' + (x.br || '') + '" data-m="' + esc('سداد مستحق: ' + x.item) + '">سدّد</button></td></tr>').join('') + '</tbody></table></div>';
  const emT = (L, lab) => '<div class="tw"><table><tbody>' + L.map((x) => '<tr><td>' + esc(x.e.name) + (x.e.active === false ? ' <span class="tag">متوقف</span>' : '') + '</td><td>' + esc(branchName(b, x.e.branch)) + '</td><td class="l num" style="font-weight:600">' + f2(x.v) + '</td></tr>').join('') + '<tr class="tot"><td colspan="2">' + lab + '</td><td class="l num">' + f2(L.reduce((s, x) => s + x.v, 0)) + '</td></tr></tbody></table></div>';
  const old = F.acc.filter((x) => x.age > 30).length;
  return layout(r, 'متابعة المقدم والمستحق',
    '<div class="head"><div><div class="sub">' + esc(c.name) + ' · لحد ' + t + '</div><h1>متابعة المقدم والمستحق</h1></div></div>' +
    '<div class="grid g-kpi"><div class="card kpi"><span class="sub">مقدم مالوش أقساط</span><span class="v num"' + (F.unsched.length ? ' style="color:#9A5B00"' : '') + '>' + F.unsched.length + '</span></div><div class="card kpi"><span class="sub">مستحقات مفتوحة</span><span class="v num">' + F.acc.length + '</span>' + (old ? '<span class="sub" style="color:var(--bad)">' + old + ' فاتت 30 يوم</span>' : '') + '</div><div class="card kpi"><span class="sub">مرتبات لسه ما اتصرفتش</span><span class="v num">' + f2(F.sal.reduce((s, x) => s + x.v, 0)) + '</span></div><div class="card kpi"><span class="sub">سلف قائمة</span><span class="v num">' + f2(F.adv.reduce((s, x) => s + x.v, 0)) + '</span></div></div>' +
    (F.prevPayrollOpen ? '<div class="note w">مرتبات ' + ymLabel(F.prevPayrollOpen) + ' لسه ما اترحّلتش. <a href="#/c/' + r.cid + '/payroll">افتح شيت المرتبات</a></div>' : '') +
    sec('⚠ مدفوع مقدمًا محتاج تسوية', F.unsched.length, unT, 'مبالغ دخلت حساب مدفوع مقدمًا (غالبًا بقيد يدوي) ومفيش لها أقساط تحمّلها على المصروف. دوس "سجّل التحميل" وهيفتحلك القيد جاهز، تختار بند المصروف والفرع والتاريخ.') +
    sec('المدفوع مقدمًا الموزّع على شهور', F.pre.length, preT, 'دفعات اتسجّلت كـ"مقدم" وليها أقساط لسه جاية — بتتحمّل لوحدها في مواعيدها.') +
    sec('المستحقات اللي لسه ما اتدفعتش', F.acc.length, acT, 'مصروفات اتسجّلت مستحقة. الأقدم بيتسدد الأول. الأحمر فات عليه أكتر من 30 يوم.') +
    sec('مرتبات مترحّلة ولسه ما اتصرفتش', F.sal.length, emT(F.sal, 'الإجمالي')) +
    sec('سلف الموظفين', F.adv.length, emT(F.adv, 'الإجمالي')));
}
AFTER.follow = (r) => {
  bindEntryTable(r.cid); const b = book(r.cid);
  $$('[data-fuamort]').forEach((x) => x.onclick = () => { const v = r2(+x.dataset.v); JR = { cid: r.cid, date: lastDay(ym(today())), memo: 'تحميل ' + (acc(b, x.dataset.fuamort) || {}).name, open: false, lines: [{ a: '', b: '', dr: String(Math.abs(v)), cr: '' }, { a: x.dataset.fuamort, b: '', dr: '', cr: String(Math.abs(v)) }] }; go('#/c/' + r.cid + '/journal'); setTimeout(() => toast('اختار بند المصروف والفرع وعدّل التاريخ والمبلغ لو محتاج'), 400); });
  $$('[data-fupay]').forEach((x) => x.onclick = () => { const ws = wallets(b); TRF = { cid: r.cid, mode: 'trf', date: today(), from: (ws[0] || {}).id || '', to: x.dataset.fupay, amount: String(r2(+x.dataset.v)), br: x.dataset.br || '', memo: x.dataset.m }; go('#/c/' + r.cid + '/transfer'); setTimeout(() => toast('اختار الحساب اللي اتدفع منه وراجع المبلغ'), 400); });
};
NAV.splice(NAV.findIndex((x) => x[0] === 'statement') + 1, 0, ['follow', 'list', 'متابعة المقدم والمستحق']);
// dashboard notice
vDash = hook('vDash', vDash, function (next, r) {
  const h = next(r); try {
    const b = book(r.cid); const F = fuData(b); const nd = (b.jdrafts || []).length; const old = F.acc.filter((x) => x.age > 30).length;
    const msgs = []; if (F.unsched.length) msgs.push('<b>' + F.unsched.length + '</b> مدفوع مقدمًا محتاج تسوية'); if (old) msgs.push('<b>' + old + '</b> مستحقات فاتت 30 يوم'); if (F.prevPayrollOpen) msgs.push('مرتبات ' + ymLabel(F.prevPayrollOpen) + ' لسه ما اترحّلتش');
    const end = +today().slice(8, 10) >= 25; let note = '';
    if (msgs.length) note += '<a class="note w" href="#/c/' + r.cid + '/follow" style="display:block;text-decoration:none">' + (end ? '⏰ آخر الشهر — ' : '') + msgs.join(' · ') + ' — اضغط للمتابعة</a>';
    if (nd) note += '<a class="note" href="#/c/' + r.cid + '/drafts" style="display:block;text-decoration:none">عندك <b>' + nd + '</b> قيد في المسودات لسه ما اترحّلتش — اضغط لمراجعتها</a>';
    if (!note) return h; const i = h.indexOf('<div class="grid g-kpi">'); return i < 0 ? h : h.slice(0, i) + note + h.slice(i);
  } catch (e) { return h; }
});
render = hook('render', render, function (next) { const o = next.apply(this, [].slice.call(arguments, 1)); try { navDraftsFix(); } catch (e) { logErr(e, 'part19:288'); } return o; });

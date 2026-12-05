// ---------- pivot report
function vReports(r) {
  const c = company(r.cid), b = book(r.cid);
  const last = ym(today());
  if (!UI.rep || UI.rep.cid !== r.cid) UI.rep = { cid: r.cid, meas: 'exp', rows: 'month', cols: 'branch', from: addMonths(last, -5), to: last, cat: '' };
  const P = UI.rep; const PR = perRange(); P.from = ym(PR.from); P.to = ym(PR.to);
  const months = monthRange(P.from, P.to);
  const lines = iterLines(b, { from: PR.from, to: PR.to });
  const cell = {}; const rowKeys = new Set(), colKeys = new Set();
  const rowLabel = {}, colLabel = {};
  const keyOf = (dim, e, l, a, ch) => {
    if (dim === 'channel') return [ch || '_', ch && ch !== '_' ? chName(b, ch) : 'بدون قناة'];
    if (dim === 'month') { const k = ym(e.date); return [k, ymLabel(k)]; }
    if (dim === 'branch') return [l.b || '_', l.b ? branchName(b, l.b) : 'بدون فرع'];
    if (dim === 'acc') return [a.id, a.name];
    if (dim === 'cat') return [a.cat || a.type, a.cat ? CATS[a.cat] : TYPES[a.type]];
    if (dim === 'tag') return [l.tag || '_', l.tag || 'بدون صنف'];
    return ['all', 'الإجمالي'];
  };
  const contrib = (e, l, a) => {
    let v = 0;
    if (P.meas === 'exp') { if (a.type !== 'expense') return []; if (P.cat && a.cat !== P.cat) return []; v = l.dr - l.cr; }
    else if (P.meas === 'rev') { if (a.type !== 'revenue') return []; v = l.cr - l.dr; }
    else { if (a.type === 'revenue') v = l.cr - l.dr; else if (a.type === 'expense') v = -(l.dr - l.cr); else return []; }
    if (P.rows === 'tag' && P.meas !== 'exp') return [];
    const parts = P.rows === 'channel' || P.cols === 'channel' ? lineParts(b, e, l, a) : [{ ch: null, f: 1 }];
    return parts.map((pt) => [keyOf(P.rows, e, l, a, pt.ch), keyOf(P.cols, e, l, a, pt.ch), v * pt.f]);
  };
  lines.forEach(({ e, l }) => {
    const a = acc(b, l.a); if (!a) return;
    contrib(e, l, a).forEach(([[rk, rl], [ck, cl], v]) => {
      rowKeys.add(rk); colKeys.add(ck); rowLabel[rk] = rl; colLabel[ck] = cl;
      cell[rk + '|' + ck] = (cell[rk + '|' + ck] || 0) + v;
    });
  });
  const pdd = (rW, cW, xv) => dd({ t: (rW ? rowLabel[rW] : 'الإجمالي') + (cW && P.cols !== 'none' ? ' · ' + colLabel[cW] : ''), sub: { exp: 'المصروفات', rev: 'المبيعات', net: 'الصافي' }[P.meas], from: PR.from, to: PR.to, x: xv, acc: P.rows === 'acc' && rW ? rW : null,
    f: (e, l, a) => contrib(e, l, a).reduce((t, [[rk], [ck], v]) => t + ((!rW || rk === rW) && (!cW || ck === cW) && rowKeys.has(rk) && colKeys.has(ck) ? v : 0), 0) });
  let rk = Array.from(rowKeys), ck = Array.from(colKeys);
  if (P.rows === 'month') rk = months.filter((m) => rowKeys.has(m));
  if (P.cols === 'month') ck = months.filter((m) => colKeys.has(m));
  const bOrd = allBranches(b).map((x) => x.id).concat(['_']), cOrd = b.channels.map((x) => x.id).concat(['_']);
  if (P.cols === 'branch') ck.sort((x, y) => bOrd.indexOf(x) - bOrd.indexOf(y));
  if (P.cols === 'channel') ck.sort((x, y) => cOrd.indexOf(x) - cOrd.indexOf(y));
  const rowTot = (k) => ck.reduce((t, c2) => t + (cell[k + '|' + c2] || 0), 0);
  if (P.rows === 'branch') rk.sort((x, y) => bOrd.indexOf(x) - bOrd.indexOf(y));
  else if (P.rows === 'channel') rk.sort((x, y) => cOrd.indexOf(x) - cOrd.indexOf(y));
  else if (P.rows !== 'month') rk.sort((x, y) => rowTot(y) - rowTot(x));
  const colTot = (k) => rk.reduce((t, r3) => t + (cell[r3 + '|' + k] || 0), 0);
  const grand = rk.reduce((t, k) => t + rowTot(k), 0);
  const sel = (id, opts, v) => '<select class="in" id="' + id + '" style="width:auto">' + opts.map(([k, l]) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>';
  const mo = monthRange(firstMonth(b) < addMonths(last, -11) ? firstMonth(b) : addMonths(last, -11), last).map((k) => [k, ymLabel(k)]);
  const title = { exp: 'المصروفات', rev: 'المبيعات (بدون ضريبة)', net: 'الصافي' }[P.meas] + ' حسب ' + { month: 'الشهر', acc: 'البند', cat: 'التصنيف', tag: 'صنف البقالة', branch: 'الفرع', channel: 'القناة' }[P.rows] + (P.cols !== 'none' ? ' و' + { branch: 'الفرع', month: 'الشهر', channel: 'القناة' }[P.cols] : '');
  UI._repExport = () => [[{ month: 'الشهر', acc: 'البند', cat: 'التصنيف', tag: 'الصنف', branch: 'الفرع', channel: 'القناة' }[P.rows]].concat(ck.map((k) => colLabel[k]), ['الإجمالي'])].concat(rk.map((k) => [rowLabel[k]].concat(ck.map((c2) => r2(cell[k + '|' + c2] || 0)), [r2(rowTot(k))])), [['الإجمالي'].concat(ck.map((k) => r2(colTot(k))), [r2(grand)])]);
  return layout(r, 'تقرير',
    '<div class="head"><div><div class="sub">' + esc(c.name) + ' · التقارير</div><h1>صمّم التقرير بالشكل الذي تريده</h1></div><div class="row noprint"><button class="btn" id="pCsv">' + ic('dl', 16) + 'Excel</button><button class="btn a" onclick="window.print()">' + ic('print', 16) + 'PDF / طباعة</button></div></div>' +
    '<div class="card row noprint" style="gap:12px">' +
    '<label class="f">القيمة' + sel('pM', [['exp', 'المصروفات'], ['rev', 'المبيعات'], ['net', 'الصافي']], P.meas) + '</label>' +
    '<label class="f">الصفوف' + sel('pR', [['month', 'الشهر'], ['acc', 'البند'], ['cat', 'التصنيف'], ['branch', 'الفرع'], ['channel', 'القناة'], ['tag', 'صنف البقالة']], P.rows) + '</label>' +
    '<label class="f">الأعمدة' + sel('pC', [['branch', 'الفرع'], ['month', 'الشهر'], ['channel', 'القناة'], ['none', 'بدون']], P.cols) + '</label>' +
    
    (P.meas === 'exp' ? '<label class="f">التصنيف' + sel('pK', [['', 'الكل'], ['COGS', CATS.COGS], ['OP', CATS.OP], ['GEN', CATS.GEN]], P.cat) + '</label>' : '') + '</div>' +
    (P.rows === P.cols ? '<div class="note w">الصفوف والأعمدة على نفس الاختيار — غيّر أحدهما.</div>' : '') +
    (P.rows === 'channel' || P.cols === 'channel' ? '<div class="note">القناة تخص المبيعات وعمولاتها فقط؛ باقي المصروفات تظهر تحت "بدون قناة".</div>' : '') +
    periodBar() + '<div class="card"><div style="border-bottom:2px solid var(--dark);padding-bottom:12px;margin-bottom:12px"><div class="sub">' + esc(c.name) + ' · ' + perLabel() + ' · ' + esc(c.currency) + '</div><h2 style="font-size:21px">' + title + '</h2></div>' +
    (rk.length ? '<div class="tw"><table><thead><tr><th></th>' + ck.map((k) => '<th class="l">' + esc(colLabel[k]) + '</th>').join('') + (P.cols !== 'none' ? '<th class="l" style="color:var(--ink)">الإجمالي</th>' : '') + '</tr></thead><tbody>' +
      rk.map((k) => '<tr><td style="font-weight:600"' + pdd(k, null, rowTot(k)) + '>' + esc(rowLabel[k]) + '</td>' + ck.map((c2) => '<td class="l num"' + (Math.abs(cell[k + '|' + c2] || 0) >= 0.005 ? pdd(k, c2, cell[k + '|' + c2] || 0) : '') + '>' + f0(cell[k + '|' + c2] || 0) + '</td>').join('') + (P.cols !== 'none' ? '<td class="l num" style="font-weight:700"' + pdd(k, null, rowTot(k)) + '>' + f0(rowTot(k)) + '</td>' : '') + '</tr>').join('') +
      '<tr class="tot"><td' + pdd(null, null, grand) + '>الإجمالي</td>' + ck.map((k) => '<td class="l num"' + pdd(null, k, colTot(k)) + '>' + f0(colTot(k)) + '</td>').join('') + (P.cols !== 'none' ? '<td class="l num" style="color:var(--acc)"' + pdd(null, null, grand) + '>' + f0(grand) + '</td>' : '') + '</tr></tbody></table></div>' : '<div class="empty">لا توجد أرقام في هذه الفترة</div>') + '</div>' + savedRepsStrip(r.cid, true));
}
AFTER.reports = (r) => {
  const P = UI.rep; const m = { pM: 'meas', pR: 'rows', pC: 'cols', pF: 'from', pT: 'to', pK: 'cat' };
  Object.keys(m).forEach((id) => { const el = $('#' + id); if (el) el.onchange = () => { P[m[id]] = el.value; if (P.from > P.to) [P.from, P.to] = [P.to, P.from]; if (P.rows === 'tag') P.meas = 'exp'; render(); }; });
  $('#pCsv').onclick = () => { const rows = UI._repExport(); saveBytes(company(r.cid).name + ' - تقرير.xlsx', buildXlsx([{ name: 'التقرير', rows, widths: [26].concat(rows[0].slice(1).map(() => 15)) }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); };
  bindSavedReps(r.cid);
};

// ---------- trend
function vTrend(r) {
  const c = company(r.cid), b = book(r.cid); const last = ym(today());
  if (!UI.trend || UI.trend.cid !== r.cid) UI.trend = { cid: r.cid, item: 'rev', from: addMonths(last, -5), to: last, off: {} };
  const T = UI.trend; const months = monthRange(T.from, T.to);
  const brs = allBranches(b); const act = brs.filter((x) => !T.off[x.id]);
  const data = {}; brs.forEach((x) => data[x.id] = months.map(() => 0));
  const mi = Object.fromEntries(months.map((m, i) => [m, i]));
  iterLines(b, { from: T.from + '-01', to: T.to + '-31' }).forEach(({ e, l }) => {
    const a = acc(b, l.a); if (!a || !l.b || !data[l.b]) return; const i = mi[ym(e.date)]; if (i === undefined) return;
    if (T.item === 'rev') { if (a.type === 'revenue') data[l.b][i] += l.cr - l.dr; }
    else if (T.item.startsWith('tag:')) { if (a.type === 'expense' && l.tag === T.item.slice(4)) data[l.b][i] += l.dr - l.cr; }
    else if (l.a === T.item) data[l.b][i] += l.dr - l.cr;
  });
  const tot = months.map((_, i) => act.reduce((t, x) => t + data[x.id][i], 0));
  const actS = new Set(act.map((x) => x.id));
  const TF = (e, l, a) => { if (!l.b || !actS.has(l.b)) return 0; if (T.item === 'rev') return a.type === 'revenue' ? l.cr - l.dr : 0; if (T.item.startsWith('tag:')) return a.type === 'expense' && l.tag === T.item.slice(4) ? l.dr - l.cr : 0; return l.a === T.item ? l.dr - l.cr : 0; };
  const tdd = (m, br, xv) => dd({ t: (T.item === 'rev' ? 'المبيعات' : T.item.startsWith('tag:') ? T.item.slice(4) : (acc(b, T.item) || {}).name || '') + (br ? ' · ' + branchName(b, br) : '') + (m ? ' · ' + ymLabel(m) : ''), from: (m || T.from) + '-01', to: m ? lastDay(m) : lastDay(T.to), x: xv, acc: T.item !== 'rev' && !T.item.startsWith('tag:') ? T.item : null, f: (e, l, a) => (!br || l.b === br) ? TF(e, l, a) : 0 });
  const sum = tot.reduce((a, v) => a + v, 0);
  const hi = tot.indexOf(Math.max(...tot));
  const itemName = T.item === 'rev' ? 'المبيعات' : T.item.startsWith('tag:') ? T.item.slice(4) : (acc(b, T.item) || {}).name || '';
  const series = act.map((x) => { const i = brs.indexOf(x); return { n: x.name, v: data[x.id], c: SERIES_COLORS[i % 6][0], dash: SERIES_COLORS[i % 6][1] }; });
  const opts = '<option value="rev"' + (T.item === 'rev' ? ' selected' : '') + '>المبيعات</option><optgroup label="بنود المصروفات">' + expAccs(b).map((a) => '<option value="' + a.id + '"' + (a.id === T.item ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</optgroup>' + (b.tags.length ? '<optgroup label="أصناف البقالة">' + b.tags.map((t) => '<option value="tag:' + esc(t) + '"' + ('tag:' + t === T.item ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</optgroup>' : '');
  const mo = monthRange(firstMonth(b) < addMonths(last, -11) ? firstMonth(b) : addMonths(last, -11), last);
  const msel = (id, v) => '<select class="in" id="' + id + '" style="width:auto">' + mo.map((k) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + ymLabel(k) + '</option>').join('') + '</select>';
  UI._trExport = () => [['الشهر'].concat(act.map((x) => x.name), ['الإجمالي', 'التغيير %'])].concat(months.map((m, i) => [ymLabel(m)].concat(act.map((x) => r2(data[x.id][i])), [r2(tot[i]), i && tot[i - 1] ? r2((tot[i] - tot[i - 1]) / tot[i - 1] * 100) : ''])));
  const chg = (i) => { if (!i || !tot[i - 1]) return '<span class="sub">—</span>'; const p = (tot[i] - tot[i - 1]) / tot[i - 1] * 100; const up = p > 0; const bad = T.item === 'rev' ? !up : up; return '<span class="num ' + (bad ? 'up' : 'down') + '" style="font-weight:600">' + (up ? '▲ ' : '▼ ') + Math.abs(p).toFixed(0) + '%</span>'; };
  return layout(r, 'مقارنة',
    '<div class="head"><div><div class="sub">' + esc(c.name) + ' · مقارنة</div><h1>' + esc(itemName) + ' شهر بشهر</h1></div><div class="row noprint"><button class="btn" id="trCsv">' + ic('dl', 16) + 'Excel</button><button class="btn a" onclick="window.print()">' + ic('print', 16) + 'PDF</button></div></div>' +
    '<div class="card grid noprint" style="gap:12px"><div class="row"><label class="f sp" style="min-width:220px">البند أو الصنف<select class="in" id="trI">' + opts + '</select></label><label class="f">من' + msel('trF', T.from) + '</label><label class="f">إلى' + msel('trT', T.to) + '</label></div>' +
    (brs.length > 1 ? '<div class="chips">' + brs.map((x, i) => '<button class="chip' + (!T.off[x.id] ? ' on' : '') + '" data-tb="' + x.id + '"><i style="width:10px;height:10px;border-radius:3px;background:' + SERIES_COLORS[i % 6][0] + ';display:inline-block"></i>' + esc(x.name) + '</button>').join('') + '</div>' : '') + '</div>' +
    '<div class="grid g-kpi"><div class="card kpi ddk"' + tdd(null, null, sum) + '><span class="sub">إجمالي الفترة</span><span class="v num">' + f0(sum) + '</span></div><div class="card kpi"><span class="sub">متوسط الشهر</span><span class="v num">' + f0(sum / months.length) + '</span></div><div class="card kpi"><span class="sub">أعلى شهر</span><span class="v" style="font-size:20px">' + (sum ? ymLabel(months[hi]) + ' · <span class="num">' + f0(tot[hi]) + '</span>' : '—') + '</span></div><div class="card kpi"><span class="sub">آخر شهر مقارنة بالسابق</span><span class="v">' + chg(months.length - 1) + '</span></div></div>' +
    '<div class="card">' + (sum ? lineChart(months, series) : '<div class="empty">لا توجد أرقام لهذا البند في هذه الفترة</div>') + '</div>' +
    '<div class="card"><div class="tw"><table><thead><tr><th>الشهر</th>' + act.map((x) => '<th class="l">' + esc(x.name) + '</th>').join('') + '<th class="l" style="color:var(--ink)">الإجمالي</th><th class="l">التغيير</th></tr></thead><tbody>' + months.map((m, i) => '<tr><td style="font-weight:600"' + tdd(m, null, tot[i]) + '>' + ymLabel(m) + '</td>' + act.map((x) => '<td class="l num"' + (Math.abs(data[x.id][i]) >= 0.005 ? tdd(m, x.id, data[x.id][i]) : '') + '>' + f0(data[x.id][i]) + '</td>').join('') + '<td class="l num" style="font-weight:700"' + tdd(m, null, tot[i]) + '>' + f0(tot[i]) + '</td><td class="l">' + chg(i) + '</td></tr>').join('') + '</tbody></table></div></div>');
}
AFTER.trend = (r) => {
  const T = UI.trend;
  $('#trI').onchange = (e) => { T.item = e.target.value; render(); };
  $('#trF').onchange = (e) => { T.from = e.target.value; if (T.from > T.to) T.to = T.from; render(); };
  $('#trT').onchange = (e) => { T.to = e.target.value; if (T.from > T.to) T.from = T.to; render(); };
  $$('[data-tb]').forEach((el) => el.onclick = () => { T.off[el.dataset.tb] = !T.off[el.dataset.tb]; render(); });
  $('#trCsv').onclick = () => downloadCSV(company(r.cid).name + ' - مقارنة.csv', UI._trExport());
};

// ---------- P&L + balance sheet
function vPL(r) {
  const c = company(r.cid), b = book(r.cid); const last = ym(today());
  if (!UI.pl || UI.pl.cid !== r.cid) UI.pl = { cid: r.cid, from: last, to: last };
  const P = UI.pl; const PR = perRange(); const from = PR.from, to = PR.to; P.from = ym(from); P.to = ym(to);
  const cols = allBranches(b).map((x) => ({ id: x.id, n: x.name })).concat([{ id: '_', n: 'بدون فرع' }]);
  const z = () => Object.fromEntries(cols.map((x) => [x.id, 0]));
  const R = { sales: z(), cogs: z(), op: z(), gen: z(), cd: z() };
  const AT = {}; const secOf = (a) => a.type === 'revenue' ? 'sales' : a.sys === 'cashdiff' ? 'cd' : a.cat === 'COGS' ? 'cogs' : a.cat === 'GEN' ? 'gen' : 'op';
  iterLines(b, { from, to }).forEach(({ l }) => { const a = acc(b, l.a); if (!a || (a.type !== 'revenue' && a.type !== 'expense')) return; const k = l.b && R.sales[l.b] !== undefined ? l.b : '_'; const v = a.type === 'revenue' ? l.cr - l.dr : l.dr - l.cr; R[secOf(a)][k] += v; const t = AT[a.id] || (AT[a.id] = z()); t[k] += v; });
  const used = cols.filter((x) => x.id !== '_' || ['sales', 'cogs', 'op', 'gen', 'cd'].some((k) => Math.abs(R[k]['_']) > 0.004));
  const LV = (a) => a.type === 'revenue' ? 1 : a.type === 'expense' ? -1 : 0;
  const ddC = (nm, F, k, xv, accId) => dd({ t: nm + (k === '*' ? '' : ' · ' + (k === '_' ? 'بدون فرع' : branchName(b, k))), from, to, x: xv, acc: accId || null, f: (e, l, a) => ddBr(k)(e, l) ? F(e, l, a) : 0 });
  const row = (lab, f, strong, F) => '<tr class="' + (strong === 'gp' ? 'plgp' : strong ? 'tot' : '') + '"><td' + (F ? ddC(lab, F, '*', used.reduce((t, x) => t + f(x.id), 0)) : '') + '>' + lab + '</td>' + used.map((x) => '<td class="l num"' + (F ? ddC(lab, F, x.id, f(x.id)) : '') + '>' + f0(f(x.id)) + '</td>').join('') + '<td class="l num" style="font-weight:700"' + (F ? ddC(lab, F, '*', used.reduce((t, x) => t + f(x.id), 0)) : '') + '>' + f0(used.reduce((t, x) => t + f(x.id), 0)) + '</td></tr>';
  // expandable detail: section → account group (level 3) → account; a click on an account opens its statement for the same period
  UI.plx = UI.plx || {};
  const arrow = (k) => '<span class="plar">' + (UI.plx[k] ? '▾' : '▸') + '</span>';
  const vrow = (lab, f, cls, key, pad, href, F, accId, anim) => '<tr class="' + (cls || '') + (anim ? ' rin' : '') + '"' + (key ? ' data-plx="' + key + '" style="cursor:pointer"' : '') + '><td style="padding-right:' + (12 + (pad || 0) * 22) + 'px">' + (key ? arrow(key) : '') + (href ? '<a href="' + href + '" class="placc">' + lab + '</a>' : lab) + '</td>' + used.map((x) => '<td class="l num"' + ddC(lab.replace(/<[^>]+>/g, ''), F, x.id, f(x.id), accId) + '>' + f0(f(x.id)) + '</td>').join('') + '<td class="l num" style="font-weight:700"' + ddC(lab.replace(/<[^>]+>/g, ''), F, '*', used.reduce((t, x) => t + f(x.id), 0), accId) + '>' + f0(used.reduce((t, x) => t + f(x.id), 0)) + '</td></tr>';
  const FS = (ids, sg) => { const S2 = new Set(ids); return (e, l, a) => S2.has(l.a) ? sg * (a.type === 'revenue' ? l.cr - l.dr : l.dr - l.cr) : 0; };
  const FSec = (sec, sg) => (e, l, a) => (a.type === 'revenue' || a.type === 'expense') && secOf(a) === sec ? sg * (a.type === 'revenue' ? l.cr - l.dr : l.dr - l.cr) : 0;
  const JUST = UI.plJust; UI.plJust = null;
  const detail = (sec, sg) => {
    if (!UI.plx['s:' + sec]) return '';
    const ids = Object.keys(AT).filter((id) => secOf(acc(b, id)) === sec && used.some((x) => Math.abs(AT[id][x.id]) > 0.004));
    const byG = {}; ids.forEach((id) => { const a = acc(b, id); const g = acc(b, a.parent); const gk = g ? g.id : '_'; (byG[gk] = byG[gk] || []).push(a); });
    const gs = Object.keys(byG).sort((x, y) => String((acc(b, x) || {}).code || '').localeCompare(String((acc(b, y) || {}).code || '')));
    const leaf = (a, pad, an) => vrow(esc(a.name), (k) => sg * AT[a.id][k], 'pld', null, pad, '#/c/' + r.cid + '/wallet/' + a.id, FS([a.id], sg), a.id, an);
    const an1 = JUST === 's:' + sec;
    if (gs.length === 1) return byG[gs[0]].sort((x, y) => String(x.code).localeCompare(String(y.code))).map((a) => leaf(a, 1, an1)).join('');
    return gs.map((gk) => { const g = acc(b, gk); const its = byG[gk].sort((x, y) => String(x.code).localeCompare(String(y.code))); const key = 'g:' + gk;
      return vrow(esc(g ? g.name : 'أخرى'), (k) => sg * its.reduce((t, a) => t + AT[a.id][k], 0), 'plg', key, 1, null, FS(its.map((a) => a.id), sg), null, an1) + (UI.plx[key] ? its.map((a) => leaf(a, 2, JUST === key || an1)).join('') : ''); }).join('');
  };
  const sec = (lab, key, sg) => vrow(lab, (k) => sg * R[key][k], 'pls', 's:' + key, 0, null, FSec(key, sg)) + detail(key, sg);
  const plAllKeys = () => { const ks = ['s:sales', 's:cogs', 's:op', 's:gen', 's:cd']; Object.keys(AT).forEach((id) => { const a = acc(b, id); if (a && a.parent) ks.push('g:' + a.parent); }); return ks; };
  UI.plAll = plAllKeys;
  // balance sheet as at P.to end (tree, level selectable)
  const asAt = to; const T = totalsByAcc(b, asAt); UI.bsLvl = UI.bsLvl || 3;
  const sgn = (a, v) => (a.type === 'asset' || a.type === 'expense') ? v.d - v.c : v.c - v.d;
  const root = (t) => b.accounts.find((a) => a.level === 1 && a.type === t);
  const valOf = (t) => { const R = root(t); return R ? sgn(R, T[R.id] || { d: 0, c: 0 }) : 0; };
  const profit = valOf('revenue') - valOf('expense');
  const sA = valOf('asset'), sL = valOf('liability'), sE = valOf('equity') + profit;
  const bsList = (type) => { const R = root(type); if (!R) return ''; const out = []; const walk = (x) => { const v = T[x.id] || { d: 0, c: 0 }; const val = sgn(x, v); if (Math.abs(val) < 0.005 && !(v.d || v.c)) return; if (x.level > 1 && x.level <= UI.bsLvl) out.push('<div class="it ddi"' + dd({ t: x.name, sub: 'الرصيد في ' + asAt, to: asAt, x: val, acc: x.group ? null : x.id, f: ddAccs(ddLeaves(b, x.id), (x.type === 'asset' || x.type === 'expense') ? 1 : -1) }) + ' style="padding-right:' + ((x.level - 2) * 16) + 'px;' + (x.group ? 'font-weight:600' : '') + '"><span>' + esc(x.name) + '</span><span class="num">' + f2(val) + '</span></div>'); if (x.group && x.level < UI.bsLvl) kids(b, x.id).forEach(walk); }; walk(R); return out.join(''); };
  const mo = monthRange(firstMonth(b) < addMonths(last, -11) ? firstMonth(b) : addMonths(last, -11), last);
  const msel = (id, v) => '<select class="in" id="' + id + '" style="width:auto">' + mo.map((k) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + ymLabel(k) + '</option>').join('') + '</select>';
  return layout(r, 'قائمة الدخل',
    '<div class="head"><div><div class="sub">' + esc(c.name) + '</div><h1>قائمة الدخل والميزانية</h1></div><div class="row noprint"><button class="btn a" onclick="window.print()">' + ic('print', 16) + 'PDF</button></div></div>' + periodBar() +
    '<div class="card"><div class="row" style="margin-bottom:10px;flex-wrap:wrap"><h2 class="sp">قائمة الدخل حسب الفرع · ' + perLabel() + '</h2><div class="row noprint" style="gap:8px"><button class="btn sm" id="plOpen">فتح الكل</button><button class="btn sm" id="plClose">قفل الكل</button></div></div><div class="sub noprint" style="margin:-4px 0 10px">اضغط على أي بند ▸ لعرض تفاصيله، واضغط على اسم الحساب لفتح كشف حسابه.</div><div class="tw plt"><table><thead><tr><th></th>' + used.map((x) => '<th class="l">' + esc(x.n) + '</th>').join('') + '<th class="l" style="color:var(--ink)">الإجمالي</th></tr></thead><tbody>' +
    sec('المبيعات (بدون ضريبة)', 'sales', 1) + sec('مشتريات خامات (تكلفة مبيعات مبدئية)', 'cogs', -1) + row('مجمل الربح (مبدئي)', (k) => R.sales[k] - R.cogs[k], 'gp', (e, l, a) => FSec('sales', 1)(e, l, a) + FSec('cogs', -1)(e, l, a)) + sec('مصروفات تشغيل', 'op', -1) + sec('مصروفات عمومية', 'gen', -1) + (used.some((x) => Math.abs(R.cd[x.id]) > 0.004) ? sec('عجز وزيادة الخزينة', 'cd', -1) : '') + row('صافي الربح', (k) => R.sales[k] - R.cogs[k] - R.op[k] - R.gen[k] - R.cd[k], true, (e, l, a) => a.type === 'revenue' ? l.cr - l.dr : a.type === 'expense' ? -(l.dr - l.cr) : 0) +
    '</tbody></table></div><p class="sub" style="margin:10px 0 0">تظهر مصروفات "الرئيسي" في عمود مستقل ولا تُوزَّع على الفروع، والإجمالي يشملها. تكلفة المبيعات حاليًا = المشتريات المسجلة في الفترة، لأنه لا يوجد جرد للمخزون بعد.</p></div>' +
    '<div class="row noprint"><h2 class="sp">الميزانية في ' + to + '</h2><div class="chips">' + [2, 3, 4].map((n) => '<button class="chip' + (n === UI.bsLvl ? ' on' : '') + '" data-bsl="' + n + '">حتى مستوى ' + n + '</button>').join('') + '</div></div>' +
    '<div class="grid g-2"><div class="card"><h2>الأصول</h2><div class="list">' + bsList('asset') + '<div class="it" style="font-weight:700"><span>إجمالي الأصول</span><span class="num">' + f2(sA) + '</span></div></div></div>' +
    '<div class="card"><h2>الخصوم وحقوق الملكية</h2><div class="list">' + bsList('liability') + '<div class="it" style="font-weight:700"><span>إجمالي الخصوم</span><span class="num">' + f2(sL) + '</span></div>' + bsList('equity') + '<div class="it"><span>صافي الربح المتراكم</span><span class="num">' + f2(profit) + '</span></div><div class="it" style="font-weight:700"><span>الخصوم + حقوق الملكية</span><span class="num">' + f2(sL + sE) + '</span></div></div>' + (Math.abs(sA - sL - sE) < 0.01 ? '<div class="tag a" style="margin-top:8px">✓ الميزانية متوازنة</div>' : '<div class="note r" style="margin-top:8px">الميزانية غير متوازنة بفرق ' + f2(sA - sL - sE) + ' — افتح صفحة البيانات وأجرِ الفحص.</div>') + '</div></div>');
}
AFTER.pl = () => {
  $$('[data-bsl]').forEach((x) => x.onclick = () => { UI.bsLvl = +x.dataset.bsl; render(); });
  $$('[data-plx]').forEach((x) => x.onclick = (ev) => { if (ev.target.closest('a')) return; const k = x.dataset.plx; UI.plx[k] = !UI.plx[k]; UI.plJust = UI.plx[k] ? k : null; render(); });
  const o = $('#plOpen'), c = $('#plClose');
  if (o) o.onclick = () => { (UI.plAll ? UI.plAll() : []).forEach((k) => { UI.plx[k] = true; }); render(); };
  if (c) c.onclick = () => { UI.plx = {}; render(); };
};

// ---------- trial balance (tree)
function treeRows(b, t, maxLvl, rowFn) {
  const out = [];
  const walk = (x) => { const v = t[x.id] || { d: 0, c: 0 }; if (!x.group && !v.d && !v.c) return; if (x.group && !v.d && !v.c && x.level > 1) return; if (x.level <= maxLvl) out.push(rowFn(x, v)); if (x.group && x.level < maxLvl) kids(b, x.id).forEach(walk); };
  b.accounts.filter((a) => a.level === 1).sort((x, y) => x.code.localeCompare(y.code)).forEach(walk);
  return out.join('');
}
const LVL_NAMES = ['', 'المجموعات الرئيسية', 'المجموعات الفرعية', 'الحسابات العامة', 'كل الحسابات'];
function lvlChips(cur) { return '<div class="chips noprint">' + [1, 2, 3, 4].map((n) => '<button class="chip' + (n === cur ? ' on' : '') + '" data-lvl="' + n + '">' + n + ' · ' + LVL_NAMES[n] + '</button>').join('') + '</div>'; }
function vTB(r) {
  const c = company(r.cid), b = book(r.cid);
  if (UI.tbCid !== r.cid) { UI.tbCid = r.cid; UI.tbLvl = UI.tbLvl || 4; }
  const PR = perRange(); const dayBefore = (d) => { const x = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) - 1); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
  const O = totalsByAcc(b, dayBefore(PR.from)), M = totalsByAcc(b, PR.to, PR.from);
  const T = {}; b.accounts.forEach((a) => { const o = O[a.id] || { d: 0, c: 0 }, m = M[a.id] || { d: 0, c: 0 }; T[a.id] = { d: o.d + m.d, c: o.c + m.c, o: o.d - o.c, md: m.d, mc: m.c }; });
  let MD = 0, MC = 0, CL = 0; b.accounts.filter((a) => a.level === 1).forEach((a) => { MD += T[a.id].md; MC += T[a.id].mc; CL += T[a.id].d - T[a.id].c; });
  const bf = (v) => Math.abs(v) < 0.005 ? '—' : (v > 0 ? f2(v) + ' م' : f2(-v) + ' د');
  const rows = treeRows(b, T, UI.tbLvl, (a, v) => { const st = a.group ? 'font-weight:' + (a.level === 1 ? 800 : 700) + ';background:' + (a.level === 1 ? '#EEECE6' : a.level === 2 ? '#F4F3EE' : '#FAFAF7') : ''; return '<tr' + (a.group ? dd({ t: a.name, sub: 'حركة الفترة لكل الحسابات تحته', from: PR.from, to: PR.to, x: v.md - v.mc, f: ddAccs(ddLeaves(b, a.id), 1) }) + ' class="click"' : ' class="click" data-go="#/c/' + c.id + '/wallet/' + a.id + '"') + ' style="' + st + '"><td class="num" style="color:var(--mute)">' + esc(a.code) + '</td><td style="padding-right:' + (12 + (a.level - 1) * 18) + 'px">' + esc(a.name) + '</td><td class="l num">' + bf(v.o) + '</td><td class="l num">' + f2(v.md) + '</td><td class="l num">' + f2(v.mc) + '</td><td class="l num">' + bf(v.d - v.c) + '</td></tr>'; });
  UI._tbExport = () => { const out = [['الكود', 'الحساب', 'المستوى', 'رصيد أول المدة', 'حركة مدين', 'حركة دائن', 'رصيد آخر المدة']]; const walk = (x) => { const v = T[x.id]; if (!v.d && !v.c) return; if (x.level <= UI.tbLvl) out.push([x.code, x.name, x.level, r2(v.o), r2(v.md), r2(v.mc), r2(v.d - v.c)]); if (x.group && x.level < UI.tbLvl) kids(b, x.id).forEach(walk); }; b.accounts.filter((a) => a.level === 1).sort((x, y) => x.code.localeCompare(y.code)).forEach(walk); return out; };
  return layout(r, 'ميزان المراجعة',
    '<div class="head"><div><div class="sub">' + esc(c.name) + ' · ' + perLabel() + '</div><h1>ميزان المراجعة</h1></div><div class="row noprint"><button class="btn" id="tbCsv">' + ic('dl', 16) + 'Excel</button><button class="btn a" onclick="window.print()">' + ic('print', 16) + 'PDF</button></div></div>' + periodBar() + lvlChips(UI.tbLvl) +
    '<div class="card"><div class="tw"><table><thead><tr><th>الكود</th><th>الحساب</th><th class="l">رصيد أول المدة</th><th class="l">حركة مدين</th><th class="l">حركة دائن</th><th class="l">رصيد آخر المدة</th></tr></thead><tbody>' + (rows || '<tr><td colspan="6"><div class="empty">لا توجد حركات</div></td></tr>') + '<tr class="tot"><td colspan="3">الإجمالي</td><td class="l num">' + f2(MD) + '</td><td class="l num">' + f2(MC) + '</td><td class="l">' + (Math.abs(MD - MC) < 0.01 && Math.abs(CL) < 0.01 ? '<span class="tag a">✓ متوازن</span>' : '<span class="tag r">غير متوازن</span>') + '</td></tr></tbody></table></div><p class="sub" style="margin:10px 0 0">م = مدين، د = دائن. اضغط على أي حساب تفصيلي لعرض كشف حسابه.</p></div>');
}
AFTER.tb = (r) => {
  $$('[data-go]').forEach((tr) => tr.onclick = () => go(tr.dataset.go));
  $$('[data-lvl]').forEach((x) => x.onclick = () => { UI.tbLvl = +x.dataset.lvl; render(); });
  $('#tbCsv').onclick = () => downloadCSV(company(r.cid).name + ' - ميزان المراجعة.csv', UI._tbExport());
};

// ---------- shared widgets
const KIND = { exp: ['مصروف', 'w'], rev: ['إيراد', 'a'], trf: ['تحويل / سداد', ''], jr: ['قيد يدوي', ''], open: ['رصيد افتتاحي', ''], amort: ['استهلاك مقدم', 'w'], payroll: ['ترحيل مرتبات', 'w'], salpay: ['صرف رواتب', ''] };
function accOptions(list, sel, empty) { return (empty ? '<option value="">' + empty + '</option>' : '') + list.map((a) => '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.name) + '</option>').join(''); }
function brOptions(b, sel, empty, onlySell) { return (empty !== undefined ? '<option value="">' + empty + '</option>' : '') + (onlySell ? sellBranches(b) : allBranches(b)).map((x) => '<option value="' + x.id + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(x.name) + '</option>').join(''); }
function entryDesc(b, e) {
  if (e.kind === 'exp') { const L = e.lines.find((l) => l.dr > 0 && acc(b, l.a) && acc(b, l.a).type === 'expense'); return (L ? acc(b, L.a).name : 'مصروف') + (L && L.tag ? ' · ' + L.tag : '') + (e.memo ? ' — ' + e.memo : ''); }
  if (e.kind === 'trf') { const f = e.lines.find((l) => l.cr > 0), t = e.lines.find((l) => l.dr > 0); return (f && acc(b, f.a) ? acc(b, f.a).name : '') + ' ← ' + (t && acc(b, t.a) ? acc(b, t.a).name : '') + (e.memo ? ' — ' + e.memo : ''); }
  if (e.kind === 'rev') return 'إيراد يومي' + (e.memo ? ' — ' + e.memo : '');
  if (e.kind === 'amort') { const L = e.lines.find((l) => l.dr > 0); return 'استهلاك مصروف مقدم: ' + (L && acc(b, L.a) ? acc(b, L.a).name : '') + (e.memo ? ' — ' + e.memo : ''); }
  return e.memo || KIND[e.kind][0];
}
function entryBranches(b, e) { const s = new Set(e.lines.map((l) => l.b).filter(Boolean)); return s.size ? Array.from(s).map((id) => branchName(b, id)).join('، ') : '—'; }
function entryAmount(e) { return e.lines.reduce((t, l) => t + l.dr, 0); }
function entriesTable(b, cid, list, opts) {
  if (!list.length) return '<div class="empty">لا توجد حركات بعد.</div>';
  return '<div class="tw"><table><thead><tr><th>رقم</th><th>التاريخ</th><th>النوع</th><th>البيان</th><th>الفرع</th><th class="l">المبلغ</th>' + (opts && opts.actions ? '<th></th>' : '') + '</tr></thead><tbody>' +
    list.map((e) => '<tr class="click" data-view="' + e.id + '"><td class="num" style="color:var(--mute)">' + e.no + '</td><td class="num">' + e.date + '</td><td><span class="tag ' + KIND[e.kind][1] + '">' + KIND[e.kind][0] + '</span></td><td style="white-space:normal;min-width:180px">' + esc(entryDesc(b, e)) + '</td><td>' + esc(entryBranches(b, e)) + '</td><td class="l num" style="font-weight:600">' + f2(entryAmount(e)) + '</td>' + (opts && opts.actions ? '<td class="l noprint"><button class="btn sm" data-edit="' + e.id + '">تعديل</button> <button class="btn sm r" data-del="' + e.id + '" aria-label="حذف">' + ic('trash', 15) + '</button></td>' : '') + '</tr>').join('') + '</tbody></table></div>';
}
function bindEntryTable(cid) {
  const b = book(cid);
  $$('[data-view]').forEach((tr) => tr.addEventListener('click', (ev) => { if (ev.target.closest('button')) return; showEntry(cid, tr.dataset.view); }));
  $$('[data-del]').forEach((x) => x.onclick = () => askDelete(cid, x.dataset.del));
  $$('[data-edit]').forEach((x) => x.onclick = () => editEntry(cid, x.dataset.edit));
  void b;
}
function showEntry(cid, id) {
  const b = book(cid), e = b.entries.find((x) => x.id === id); if (!e) return;
  const hasSec = e.lines.some((l) => l.sec === 'com' || l.sec === 'diff');
  const rows = (hasSec ? '<tr><td colspan="4" style="background:var(--accs);color:var(--acc2);font-weight:700">أولًا: الإيراد</td></tr>' : '') + e.lines.map((l) => (l.sec === 'com' ? '<tr><td colspan="4" style="background:var(--warns);color:#7A4A00;font-weight:700">ثانيًا: العمولات</td></tr>' : '') + (l.sec === 'diff' ? '<tr><td colspan="4" style="background:#EEECE6;font-weight:700">' + (e.lines.some((x) => x.sec === 'com') ? 'ثالثًا' : 'ثانيًا') + ': فروقات الخزينة</td></tr>' : '') + '<tr><td style="white-space:normal">' + (l.cr ? '<span class="sub">إلى </span>' : 'من ') + esc(acc(b, l.a) ? acc(b, l.a).name : '؟') + (l.tag ? ' <span class="tag">' + esc(l.tag) + '</span>' : '') + (l.n ? '<div class="sub">' + esc(l.n) + '</div>' : '') + '</td><td>' + esc(branchName(b, l.b)) + '</td><td class="l num">' + (l.dr ? f2(l.dr) : '') + '</td><td class="l num">' + (l.cr ? f2(l.cr) : '') + '</td></tr>').join('');
  modal('<div class="row"><h2 class="sp">حركة رقم ' + e.no + '</h2><button class="iconbtn" style="background:var(--line2);color:var(--ink)" data-close="1" aria-label="قفل">' + ic('x') + '</button></div><div class="sub">' + e.date + ' · ' + KIND[e.kind][0] + (e.edited ? ' · عُدِّلت' : '') + '</div>' + entryAudit(b, e) + '<div>' + esc(entryDesc(b, e)) + '</div><div class="tw"><table><thead><tr><th>الحساب</th><th>الفرع</th><th class="l">مدين</th><th class="l">دائن</th></tr></thead><tbody>' + rows + '</tbody></table></div><div class="row"><button class="btn" id="mEdit">تعديل</button><button class="btn r" id="mDel">' + ic('trash', 16) + 'حذف</button></div>', (m) => {
    $('[data-close]', m.querySelector('.box')) && ($('.box [data-close]', m).onclick = closeModal);
    $('#mEdit', m).onclick = () => { closeModal(); editEntry(cid, id); };
    $('#mDel', m).onclick = () => { closeModal(); askDelete(cid, id); };
  });
}
// what changed on an entry: automatic rounding and the versions it replaced (newest first)
function entryAudit(b, e) {
  let h = '';
  if (e.rfix) h += '<div class="sub">فرق تقريب <span class="num">' + f2(Math.abs(e.rfix)) + '</span> سُوّي تلقائيًا على آخر سطر.</div>';
  if (e.hist && e.hist.length) h += '<details class="sub"><summary style="cursor:pointer">النسخ السابقة من الحركة (' + e.hist.length + ')</summary>' + e.hist.slice().reverse().map((v) => '<div style="margin:8px 0;line-height:1.8"><b class="num">' + esc(String(v.at || '').slice(0, 16).replace('T', ' ')) + '</b> · ' + esc(v.date) + (v.memo ? ' · ' + esc(v.memo) : '') + '<br>' + v.lines.map((l) => esc((acc(b, l.a) || { name: '؟' }).name) + ': ' + (l.dr ? 'مدين ' + f2(l.dr) : 'دائن ' + f2(l.cr))).join(' — ') + '</div>').join('') + '</details>';
  return h;
}
function askDelete(cid, id) {
  const b = book(cid); let e = b.entries.find((x) => x.id === id); if (!e) return;
  if (e.link) e = b.entries.find((x) => x.id === e.link) || e;
  const links = linkedOf(b, e.id);
  const target = e;
  confirmBox('هل تريد حذف الحركة رقم ' + e.no + ' نهائيًا؟' + (links.length ? '<br>ومعها ' + links.length + ' قيد استهلاك مرتبط بها.' : '') + '<br><span class="sub">(تتوفر نسخة احتياطية يومية عند الحاجة)</span>', 'احذف', () => {
    guarded(cid, [target.date].concat(links.map((x) => x.date)), 'حذف', entryDesc(b, target), () => { deleteWithLinks(cid, target.id); toast('تم الحذف'); render(); return entryAmount(target); });
  }, true);
}
function editEntry(cid, id) {
  let e = book(cid).entries.find((x) => x.id === id); if (!e) return;
  if (e.link) e = book(cid).entries.find((x) => x.id === e.link) || e; id = e.id;
  if (e.kind === 'payroll' || e.kind === 'salpay') { if (e.payM) UI.payM = e.payM; UI.payTab = e.kind === 'salpay' ? 'pay' : 'sheet'; go('#/c/' + cid + '/payroll'); toast('عدّل من شاشة المرتبات'); return; }
  if (e.kind === 'exp' && e.meta) { EXP = Object.assign(JSON.parse(JSON.stringify(e.meta)), { editId: id, cid }); go('#/c/' + cid + '/expense'); }
  else if (e.kind === 'rev' && e.meta) { REV = Object.assign(JSON.parse(JSON.stringify(e.meta)), { editId: id, cid }); go('#/c/' + cid + '/revenue'); }
  else if (e.kind === 'trf' && e.meta) { TRF = Object.assign(JSON.parse(JSON.stringify(e.meta)), { editId: id, cid }); go('#/c/' + cid + '/' + (e.meta.mode === 'owner' ? 'collect' : 'transfer')); }
  else { JR = { cid, editId: id, date: e.date, memo: e.memo || '', open: e.kind === 'open', lines: e.lines.map((l) => ({ a: l.a, b: l.b || '', dr: l.dr || '', cr: l.cr || '', tag: l.tag || '', n: l.n, ch: l.ch, emp: l.emp, sec: l.sec })) }; go('#/c/' + cid + '/journal'); }
}

// ---------- charts
function barChart(months, a, bArr, opt) {
  const W = 640, H = 230, P = 46, max = Math.max(1, ...a, ...bArr) * 1.12, n = months.length, gw = (W - P - 10) / n, bw = Math.min(22, gw / 3);
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;direction:ltr" role="img" aria-label="' + (opt && opt.label || 'رسم بياني') + '">';
  for (let g = 0; g <= 3; g++) { const y = H - 26 - g * (H - 50) / 3; s += '<line x1="' + P + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#EEECE6"/><text x="' + (P - 6) + '" y="' + (y + 4) + '" font-size="10" fill="#5F6368" text-anchor="end">' + fK(max * g / 3) + '</text>'; }
  months.forEach((m, i) => {
    const x = P + 8 + i * gw + gw / 2; const h1 = a[i] / max * (H - 50), h2 = bArr[i] / max * (H - 50);
    const D1 = opt && opt.dd ? opt.dd(i, 0) : '', D2 = opt && opt.dd ? opt.dd(i, 1) : '';
    s += '<rect' + D1 + (D1 ? ' class="ddbar"' : '') + ' x="' + (x - bw - 1) + '" y="' + (H - 26 - h1) + '" width="' + bw + '" height="' + h1 + '" rx="3" fill="#0E6B63"><title>' + esc(ymLabel(m)) + ': ' + f0(a[i]) + '</title></rect>';
    s += '<rect' + D2 + (D2 ? ' class="ddbar"' : '') + ' x="' + (x + 1) + '" y="' + (H - 26 - h2) + '" width="' + bw + '" height="' + h2 + '" rx="3" fill="#E0A84E"><title>' + esc(ymLabel(m)) + ': ' + f0(bArr[i]) + '</title></rect>';
    s += '<text x="' + x + '" y="' + (H - 8) + '" font-size="11" fill="#5F6368" text-anchor="middle">' + ymShort(m) + '</text>';
  });
  return s + '</svg>';
}
function fK(v) { return v >= 1000 ? Math.round(v / 100) / 10 + 'k' : String(Math.round(v)); }
function lineChart(months, series) {
  const W = 680, H = 260, P = 44, all = [].concat(...series.map((s) => s.v)), max = Math.max(1, ...all) * 1.12, n = months.length;
  const X = (i) => P + 10 + (n === 1 ? (W - P - 30) / 2 : i * (W - P - 30) / (n - 1)), Y = (v) => H - 28 - v / max * (H - 50);
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;direction:ltr" role="img" aria-label="رسم بياني للتغير الشهري">';
  for (let g = 0; g <= 4; g++) { const y = H - 28 - g * (H - 50) / 4; s += '<line x1="' + P + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#EEECE6"/><text x="' + (P - 6) + '" y="' + (y + 4) + '" font-size="10" fill="#5F6368" text-anchor="end">' + fK(max * g / 4) + '</text>'; }
  series.forEach((sr) => {
    s += '<polyline fill="none" stroke="' + sr.c + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"' + (sr.dash ? ' stroke-dasharray="' + sr.dash + '"' : '') + ' points="' + sr.v.map((v, i) => X(i) + ',' + Y(v)).join(' ') + '"/>';
    sr.v.forEach((v, i) => { s += '<circle cx="' + X(i) + '" cy="' + Y(v) + '" r="4" fill="#fff" stroke="' + sr.c + '" stroke-width="2"><title>' + esc(sr.n) + ' · ' + esc(ymLabel(months[i])) + ': ' + f0(v) + '</title></circle>'; });
  });
  months.forEach((m, i) => { s += '<text x="' + X(i) + '" y="' + (H - 8) + '" font-size="11" fill="#5F6368" text-anchor="middle">' + ymShort(m) + '</text>'; });
  return s + '</svg>';
}
const SERIES_COLORS = [['#0E6B63', ''], ['#D9962F', ''], ['#5B74A8', '7 5'], ['#8A6F5A', '2 5'], ['#A1361F', '4 3'], ['#6B3FA0', '']];

// ---------- dashboard
// revenue that is not sales (earned discounts, misc income) — kept off the dashboard's sales figure
function isOtherRev(b, a) { if (!a || a.type !== 'revenue') return false; if (String(a.code || '').startsWith('42')) return true; let p = acc(b, a.parent), n = 0; while (p && n++ < 4) { if (/أخرى|متنوعة/.test(p.name)) return true; p = acc(b, p.parent); } return false; }
function vDash(r) {
  const c = company(r.cid), b = book(r.cid);
  if (UI.dashCid !== r.cid) { UI.dashCid = r.cid; UI.dashBr = 'all'; }
  const PR = perRange(); const br = UI.dashBr, m = ym(PR.to);
  const tabs = '<div class="seg" role="tablist">' + [['all', 'كل الفروع']].concat(allBranches(b).map((x) => [x.id, x.name])).map(([id, l]) => '<button role="tab" aria-selected="' + (id === br) + '" class="' + (id === br ? 'on' : '') + '" data-br="' + id + '">' + esc(l) + '</button>').join('') + '</div>';
  const months = monthRange(addMonths(m, -5), m);
  const res = pnlByMonth(b, months[0] + '-01', m + '-31');
  const flt = br === 'all' ? null : br;
  const resP = pnlByMonth(b, PR.from, PR.to); const cur = sumPnl(resP, Object.keys(resP), flt);
  const isMain = flt && !(b.branches.find((x) => x.id === flt) || {}).sells;
  const othM = {}; let othP = 0; iterLines(b, { from: months[0] + '-01', to: m + '-31' }).forEach(({ e, l }) => { const a = acc(b, l.a); if (!isOtherRev(b, a) || (flt && l.b !== flt)) return; const k = ym(e.date); othM[k] = (othM[k] || 0) + l.cr - l.dr; }); iterLines(b, { from: PR.from, to: PR.to }).forEach(({ l }) => { const a = acc(b, l.a); if (isOtherRev(b, a) && (!flt || l.b === flt)) othP += l.cr - l.dr; });
  const revA = months.map((k) => sumPnl(res, [k], flt).rev - (othM[k] || 0)), expA = months.map((k) => sumPnl(res, [k], flt).exp);
  const liq = wallets(b).reduce((t, a) => t + walletSigned(b, a), 0);
  const brObj = flt && b.branches.find((x) => x.id === flt);
  const brCash = brObj && brObj.cash && acc(b, brObj.cash) && b.branches.filter((x) => x.cash === brObj.cash).length === 1 ? accBalance(b, brObj.cash) : null;
  const negs = negCustody(b);
  // top expense items this month
  const items = {};
  iterLines(b, { from: PR.from, to: PR.to }).forEach(({ l }) => { const a = acc(b, l.a); if (a && a.type === 'expense' && (!flt || l.b === flt)) items[a.id] = (items[a.id] || 0) + l.dr - l.cr; });
  const top = Object.entries(items).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).slice(0, 7); const topMax = top.length ? top[0][1] : 1;
  const recent = b.entries.filter((e) => e.date <= today() && (!flt || e.lines.some((l) => l.b === flt))).slice().sort((x, y) => (y.date + y.ts).localeCompare(x.date + x.ts)).slice(0, 8);
  const sym = esc(c.sym || '');
  const bn = flt ? ' · ' + branchName(b, flt) : '';
  const DR = (e, l, a) => (!flt || l.b === flt) && a.type === 'revenue' ? l.cr - l.dr : 0, DE = (e, l, a) => (!flt || l.b === flt) && a.type === 'expense' ? l.dr - l.cr : 0;
  const kdd = (t, F, xv) => dd({ t: t + bn, from: PR.from, to: PR.to, x: xv, f: F });
  const liqIds = wallets(b).map((a) => a.id);
  return layout(r, 'لوحة التحكم',
    '<div class="head"><div><div class="sub">' + esc(c.name) + ' · ' + perLabel() + '</div><h1>لوحة التحكم</h1></div></div>' + periodBar() +
    (allBranches(b).length > 1 ? tabs : '') +
    (negs.length ? '<div class="note w">⚠ عُهد رصيدها سالب (أي أن الشركة مدينة لصاحب العهدة): ' + negs.map(([a, v]) => '<a href="#/c/' + c.id + '/wallet/' + a.id + '">' + esc(a.name) + ' (' + f0(v) + ')</a>').join('، ') + '</div>' : '') +
    (!b.entries.length ? '<div class="note">الشركة لا تحتوي على بيانات بعد. ابدأ من <a href="#/c/' + c.id + '/settings">الإعدادات</a> لمراجعة الفروع والحسابات، ثم سجّل <a href="#/c/' + c.id + '/journal/open">الأرصدة الافتتاحية</a> وأول <a href="#/c/' + c.id + '/expense">مصروف</a>.</div>' : '') +
    '<div class="grid g-kpi">' +
    (isMain ? '<div class="card kpi" style="border-style:dashed"><span class="sub">الرئيسي</span><b style="font-size:17px">مركز مصروفات، وليس فرع بيع</b><span class="sub">تُعرض مصروفاته منفصلة ولا تُوزَّع</span></div>' :
      '<div class="card kpi ddk"' + kdd('المبيعات', (e, l, a) => isOtherRev(b, a) ? 0 : DR(e, l, a), cur.rev - othP) + '><span class="sub">المبيعات (بدون ضريبة)</span><span class="v num">' + f0(cur.rev - othP) + '</span><span class="sub">' + sym + '</span></div>') +
    '<div class="card kpi ddk"' + kdd('المصروفات', DE, cur.exp) + '><span class="sub">المصروفات</span><span class="v num">' + f0(cur.exp) + '</span><span class="sub">' + (flt ? 'مصروفات مباشرة' : 'شاملة كل الفروع والرئيسي') + '</span></div>' +
    (isMain ? '' : '<div class="card kpi t ddk"' + kdd('الصافي', (e, l, a) => DR(e, l, a) - DE(e, l, a), cur.rev - cur.exp) + '><span class="sub">الصافي</span><span class="v num">' + f0(cur.rev - cur.exp) + '</span><span class="sub">هامش ' + (cur.rev ? Math.round((cur.rev - cur.exp) / cur.rev * 100) + '%' : '—') + '</span></div>') +
    (flt ? (brCash !== null ? '<div class="card kpi d ddk"' + dd({ t: 'خزينة الفرع' + bn, sub: 'الرصيد حتى اليوم', x: brCash, acc: brObj && brObj.cash, f: ddAccs([brObj && brObj.cash], 1) }) + '><span class="sub">خزينة الفرع</span><span class="v num">' + f0(brCash) + '</span><span class="sub">الرصيد الحالي</span></div>' : '') : '<div class="card kpi d ddk"' + dd({ t: 'رصيد الحسابات النقدية', sub: 'كل حركات البنوك والخزائن والعهد والتطبيقات', x: liq, f: ddAccs(liqIds, 1) }) + '><span class="sub">رصيد الحسابات النقدية</span><span class="v num">' + f0(liq) + '</span><span class="sub">البنوك والخزائن والعُهد والتطبيقات مخصومًا منها الدائنون</span></div>') +
    '</div>' +
    '<div class="grid g-2" style="align-items:start"><div class="card grid" style="gap:12px"><div class="row"><h2 class="sp">آخر 6 شهور</h2><span class="sub row" style="gap:12px"><span class="row" style="gap:5px"><i style="width:10px;height:10px;border-radius:3px;background:#0E6B63;display:inline-block"></i>مبيعات</span><span class="row" style="gap:5px"><i style="width:10px;height:10px;border-radius:3px;background:#E0A84E;display:inline-block"></i>مصروفات</span></span></div>' + barChart(months, revA, expA, { dd: (i, w) => dd({ t: (w ? 'المصروفات' : 'المبيعات') + ' · ' + ymLabel(months[i]) + bn, from: months[i] + '-01', to: lastDay(months[i]), x: w ? expA[i] : revA[i], f: w ? DE : (e, l, a) => isOtherRev(b, a) ? 0 : DR(e, l, a) }) }) + '</div>' +
    '<div class="card grid" style="gap:12px"><h2>أكبر بنود المصروفات · ' + perLabel() + '</h2>' + (top.length ? top.map(([id, v]) => '<div class="grid ddi" style="gap:6px"' + dd({ t: acc(b, id).name + bn, from: PR.from, to: PR.to, x: v, acc: id, f: (e, l) => l.a === id && (!flt || l.b === flt) ? l.dr - l.cr : 0 }) + '><div class="row"><span class="sp">' + esc(acc(b, id).name) + '</span><b class="num">' + f0(v) + '</b></div><div class="bar"><div style="width:' + Math.max(2, v / topMax * 100) + '%"></div></div></div>').join('') : '<div class="empty">لا توجد مصروفات في هذه المدة</div>') + '</div></div>' +
    '<div class="grid g-2" style="align-items:start"><div class="card grid" style="gap:10px"><div class="row"><h2 class="sp">آخر الحركات</h2><a class="btn sm" href="#/c/' + c.id + '/entries">كل الحركات</a></div>' + entriesTable(b, c.id, recent) + '</div>' +
    '<div class="card"><div class="row" style="margin-bottom:6px"><h2 class="sp">الحسابات النقدية</h2><a class="btn sm" href="#/c/' + c.id + '/wallets">التفاصيل</a></div><div class="list">' + wallets(b).map((a) => { const v = walletSigned(b, a); return '<a class="it" style="text-decoration:none;color:inherit" href="#/c/' + c.id + '/wallet/' + a.id + '"><span>' + esc(a.name) + '</span><b class="num ' + (v < 0 ? 'up' : '') + '">' + f0(v) + '</b></a>'; }).join('') + '<div class="it" style="font-weight:700"><span>الإجمالي</span><span class="num" style="color:var(--acc)">' + f0(liq) + '</span></div></div></div></div>');
}
AFTER.dash = (r) => {
  $$('[data-br]').forEach((x) => x.onclick = () => { UI.dashBr = x.dataset.br; render(); });
  const s = $('#dM'); if (s) s.onchange = () => { UI.dashM = s.value; render(); };
  bindEntryTable(r.cid);
};

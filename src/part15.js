
// ---------- drill-down: any number in any report opens a side panel with the lines that make it up
// A report cell gets dd({t, sub, from, to, f, x, acc}) → data-dd attribute.
//   f(e, l, a) returns this line's share of the number (0/null = not part of it); x = the number shown (for the "matches" check).
let DDR = [];
function dd(spec) { DDR.push(spec); return ' data-dd="' + (DDR.length - 1) + '"'; }
const ddSgn = (a) => (a.type === 'asset' || a.type === 'expense') ? 1 : -1;
function ddLeaves(b, id) { const a = acc(b, id); if (!a) return []; return a.group ? kids(b, id).reduce((t, k) => t.concat(ddLeaves(b, k.id)), []) : [id]; }
// common builders
const ddAccs = (ids, sgn) => { const S = new Set(ids); return (e, l, a) => S.has(l.a) ? (sgn || ddSgn(a)) * (l.dr - l.cr) : 0; };
const ddAnd = (f, g) => (e, l, a) => g(e, l, a) ? f(e, l, a) : 0;
const ddBr = (br) => (e, l) => br === undefined || br === null || br === '*' ? true : br === '_' ? !l.b : l.b === br;
const ddMonth = (m) => (e) => !m || ym(e.date) === m;

let DD_CUR = null;
function closeDD() { const o = $('#ddOv'); if (!o) return; o.classList.add('out'); setTimeout(() => o.remove(), 180); DD_CUR = null; document.body.classList.remove('ddlock'); }
function openDD(cid, spec) {
  const b = book(cid); if (!b || !spec) return;
  const rows = [];
  iterLines(b, { from: spec.from, to: spec.to }).forEach(({ e, l }) => { const a = acc(b, l.a); if (!a) return; const v = spec.f(e, l, a); if (!v || Math.abs(v) < 0.0005) return; rows.push({ e, l, a, v }); });
  rows.sort((x, y) => (x.e.date + String(x.e.no || 0).padStart(6, '0')).localeCompare(y.e.date + String(y.e.no || 0).padStart(6, '0')));
  const tot = r2(rows.reduce((t, x) => t + x.v, 0));
  const hasX = typeof spec.x === 'number'; const diff = hasX ? r2(tot - spec.x) : 0;
  const multiA = new Set(rows.map((x) => x.l.a)).size > 1, multiB = new Set(rows.map((x) => x.l.b || '_')).size > 1;
  const MAX = 400; const shown = rows.slice(0, MAX);
  const per = spec.from || spec.to ? '<span class="num">' + esc(spec.from || '…') + '</span> ← <span class="num">' + esc(spec.to || '…') + '</span>' : '';
  DD_CUR = { cid, spec, rows };
  const html = '<div class="ddov" id="ddOv"><div class="ddbg" data-ddx="1"></div><aside class="ddp" role="dialog" aria-label="تفاصيل الرقم">' +
    '<div class="row" style="align-items:flex-start"><div class="sp"><div class="sub">تفاصيل الرقم' + (per ? ' · ' + per : '') + '</div><h2 style="margin:4px 0 0;font-size:20px">' + esc(spec.t || '') + '</h2>' + (spec.sub ? '<div class="sub" style="margin-top:2px">' + esc(spec.sub) + '</div>' : '') + '</div><button class="iconbtn" data-ddx="1" style="background:var(--line2);color:var(--ink)" aria-label="إغلاق">' + ic('x') + '</button></div>' +
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin:14px 0"><span class="ddpill">' + rows.length + ' حركة</span><span class="ddpill">الإجمالي <span class="num">' + f2(tot) + '</span></span>' +
    (hasX ? (Math.abs(diff) < 0.02 ? '<span class="ddpill ok">✓ مطابق للرقم</span>' : '<span class="ddpill bad">فرق <span class="num">' + f2(diff) + '</span></span>') : '') + '</div>' +
    (rows.length ? '<div class="ddtw"><table class="ddt"><thead><tr><th>التاريخ</th><th>قيد</th><th>البيان</th>' + (multiA ? '<th>الحساب</th>' : '') + (multiB ? '<th>الفرع</th>' : '') + '<th class="l">المبلغ</th><th></th></tr></thead><tbody>' +
      shown.map((x, i) => { const k = KIND[x.e.kind] || ['', '']; const memo = x.e.memo || ''; const note = x.l.n && x.l.n !== memo ? x.l.n : '';
        return '<tr class="ddr" data-ddi="' + i + '" style="cursor:pointer"><td class="num" style="white-space:nowrap">' + esc(x.e.date.slice(8, 10) + '/' + x.e.date.slice(5, 7)) + '<div class="sub">' + esc(x.e.date.slice(0, 4)) + '</div></td><td class="num sub">' + (x.e.no || '') + '</td><td style="white-space:normal;min-width:140px">' + (memo ? esc(memo) : '<span class="sub">' + esc(k[0]) + '</span>') + (note ? '<div class="sub">' + esc(note) + (x.l.tag ? ' · ' + esc(x.l.tag) : '') + '</div>' : (x.l.tag ? '<div class="sub">' + esc(x.l.tag) + '</div>' : '')) + '</td>' +
          (multiA ? '<td style="white-space:normal">' + esc(x.a.name) + '</td>' : '') + (multiB ? '<td>' + esc(branchName(b, x.l.b)) + '</td>' : '') +
          '<td class="l num" style="font-weight:600' + (x.v < 0 ? ';color:var(--bad)' : '') + '">' + f2(x.v) + '</td><td class="l"><button class="ddopen" data-ddi2="' + i + '">عرض القيد</button></td></tr>'; }).join('') +
      '<tr class="tot"><td colspan="' + (3 + (multiA ? 1 : 0) + (multiB ? 1 : 0)) + '">الإجمالي</td><td class="l num">' + f2(tot) + '</td><td></td></tr></tbody></table></div>' +
      (rows.length > MAX ? '<div class="note" style="margin-top:10px">ظاهر أول ' + MAX + ' حركة من ' + rows.length + '. نزّل Excel للكل.</div>' : '') :
      '<div class="empty">لا توجد حركات وراء هذا الرقم</div>') +
    '<div class="row" style="gap:8px;margin-top:16px;flex-wrap:wrap">' + (spec.acc && acc(b, spec.acc) && !acc(b, spec.acc).group ? '<button class="btn" id="ddSt">' + ic('list', 16) + 'كشف حساب ' + esc(acc(b, spec.acc).name) + '</button>' : '') + (rows.length ? '<button class="btn" id="ddXl">' + ic('dl', 16) + 'تنزيل Excel</button>' : '') + '</div>' +
    '</aside></div>';
  const old = $('#ddOv'); if (old) old.remove();
  document.body.insertAdjacentHTML('beforeend', html); document.body.classList.add('ddlock');
  const ov = $('#ddOv');
  $$('[data-ddx]', ov).forEach((x) => x.onclick = closeDD);
  const ncol = 3 + (multiA ? 1 : 0) + (multiB ? 1 : 0) + 2;
  const entryBox = (x) => { const e = x.e; const ls = e.lines; let D = 0, C = 0; ls.forEach((l) => { D += l.dr || 0; C += l.cr || 0; });
    return '<tr class="ddexp"><td colspan="' + ncol + '" style="background:var(--bg);padding:10px 8px"><div class="ddin"><div class="sub" style="margin-bottom:6px">القيد رقم <b class="num">' + (e.no || '') + '</b> · ' + esc(e.date) + (e.memo ? ' · ' + esc(e.memo) : '') + '</div>' +
      '<div class="tw"><table style="font-size:12.5px"><thead><tr><th>الحساب</th><th class="l">مدين</th><th class="l">دائن</th></tr></thead><tbody>' +
      ls.map((l) => '<tr' + (l === x.l ? ' style="background:var(--accs)"' : '') + '><td style="white-space:normal">' + esc((acc(b, l.a) || {}).name || '') + (l.tag ? ' · ' + esc(l.tag) : '') + '<div class="sub">' + esc(branchName(b, l.b)) + (l.n ? ' · ' + esc(l.n) : '') + '</div></td><td class="l num">' + (l.dr ? f2(l.dr) : '') + '</td><td class="l num">' + (l.cr ? f2(l.cr) : '') + '</td></tr>').join('') +
      '<tr class="tot"><td>الإجمالي</td><td class="l num">' + f2(D) + '</td><td class="l num">' + f2(C) + '</td></tr></tbody></table></div>' +
      '<div class="row" style="margin-top:8px"><button class="btn sm" data-dde="' + e.id + '">' + ic('edit', 14) + 'تعديل القيد</button></div></div></td></tr>'; };
  const toggleRow = (tr) => { const nx = tr.nextElementSibling; if (nx && nx.classList.contains('ddexp')) { nx.remove(); return; } tr.insertAdjacentHTML('afterend', entryBox(shown[+tr.dataset.ddi])); const ne = tr.nextElementSibling; const inn = $('.ddin', ne), wrap = $('.ddtw', ov); if (inn && wrap) { inn.style.position = 'sticky'; inn.style.right = '8px'; inn.style.width = Math.max(240, wrap.clientWidth - 24) + 'px'; } $$('[data-dde]', ne).forEach((y) => y.onclick = () => { const id = y.dataset.dde; closeDD(); editEntry(cid, id); }); };
  $$('tr.ddr', ov).forEach((tr) => tr.onclick = () => toggleRow(tr));
  const st = $('#ddSt'); if (st) st.onclick = () => { closeDD(); go('#/c/' + cid + '/wallet/' + spec.acc); };
  const xl = $('#ddXl'); if (xl) xl.onclick = () => {
    const out = [['التاريخ', 'رقم القيد', 'النوع', 'البيان', 'تفاصيل السطر', 'الحساب', 'الفرع', 'المبلغ']].concat(rows.map((x) => [x.e.date, x.e.no || '', (KIND[x.e.kind] || [''])[0], x.e.memo || '', x.l.n || '', x.a.name, branchName(b, x.l.b), r2(x.v)]), [['الإجمالي', '', '', '', '', '', '', tot]]);
    saveBytes(company(cid).name + ' - تفاصيل - ' + String(spec.t || '').slice(0, 40).replace(/[\\\/\?\*\[\]:]/g, ' ') + '.xlsx', buildXlsx([{ name: 'التفاصيل', rows: out, widths: [12, 9, 12, 34, 30, 24, 12, 14] }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  };
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-dd]'); if (!t || t.closest('#ddOv')) return;
  const ia = ev.target.closest('a,button,input,select,textarea'); if (ia && ia !== t && t.contains(ia)) return;
  const sp = DDR[+t.dataset.dd]; const r = route(); if (!sp || !r.cid) return;
  ev.preventDefault(); ev.stopPropagation(); openDD(r.cid, sp);
}, true);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && DD_CUR) closeDD(); });
window.addEventListener('hashchange', () => { if (DD_CUR) closeDD(); });

// ---------- page-enter animation only when the page changes (not on every re-render while typing)
let _lastHash15 = '';
render = hook('render', render, function (next) {
  DDR = [];
  const out = next.apply(this, [].slice.call(arguments, 1));
  const h = location.hash.split('?')[0];
  if (h !== _lastHash15) { _lastHash15 = h; const m = $('#root main'); if (m) { m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); setTimeout(() => m.classList.remove('enter'), 600); } }
  return out;
});

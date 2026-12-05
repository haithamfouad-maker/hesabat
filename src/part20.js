
// ======================================================================
// v4.1 — print/PDF dialog for reports · sticky first column · sidebar keeps its scroll ·
//        pivot starters · ready-report filters · entry PDF · unfinished edits dropped on leave ·
//        searchable account fields
// ======================================================================

// ---------- report print dialog (replaces the bare window.print on report screens)
const PRT_PAGES = ['ready', 'reports', 'pl', 'tb', 'trend', 'statement', 'wallet', 'entries', 'follow', 'dash', 'payroll'];
function prtDialog() {
  const P = UI.prt = UI.prt || { or: 'landscape', size: 'A4', mode: 'fit' };
  const ch = (k, v, l) => '<button class="chip' + (P[k] === v ? ' on' : '') + '" data-pk="' + k + '" data-pv="' + v + '">' + l + '</button>';
  modal('<h2>تصدير / طباعة</h2><div class="sub" style="line-height:1.8">من نافذة الطباعة اختار <b>"حفظ كـ PDF"</b> عشان تنزّل الملف.</div>' +
    '<div class="grid" style="gap:10px"><div><div class="sub" style="margin-bottom:6px">اتجاه الصفحة</div><div class="chips">' + ch('or', 'portrait', 'عمودي') + ch('or', 'landscape', 'أفقي') + '</div></div>' +
    '<div><div class="sub" style="margin-bottom:6px">حجم الورقة</div><div class="chips">' + ch('size', 'A4', 'A4') + ch('size', 'A3', 'A3 (أكبر)') + '</div></div>' +
    '<div><div class="sub" style="margin-bottom:6px">الجداول العريضة (زي أيام الشهر)</div><div class="chips">' + ch('mode', 'fit', 'تتصغّر في عرض صفحة واحدة') + ch('mode', 'split', 'تتقسم على كذا صفحة مع تكرار العمود الأول') + '</div></div></div>' +
    '<div class="row"><button class="btn p" id="prtGo">' + ic('print', 16) + 'طباعة / PDF</button><button class="btn" id="prtNo">إلغاء</button></div>', (m) => {
    $$('[data-pk]', m).forEach((x) => x.onclick = () => { P[x.dataset.pk] = x.dataset.pv; closeModal(); prtDialog(); });
    $('#prtNo', m).onclick = closeModal;
    $('#prtGo', m).onclick = () => { closeModal(); setTimeout(() => prtRun(P), 150); };
  });
}
function prtRun(P) {
  const W = { A4: { portrait: 190, landscape: 277 }, A3: { portrait: 277, landscape: 400 } }[P.size][P.or]; // printable width in mm
  const pxW = W * 3.78;
  let st = $('#prtSt'); if (!st) { st = document.createElement('style'); st.id = 'prtSt'; document.head.appendChild(st); }
  st.textContent = '@page{size:' + P.size + ' ' + P.or + ';margin:8mm}';
  const made = [];
  $$('#root main .tw').forEach((tw) => {
    const t = tw.querySelector('table'); if (!t) return; const need = t.scrollWidth;
    if (need <= pxW + 4) return;
    if (P.mode === 'fit') { tw.classList.add('prtfit'); tw.style.setProperty('--prtz', (pxW / need).toFixed(3)); made.push(() => { tw.classList.remove('prtfit'); tw.style.removeProperty('--prtz'); }); return; }
    // split: chunks of columns, each with the first column repeated
    const rows = Array.from(t.rows); const nCol = Math.max(...rows.map((r) => r.cells.length)); const widths = Array.from((rows[0] || { cells: [] }).cells).map((c) => c.getBoundingClientRect().width);
    const firstW = widths[0] || 160; const chunks = []; let cur = [], w = firstW;
    for (let i = 1; i < nCol; i++) { const cw = widths[i] || 90; if (cur.length && w + cw > pxW) { chunks.push(cur); cur = []; w = firstW; } cur.push(i); w += cw; }
    if (cur.length) chunks.push(cur);
    const box = document.createElement('div'); box.className = 'prtonly';
    chunks.forEach((cols, ci) => { const nt = document.createElement('table'); nt.className = t.className;
      rows.forEach((r) => { if (r.cells.length !== nCol) { const tr = r.cloneNode(true); nt.appendChild(tr); return; } const tr = document.createElement('tr'); tr.className = r.className; [0].concat(cols).forEach((i) => tr.appendChild(r.cells[i].cloneNode(true))); nt.appendChild(tr); });
      const wrap = document.createElement('div'); wrap.className = 'tw prtchunk'; if (ci) wrap.style.breakBefore = 'page'; wrap.appendChild(nt); box.appendChild(wrap); });
    tw.classList.add('prtorig'); tw.after(box); made.push(() => { tw.classList.remove('prtorig'); box.remove(); });
  });
  const done = () => { made.forEach((f) => f()); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
}
document.addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[onclick="window.print()"]'); if (!btn) return;
  const r = route(); if (!PRT_PAGES.includes(r.page)) return;
  ev.preventDefault(); ev.stopPropagation(); btn.onclick = null; setTimeout(() => btn.setAttribute('onclick', 'window.print()'), 0); prtDialog();
}, true);

// ---------- sidebar keeps its scroll position across screens
let _sideTop = 0;
document.addEventListener('scroll', (ev) => { if (ev.target && ev.target.id === 'side') _sideTop = ev.target.scrollTop; }, true);
render = hook('render', render, function (next) {
  const s0 = $('#side'); if (s0) _sideTop = s0.scrollTop;
  const o = next.apply(this, [].slice.call(arguments, 1));
  const s1 = $('#side'); if (s1 && _sideTop) s1.scrollTop = _sideTop;
  try { enhanceAccFields(); } catch (e) { logErr(e, 'part20:62'); }
  return o;
});

// ---------- pivot: ready-made starting points
const PV_STARTS = [
  ['المبيعات اليومية حسب الفرع والقناة', { meas: 'rev', r: ['branch', 'channel'], c: 'day' }],
  ['المبيعات الشهرية حسب القناة', { meas: 'rev', r: ['channel'], c: 'month' }],
  ['المصروفات: الفرع ← المجموعة ← البند (شهري)', { meas: 'exp', r: ['branch', 'group', 'acc'], c: 'month' }],
  ['مشتريات الأصناف حسب الفرع', { meas: 'exp', r: ['tag'], c: 'branch', tagOnly: 1 }],
  ['المصروفات حسب المصدر', { meas: 'exp', r: ['src'], c: 'month' }],
  ['عدد مرات الصرف لكل بند', { meas: 'cnt', r: ['acc'], c: 'branch' }],
];
vPivot = vReports = hook('vPivot', vPivot, function (next, r) {
  const h = next(r);
  const bar = '<div class="card noprint" style="padding:12px 14px"><div class="sub" style="margin-bottom:6px">ابدأ من تقرير جاهز (وبعدين عدّل عليه زي ما تحب)</div><div class="chips">' + PV_STARTS.map((x, i) => '<button class="chip" data-pvst="' + i + '">' + esc(x[0]) + '</button>').join('') + '</div></div>';
  const i = h.indexOf('<div class="card grid noprint" style="gap:12px">'); return i < 0 ? h : h.slice(0, i) + bar + h.slice(i);
});
AFTER.reports = hook('AFTER.reports', AFTER.reports, (next, r) => {
  next(r); const b = book(r.cid);
  $$('[data-pvst]').forEach((x) => x.onclick = () => { const [nm, cfg] = PV_STARTS[+x.dataset.pvst]; const P = pvDefault(r.cid); Object.assign(P, { meas: cfg.meas, r: cfg.r.slice(), c: cfg.c, title: nm });
    if (cfg.tagOnly) P.f = { acc: b.accounts.filter((a) => a.tags && !a.group).map((a) => a.id) }; if (cfg.c === 'day' && (!UI.per || UI.per.p === 'last3' || UI.per.p === 'year')) UI.per = { p: 'cur' }; UI.pv = P; render(); });
});

// ---------- ready reports: filters by branch / sales channel / item (combinable)
iterLines = hook('iterLines', iterLines, function (next, b, f) {
  const L = next(b, f); const F = UI.rdF; const r = route();
  if (r.page !== 'ready' || !F || !(F.br || F.ch || F.acc)) return L;
  const AS = F.acc ? new Set(ddLeaves(b, F.acc)) : null;
  return L.filter(({ e, l }) => (!F.br || (l.b || '_') === F.br) && (!F.ch || (lineCh(b, l) || ((b.channels || []).find((c) => c.sales === l.a) || {}).id) === F.ch) && (!AS || AS.has(l.a)));
});
vReady = hook('vReady', vReady, function (next, r) {
  const h = next(r); const b = book(r.cid); const F = UI.rdF = UI.rdF || {};
  const opt = (list, v, l0) => '<option value="">' + l0 + '</option>' + list.map(([k, l]) => '<option value="' + esc(k) + '"' + (k === v ? ' selected' : '') + '>' + esc(l) + '</option>').join('');
  const accs = b.accounts.filter((a) => (a.type === 'expense' || a.type === 'revenue') && (a.level === 3 || !a.group)).sort((x, y) => String(x.code).localeCompare(String(y.code))).map((a) => [a.id, (a.group ? '▸ ' : '') + a.name]);
  const on = F.br || F.ch || F.acc;
  const bar = '<div class="card row noprint" style="gap:10px;flex-wrap:wrap;padding:12px 14px;align-items:end"><span class="sub">فلتر التقرير:</span>' +
    '<label class="f" style="width:auto">الفرع<select class="in" data-rdf="br" style="width:auto">' + opt(brOrder(b).map((k) => [k, brLbl(b, k)]), F.br, 'كل الفروع') + '</select></label>' +
    '<label class="f" style="width:auto">قناة البيع<select class="in" data-rdf="ch" style="width:auto">' + opt((b.channels || []).map((x) => [x.id, x.name]), F.ch, 'كل القنوات') + '</select></label>' +
    '<label class="f" style="width:auto">البند<select class="in" data-rdf="acc" style="width:auto;max-width:240px">' + opt(accs, F.acc, 'كل البنود') + '</select></label>' +
    (on ? '<button class="btn sm" id="rdfClr">مسح الفلاتر</button><span class="tag w">التقرير متفلتر</span>' : '') + '</div>';
  const i = h.indexOf('<div class="grid g-kpi">'); return i < 0 ? h : h.slice(0, i) + bar + h.slice(i);
});
AFTER.ready = hook('AFTER.ready', AFTER.ready, (next, r) => { next(r); $$('[data-rdf]').forEach((x) => x.onchange = () => { UI.rdF[x.dataset.rdf] = x.value; render(); }); const c = $('#rdfClr'); if (c) c.onclick = () => { UI.rdF = {}; render(); }; });

// ---------- one entry as a printable page (PDF)
function entryPdfHtml(cid, id) {
  const b = book(cid), c = company(cid), e = b.entries.find((x) => x.id === id); if (!e) return '';
  const D = r2(e.lines.reduce((t, l) => t + (+l.dr || 0), 0)), C = r2(e.lines.reduce((t, l) => t + (+l.cr || 0), 0));
  const hasB = e.lines.some((l) => l.b), hasT = e.lines.some((l) => l.tag);
  return '<div class="pe-h"><div><div class="pe-co">' + esc(c.name) + '</div><div class="pe-sub">' + esc(c.sym || '') + '</div></div><div style="text-align:left"><div class="pe-t">' + esc((KIND[e.kind] || ['قيد'])[0]) + '</div><div class="pe-sub">قيد رقم <b>' + e.no + '</b> · ' + esc(e.date) + '</div></div></div>' +
    '<div class="pe-memo"><b>البيان:</b> ' + esc(entryDesc(b, e)) + '</div>' +
    '<table class="pe-tb"><thead><tr><th>#</th><th>الحساب</th><th>الكود</th>' + (hasB ? '<th>الفرع</th>' : '') + (hasT ? '<th>الصنف</th>' : '') + '<th>ملاحظة</th><th>مدين</th><th>دائن</th></tr></thead><tbody>' +
    e.lines.map((l, i) => { const a = acc(b, l.a) || {}; return '<tr><td>' + (i + 1) + '</td><td>' + esc(a.name || '') + '</td><td>' + esc(a.code || '') + '</td>' + (hasB ? '<td>' + esc(l.b ? branchName(b, l.b) : '') + '</td>' : '') + (hasT ? '<td>' + esc(l.tag || '') + '</td>' : '') + '<td>' + esc(l.n && l.n !== e.memo ? l.n : '') + '</td><td class="n">' + (l.dr ? f2(l.dr) : '') + '</td><td class="n">' + (l.cr ? f2(l.cr) : '') + '</td></tr>'; }).join('') +
    '</tbody><tfoot><tr><td colspan="' + (4 + (hasB ? 1 : 0) + (hasT ? 1 : 0)) + '">الإجمالي</td><td class="n">' + f2(D) + '</td><td class="n">' + f2(C) + '</td></tr></tfoot></table>' +
    '<div class="pe-sig"><div>المحاسب<br><span></span></div><div>المراجع<br><span></span></div><div>الاعتماد<br><span></span></div></div>' +
    '<div class="pe-foot">طُبع في ' + new Date().toLocaleString('en-GB') + '</div>';
}
function entryPdfMany(cid, ids) {
  const old = $('#prtEntry'); if (old) old.remove();
  document.body.insertAdjacentHTML('beforeend', '<div id="prtEntry">' + ids.map((id, i) => '<div' + (i ? ' style="break-before:page"' : '') + '>' + entryPdfHtml(cid, id) + '</div>').join('') + '</div>');
  document.body.classList.add('prt-entry');
  let st = $('#prtSt'); if (!st) { st = document.createElement('style'); st.id = 'prtSt'; document.head.appendChild(st); } st.textContent = '@page{size:A4 portrait;margin:12mm}';
  const done = () => { document.body.classList.remove('prt-entry'); const x = $('#prtEntry'); if (x) x.remove(); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  try { const b = book(cid); logAct('print', 'قيد ' + ids.map((id) => (b.entries.find((e) => e.id === id) || {}).no).join('، '), cid); } catch (er) { }
  setTimeout(() => window.print(), 60);
}
function entryPdf(cid, id) { entryPdfMany(cid, [id]); }
showEntry = hook('showEntry', showEntry, function (next, cid, id) {
  const o = next.apply(this, [].slice.call(arguments, 1));
  setTimeout(() => { const ed = $('#mEdit'); const row = ed ? ed.parentElement : $('.box .row:last-child'); if (row && !$('#mPdf')) { row.insertAdjacentHTML('beforeend', '<button class="btn" id="mPdf">' + ic('print', 16) + 'PDF / طباعة</button>'); $('#mPdf').onclick = () => { closeModal(); entryPdf(cid, id); }; } }, 30);
  return o;
});
svModal = hook('svModal', svModal, function (next, cid, es, edited) {
  const o = next.apply(this, [].slice.call(arguments, 1));
  setTimeout(() => { const nw = $('#svNew'); if (nw && !$('#svPdf')) { nw.insertAdjacentHTML('beforebegin', '<button class="btn" id="svPdf">' + ic('print', 16) + 'PDF / طباعة</button>'); $('#svPdf').onclick = () => { closeModal(); if (es.length === 1) entryPdf(cid, es[0].id); else entryPdfMany(cid, es.map((x) => x.id)); }; } }, 30);
  return o;
});
// ---------- leaving a form drops an unfinished edit (next visit starts a fresh entry)
const FORM_STATE = { expense: () => EXP, revenue: () => REV, transfer: () => TRF, collect: () => TRF, journal: () => JR };
let _prevPage20 = route().page;
window.addEventListener('hashchange', () => {
  const np = route().page; const pp = _prevPage20; _prevPage20 = np;
  if (!FORM_STATE[pp] || np === pp) return;
  const S = FORM_STATE[pp](); if (!S || !S.editId) return;
  if (pp === 'expense') EXP = null; else if (pp === 'revenue') REV = null; else if (pp === 'journal') JR = null; else TRF = null;
}, true);

// ---------- searchable account fields: type part of the name (or the code); codes stay visible
const ACC_SEL = 'select[data-k="a"], select[data-dl][data-k="a"], select[data-r][data-k="acc"], select[data-f="acc"], select[data-f="from"], select[data-f="to"], select[data-f="src"]';
function enhanceAccFields() {
  $$(ACC_SEL).forEach((sel) => {
    if (sel.dataset.acx || sel.closest('.box')) return; sel.dataset.acx = '1';
    const opts = []; let grp = '';
    Array.from(sel.children).forEach((ch) => { if (ch.tagName === 'OPTGROUP') { Array.from(ch.children).forEach((o) => opts.push({ v: o.value, t: o.textContent, g: ch.label })); } else opts.push({ v: ch.value, t: ch.textContent, g: '' }); });
    if (opts.length < 8) return;
    const wrap = document.createElement('div'); wrap.className = 'acx'; sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(sel); sel.classList.add('acx-sel');
    const inp = document.createElement('input'); inp.className = 'in acx-in'; inp.autocomplete = 'off'; inp.placeholder = 'اكتب الاسم أو الكود…';
    const curT = () => { const o = opts.find((x) => x.v === sel.value); return o && o.v ? o.t + (o.g && !o.t.includes('(') ? ' (' + o.g + ')' : '') : ''; };
    inp.value = curT(); wrap.appendChild(inp);
    let list = null, hi = 0, shown = [];
    const close = () => { if (list) { list.remove(); list = null; } inp.value = curT(); };
    const pick = (o) => { close(); if (sel.value !== o.v) { sel.value = o.v; sel.dispatchEvent(new Event('change', { bubbles: true })); } inp.value = curT(); };
    const draw = () => {
      const q = tagNorm(inp.value === curT() ? '' : inp.value).split(' ').filter(Boolean);
      shown = opts.filter((o) => { if (!o.v) return false; const h = tagNorm(o.t + ' ' + o.g); return q.every((w) => h.includes(w)); }).slice(0, 80);
      if (!list) { list = document.createElement('div'); list.className = 'acx-list'; document.body.appendChild(list); }
      const rc = inp.getBoundingClientRect(); list.style.top = Math.min(rc.bottom + 4, window.innerHeight - 60) + 'px'; list.style.right = (window.innerWidth - rc.right) + 'px'; list.style.width = Math.max(rc.width, 280) + 'px'; list.style.maxHeight = Math.max(160, window.innerHeight - rc.bottom - 16) + 'px';
      let lastG = null; hi = Math.min(hi, Math.max(0, shown.length - 1));
      list.innerHTML = shown.length ? shown.map((o, i) => { const gh = o.g && o.g !== lastG ? '<div class="acx-g">' + esc(o.g) + '</div>' : ''; lastG = o.g; return gh + '<div class="acx-o' + (i === hi ? ' on' : '') + (o.v === sel.value ? ' cur' : '') + '" data-i="' + i + '">' + esc(o.t) + '</div>'; }).join('') : '<div class="acx-g">مفيش حساب بالاسم ده</div>';
      $$('.acx-o', list).forEach((x) => x.onmousedown = (ev) => { ev.preventDefault(); pick(shown[+x.dataset.i]); });
      const h2 = list.querySelector('.acx-o.on'); if (h2) h2.scrollIntoView({ block: 'nearest' });
    };
    inp.onfocus = () => { inp.select(); hi = 0; draw(); };
    inp.oninput = () => { hi = 0; draw(); };
    inp.onblur = () => setTimeout(close, 120);
    inp.onkeydown = (ev) => {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); hi = Math.min(hi + 1, shown.length - 1); draw(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); hi = Math.max(hi - 1, 0); draw(); }
      else if (ev.key === 'Enter') { ev.preventDefault(); if (shown[hi]) pick(shown[hi]); }
      else if (ev.key === 'Escape') { close(); inp.blur(); }
    };
  });
}
window.addEventListener('scroll', () => { const l = $('.acx-list'); if (l && document.activeElement && document.activeElement.classList.contains('acx-in')) { const rc = document.activeElement.getBoundingClientRect(); l.style.top = (rc.bottom + 4) + 'px'; } }, true);

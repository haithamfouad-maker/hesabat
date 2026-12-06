
// ================= v4.12 — click a column title to sort the table by it (again to reverse)
// Works on any plain table (one header row, every row the same columns). Tables made of groups or a tree
// (all movements grouped by day, income statement levels) are left as they are. Numbers sort as numbers,
// text in Arabic order, empty cells go last, and a total row stays at the bottom. The choice is kept per
// screen and column title, so it survives a redraw (typing in the payroll sheet, changing the month).
(function () {
  const css = `
.tw th.srt{cursor:pointer;user-select:none}
.tw th.srt:hover{color:var(--ink)}
.tw th .sar{font-size:10px;margin-inline-start:5px;opacity:.35;display:inline-block}
.tw th.srt-on{color:var(--acc)}
.tw th.srt-on .sar{opacity:1}
@media print{.tw th .sar{display:none}}`;
  const st = document.createElement('style'); st.id = 'sortCss'; st.textContent = css; document.head.appendChild(st);

  const SORT = {}; // screen|column titles -> { col, dir: 1 | -1 }
  const heads = (t) => [...t.tHead.rows[0].cells];
  const keyOf = (t) => location.hash.replace(/\/[^/]*$/, '') + '|' + heads(t).map((c) => c.dataset.srtT || c.textContent.trim()).join('/');
  const TOTAL = /^(الإجمالي|الاجمالي|إجمالي|اجمالي|المجموع|الإجمالى)/;
  // a total row stays at the bottom; it may span columns
  const isTot = (r) => r.classList.contains('tot') || TOTAL.test((r.cells[0] && r.cells[0].textContent || '').trim());
  const TREE_PAGES = ['pl', 'tb']; // account trees: their order is the chart of accounts, sorting would mislead
  function sortable(t) {
    if (!t.tHead || t.tHead.rows.length !== 1 || !t.tBodies.length || t.tBodies.length > 1) return false;
    if (TREE_PAGES.includes(route().page) || t.querySelector('tr.pls,tr.plx,tr.plgp,tr.payg')) return false;
    const hc = heads(t); if (hc.length < 2 || hc.some((c) => c.colSpan > 1)) return false;
    const rows = [...t.tBodies[0].rows].filter((r) => !isTot(r)); if (rows.length < 2) return false;
    return rows.every((r) => r.cells.length === hc.length && ![...r.cells].some((c) => c.colSpan > 1 || c.rowSpan > 1));
  }
  const AR = '٠١٢٣٤٥٦٧٨٩';
  function cellVal(td) {
    const i = td && td.querySelector('input,select');
    let s = i ? (i.tagName === 'SELECT' ? ((i.selectedOptions[0] || {}).text || '') : i.value) : (td ? td.textContent : '');
    s = s.trim(); const c = s.replace(/[٠-٩]/g, (d) => AR.indexOf(d)).replace(/[,\s٬]/g, '');
    const m = c.match(/^\(?(-?\d+(?:\.\d+)?)\)?%?$/);
    return m ? { n: (c[0] === '(' ? -1 : 1) * +m[1], s } : { n: null, s };
  }
  function apply(t, col, dir) {
    const tb = t.tBodies[0]; const rows = [...tb.rows];
    const tot = rows.filter(isTot);
    const body = rows.filter((r) => !tot.includes(r)).map((r, i) => ({ r, i, v: cellVal(r.cells[col]) }));
    body.sort((a, b) => {
      const A = a.v, B = b.v; const ea = A.s === '', eb = B.s === '';
      if (ea !== eb) return ea ? 1 : -1; // empty last, whichever direction
      let d = 0;
      if (A.n !== null && B.n !== null) d = A.n - B.n;
      else if (A.n !== null || B.n !== null) d = A.n !== null ? -1 : 1;
      else d = A.s.localeCompare(B.s, 'ar', { numeric: true, sensitivity: 'base' });
      return d * dir || a.i - b.i;
    });
    body.forEach((x) => tb.appendChild(x.r)); tot.forEach((r) => tb.appendChild(r));
  }
  function mark(t, S) {
    heads(t).forEach((th, k) => {
      const on = S && S.col === k; th.classList.toggle('srt-on', !!on);
      const a = th.querySelector('.sar'); if (a) a.textContent = on ? (S.dir > 0 ? '▲' : '▼') : '↕';
    });
  }
  function decorate(t) {
    if (t._srt || !sortable(t)) return; t._srt = true;
    heads(t).forEach((th) => {
      if (th.querySelector('input,select,button')) return;
      th.dataset.srtT = th.textContent.trim(); th.classList.add('srt'); th.title = 'اضغط للترتيب';
      th.insertAdjacentHTML('beforeend', '<span class="sar" aria-hidden="true">↕</span>');
    });
    const S = SORT[keyOf(t)]; if (S && S.col < heads(t).length) apply(t, S.col, S.dir); mark(t, S);
  }
  let pend = false;
  const scan = () => { pend = false; document.querySelectorAll('.tw table').forEach((t) => { try { decorate(t); } catch (e) { logErr(e, 'sort'); } }); };
  new MutationObserver(() => { if (!pend) { pend = true; requestAnimationFrame(scan); } }).observe(document.getElementById('root') || document.body, { childList: true, subtree: true });
  document.addEventListener('click', (ev) => {
    const th = ev.target.closest && ev.target.closest('.tw th.srt'); if (!th || ev.target.closest('input,select,button,a')) return;
    const t = th.closest('table'); const col = heads(t).indexOf(th); if (col < 0) return;
    const k = keyOf(t); const cur = SORT[k]; const dir = cur && cur.col === col ? -cur.dir : 1;
    SORT[k] = { col, dir }; apply(t, col, dir); mark(t, SORT[k]);
  });
  scan();
})();

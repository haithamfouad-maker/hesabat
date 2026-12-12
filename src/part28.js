
// ================= v4.14 — select table cells like in Excel and see their sum
// Press on a cell and drag over other cells: they get highlighted and a bar at the bottom shows how many cells,
// the sum, the average, the largest and the smallest of the numbers among them. Shift+click extends from the last
// cell, Ctrl+click adds or removes one cell, Esc (or a click outside) clears, Ctrl+C copies the cells so they
// can be pasted into Excel. A plain click on a row still does what it did (open the entry, drill down...).
// Mouse only: on a phone, dragging scrolls the page as usual.
(function () {
  const css = `
.tw td.xsel{background:rgba(14,107,99,.18)!important;box-shadow:inset 0 0 0 1px rgba(14,107,99,.55)}
body.xdrag,body.xdrag *{user-select:none!important;cursor:cell!important}
#xbar{position:fixed;left:50%;width:max-content;bottom:16px;transform:translateX(-50%);z-index:95;background:var(--ink,#17202E);color:var(--card,#fff);border-radius:12px;padding:10px 16px;display:flex;gap:6px 18px;flex-wrap:wrap;align-items:center;font-size:14px;box-shadow:0 6px 24px rgba(0,0,0,.28);direction:rtl;max-width:calc(100vw - 24px)}
#xbar b{font-variant-numeric:tabular-nums;font-weight:700}
#xbar .xh{opacity:.6;font-size:12px}
#xbar button{background:transparent;border:0;color:inherit;cursor:pointer;font-size:18px;padding:0 4px;line-height:1}
@media print{#xbar{display:none!important}.tw td.xsel{background:transparent!important;box-shadow:none!important}}`;
  const st = document.createElement('style'); st.id = 'xselCss'; st.textContent = css; document.head.appendChild(st);

  const AR = '٠١٢٣٤٥٦٧٨٩';
  const sel = new Set(); let anchor = null, start = null, dragging = false, last = { x: 0, y: 0 }, suppressUntil = 0, raf = 0;
  const tableOf = (td) => td && td.closest('.tw table');
  const inField = (el) => el.closest('input,select,textarea,button,a,label,[contenteditable]');

  // a number in the cell (with an optional short unit word after it, or in brackets for a negative), else null
  function parse(td) {
    const i = td.querySelector('input,select'); let s = i ? (i.tagName === 'SELECT' ? ((i.selectedOptions[0] || {}).text || '') : i.value) : td.textContent;
    s = String(s || '').replace(/[‎‏ ]/g, ' ').replace(/−/g, '-').trim().replace(/[٠-٩]/g, (d) => AR.indexOf(d)).replace(/[,٬]/g, '');
    const m = s.match(/^\(?\s*(-?\d+(?:\.\d+)?)\s*\)?\s*(%|[^\d\s\-()]{1,10})?$/); if (!m) return null;
    const v = +m[1]; return s[0] === '(' ? -Math.abs(v) : v;
  }
  const plain = (td) => { const n = parse(td); if (n !== null) return String(n); const i = td.querySelector('input,select'); return String(i ? (i.tagName === 'SELECT' ? ((i.selectedOptions[0] || {}).text || '') : i.value) : td.textContent).replace(/\s+/g, ' ').trim(); };

  function clear() { sel.forEach((c) => c.classList.remove('xsel')); sel.clear(); bar(); }
  function mark(c, on) { if (on) { sel.add(c); c.classList.add('xsel'); } else { sel.delete(c); c.classList.remove('xsel'); } }
  // the cells between the first cell and the point (x, y): a row counts as soon as the pointer reaches it,
  // a column only once the pointer passes its middle, so a drag down one column that drifts sideways stays in it
  function pick(table, a, x, y) {
    const A = a.getBoundingClientRect();
    return pickRect(table, { l: Math.min(A.left, x), r: Math.max(A.right, x), t: Math.min(A.top + 2, y), b: Math.max(A.bottom - 2, y) });
  }
  function pickRect(table, R) {
    const out = new Set();
    [...table.rows].forEach((tr) => { const q = tr.getBoundingClientRect(); if (q.bottom <= R.t || q.top >= R.b) return; [...tr.cells].forEach((c) => { if (c.tagName !== 'TD') return; const k = c.getBoundingClientRect(); const mid = (k.left + k.right) / 2; if (mid >= R.l && mid <= R.r && k.top < R.b && k.bottom > R.t) out.add(c); }); });
    return out;
  }
  function setSel(cells) { [...sel].forEach((c) => { if (!cells.has(c)) mark(c, false); }); cells.forEach((c) => { if (!sel.has(c)) mark(c, true); }); bar(); }

  function bar() {
    let el = document.getElementById('xbar');
    if (!sel.size) { if (el) el.remove(); return; }
    const nums = [...sel].map(parse).filter((v) => v !== null);
    if (!el) { el = document.createElement('div'); el.id = 'xbar'; el.className = 'noprint'; document.body.appendChild(el); el.addEventListener('click', (ev) => { if (ev.target.closest('button')) clear(); }); }
    let h = '<span>الخانات: <b>' + sel.size + '</b></span>';
    if (nums.length) {
      const sum = nums.reduce((t, v) => t + v, 0);
      h += '<span>أرقام: <b>' + nums.length + '</b></span><span>المجموع: <b>' + f2(sum) + '</b></span><span>المتوسط: <b>' + f2(sum / nums.length) + '</b></span><span>الأكبر: <b>' + f2(Math.max(...nums)) + '</b></span><span>الأصغر: <b>' + f2(Math.min(...nums)) + '</b></span>';
    }
    el.innerHTML = h + '<span class="xh">Ctrl+C للنسخ · Esc للإلغاء</span><button aria-label="إلغاء التحديد" title="إلغاء التحديد">×</button>';
  }

  // while dragging: follow the pointer, and scroll the table box or the page when the pointer is near its edge
  function tick() {
    raf = 0; if (!dragging || !start) return;
    const table = tableOf(start.td); if (!table || !start.td.isConnected) return;
    const box = table.closest('.tw'); const q = box.getBoundingClientRect(); let moved = false;
    if (last.y > q.bottom - 28 && box.scrollTop + box.clientHeight < box.scrollHeight) { box.scrollTop += 18; moved = true; }
    else if (last.y < q.top + 28 && box.scrollTop > 0) { box.scrollTop -= 18; moved = true; }
    const side = Math.abs(last.x - start.x) > 40; if (side && last.x > q.right - 28 && box.scrollLeft + box.clientWidth < box.scrollWidth) { box.scrollLeft += 18; moved = true; }
    else if (side && last.x < q.left + 28 && box.scrollLeft !== 0 && box.scrollWidth > box.clientWidth) { box.scrollLeft -= (document.dir === 'rtl' || getComputedStyle(box).direction === 'rtl') ? -18 : 18; moved = true; }
    if (last.y > innerHeight - 28) { scrollBy(0, 18); moved = true; } else if (last.y < 28 && scrollY > 0) { scrollBy(0, -18); moved = true; }
    setSel(pick(table, start.td, last.x, last.y));
    if (moved) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

  document.addEventListener('mousedown', (ev) => {
    if (ev.button !== 0) return;
    if (ev.target.closest('#xbar')) return;
    const td = ev.target.closest && ev.target.closest('td');
    if (!td || !tableOf(td) || inField(ev.target)) { if (sel.size) clear(); start = null; return; }
    const table = tableOf(td);
    if (ev.shiftKey && anchor && anchor.isConnected && tableOf(anchor) === table) { // extend from the last cell
      ev.preventDefault(); const a = anchor.getBoundingClientRect(), b = td.getBoundingClientRect();
      setSel(pickRect(table, { l: Math.min(a.left, b.left), r: Math.max(a.right, b.right), t: Math.min(a.top, b.top), b: Math.max(a.bottom, b.bottom) })); suppressUntil = Date.now() + 300; return;
    }
    if (ev.ctrlKey || ev.metaKey) { // add or remove one cell
      ev.preventDefault(); if (sel.size && ![...sel].every((c) => tableOf(c) === table)) clear(); mark(td, !sel.has(td)); anchor = td; bar(); suppressUntil = Date.now() + 300; return;
    }
    clear(); anchor = td; start = { td, x: ev.clientX, y: ev.clientY }; dragging = false;
  }, true);
  document.addEventListener('mousemove', (ev) => {
    if (!start) return;
    if (ev.buttons !== 1) { start = null; if (dragging) { dragging = false; document.body.classList.remove('xdrag'); } return; }
    last = { x: ev.clientX, y: ev.clientY };
    if (!dragging) {
      const over = ev.target.closest && ev.target.closest('td');
      if (Math.abs(ev.clientX - start.x) + Math.abs(ev.clientY - start.y) < 5 || !over || over === start.td || tableOf(over) !== tableOf(start.td)) return;
      dragging = true; document.body.classList.add('xdrag'); try { getSelection().removeAllRanges(); } catch (e) { /* none */ }
    }
    wake();
  }, true);
  document.addEventListener('mouseup', () => {
    if (dragging) { suppressUntil = Date.now() + 300; if (sel.size) anchor = start.td; }
    dragging = false; start = null; document.body.classList.remove('xdrag');
  }, true);
  // a drag must not count as a click on the row (it would open the entry)
  document.addEventListener('click', (ev) => { if (Date.now() < suppressUntil && ev.target.closest && ev.target.closest('.tw table')) { ev.stopImmediatePropagation(); ev.preventDefault(); } }, true);
  document.addEventListener('selectstart', (ev) => { if (dragging) ev.preventDefault(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && sel.size) clear(); });
  document.addEventListener('copy', (ev) => {
    if (!sel.size) return; const a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return;
    const rows = new Map(); [...sel].forEach((c) => { const tr = c.parentElement; (rows.get(tr) || rows.set(tr, []).get(tr)).push(c); });
    const table = tableOf([...sel][0]); const order = table ? [...table.rows] : [...rows.keys()];
    const lines = order.filter((tr) => rows.has(tr)).map((tr) => rows.get(tr).sort((x, y) => x.cellIndex - y.cellIndex).map(plain).join('\t'));
    ev.clipboardData.setData('text/plain', lines.join('\n')); ev.preventDefault(); if (typeof toast === 'function') toast('اتنسخت ' + sel.size + ' خانة');
  });
  // a redraw of the screen replaces the cells: drop the selection with them
  const watch = () => { if (sel.size && [...sel].some((c) => !c.isConnected)) clear(); };
  const mo = new MutationObserver(watch);
  ['root', 'modal'].forEach((id) => { const e = document.getElementById(id); if (e) mo.observe(e, { childList: true, subtree: true }); });
})();

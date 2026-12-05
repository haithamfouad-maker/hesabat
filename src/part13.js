
// ---------- search box above every table + halalas display switch
function tableSearch() {
  $$('#root .tw').forEach((tw, i) => {
    if (tw.dataset.srch || tw.closest('.box')) return;
    const tb = tw.querySelector('tbody'); if (!tb || tb.rows.length < 6) return;
    tw.dataset.srch = '1';
    const key = route().page + ':' + i; UI.tq = UI.tq || {};
    const box = document.createElement('div'); box.className = 'noprint'; box.style.cssText = 'margin-bottom:10px';
    box.innerHTML = '<input class="in" type="search" placeholder="بحث في الجدول…" style="max-width:340px" aria-label="بحث في الجدول">';
    tw.parentNode.insertBefore(box, tw);
    const inp = box.firstChild; inp.value = UI.tq[key] || '';
    const norm = (s) => String(s).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[,\s]+/g, ' ');
    const run = () => {
      const q = norm(inp.value.trim()); UI.tq[key] = inp.value;
      Array.from(tb.rows).forEach((tr) => {
        if (tr.classList.contains('tot')) return;
        const txt = norm(tr.innerText + ' ' + Array.from(tr.querySelectorAll('input,select')).map((x) => x.value).join(' '));
        tr.style.display = !q || q.split(' ').every((w) => txt.includes(w)) ? '' : 'none';
      });
    };
    inp.oninput = run; if (inp.value) run();
  });
}
function decSwitch() {
  const w = $('#root .homewrap') || $('#root main'); if (!w || $('#decCard')) return;
  w.insertAdjacentHTML('beforeend', '<div class="card row" id="decCard" style="justify-content:space-between;gap:10px"><div><b>إظهار الهللات</b><div class="sub">عرض كل الأرقام بكسرين عشريين في كل الشاشات (الحسابات نفسها دايمًا بالهللة)</div></div><button class="chip' + (SHOWDEC() ? ' on' : '') + '" id="decT">' + (SHOWDEC() ? 'مفعّل' : 'مقفول') + '</button></div>');
  $('#decT').onclick = () => { try { localStorage.setItem('hesabat-dec', SHOWDEC() ? '0' : '1'); } catch (e) { logErr(e, 'part13:28'); } render(); };
}
render = hook('render', render, function (next) { next(); try { tableSearch(); if (route().page === 'data') decSwitch(); } catch (e) { ERRORS.push({ t: new Date().toISOString(), m: 'ui: ' + e.message }); } });

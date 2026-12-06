
// ================= v4.11 — tables: frozen first column with a solid background, and headers that stay visible
// The first column was sticky but see-through (the row backgrounds didn't reach it), so numbers slid under the
// names. Column titles were sticky inside the table box, which never scrolls up or down, so they left the screen
// with the page. Now each table box scrolls on its own (at most the screen's height) and keeps its titles on top.
(function () {
  const css = `
:where(.tw) :where(thead,tbody,tfoot){background:inherit}
:where(.tw) :where(td:first-child,th:first-child){box-shadow:-1px 0 0 var(--line)}
.tw{max-height:calc(100dvh - 90px);overflow:auto}
.tw tr.payg{background:var(--line2,#EEECE6)}
.tw th{z-index:2}
.tw th:first-child{z-index:3}
.tw td:first-child{z-index:1}
@media print{.tw{max-height:none!important;overflow:visible!important}}`;
  const st = document.createElement('style'); st.id = 'tableCss'; st.textContent = css; document.head.appendChild(st);
})();

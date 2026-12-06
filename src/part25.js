
// ================= v4.10 — button feedback: every press shows, and a save can't be pressed twice by accident
// hover lifts the button, a press sinks it and sends a ring out; save-like buttons show "جارٍ..." with a
// spinner and ignore a second press for a moment, so the same entry can't be saved twice.
(function () {
  const css = `
@media (hover:hover){button:not(:disabled):hover,.btn:not(:disabled):hover{filter:brightness(.94);box-shadow:0 3px 10px rgba(20,22,27,.14);transform:translateY(-1px)}}
button,.btn,a.nav{transition:transform .1s ease,filter .15s,box-shadow .15s,background .15s}
button:not(:disabled):active,.btn:not(:disabled):active{transform:scale(.93)!important;filter:brightness(.88)}
.tap{animation:tapRing .45s ease-out}
@keyframes tapRing{0%{box-shadow:0 0 0 0 rgba(14,107,99,.55)}100%{box-shadow:0 0 0 12px rgba(14,107,99,0)}}
a.nav.tap{animation:tapBg .45s ease-out}
@keyframes tapBg{0%{background:rgba(14,107,99,.35)}100%{background:transparent}}
.btn.busy{pointer-events:none;opacity:.8;position:relative}
.btn.busy:after{content:'';width:14px;height:14px;border:2px solid currentColor;border-top-color:transparent;border-radius:50%;display:inline-block;animation:spin .7s linear infinite;margin-inline-start:6px}
@keyframes spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.tap,a.nav.tap{animation:none}.btn.busy:after{animation:none}}`;
  const st = document.createElement('style'); st.id = 'tapCss'; st.textContent = css; document.head.appendChild(st);
  const SAVE = /حفظ|احفظ|سجّل|سجل|ترحيل|رحّل|اعتمد|صرف|استعاد|طبّق|تطبيق|احذف|امسح/;
  let lockUntil = 0;
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('button, .btn, a.nav'); if (!b || b.disabled) return;
    const save = b.tagName !== 'A' && SAVE.test(b.textContent || '');
    if (save && Date.now() < lockUntil) { ev.stopImmediatePropagation(); ev.preventDefault(); return; } // second press while the first is still working
    b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap');
    setTimeout(() => b.classList.remove('tap'), 500);
    if (save) {
      lockUntil = Date.now() + 900; b.classList.add('busy');
      setTimeout(() => { b.classList.remove('busy'); }, 900);
    }
  }, true);
})();

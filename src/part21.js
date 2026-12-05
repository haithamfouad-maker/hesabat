// ================= v4.2 — "أبو جداول" look + new tools (editor first; viewers only when shared from settings)
const LSx = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { logErr(e, 'part21:2'); } } };
const isViewer = () => typeof Cloud !== 'undefined' && !!Cloud.ro;
function betaShared(cid) { const b = cid && book(cid); return !!(b && b.settings && b.settings.betaAll); }
function betaOn(cid) {
  if (LSx.get('hesabat-beta', '1') === '0') return false;
  if (!isViewer()) return true;
  if (cid) return betaShared(cid);
  return DB.companies.some((c) => betaShared(c.id));
}
const darkOn = () => LSx.get('hesabat-dark', '0') === '1';
const denseOn = () => LSx.get('hesabat-dense', '0') === '1';
const fpar = (v) => (v < -0.004 ? '(' + f2(-v) + ')' : f2(v)); // accounting style: negatives in parentheses
const fpar0 = (v) => (v < -0.004 ? '(' + f0(-v) + ')' : f0(v));
const DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const dObj = (s) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const dayLabel = (s) => DAYS[dObj(s).getDay()] + ' ' + (+s.slice(8, 10)) + ' ' + MONTHS[+s.slice(5, 7) - 1];
const nrm = (s) => (typeof tagNorm === 'function' ? tagNorm(s) : String(s || '').toLowerCase());
const BRC = ['#0F7B5F', '#4A78C2', '#9B7BD0', '#D98B2B', '#C2477A', '#3F8F9E'];

// ---------- styles (all scoped under body.beta, so the old look is untouched when it's off)
(function () {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Readex+Pro:wght@300;400;500;600;700&family=Reem+Kufi:wght@500;600;700&display=swap'; document.head.appendChild(l);
  const s = document.createElement('style'); s.id = 'betaCss'; s.textContent = `
body.beta{--bg:#F5F6F8;--card:#FFFFFF;--ink:#17202E;--mute:#5B6575;--line:#DFE3EA;--line2:#ECEFF3;--acc:#0F7B5F;--acc2:#0B5E48;--accs:#DDF1EA;--dark:#17202E;--dark2:#222D3E;--dark3:#2B3749;--warn:#8A5A00;--warns:#FFF4D6;--bad:#B42318;--bads:#FDECEA;--amber:#F0B429;--gold:#F0B429;--surf2:#F8F9FB;--hov:#FFF6DD;--side:#17202E;font-family:'Readex Pro','IBM Plex Sans Arabic',system-ui,sans-serif;font-size:14.5px}
body.beta.dark{--bg:#0E131B;--card:#161D29;--ink:#E7EBF1;--mute:#98A2B3;--line:#283244;--line2:#1F2836;--acc:#34C29A;--acc2:#8BE3C9;--accs:#133A31;--dark:#0B1018;--dark2:#1B2433;--dark3:#232D3E;--warn:#F5C969;--warns:#3A2F12;--bad:#F2796B;--bads:#3A1D1C;--surf2:#1A2230;--hov:#2E2914;--side:#0B1018;color-scheme:dark}
body.beta button,body.beta input,body.beta select,body.beta textarea{font-family:inherit;color:var(--ink)}
body.beta h1{font-family:'Reem Kufi','Readex Pro',sans-serif;font-weight:600;font-size:30px;letter-spacing:0}
body.beta h2{font-weight:600;font-size:17px}
body.beta .side{background:var(--side)}
body.beta .co{background:transparent;border-bottom:1px solid #2A3546;border-radius:0;padding:6px 4px 16px}
body.beta .logo{border-radius:12px;color:#17202E;background:var(--gold) !important}
body.beta .nav{color:#C3CAD6;border-radius:10px}
body.beta .nav:hover{background:#222D3E;color:#fff}
body.beta .nav.on{background:#222D3E;color:#fff;font-weight:600;box-shadow:inset -3px 0 0 var(--gold)}
body.beta .navsec{color:#7E889A}
body.beta .side .status{border-color:#2A3546}
body.beta .card{border-radius:16px;border-color:var(--line);background:var(--card)}
body.beta .btn,body.beta .seg,body.beta .chip,body.beta .toggle,body.beta .in,body.beta .search,body.beta .cocard,body.beta .homehead,body.beta .acx-list,body.beta .ddp,body.beta .modal .box,body.beta .mtop .iconbtn,body.beta :where(.tw) table{background:var(--card)}
body.beta .in{border-color:var(--line);border-radius:10px}
body.beta .btn{border-color:var(--line);border-radius:10px}
body.beta .btn.p,body.beta .seg button.on,body.beta .chip.on{background:var(--ink);border-color:var(--ink);color:var(--card)}
body.beta .btn.a{background:var(--acc);border-color:var(--acc);color:#fff}
body.beta .chip.g.on{background:var(--accs);border-color:var(--acc);color:var(--acc2)}
body.beta th{background:var(--surf2);color:var(--mute);font-weight:500}
body.beta tr.click:hover td,body.beta .click:hover td,body.beta .ddt tbody tr:not(.tot):hover td{background:var(--surf2)}
body.beta td[data-dd]:hover,body.beta .ddi:hover{background:var(--hov) !important;color:var(--ink)}
body.beta tr.tot td{background:var(--line2)}
body.beta .tag.w,body.beta .note.w{color:var(--warn)}
body.beta .plt tr.pls td{background:var(--surf2)}body.beta .plt tr.plg td{background:var(--card)}body.beta .plt tr.pld td{background:var(--card);color:var(--mute)}body.beta .plt tr.plgp td{background:var(--accs)}
body.beta .plt tr.tot td{background:var(--ink);color:var(--card)}
body.beta .kpi.d{background:var(--dark2)}
body.beta tr.rdet td{color:var(--mute)}
body.beta .modal{background:rgba(10,14,20,.5)}
body.beta.dark .side .status .ok{color:#7FE0C4}
body.beta.dense td{padding:6px 10px;font-size:13.5px}body.beta.dense th{padding:7px 10px}body.beta.dense .card{padding:14px}
/* tools in the sidebar */
.btools{display:flex;flex-wrap:wrap;gap:6px}
.btools button,body.beta .btools button{flex:1 1 auto;min-height:36px;border:1px solid #2F3A4D;background:transparent;color:#C3CAD6;border-radius:10px;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 10px;font-family:inherit}
.btools button:hover,body.beta .btools button:hover{background:#222D3E;color:#fff}.btools button.on,body.beta .btools button.on{border-color:var(--gold,#F0B429);color:#F0B429}
.side.rail .btools{display:none}
.btools kbd{font-family:inherit;font-size:11px;border:1px solid #3A465A;border-radius:5px;padding:0 4px;color:#98A2B3}
/* dashboard */
.bd-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:14px}
.bstrip{display:grid;grid-template-columns:1.35fr 1fr 1fr 1fr;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}
.bstrip>div{padding:18px 22px;border-left:1px solid var(--line);display:flex;flex-direction:column;gap:6px;min-width:0}
.bstrip>div:last-child{border-left:0}
.bstrip .k{font-size:13px;color:var(--mute)}.bstrip .v{font-size:30px;font-weight:600;letter-spacing:-.5px;text-align:right}
.bstrip .hero .v{font-size:40px;color:var(--acc)}.bstrip .hero.neg .v{color:var(--bad)}
.bstrip .d{font-size:12.5px;color:var(--mute)}.d.up{color:var(--acc)}.d.dn{color:var(--bad)}
.bgrid{display:grid;grid-template-columns:minmax(0,2.1fr) minmax(0,1fr);gap:16px;align-items:start}
.bgrid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
.bh{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:12px}
.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}
.cal .wd{font-size:12px;color:var(--mute);text-align:center;padding-bottom:2px}
.cal .c{border-radius:10px;padding:8px 9px;min-height:74px;display:flex;flex-direction:column;justify-content:space-between;gap:4px;background:var(--line2);position:relative;cursor:pointer;transition:transform .12s}
.cal .c:hover{transform:translateY(-2px)}
.cal .c .dn{font-size:11.5px;color:var(--mute);text-align:left}.cal .c .dv{font-weight:600;font-size:14.5px;direction:ltr;text-align:right}
.cal .c.fut,.cal .c.nil{background:transparent;border:1.5px dashed var(--line);cursor:default}.cal .c.fut:hover,.cal .c.nil:hover{transform:none}
.cal .c.nil .dv{color:var(--bad);font-size:12px;font-weight:500;direction:rtl}
.cal .c.tod{outline:2px solid var(--gold);outline-offset:1px}
.cal .c .mix{display:flex;height:4px;border-radius:3px;overflow:hidden;background:rgba(255,255,255,.4)}
.cal .c.l4 .dn,.cal .c.l4 .dv{color:#fff}
.legend{display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:var(--mute);margin-top:12px;align-items:center}.legend i{width:10px;height:10px;border-radius:3px;display:inline-block;margin-left:5px;vertical-align:middle}
.wl{display:grid;gap:12px}.wl a{text-decoration:none;color:inherit;display:grid;gap:5px}
.wl .r{display:flex;justify-content:space-between;gap:8px;font-size:14px}.wl .r b{font-weight:600}
.wl .t{height:5px;border-radius:3px;background:var(--line2);position:relative;overflow:hidden}.wl .t i{position:absolute;right:0;top:0;bottom:0;background:var(--ink);border-radius:3px}.wl .t i.n{background:var(--bad)}
.hb{display:grid;grid-template-columns:minmax(90px,auto) 1fr auto;gap:10px 14px;align-items:center}
.hb .t{height:22px;border-radius:6px;background:var(--line2);overflow:hidden;position:relative}.hb .t i{position:absolute;right:0;top:0;bottom:0;background:var(--dark2);border-radius:6px}.hb .t i.g{background:var(--gold)}
body.beta.dark .hb .t i{background:#5A6F95}body.beta.dark .hb .t i.g{background:var(--gold)}
.brt td{font-size:14.5px}.brt .nb{display:flex;align-items:center;gap:10px;justify-content:flex-end}.brt .nb i{display:block;height:5px;border-radius:3px;background:var(--acc)}
.num.neg,.neg{color:var(--bad)}
@media (max-width:1100px){.bgrid{grid-template-columns:minmax(0,1fr)}}
@media (max-width:820px){.bstrip{grid-template-columns:1fr 1fr}.bstrip>div{border-left:0;border-bottom:1px solid var(--line)}.bstrip .hero{grid-column:1/-1}.bstrip .v{font-size:22px}.bstrip .hero .v{font-size:32px}.bgrid2{grid-template-columns:minmax(0,1fr)}.cal{gap:4px}.cal .c{min-height:52px;padding:5px}.cal .c .dv{font-size:11px}.cal .c .dn{font-size:10px}.cal .wd{font-size:10px}.cal .c.nil .dv{font-size:9.5px;line-height:1.2}}
/* ledger */
.ldg td{vertical-align:middle}
.ldg tr.lgd td{background:var(--surf2);font-size:12.5px;color:var(--mute);font-weight:600;padding:8px 12px;cursor:default}
.ldg tr.lgd td b{color:var(--ink)}
.ldg td.kd{box-shadow:inset -4px 0 0 var(--kc,#98A2B3)}
.ldg .kt{font-weight:600;font-size:13.5px}.ldg .ks{font-size:12px;color:var(--mute)}
.ldg tr.ke{--kc:#D98B2B}.ldg tr.kr{--kc:#0F7B5F}.ldg tr.kt{--kc:#4A78C2}.ldg tr.ka{--kc:#9B7BD0}.ldg tr.kj{--kc:#98A2B3}
.ldg .ra{opacity:0;transition:opacity .12s;white-space:nowrap}.ldg tr:hover .ra,.ldg tr:focus-within .ra{opacity:1}
@media (hover:none){.ldg .ra{opacity:1}}
body.ro [data-dup],body.ro #mDup,body.ro .favs,body.ro #trashBtn{display:none !important}
/* search */
.ks-in{display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--line);padding:4px 4px 12px}
.ks-in input{flex:1;border:0;outline:0;font-size:18px;background:transparent;min-width:0;color:var(--ink);font-family:inherit}
.ks-g{font-size:12px;color:var(--mute);font-weight:600;padding:10px 10px 4px}
.ks-o{display:flex;justify-content:space-between;gap:12px;padding:9px 10px;border-radius:9px;cursor:pointer;font-size:14px}
.ks-o.on{background:var(--hov,#FFF4DC)}.ks-o .sub{white-space:nowrap}
kbd.k{font-family:inherit;font-size:11px;border:1px solid var(--line);border-radius:5px;padding:1px 6px;color:var(--mute)}
/* favourites + calculator */
.favs{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px;align-items:center}
.fav{flex:none;display:inline-flex;align-items:center;gap:6px;border:1px solid #F3D27A;background:#FFF6DA;color:#5C4300;border-radius:999px;padding:0 6px 0 14px;min-height:38px;font-size:13.5px;cursor:pointer;font-family:inherit}
body.beta.dark .fav{background:#3A2F12;border-color:#6B5520;color:#F5D98C}
.fav .x{border:0;background:transparent;color:inherit;opacity:.55;cursor:pointer;font-size:15px;padding:0 4px}.fav .x:hover{opacity:1}
.fav.add{border-style:dashed;background:transparent;padding:0 14px}
.calctip{position:fixed;z-index:150;background:var(--ink,#17202E);color:var(--card,#fff);font-size:12.5px;border-radius:8px;padding:4px 10px;pointer-events:none;direction:rtl}
/* bottom bar (phones) */
.bbar{display:none}
@media (max-width:820px){
 body.beta .bbar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:45;background:var(--card);border-top:1px solid var(--line);padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
 .bbar a,.bbar button,body.beta .bbar button{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11.5px;color:var(--mute);text-decoration:none;border:0;background:transparent;font-family:inherit;padding:4px 0;cursor:pointer}
 .bbar .on{color:var(--ink);font-weight:600}.bbar .on svg{color:var(--acc)}
 body.beta .main{padding-bottom:96px}
 body.beta .toast{bottom:84px}
 body.beta .ldg .hide-m{display:none}
}
@media print{.bbar,.btools,.favs{display:none !important}}
/* month-close wizard */
.wz{display:grid;grid-template-columns:minmax(260px,330px) minmax(0,1fr);gap:16px;align-items:start}
.wz .st{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px}
.wz .st .ic{width:28px;height:28px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;border:1.5px solid var(--line);color:var(--mute)}
.wz .st.ok .ic{background:var(--accs);border-color:var(--accs);color:var(--acc)}
.wz .st.w{background:var(--warns)}.wz .st.w .ic{background:var(--gold);border-color:var(--gold);color:#17202E}
.wz .st .t{flex:1;font-size:14px;line-height:1.5}.wz .st .t .sub{display:block}
.wzl,body.beta .card.wzl{background:#17202E;color:#fff;border:0}body.beta.dark .card.wzl{background:#222D3E}.wzl .sub{color:#B9C1CE}.wzl h2{color:#fff}
@media (max-width:900px){.wz{grid-template-columns:minmax(0,1fr)}}
`;
  document.head.appendChild(s);
})();

// ---------- body classes + sidebar tools + phone bar, on every render
let RENDERING21 = 0;
render = hook('render', render, function (next) {
  const r = route(); const on = betaOn(r.cid);
  document.body.classList.toggle('beta', on);
  document.body.classList.toggle('dark', on && darkOn());
  document.body.classList.toggle('dense', on && denseOn());
  RENDERING21++; let o; try { o = next.apply(this, [].slice.call(arguments, 1)); } finally { RENDERING21--; }
  try { betaChrome(r, on); } catch (e) { ERRORS.push({ t: new Date().toISOString(), m: 'beta: ' + e.message, s: e.stack }); }
  return o;
});
function betaChrome(r, on) {
  const side = $('#side'), st = $('#status');
  if (side && st && !$('.btools', side)) {
    let h = '';
    if (on) h += '<button data-bt="search" title="بحث شامل (Ctrl+K)">' + ic('search', 15) + 'بحث <kbd>Ctrl K</kbd></button><button data-bt="dark" class="' + (darkOn() ? 'on' : '') + '">' + (darkOn() ? '☀ نهاري' : '☾ ليلي') + '</button>';
    if (!isViewer()) h += '<button data-bt="beta" class="' + (on ? 'on' : '') + '" title="الشكل الجديد يظهر لك انت بس لحد ما تفعّله للمشاهدين من الإعدادات">' + (on ? 'الشكل الجديد ✓' : 'جرّب الشكل الجديد') + '</button>';
    if (h) st.insertAdjacentHTML('beforebegin', '<div class="btools noprint">' + h + '</div>');
  }
  $$('[data-bt]').forEach((x) => x.onclick = () => {
    const k = x.dataset.bt;
    if (k === 'search') return openSearch(route().cid);
    if (k === 'dark') LSx.set('hesabat-dark', darkOn() ? '0' : '1');
    if (k === 'beta') { LSx.set('hesabat-beta', on ? '0' : '1'); toast(on ? 'رجعت للشكل القديم' : 'الشكل الجديد اشتغل — ظاهر لك انت بس'); }
    render();
  });
  // phone: search icon in the top bar + bottom bar
  const mt = $('.mtop');
  if (on && mt && !$('[data-bt2]', mt)) { mt.insertAdjacentHTML('beforeend', '<button class="iconbtn" data-bt2="1" aria-label="بحث">' + ic('search') + '</button>'); $('[data-bt2]', mt).onclick = () => openSearch(route().cid); }
  const old = $('.bbar'); if (old) old.remove();
  if (on && r.cid) {
    const c = r.cid; const p = r.page;
    const items = isViewer() ? [['dash', 'dash', 'الرئيسية'], ['entries', 'list', 'الحركات'], ['ready', 'chart', 'التقارير'], ['pl', 'scale', 'قائمة الدخل']] : [['expense', 'exp', 'مصروف'], ['revenue', 'rev', 'إيراد'], ['entries', 'list', 'الحركات'], ['ready', 'chart', 'التقارير']];
    document.body.insertAdjacentHTML('beforeend', '<nav class="bbar noprint" aria-label="اختصارات">' + items.map(([k, i, l]) => '<a href="#/c/' + c + '/' + k + '" class="' + (p === k ? 'on' : '') + '">' + ic(i, 20) + l + '</a>').join('') + '<button data-act="side">' + ic('menu', 20) + 'المزيد</button></nav>');
  }
}
if (!ICON.search) ICON.search = '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>';

// ---------- settings: share the new look/tools with the owner & manager
vSettings = hook('vSettings', vSettings, function (next, r) {
  const h = next(r); if (isViewer()) return h;
  const b = book(r.cid); const on = !!(b.settings && b.settings.betaAll);
  const card = '<div class="card grid" style="gap:10px" id="betaCard"><div class="row"><h2 class="sp">المزايا الجديدة (الشكل الجديد والأدوات)</h2><button class="toggle' + (on ? ' on' : '') + '" id="betaAll"><i></i>إظهار المزايا الجديدة للمشاهدين</button></div><div class="sub" style="line-height:1.8">' + (on ? 'المالك والمدير بيشوفوا الشكل الجديد دلوقتي.' : 'الشكل الجديد والأدوات الجديدة ظاهرين لك انت بس. لما تخلّص تجربتها شغّل الزرار ده، فيظهروا للمالك والمدير كمان.') + '</div></div>';
  const i = h.indexOf('<div class="card'); return i < 0 ? h : h.slice(0, i) + card + h.slice(i);
});
AFTER.settings = hook('AFTER.settings', AFTER.settings, (next, r) => {
  next(r);
  const t = $('#betaAll'); if (t) t.onclick = () => { const b = book(r.cid); b.settings = b.settings || {}; b.settings.betaAll = !b.settings.betaAll; save(); toast(b.settings.betaAll ? 'المزايا الجديدة بقت ظاهرة للمشاهدين' : 'المزايا الجديدة رجعت ليك انت بس'); render(); };
});

// ---------- dashboard (أبو جداول): figure strip with comparisons, sales calendar, wallets, branches, top items
const shiftDay = (d, n) => { const k = addMonths(d.slice(0, 7), n); const ld = lastDay(k); const dd = k + '-' + d.slice(8, 10); return dd > ld ? ld : dd; };
function dashFigures(b, from, to, flt) {
  let rev = 0, oth = 0, exp = 0;
  iterLines(b, { from, to }).forEach(({ l }) => { const a = acc(b, l.a); if (!a || (flt && l.b !== flt)) return; if (a.type === 'revenue') { if (isOtherRev(b, a)) oth += l.cr - l.dr; else rev += l.cr - l.dr; } else if (a.type === 'expense') exp += l.dr - l.cr; });
  return { sales: r2(rev), oth: r2(oth), exp: r2(exp), net: r2(rev + oth - exp) };
}
function pctTxt(cur, prev, goodUp) {
  if (!prev || Math.abs(prev) < 0.01) return '';
  const p = (cur - prev) / Math.abs(prev) * 100; if (!isFinite(p)) return '';
  const up = p >= 0; const good = goodUp ? up : !up;
  return '<span class="d ' + (good ? 'up' : 'dn') + '">' + (up ? '↑ ' : '↓ ') + Math.abs(p).toFixed(1) + '%</span>';
}
function vDashB(r) {
  const c = company(r.cid), b = book(r.cid);
  if (UI.dashCid !== r.cid) { UI.dashCid = r.cid; UI.dashBr = 'all'; }
  const PR = perRange(); const br = UI.dashBr; const flt = br === 'all' ? null : br;
  const tday = today(); const cut = PR.to > tday && PR.from <= tday ? tday : PR.to; // compare like-for-like: up to the same day
  const cur = dashFigures(b, PR.from, PR.to, flt);
  const pFrom = shiftDay(PR.from, -1), pTo = shiftDay(cut, -1); const prev = dashFigures(b, pFrom, pTo, flt);
  const prevName = MONTHS[+pFrom.slice(5, 7) - 1];
  const sameDay = cut !== PR.to || ym(PR.from) !== ym(PR.to) ? '' : '';
  const brObj = flt && b.branches.find((x) => x.id === flt); const isMain = brObj && !brObj.sells;
  const sym = esc(c.sym || ''); const bn = flt ? ' · ' + branchName(b, flt) : '';
  const DR = (e, l, a) => (!flt || l.b === flt) && a.type === 'revenue' && !isOtherRev(b, a) ? l.cr - l.dr : 0;
  const DE = (e, l, a) => (!flt || l.b === flt) && a.type === 'expense' ? l.dr - l.cr : 0;
  const DN = (e, l, a) => (!flt || l.b === flt) ? (a.type === 'revenue' ? l.cr - l.dr : a.type === 'expense' ? -(l.dr - l.cr) : 0) : 0;
  const liqIds = wallets(b).map((a) => a.id); const liq = wallets(b).reduce((t, a) => t + walletSigned(b, a), 0);
  const tabs = allBranches(b).length > 1 ? '<div class="seg" role="tablist">' + [['all', 'كل الفروع']].concat(allBranches(b).map((x) => [x.id, x.name])).map(([id, l]) => '<button role="tab" aria-selected="' + (id === br) + '" class="' + (id === br ? 'on' : '') + '" data-br="' + id + '">' + esc(l) + '</button>').join('') + '</div>' : '';
  const netP = prev.net ? (cur.net - prev.net) / Math.abs(prev.net) * 100 : null;
  const netCmp = netP === null || !isFinite(netP) ? '<span class="d">' + (prev.net ? '' : 'مفيش أرقام للمقارنة في ' + prevName) + '</span>' : '<span class="d ' + (netP >= 0 ? 'up' : 'dn') + '">' + (netP >= 0 ? 'أعلى' : 'أقل') + ' من ' + prevName + (cut !== PR.to ? ' في نفس اليوم' : '') + ' بـ ' + Math.abs(netP).toFixed(0) + '%</span>';
  const strip = '<div class="bstrip">' +
    (isMain ? '<div class="hero"><span class="k">الرئيسي</span><b style="font-size:18px">مركز مصروفات، مش فرع بيع</b><span class="d">مصروفاته بتتعرض منفصلة</span></div>' :
      '<div class="hero ddk' + (cur.net < 0 ? ' neg' : '') + '"' + dd({ t: 'صافي الربح' + bn, from: PR.from, to: PR.to, x: cur.net, f: DN }) + '><span class="k">صافي الربح · ' + esc(perLabel()) + '</span><span class="v num">' + fpar(cur.net) + '</span>' + netCmp + '</div>') +
    (isMain ? '' : '<div class="ddk"' + dd({ t: 'المبيعات' + bn, from: PR.from, to: PR.to, x: cur.sales, f: DR }) + '><span class="k">المبيعات</span><span class="v num">' + fpar0(cur.sales) + '</span>' + (pctTxt(cur.sales, prev.sales, true) || '<span class="d">' + sym + '</span>') + '</div>') +
    '<div class="ddk"' + dd({ t: 'المصروفات' + bn, from: PR.from, to: PR.to, x: cur.exp, f: DE }) + '><span class="k">المصروفات</span><span class="v num">' + fpar0(cur.exp) + '</span>' + (pctTxt(cur.exp, prev.exp, false) || '<span class="d">' + (flt ? 'مصروفات الفرع' : 'كل الفروع والرئيسي') + '</span>') + '</div>' +
    '<div class="ddk"' + dd({ t: 'النقدية', sub: 'البنوك والخزائن والعُهد والتطبيقات', x: liq, f: ddAccs(liqIds, 1) }) + '><span class="k">النقدية الآن</span><span class="v num">' + fpar0(liq) + '</span><span class="d">في ' + liqIds.length + ' حسابات</span></div>' +
    (cur.oth ? '' : '') + '</div>' + (cur.oth && !isMain ? '<div class="sub" style="margin-top:-8px">الصافي فيه إيرادات أخرى (زي الخصم المكتسب) ' + f2(cur.oth) + ' — مش محسوبة في المبيعات.</div>' : '');
  // sales calendar for the month of the period's end
  const M = ym(cut), nd = +lastDay(M).slice(8), sells = sellBranches(b).filter((x) => !flt || x.id === flt);
  const perDay = {}; iterLines(b, { from: M + '-01', to: lastDay(M) }).forEach(({ e, l }) => { const a = acc(b, l.a); if (!a || a.type !== 'revenue' || isOtherRev(b, a)) return; if (flt && l.b !== flt) return; const k = e.date; perDay[k] = perDay[k] || { t: 0 }; perDay[k].t += l.cr - l.dr; perDay[k][l.b || '_'] = (perDay[k][l.b || '_'] || 0) + l.cr - l.dr; });
  const vals = Object.values(perDay).map((x) => x.t).filter((v) => v > 0).sort((x, y) => x - y); const q = (p) => vals.length ? vals[Math.min(vals.length - 1, Math.floor(p * vals.length))] : 0;
  const lv = (v) => v <= 0 ? 0 : v <= q(.25) ? 1 : v <= q(.5) ? 2 : v <= q(.8) ? 3 : 4;
  const shade = ['', 'color-mix(in srgb,var(--acc) 14%,var(--card))', 'color-mix(in srgb,var(--acc) 26%,var(--card))', 'color-mix(in srgb,var(--acc) 42%,var(--card))', 'color-mix(in srgb,var(--acc) 70%,var(--card))'];
  const first = (dObj(M + '-01').getDay() + 1) % 7; // Saturday first
  let cells = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'].map((d) => '<div class="wd">' + d + '</div>').join('') + '<div></div>'.repeat(first);
  for (let d = 1; d <= nd; d++) {
    const ds = M + '-' + pad(d); const x = perDay[ds]; const v = x ? r2(x.t) : 0;
    if (ds > tday) { cells += '<div class="c fut"><span class="dn">' + d + '</span></div>'; continue; }
    if (!(v > 0)) { cells += '<div class="c nil' + (ds === tday ? ' tod' : '') + '"><span class="dn">' + d + '</span><span class="dv">' + (sells.length ? 'مفيش إيراد' : '—') + '</span></div>'; continue; }
    const L = lv(v); const mix = sells.length > 1 ? '<div class="mix">' + sells.map((s, i) => '<i style="flex:' + Math.max(0, (x[s.id] || 0)) + ';background:' + BRC[i % BRC.length] + '"></i>').join('') + '</div>' : '';
    cells += '<div class="c l' + L + (ds === tday ? ' tod' : '') + '" style="background:' + shade[L] + '"' + dd({ t: 'مبيعات ' + dayLabel(ds) + bn, from: ds, to: ds, x: v, f: DR }) + ' title="' + esc(dayLabel(ds)) + '"><span class="dn">' + d + '</span><span class="dv">' + fk(v) + '</span>' + mix + '</div>';
  }
  const legend = '<div class="legend">' + (sells.length > 1 ? sells.map((s, i) => '<span><i style="background:' + BRC[i % BRC.length] + '"></i>' + esc(s.name) + '</span>').join('') : '') + '<span class="sp"></span><span>أفتح = مبيعات أقل · أغمق = أعلى</span></div>';
  // wallets
  const ws = wallets(b).map((a) => [a, walletSigned(b, a)]); const wmax = Math.max(1, ...ws.map(([, v]) => Math.abs(v)));
  const negs = negCustody(b);
  const wl = '<div class="wl">' + ws.map(([a, v]) => '<a href="#/c/' + c.id + '/wallet/' + a.id + '"><div class="r"><span>' + esc(a.name) + '</span><b class="num' + (v < 0 ? ' neg' : '') + '">' + fpar(v) + '</b></div><div class="t"><i class="' + (v < 0 ? 'n' : '') + '" style="width:' + Math.max(1.5, Math.abs(v) / wmax * 100) + '%"></i></div></a>').join('') + '</div>' + (negs.length ? '<div class="sub" style="margin-top:12px;line-height:1.7">' + negs.map(([a]) => esc(a.name)).join('، ') + ' بالسالب — غالبًا مصروف اتسجّل على مصدر غلط، أو العهدة محتاجة تتموّل.</div>' : '');
  // branches table
  const brs = allBranches(b).map((x) => { const f = dashFigures(b, PR.from, PR.to, x.id); return { x, f }; });
  const nmax = Math.max(1, ...brs.map((y) => Math.max(0, y.f.net)));
  const brT = allBranches(b).length > 1 && !flt ? '<div class="card"><div class="bh"><h2>الفروع</h2><span class="sub">الصافي = المبيعات − المصروفات</span></div><div class="tw"><table class="brt"><thead><tr><th>الفرع</th><th class="l">المبيعات</th><th class="l">المصروفات</th><th class="l">الصافي</th></tr></thead><tbody>' +
    brs.map(({ x, f }) => { const dBr = (fn) => (e, l, a) => l.b === x.id ? fn(e, l, a) : 0; const R0 = (e, l, a) => a.type === 'revenue' && !isOtherRev(b, a) ? l.cr - l.dr : 0, E0 = (e, l, a) => a.type === 'expense' ? l.dr - l.cr : 0, N0 = (e, l, a) => a.type === 'revenue' ? l.cr - l.dr : a.type === 'expense' ? l.cr - l.dr : 0;
      return '<tr><td style="font-weight:600' + (x.sells ? '' : ';color:var(--mute)') + '">' + esc(x.name) + '</td><td class="l num"' + (x.sells ? dd({ t: 'مبيعات ' + x.name, from: PR.from, to: PR.to, x: f.sales, f: dBr(R0) }) : '') + '>' + (x.sells ? f0(f.sales) : '—') + '</td><td class="l num"' + dd({ t: 'مصروفات ' + x.name, from: PR.from, to: PR.to, x: f.exp, f: dBr(E0) }) + '>' + f0(f.exp) + '</td><td class="l"' + dd({ t: 'صافي ' + x.name, from: PR.from, to: PR.to, x: f.net, f: dBr(N0) }) + '><div class="nb">' + (f.net > 0 ? '<i style="width:' + Math.round(f.net / nmax * 120) + 'px"></i>' : '') + '<b class="num' + (f.net < 0 ? ' neg' : '') + '">' + fpar0(f.net) + '</b></div></td></tr>'; }).join('') +
    '<tr class="tot"><td>الإجمالي</td><td class="l num">' + f0(cur.sales) + '</td><td class="l num">' + f0(cur.exp) + '</td><td class="l num' + (cur.net < 0 ? ' neg' : '') + '">' + fpar0(cur.net) + '</td></tr></tbody></table></div></div>' : '';
  // top expense items
  const items = {}; iterLines(b, { from: PR.from, to: PR.to }).forEach(({ l }) => { const a = acc(b, l.a); if (a && a.type === 'expense' && (!flt || l.b === flt)) items[a.id] = (items[a.id] || 0) + l.dr - l.cr; });
  const top = Object.entries(items).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).slice(0, 7); const tmax = top.length ? top[0][1] : 1;
  const topH = '<div class="card"><div class="bh"><h2>أكبر بنود الصرف</h2><span class="sub">' + esc(perLabel()) + bn + '</span></div>' + (top.length ? '<div class="hb">' + top.map(([id, v], i) => '<span>' + esc(acc(b, id).name) + '</span><div class="t ddi"' + dd({ t: acc(b, id).name + bn, from: PR.from, to: PR.to, x: v, acc: id, f: (e, l) => l.a === id && (!flt || l.b === flt) ? l.dr - l.cr : 0 }) + '><i class="' + (i ? '' : 'g') + '" style="width:' + Math.max(2, v / tmax * 100) + '%"></i></div><b class="num">' + f0(v) + '</b>').join('') + '</div>' : '<div class="empty">مفيش مصروفات في المدة دي</div>') + '</div>';
  // notices (drafts / follow-up), same as the old dashboard
  let note = '';
  try { const F = fuData(b); const ndr = (b.jdrafts || []).length; const old = F.acc.filter((x) => x.age > 30).length; const msgs = []; if (F.unsched.length) msgs.push('<b>' + F.unsched.length + '</b> مدفوع مقدمًا محتاج تسوية'); if (old) msgs.push('<b>' + old + '</b> مستحقات فاتت 30 يوم'); if (F.prevPayrollOpen) msgs.push('مرتبات ' + ymLabel(F.prevPayrollOpen) + ' لسه ما اترحّلتش');
    if (msgs.length && !isViewer()) note += '<a class="note w" href="#/c/' + r.cid + '/follow" style="display:block;text-decoration:none">' + msgs.join(' · ') + ' — اضغط للمتابعة</a>';
    if (ndr && !isViewer()) note += '<a class="note" href="#/c/' + r.cid + '/drafts" style="display:block;text-decoration:none">عندك <b>' + ndr + '</b> قيد في المسودات لسه ما اترحّلتش</a>'; } catch (e) { logErr(e, 'part21:269'); }
  const head = '<div class="bd-head"><div><div class="sub">' + esc(c.name) + (PR.to >= tday && PR.from <= tday ? ' · لحد ' + dayLabel(tday) : '') + '</div><h1>' + esc(perLabel()) + '</h1></div>' + tabs + '</div>';
  return layout(r, 'لوحة التحكم', head + periodBar() + note +
    (!b.entries.length ? '<div class="note">الشركة لسه مفيهاش بيانات. ابدأ من <a href="#/c/' + c.id + '/settings">الإعدادات</a>، وبعدين سجّل <a href="#/c/' + c.id + '/journal/open">الأرصدة الافتتاحية</a> وأول <a href="#/c/' + c.id + '/expense">مصروف</a>.</div>' : '') +
    strip +
    '<div class="bgrid">' + (sells.length ? '<div class="card"><div class="bh"><h2>مبيعات كل يوم · ' + esc(ymLabel(M)) + '</h2><span class="sub">اضغط على أي يوم تشوف قيوده</span></div><div class="cal">' + cells + '</div>' + legend + '</div>' : '<div class="card"><div class="empty">مفيش فروع بيع' + (flt ? ' في الاختيار ده' : '') + '</div></div>') +
    '<div class="card"><div class="bh"><h2>الفلوس فين دلوقتي</h2><a class="sub" href="#/c/' + c.id + '/wallets">التفاصيل</a></div>' + wl + '</div></div>' +
    '<div class="bgrid2">' + (brT || '') + topH + '</div>');
}
vDash = hook('vDash', vDash, function (next, r) { return betaOn(r.cid) ? vDashB(r) : next(r); });

// ---------- entries ledger: grouped by day, coloured edge by type, row actions
function kindCls(e) { if (e.kind === 'exp' && e.meta && e.meta.advance) return 'ka'; return { exp: 'ke', amort: 'ke', rev: 'kr', trf: 'kt', payroll: 'ka', salpay: 'ka' }[e.kind] || 'kj'; }
function kindName(e) { if (e.kind === 'exp' && e.meta && e.meta.advance) return 'سلفة'; return (KIND[e.kind] || [e.kind])[0]; }
function entrySource(b, e) {
  if (e.kind === 'exp' || e.kind === 'salpay') { const vin = sysAcc(b, 'vatIn'); const L = e.lines.find((l) => l.cr > 0 && (!vin || l.a !== vin.id)); return L && acc(b, L.a) ? acc(b, L.a).name : ''; }
  if (e.kind === 'rev') { const n = e.lines.filter((l) => l.dr > 0).length; return n > 1 ? n + ' قنوات' : ''; }
  return '';
}
entriesTable = hook('entriesTable', entriesTable, function (next, b, cid, list, opts) {
  if (!betaOn(cid)) return next.apply(this, [].slice.call(arguments, 1));
  if (!list.length) return '<div class="empty">مفيش حركات في الاختيار ده.</div>';
  const acts = opts && opts.actions && !isViewer(); const cols = acts ? 6 : 5;
  const byDay = {}; list.forEach((e) => { (byDay[e.date] = byDay[e.date] || []).push(e); });
  let h = '<div class="tw"><table class="ldg"><thead><tr><th style="width:70px">رقم</th><th>النوع</th><th>البيان</th><th class="hide-m">الفرع</th><th class="l">المبلغ</th>' + (acts ? '<th class="noprint hide-m"></th>' : '') + '</tr></thead><tbody>';
  let lastD = null;
  list.forEach((e) => {
    if (e.date !== lastD) { lastD = e.date; const L = byDay[e.date]; h += '<tr class="lgd"><td colspan="' + cols + '"><b>' + esc(dayLabel(e.date)) + '</b> <span class="num">' + e.date.slice(0, 4) + '</span> · ' + L.length + (L.length > 10 ? ' قيد' : ' قيود') + ' · <span class="num">' + f2(L.reduce((t, x) => t + entryAmount(x), 0)) + '</span></td></tr>'; }
    const src = entrySource(b, e);
    h += '<tr class="click ' + kindCls(e) + '" data-view="' + e.id + '"><td class="kd num" style="color:var(--mute)">' + e.no + '</td><td><div class="kt">' + esc(kindName(e)) + '</div>' + (src ? '<div class="ks">' + esc(src) + '</div>' : '') + '</td><td style="white-space:normal;min-width:180px">' + esc(entryDesc(b, e)) + '</td><td class="hide-m">' + esc(entryBranches(b, e)) + '</td><td class="l num" style="font-weight:600">' + fpar(entryAmount(e)) + '</td>' +
      (acts ? '<td class="l noprint hide-m"><span class="ra"><button class="btn sm" data-edit="' + e.id + '">تعديل</button> <button class="btn sm" data-dup="' + e.id + '">كرّر</button> <button class="btn sm r" data-del="' + e.id + '">حذف</button></span></td>' : '') + '</tr>';
  });
  return h + '</tbody></table></div>';
});
bindEntryTable = hook('bindEntryTable', bindEntryTable, function (next, cid) { next(cid); $$('[data-dup]').forEach((x) => x.onclick = (ev) => { ev.stopPropagation(); dupEntry(cid, x.dataset.dup); }); });
// head of "all entries": density + trash
vEntries = hook('vEntries', vEntries, function (next, r) {
  let h = next(r); if (!betaOn(r.cid)) return h;
  const b = book(r.cid); trashPurge(b); const nT = (b.trash || []).length;
  const extra = '<div class="seg" title="شكل الجدول"><button class="' + (denseOn() ? '' : 'on') + '" data-dense="0">مريح</button><button class="' + (denseOn() ? 'on' : '') + '" data-dense="1">مضغوط</button></div>' + (isViewer() ? '' : '<button class="btn" id="trashBtn">' + ic('trash', 16) + 'المحذوفات' + (nT ? ' (' + nT + ')' : '') + '</button>');
  h = h.replace('<button class="btn" id="enCsv">', extra + '<button class="btn" id="enCsv">');
  h = h.replace('placeholder="بحث: بند، صنف، ملاحظة، رقم…"', 'placeholder="ابحث في الحركات دي: بند، صنف، ملاحظة، رقم… (وللبحث في كل حاجة Ctrl K)"');
  return h;
});
AFTER.entries = hook('AFTER.entries', AFTER.entries, (next, r) => {
  next(r);
  $$('[data-dense]').forEach((x) => x.onclick = () => { LSx.set('hesabat-dense', x.dataset.dense); render(); });
  const t = $('#trashBtn'); if (t) t.onclick = () => showTrash(r.cid);
});

// ---------- duplicate an entry: opens its own form with today's date, nothing is saved until you press save
function dupEntry(cid, id) {
  if (isViewer()) return toast('حسابك للمشاهدة فقط');
  const b = book(cid); let e = b.entries.find((x) => x.id === id); if (!e) return;
  if (e.link) e = b.entries.find((x) => x.id === e.link) || e;
  if (['payroll', 'salpay', 'open'].includes(e.kind)) return toast('القيد ده بيتسجّل من شاشته (المرتبات / الأرصدة الافتتاحية) — مينفعش يتكرّر');
  const cp = (o) => JSON.parse(JSON.stringify(o)); const t = today();
  if (e.kind === 'exp' && e.meta) { EXP = Object.assign(cp(e.meta), { cid, date: t }); delete EXP.editId; delete EXP.bulk; UI.expTab = 'one'; go('#/c/' + cid + '/expense'); }
  else if (e.kind === 'rev' && e.meta) { REV = Object.assign(cp(e.meta), { cid, date: t }); delete REV.editId; go('#/c/' + cid + '/revenue'); }
  else if (e.kind === 'trf' && e.meta) { TRF = Object.assign(cp(e.meta), { cid, date: t }); delete TRF.editId; go('#/c/' + cid + '/' + (e.meta.mode === 'owner' ? 'collect' : 'transfer')); }
  else { JR = { cid, date: t, memo: e.memo || '', open: false, lines: e.lines.map((l) => ({ a: l.a, b: l.b || '', dr: l.dr || '', cr: l.cr || '', tag: l.tag || '', n: l.n, ch: l.ch, emp: l.emp, sec: l.sec })) }; go('#/c/' + cid + '/journal'); }
  setTimeout(() => toast('نسخة جديدة بتاريخ النهارده — غيّر اللي محتاج واحفظ'), 350);
}
showEntry = hook('showEntry', showEntry, function (next, cid, id) {
  next(cid, id);
  if (!betaOn(cid) || isViewer()) return;
  const ed = $('#modal #mEdit'); if (ed && !$('#modal #mDup')) { ed.insertAdjacentHTML('beforebegin', '<button class="btn p" id="mDup">كرّر بتاريخ النهارده</button>'); $('#modal #mDup').onclick = () => { closeModal(); dupEntry(cid, id); }; }
});

// ---------- trash: deleted entries stay 30 days and can be restored with the same number
const TRASH_DAYS = 30;
function trashPurge(b) { if (!b.trash || !b.trash.length) return; const lim = new Date(Date.now() - TRASH_DAYS * 864e5).toISOString(); const n = b.trash.length; b.trash = b.trash.filter((x) => x.at >= lim); if (b.trash.length !== n) save(); }
deleteWithLinks = hook('deleteWithLinks', deleteWithLinks, function (next, cid, id) {
  try { if (betaOn(cid)) { const b = book(cid); const gone = b.entries.filter((e) => e.id === id || e.link === id); if (gone.length) { b.trash = b.trash || []; b.trash.push({ at: new Date().toISOString(), id, es: JSON.parse(JSON.stringify(gone)) }); trashPurge(b); } } } catch (e) { logErr(e, 'part21:351'); }
  return next.apply(this, [].slice.call(arguments, 1));
});
confirmBox = hook('confirmBox', confirmBox, function (next, msg, okLabel, fn, danger) {
  const r = route();
  if (r.cid && betaOn(r.cid) && typeof msg === 'string' && msg.includes('نهائيًا؟') && msg.includes('هل تريد حذف الحركة')) msg = msg.replace('نهائيًا؟', '؟').replace(/<span class="sub">\(تتوفر نسخة احتياطية[^<]*\)<\/span>/, '<span class="sub">هتروح سلة المحذوفات، وتقدر ترجّعها خلال 30 يوم من شاشة "كل الحركات".</span>');
  return next(msg, okLabel, fn, danger);
});
function showTrash(cid) {
  const b = book(cid); trashPurge(b); const L = (b.trash || []).slice().reverse();
  const ago = (s) => { const d = Math.floor((Date.now() - new Date(s)) / 864e5); return d <= 0 ? 'النهارده ' + new Date(s).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : d === 1 ? 'امبارح' : 'من ' + d + ' أيام'; };
  modal('<div class="row"><h2 class="sp">سلة المحذوفات</h2><button class="iconbtn" data-close="1" style="background:var(--line2);color:var(--ink)" aria-label="إغلاق">' + ic('x') + '</button></div><div class="sub">المحذوف بيختفي من التقارير على طول، وبيفضل هنا ' + TRASH_DAYS + ' يوم. "رجّعه" بيرجّعه بنفس رقمه وتاريخه.</div>' +
    (L.length ? '<div class="tw"><table><thead><tr><th>القيد</th><th>اتحذف</th><th class="l">المبلغ</th><th></th></tr></thead><tbody>' + L.map((x) => { const e = x.es.find((y) => y.id === x.id) || x.es[0]; return '<tr><td style="white-space:normal"><b class="num">' + e.no + '</b> · ' + esc(kindName(e)) + ' · <span class="num">' + e.date + '</span><div class="sub">' + esc(entryDesc(b, e)) + (x.es.length > 1 ? ' (+ ' + (x.es.length - 1) + ' قيد مرتبط)' : '') + '</div></td><td class="sub">' + ago(x.at) + '</td><td class="l num">' + f2(entryAmount(e)) + '</td><td class="l"><button class="btn sm p" data-trr="' + x.id + '">رجّعه</button> <button class="btn sm r" data-trx="' + x.id + '">امسحه</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">السلة فاضية.</div>'), (m) => {
    $$('.box [data-close]', m).forEach((x) => x.onclick = closeModal); m.querySelector('.box').style.width = 'min(760px,100%)';
    $$('[data-trr]', m).forEach((x) => x.onclick = () => {
      const it = b.trash.find((y) => y.id === x.dataset.trr); if (!it) return;
      const clash = it.es.filter((e) => b.entries.some((y) => y.id === e.id)); if (clash.length) return toast('القيد ده موجود بالفعل');
      const main = it.es.find((y) => y.id === it.id) || it.es[0];
      closeModal();
      guarded(cid, it.es.map((e) => e.date), 'إضافة', 'استرجاع قيد رقم ' + main.no + ' من المحذوفات', () => {
        b.entries.push(...JSON.parse(JSON.stringify(it.es))); b.trash = b.trash.filter((y) => y !== it); save();
        try { logAct('add', 'استرجاع من المحذوفات: قيد رقم ' + main.no, cid); } catch (e) { logErr(e, 'part21:373'); }
        toast('رجع القيد رقم ' + main.no + ' ✓'); render(); return entryAmount(main);
      });
    });
    $$('[data-trx]', m).forEach((x) => x.onclick = () => { closeModal(); confirmBox('مسح القيد ده من السلة نهائيًا؟ مش هتقدر ترجّعه بعد كده.', 'امسح', () => { b.trash = b.trash.filter((y) => y.id !== x.dataset.trx); save(); showTrash(cid); }, true); });
  });
}

// ---------- favourites on the expense screen (item + source + branch in one tap)
const favList = (b) => (b.settings && b.settings.favs) || [];
vExpense = hook('vExpense', vExpense, function (next, r) {
  const h = next(r);
  if (!betaOn(r.cid) || isViewer() || UI.expTab === 'bulk' || (EXP && EXP.editId)) return h;
  const b = book(r.cid); const F = favList(b);
  const chips = '<div class="favs noprint" aria-label="المفضّلة">' + F.map((f) => '<span class="fav" data-fav="' + f.id + '" role="button" tabindex="0">⭐ ' + esc(f.n) + '<button class="x" data-favx="' + f.id + '" aria-label="شيل من المفضّلة" title="شيل من المفضّلة">×</button></span>').join('') + '<button class="fav add" id="favAdd">☆ احفظ كمفضّلة</button></div>';
  const i = h.indexOf('<div class="grid g-2" style="align-items:start">'); return i < 0 ? h : h.slice(0, i) + chips + h.slice(i);
});
AFTER.expense = hook('AFTER.expense', AFTER.expense, (next, r) => {
  next(r);
  const b = book(r.cid);
  $$('[data-fav]').forEach((x) => { const use = (ev) => { if (ev.target.closest('[data-favx]')) return; const f = favList(b).find((y) => y.id === x.dataset.fav); if (!f) return; Object.assign(EXP, { etype: 'paid', mode: 'single', acc: f.acc, src: f.src, br: f.br, tag: f.tag || '', emp: f.emp || '', advance: !!f.advance }); render(); setTimeout(() => { const a = $('[data-f="amount"]'); if (a) a.focus(); }, 30); }; x.onclick = use; x.onkeydown = (ev) => { if (ev.key === 'Enter') use(ev); }; });
  $$('[data-favx]').forEach((x) => x.onclick = (ev) => { ev.stopPropagation(); b.settings.favs = favList(b).filter((y) => y.id !== x.dataset.favx); save(); render(); });
  const add = $('#favAdd'); if (add) add.onclick = () => {
    const E = EXP; if (!E.acc) return toast('اختار البند الأول');
    const def = (acc(b, E.acc) || {}).name + ' ' + (E.mode === 'single' ? branchName(b, E.br) : '');
    modal('<h2>حفظ كمفضّلة</h2><div class="sub">البند: ' + esc((acc(b, E.acc) || {}).name) + ' · المصدر: ' + esc((acc(b, E.src) || {}).name || '—') + ' · الفرع: ' + esc(branchName(b, E.br)) + '</div><label class="f">الاسم اللي هيظهر<input class="in" id="favN" value="' + esc(def.trim()) + '"></label><div class="row"><button class="btn p" id="favOk">حفظ</button><button class="btn" data-close="1">إلغاء</button></div>', (m) => {
      $$('.box [data-close]', m).forEach((y) => y.onclick = closeModal); const n = $('#favN', m); n.focus(); n.select();
      const ok = () => { const nm = n.value.trim(); if (!nm) return; b.settings = b.settings || {}; b.settings.favs = favList(b).concat([{ id: uid(), n: nm, acc: E.acc, src: E.src, br: E.br, tag: E.tag || '', emp: E.emp || '', advance: !!E.advance }]); save(); closeModal(); toast('اتحفظت ⭐'); render(); };
      $('#favOk', m).onclick = ok; n.onkeydown = (ev) => { if (ev.key === 'Enter') ok(); };
    });
  };
});

// ---------- calculator inside any amount field: type 55+64.5 and it's computed when you leave the field
function calcEval(s) {
  let t = String(s || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/,/g, '').replace(/٫/g, '.').trim();
  if (!/^[\d.+\-*/()\s]+$/.test(t) || !/\d\s*[+\-*/]\s*[\d(.]/.test(t)) return null;
  try { const v = Function('"use strict";return (' + t + ')')(); return isFinite(v) ? r2(v) : null; } catch (e) { return null; }
}
let CALC_TIP = null;
const calcTarget = (el) => el && el.tagName === 'INPUT' && (el.getAttribute('inputmode') === 'decimal' || el.classList.contains('num')) && betaOn(route().cid);
document.addEventListener('input', (ev) => {
  const el = ev.target; if (!calcTarget(el)) return;
  const v = calcEval(el.value);
  if (v === null) { if (CALC_TIP) { CALC_TIP.remove(); CALC_TIP = null; } return; }
  if (!CALC_TIP) { CALC_TIP = document.createElement('div'); CALC_TIP.className = 'calctip'; document.body.appendChild(CALC_TIP); }
  const R = el.getBoundingClientRect(); CALC_TIP.textContent = '= ' + f2(v) + ' — هيتحسب لما تخرج من الخانة أو تدوس Enter';
  CALC_TIP.style.top = (R.bottom + 6) + 'px'; CALC_TIP.style.right = Math.max(8, window.innerWidth - R.right) + 'px';
}, true);
function calcApply(el) {
  if (RENDERING21) return; // the field is being redrawn (typing), not left
  if (CALC_TIP) { CALC_TIP.remove(); CALC_TIP = null; }
  if (!calcTarget(el) || !el.isConnected) return; const v = calcEval(el.value); if (v === null) return;
  el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
}
document.addEventListener('focusout', (ev) => calcApply(ev.target), true);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && calcTarget(ev.target) && calcEval(ev.target.value) !== null) calcApply(ev.target); }, true);

// ---------- Ctrl+K: search entries, accounts and screens from anywhere
function searchResults(cid, q) {
  const b = book(cid); const out = { e: [], a: [], p: [] }; const qq = nrm(q); if (!qq) return out;
  const toks = qq.split(' ').filter(Boolean);
  const hit = (s) => { const n = nrm(s); return toks.every((t) => n.includes(t)); };
  const isNo = /^\d+$/.test(q.trim());
  const L = b.entries.slice().sort((x, y) => (y.date + y.ts).localeCompare(x.date + x.ts));
  if (isNo) { const e = b.entries.find((x) => String(x.no) === q.trim()); if (e) out.e.push(e); }
  for (const e of L) { if (out.e.length >= 8) break; if (out.e.includes(e)) continue; const txt = entryDesc(b, e) + ' ' + e.lines.map((l) => ((acc(b, l.a) || {}).name || '') + ' ' + (l.tag || '') + ' ' + (l.n || '') + ' ' + (l.b ? branchName(b, l.b) : '')).join(' ') + ' ' + e.date + ' ' + f2(entryAmount(e)) + ' ' + entryAmount(e); if (hit(txt)) out.e.push(e); }
  out.a = b.accounts.filter((a) => !a.archived && (hit(a.name) || String(a.code).startsWith(q.trim()))).slice(0, 6);
  const RO = isViewer();
  out.p = NAV.filter(([p, , l]) => p !== '§' && (!RO || !RO_PAGES.includes(p)) && hit(l)).slice(0, 5);
  return out;
}
function openSearch(cid) {
  if (!cid) return;
  modal('<div class="ks-in">' + ic('search', 20) + '<input id="ksQ" placeholder="ابحث برقم القيد، البيان، الحساب، المبلغ، أو اسم شاشة…" autocomplete="off"><kbd class="k">Esc</kbd></div><div id="ksR" style="max-height:60vh;overflow:auto"><div class="sub" style="padding:14px 10px">اكتب كلمة أو رقم… مثال: «غاز مروه» أو «1912» أو «كشف»</div></div>', (m) => {
    const box = m.querySelector('.box'); box.style.width = 'min(680px,100%)'; box.style.alignSelf = 'flex-start'; box.style.marginTop = '8vh';
    const inp = $('#ksQ', m), R = $('#ksR', m); let acts = [], cur = 0;
    const draw = () => {
      const res = searchResults(cid, inp.value); const b = book(cid); acts = []; let h = '';
      if (res.e.length) { h += '<div class="ks-g">قيود</div>' + res.e.map((e) => { acts.push(() => showEntry(cid, e.id)); return '<div class="ks-o" data-i="' + (acts.length - 1) + '"><span><b class="num">' + e.no + '</b> · ' + esc(entryDesc(b, e)) + ' <span class="sub">· ' + esc(entryBranches(b, e)) + ' · ' + e.date.slice(8) + '/' + e.date.slice(5, 7) + '</span></span><b class="num">' + f2(entryAmount(e)) + '</b></div>'; }).join(''); }
      if (res.a.length) { h += '<div class="ks-g">حسابات</div>' + res.a.map((a) => { acts.push(() => { UI.stAcc = a.id; go('#/c/' + cid + '/statement'); }); return '<div class="ks-o" data-i="' + (acts.length - 1) + '"><span>كشف حساب: ' + esc(a.name) + ' <span class="sub num">(' + esc(a.code) + ')</span></span><span class="sub">↵</span></div>'; }).join(''); }
      if (res.p.length) { h += '<div class="ks-g">شاشات</div>' + res.p.map(([p, i, l]) => { acts.push(() => go('#/c/' + cid + '/' + p)); return '<div class="ks-o" data-i="' + (acts.length - 1) + '"><span>' + ic(i, 15) + ' ' + esc(l) + '</span><span class="sub">↵</span></div>'; }).join(''); }
      R.innerHTML = h || (inp.value.trim() ? '<div class="empty" style="padding:24px">مفيش نتايج لـ «' + esc(inp.value) + '»</div>' : '<div class="sub" style="padding:14px 10px">اكتب كلمة أو رقم…</div>');
      cur = 0; mark();
      $$('.ks-o', R).forEach((x) => { x.onmousemove = () => { cur = +x.dataset.i; mark(); }; x.onclick = () => run(+x.dataset.i); });
    };
    const mark = () => $$('.ks-o', R).forEach((x) => x.classList.toggle('on', +x.dataset.i === cur));
    const run = (i) => { const f = acts[i]; if (!f) return; closeModal(); f(); };
    inp.oninput = () => { clearTimeout(inp._t); inp._t = setTimeout(draw, 120); };
    inp.onkeydown = (ev) => {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); cur = Math.min(acts.length - 1, cur + 1); mark(); const o = $('.ks-o.on', R); if (o) o.scrollIntoView({ block: 'nearest' }); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); cur = Math.max(0, cur - 1); mark(); const o = $('.ks-o.on', R); if (o) o.scrollIntoView({ block: 'nearest' }); }
      else if (ev.key === 'Enter') { ev.preventDefault(); clearTimeout(inp._t); draw(); run(cur); }
    };
    setTimeout(() => inp.focus(), 20);
  });
}
document.addEventListener('keydown', (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && (ev.code === 'KeyK' || ev.key === 'k' || ev.key === 'K')) { const r = route(); if (r.cid && betaOn(r.cid)) { ev.preventDefault(); openSearch(r.cid); } }
  else if (ev.key === 'Escape' && $('#modal .modal')) closeModal();
});

// ---------- month-close wizard (above the old lock table)
function closeSteps(cid, M) {
  const c = company(cid), b = book(cid); const tday = today(); const end = lastDay(M) < tday ? lastDay(M) : tday; const S = [];
  const nd = (b.jdrafts || []).filter((d) => !d.date || ym(d.date) <= M).length;
  S.push({ ok: !nd, t: nd ? 'فيه ' + nd + ' قيد في المسودات لسه ما اترحّلش' : 'المسودات كلها اترحّلت', go: nd ? ['drafts', 'افتح المسودات'] : null });
  const sells = sellBranches(b); if (sells.length && M <= ym(tday)) {
    const has = {}; iterLines(b, { from: M + '-01', to: end }).forEach(({ e, l }) => { const a = acc(b, l.a); if (a && a.type === 'revenue' && !isOtherRev(b, a) && l.b) has[l.b + e.date] = 1; });
    const miss = []; const n = +end.slice(8); sells.forEach((x) => { const ds = []; for (let d = 1; d <= n; d++) if (!has[x.id + M + '-' + pad(d)]) ds.push(d); if (ds.length) miss.push(x.name + ': ' + (ds.length > 8 ? ds.length + ' يوم' : 'يوم ' + ds.join('، '))); });
    S.push({ ok: !miss.length, t: miss.length ? 'أيام من غير إيراد' : 'إيراد كل يوم متسجّل', d: miss.join(' · '), go: miss.length ? ['revenue', 'سجّل إيراد'] : null });
  }
  const usesPay = (b.employees || []).length && Object.values(b.payrolls || {}).some((x) => x.posted && b.entries.find((e) => e.id === x.posted));
  if (usesPay) { const P = (b.payrolls || {})[M]; const ok = !!(P && P.posted && b.entries.find((e) => e.id === P.posted)); S.push({ ok, t: ok ? 'مرتبات ' + MONTHS[+M.slice(5) - 1] + ' اترحّلت' : 'مرتبات ' + MONTHS[+M.slice(5) - 1] + ' لسه ما اترحّلتش', go: ok ? null : ['payroll', 'افتح الشيت', M] }); }
  try { const F = fuData(b); S.push({ ok: !F.unsched.length, t: F.unsched.length ? F.unsched.length + ' مدفوع مقدمًا من غير أقساط' : 'المقدم كله متقسّط', go: F.unsched.length ? ['follow', 'سوّيه'] : null }); const old = F.acc.filter((x) => x.age > 30).length; S.push({ ok: !old, t: old ? old + ' مستحقات فاتت 30 يوم' : 'مفيش مستحقات قديمة', go: old ? ['follow', 'راجعها'] : null }); } catch (e) { logErr(e, 'part21:489'); }
  const rc = ((b.recon || {})[M]) || {}; const ws = wallets(b); const done = ws.filter((a) => rc[a.id] !== undefined && rc[a.id] !== '').length; const bad = ws.filter((a) => rc[a.id] !== undefined && rc[a.id] !== '' && Math.abs(num(rc[a.id]) - walletSigned2(b, a, lastDay(M))) >= 0.005).length;
  S.push({ ok: done === ws.length && !bad, rec: 1, t: 'مطابقة الأرصدة', d: done + ' من ' + ws.length + (bad ? ' · ' + bad + ' فيهم فرق' : '') });
  return S;
}
function walletSigned2(b, a, upto) { const v = accBalance(b, a.id, upto); return a.type === 'liability' ? -v : v; }
vClose = hook('vClose', vClose, function (next, r) {
  const h = next(r); if (!betaOn(r.cid) || isViewer()) return h;
  const c = company(r.cid), b = book(r.cid); const cm = ym(today());
  const def = c.lock ? (addMonths(c.lock, 1) > cm ? cm : addMonths(c.lock, 1)) : addMonths(cm, -1);
  if (!UI.wzM || UI.wzCid !== r.cid) { UI.wzM = def; UI.wzCid = r.cid; }
  const M = UI.wzM; const S = closeSteps(r.cid, M); const locked = c.lock && M <= c.lock;
  const opts = monthRange(addMonths(cm, -11), cm).reverse().map((k) => '<option value="' + k + '"' + (k === M ? ' selected' : '') + '>' + ymLabel(k) + (c.lock && k <= c.lock ? ' (مقفل)' : '') + '</option>').join('');
  const steps = S.map((s, i) => '<div class="st ' + (s.ok ? 'ok' : (s.rec ? '' : 'w')) + '"><span class="ic">' + (s.ok ? '✓' : s.rec ? (i + 1) : '!') + '</span><span class="t">' + esc(s.t) + (s.d ? '<span class="sub">' + esc(s.d) + '</span>' : '') + '</span>' + (s.go ? '<button class="btn sm" data-wzgo="' + s.go[0] + '"' + (s.go[2] ? ' data-wzm="' + s.go[2] + '"' : '') + '>' + esc(s.go[1]) + '</button>' : '') + '</div>').join('') + '<div class="st"><span class="ic">' + (S.length + 1) + '</span><span class="t">قفل الشهر</span></div>';
  const rc = ((b.recon || {})[M]) || {}; const LD = lastDay(M);
  const rec = '<table><thead><tr><th>الحساب</th><th class="l">في البرنامج</th><th style="width:150px">الحقيقي</th><th class="l">الفرق</th><th></th></tr></thead><tbody>' + wallets(b).map((a) => { const bk = walletSigned2(b, a, LD); const has = rc[a.id] !== undefined && rc[a.id] !== ''; const df = has ? r2(num(rc[a.id]) - bk) : null;
    return '<tr><td>' + esc(a.name) + '</td><td class="l num">' + fpar(bk) + '</td><td><input class="in num" data-rc="' + a.id + '" value="' + esc(has ? rc[a.id] : '') + '" placeholder="اكتب الرصيد" inputmode="decimal" style="height:38px"></td><td class="l num" style="font-weight:600">' + (df === null ? '<span class="sub">—</span>' : Math.abs(df) < 0.005 ? '<span style="color:var(--acc)">✓ مطابق</span>' : '<span class="' + (df < 0 ? 'neg' : '') + '" style="' + (df > 0 ? 'color:var(--acc)' : '') + '">' + (df > 0 ? '+' : '') + f2(df) + '</span>') + '</td><td class="l">' + (df !== null && Math.abs(df) >= 0.005 ? '<button class="btn sm" data-rcfix="' + a.id + '" data-v="' + df + '">سجّل الفرق</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table>';
  const nW = S.filter((s) => !s.ok).length;
  const wz = '<div class="card grid" style="gap:14px" id="wizard"><div class="row" style="gap:12px"><div class="sp"><div class="sub">قبل ما تقفل الشهر</div><h2 style="font-family:\'Reem Kufi\',inherit;font-size:22px">إقفال ' + esc(ymLabel(M)) + '</h2></div><select class="in" id="wzM" style="width:auto">' + opts + '</select></div>' +
    '<div class="wz"><div class="grid" style="gap:4px;align-content:start">' + steps + '</div><div class="grid" style="gap:14px"><div class="card" style="padding:16px"><div class="bh"><h2>مطابقة الأرصدة — رصيد ' + (+LD.slice(8)) + '/' + (+LD.slice(5, 7)) + '</h2><span class="sub">اكتب الرصيد الحقيقي من كشف البنك أو بعد عدّ الخزينة</span></div><div class="tw">' + rec + '</div></div>' +
    '<div class="card wzl grid" style="gap:10px"><h2>' + (locked ? ymLabel(M) + ' مقفول ✓' : 'بعد الخطوات كلها') + '</h2><div class="sub" style="line-height:1.8">' + (locked ? 'أي حركة جديدة أو تعديل بتاريخ الشهر ده هيسألك الأول ويتسجّل في قائمة التعديلات تحت.' : 'الشهر هيتقفل، ومحدش يقدر يعدّل فيه غير بعد تأكيد، وأي تعديل يتسجّل في القائمة تحت.' + (nW ? ' <b style="color:#F5C969">لسه فيه ' + nW + ' خطوة محتاجة مراجعة</b> — تقدر تقفل برضه لو متأكد.' : '')) + '</div>' + (locked ? '' : '<div class="row"><button class="btn" id="wzLock" style="background:var(--gold);border-color:var(--gold);color:#17202E;font-weight:700">اقفل ' + esc(MONTHS[+M.slice(5) - 1]) + '</button></div>') + '</div></div></div></div>';
  const i = h.indexOf('<div class="note">'); return i < 0 ? h : h.slice(0, i) + wz + h.slice(i);
});
AFTER.close = hook('AFTER.close', AFTER.close, (next, r) => {
  next(r); const b = book(r.cid), c = company(r.cid);
  const s = $('#wzM'); if (s) s.onchange = () => { UI.wzM = s.value; render(); };
  $$('[data-wzgo]').forEach((x) => x.onclick = () => { if (x.dataset.wzm) { UI.payM = x.dataset.wzm; UI.payTab = 'sheet'; } go('#/c/' + r.cid + '/' + x.dataset.wzgo); });
  $$('[data-rc]').forEach((el) => el.addEventListener('change', () => { b.recon = b.recon || {}; b.recon[UI.wzM] = b.recon[UI.wzM] || {}; if (el.value.trim() === '') delete b.recon[UI.wzM][el.dataset.rc]; else b.recon[UI.wzM][el.dataset.rc] = String(r2(num(el.value))); save(); const y = window.scrollY; render(); window.scrollTo(0, y); }));
  $$('[data-rcfix]').forEach((x) => x.onclick = () => { const a = acc(b, x.dataset.rcfix); const v = r2(+x.dataset.v); const M = UI.wzM;
    JR = { cid: r.cid, date: lastDay(M), memo: 'فرق مطابقة ' + a.name + ' — ' + ymLabel(M), open: false, lines: [v > 0 ? { a: a.id, b: '', dr: String(v), cr: '' } : { a: a.id, b: '', dr: '', cr: String(-v) }, v > 0 ? { a: '', b: '', dr: '', cr: String(v) } : { a: '', b: '', dr: String(-v), cr: '' }] };
    go('#/c/' + r.cid + '/journal'); setTimeout(() => toast('اختار الحساب التاني (زي فروقات الخزينة أو مصروف بنكي) واحفظ'), 400); });
  const lk = $('#wzLock'); if (lk) lk.onclick = () => { const M = UI.wzM; confirmBox('هتقفل الشهور لحد ' + ymLabel(M) + '. أي تعديل بعد كده هيسألك الأول ويتسجّل في قائمة التعديلات.', 'اقفل', () => { if (!c.lock || M > c.lock) c.lock = M; save(); toast('تم إقفال ' + ymLabel(M) + ' ✓'); UI.wzM = addMonths(M, 1) > ym(today()) ? M : addMonths(M, 1); render(); }); };
});

// ---------- employee field wherever a salaries / advances / salaries-payable account is picked
function isEmpAcc(b, id) {
  const A = acc(b, id); if (!A || !(b.employees || []).length) return false;
  if (groupKeyOf(b, A) === 'payroll') return true;
  return ['advances', 'salPay', 'salary'].some((k) => { const s = sysAcc(b, k); return s && s.id === A.id; });
}
function empSelect(b, sel, attrs) {
  return '<select class="in" ' + attrs + '><option value="">— الموظف —</option>' + (b.employees || []).filter((x) => x.active !== false || empStillOpen(b, x) || x.id === sel).map((x) => '<option value="' + x.id + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(x.name + (x.active === false ? ' (متوقف)' : '')) + '</option>').join('') + '</select>';
}
// manual entry: the 3rd column (صنف البقالة) becomes "الموظف" on those lines
AFTER.journal = hook('AFTER.journal', AFTER.journal, (next, r) => {
  const b = book(r.cid), J = JR;
  if (J && !isViewer()) {
    let any = false;
    J.lines.forEach((l, i) => { if (!isEmpAcc(b, l.a)) return; const sel = $('select[data-l="' + i + '"][data-k="a"]'); const td = sel && sel.closest('tr') && sel.closest('tr').children[2]; if (!td) return; any = true; td.innerHTML = empSelect(b, l.emp, 'data-l="' + i + '" data-k="emp" data-empl="' + i + '"'); });
    if (any) { const th = $$('#root thead th')[2]; if (th) th.textContent = 'صنف / موظف'; }
  }
  next(r);
  $$('[data-empl]').forEach((el) => el.addEventListener('change', () => { const l = JR.lines[+el.dataset.empl]; const e = empOf(b, el.value); l.emp = el.value || undefined; if (e) { l.b = e.branch || l.b; if (!l.n) l.n = e.name; } render(); }));
});
// bulk "today's expenses": same for salary items
bulkExp = hook('bulkExp', bulkExp, function (next, cid, date, x) { const E = next(cid, date, x); if (x.emp) E.emp = x.emp; return E; });
AFTER.expense = hook('AFTER.expense', AFTER.expense, (next, r) => {
  const b = book(r.cid);
  if (UI.expTab === 'bulk' && BULK && BULK.cid === r.cid && !(EXP && EXP.editId)) {
    let any = false;
    BULK.rows.forEach((x, i) => { if (!isEmpAcc(b, x.acc)) { delete x.emp; return; } const sel = $('select[data-r="' + i + '"][data-k="acc"]'); const td = sel && sel.closest('tr') && sel.closest('tr').children[6]; if (!td) return; any = true; td.innerHTML = empSelect(b, x.emp, 'data-bemp="' + i + '"'); });
    if (any) { const th = $$('table.bulk thead th')[6]; if (th) th.textContent = 'صنف / موظف'; }
  }
  next(r);
  $$('[data-bemp]').forEach((el) => el.onchange = () => { const x = BULK.rows[+el.dataset.bemp]; x.emp = el.value; const e = empOf(b, el.value); if (e && e.branch) x.br = e.branch; render(); });
});
// drafts from Excel
AFTER.drafts = hook('AFTER.drafts', AFTER.drafts, (next, r) => {
  const b = book(r.cid);
  (b.jdrafts || []).forEach((d) => d.lines.forEach((l, j) => { if (!isEmpAcc(b, l.a)) return; const sel = $('select[data-dl="' + d.id + ':' + j + '"][data-k="a"]'); const td = sel && sel.closest('tr') && sel.closest('tr').children[3]; if (!td) return; td.innerHTML = empSelect(b, l.emp, 'data-dl="' + d.id + ':' + j + '" data-k="emp"') + (l.empN && !l.emp ? '<div class="sub" style="color:var(--bad)">«' + esc(l.empN) + '» مش موجود</div>' : ''); }));
  next(r);
});
draftPost = function (cid, ids) { // same as before, plus the employee on each line
  const b = book(cid); const L = (b.jdrafts || []).filter((d) => ids.includes(d.id) && draftCheck(b, d).ok);
  if (!L.length) return;
  guarded(cid, L.map((d) => d.date), 'إضافة', 'ترحيل ' + L.length + ' قيد من المسودات', () => {
    let tot = 0;
    try {
      L.forEach((d) => {
        d.lines.forEach((l) => { if (l.tag && !b.tags.includes(l.tag)) tagAdd(b, l.tag); });
        const lines = d.lines.filter((l) => l.a && (num(l.dr) || num(l.cr))).map((l) => { const o = { a: l.a, b: l.b || null, dr: r2(num(l.dr)), cr: r2(num(l.cr)) }; if (l.tag) o.tag = l.tag; if (l.n) o.n = l.n; if (l.emp && isEmpAcc(b, l.a)) o.emp = l.emp; return o; });
        addEntry(cid, { kind: 'jr', date: d.date, memo: d.memo || 'من ملف Excel', lines, src: d.src }); tot += r2(lines.reduce((t, l) => t + l.dr, 0));
        b.jdrafts = b.jdrafts.filter((x) => x.id !== d.id);
      });
    } catch (e) { toast(e.message); save(); render(); return false; }
    save(); toast('تم ترحيل ' + L.length + ' قيد ✓'); custodyWarn(cid); render(); return tot;
  });
};
// Excel template: extra column "الموظف" with a drop-down; read back on upload
downloadJournalTemplate = hook('downloadJournalTemplate', downloadJournalTemplate, function (next, cid) {
  const b = book(cid); if (!betaOn(cid) || !(b.employees || []).length) return next(cid);
  const c = company(cid);
  const accs = leafAccs(b).sort((x, y) => x.code.localeCompare(y.code)).map((a) => a.name);
  const brs = allBranches(b).map((x) => x.name); const tags = b.tags.slice(); const emps = (b.employees || []).filter((x) => x.active !== false || empStillOpen(b, x)).map((x) => x.name);
  const n = Math.max(accs.length, brs.length, tags.length, emps.length) + 1;
  const lists = [['الحسابات', 'الفروع', 'أصناف البقالة', 'الموظفين']];
  for (let i = 0; i < n - 1; i++) lists.push([accs[i] || '', brs[i] || '', tags[i] || '', emps[i] || '']);
  const t = today(); const COLS = JCOLS.concat(['الموظف']);
  const sal = b.accounts.find((a) => !a.group && isEmpAcc(b, a.id) && a.type === 'expense');
  const sample = [COLS, [t, (expAccs(b).find((a) => a.tags) || {}).name || '', (sellBranches(b)[0] || {}).name || '', b.tags[0] || '', 100, '', 'مثال — امسح الأسطر دي', ''], [t, sal ? sal.name : '', (sellBranches(b)[0] || {}).name || '', '', 50, '', 'مثال مرتب', emps[0] || ''], [t, (wallets(b)[0] || {}).name || '', '', '', '', 150, 'مثال', '']];
  const R = 500;
  const bytes = buildXlsx([
    { name: 'القيد', rows: sample, widths: [14, 30, 16, 16, 14, 14, 34, 22], validations: [{ col: 'B', rows: R, ref: 'qAccounts' }, { col: 'C', rows: R, ref: 'qBranches' }, { col: 'D', rows: R, ref: 'qTags', soft: 1 }, { col: 'H', rows: R, ref: 'qEmps', soft: 1 }] },
    { name: 'القوائم', rows: lists, widths: [34, 18, 18, 22] }
  ], [{ name: 'qAccounts', ref: "'القوائم'!$A$2:$A$" + Math.max(2, accs.length + 1) }, { name: 'qBranches', ref: "'القوائم'!$B$2:$B$" + Math.max(2, brs.length + 1) }, { name: 'qTags', ref: "'القوائم'!$C$2:$C$" + Math.max(2, tags.length + 1) }, { name: 'qEmps', ref: "'القوائم'!$D$2:$D$" + Math.max(2, emps.length + 1) }]);
  saveBytes('نموذج قيد — ' + c.name + '.xlsx', bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast('تم تنزيل النموذج');
});
let EMPROWS = null;
importJournalXlsx = hook('importJournalXlsx', importJournalXlsx, async function (next, cid, file) {
  EMPROWS = null;
  try { const rows = await readXlsxRows(file); const head = (rows[0] || []).map((x) => String(x || '').trim()); const ix = head.indexOf('الموظف'); if (ix >= 0) { EMPROWS = {}; rows.slice(1).forEach((r, k) => { const v = String(r[ix] || '').trim(); if (v) EMPROWS[k + 2] = v; }); } } catch (e) { logErr(e, 'part21:608'); }
  return next(cid, file);
});
showImport = hook('showImport', showImport, function (next) {
  const cid = JIMP && JIMP.cid; const b = cid && book(cid); const n0 = b ? (b.jdrafts || []).length : 0; const M = EMPROWS; EMPROWS = null;
  const o = next.apply(this, [].slice.call(arguments, 1));
  if (b && M) { (b.jdrafts || []).slice(n0).forEach((d) => d.lines.forEach((l) => { const v = M[l.row]; if (!v) return; const e = (b.employees || []).find((x) => nrm(x.name) === nrm(v)); if (e) { l.emp = e.id; if (!l.b && e.branch) l.b = e.branch; } else l.empN = v; })); save(); }
  return o;
});

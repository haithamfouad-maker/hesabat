// ---------- UI state & routing
const UI = { sideOpen: null, dashBr: 'all', entF: { q: '', kind: '', br: '', m: '' }, rep: null, trend: null, plMonth: null };
const isNarrow = () => window.innerWidth <= 820;
function route() {
  const h = location.hash.replace(/^#\/?/, '').split('/');
  if (h[0] === 'c' && company(h[1])) return { cid: h[1], page: h[2] || 'dash', arg: h[3] ? decodeURIComponent(h[3]) : null };
  if (h[0] === 'new') return { page: 'new' };
  if (h[0] === 'data') return { page: 'data' };
  return { page: 'home' };
}
const go = (p) => { if (location.hash === p) { closeModal(); render(); window.scrollTo(0, 0); } else location.hash = p; }; // same screen (e.g. editing from that screen's own list) still has to redraw
window.addEventListener('hashchange', () => { if (isNarrow()) UI.sideOpen = false; closeModal(); render(); window.scrollTo(0, 0); });
window.addEventListener('resize', () => { const n = isNarrow(); if (n !== UI._n) { UI._n = n; UI.sideOpen = null; render(); } });

function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
function modal(html, bind) {
  const m = $('#modal'); m.innerHTML = '<div class="modal" data-close="1"><div class="box" role="dialog" aria-modal="true">' + html + '</div></div>';
  m.querySelector('.modal').addEventListener('click', (e) => { if (e.target.dataset.close) closeModal(); });
  if (bind) bind(m);
}
function closeModal() { $('#modal').innerHTML = ''; }
function confirmBox(msg, okLabel, fn, danger) {
  modal('<h2>تأكيد</h2><p style="margin:0;line-height:1.8">' + msg + '</p><div class="row"><button class="btn ' + (danger ? 'r' : 'p') + '" id="cOk">' + okLabel + '</button><button class="btn" id="cNo">إلغاء</button></div>', (m) => {
    $('#cOk', m).onclick = () => { closeModal(); fn(); }; $('#cNo', m).onclick = closeModal;
  });
}

// ---------- layout
const NAV = [
  ['dash', 'dash', 'لوحة التحكم'],
  ['§', '', 'تسجيل'],
  ['expense', 'exp', 'مصروف'],
  ['revenue', 'rev', 'إيراد يومي'],
  ['transfer', 'swap', 'تحويل / سداد'],
  ['collect', 'cash', 'تحصيل المالك'],
  ['journal', 'book', 'قيد يدوي'],
  ['payroll', 'users', 'الموظفون والمرتبات'],
  ['§', '', 'متابعة'],
  ['entries', 'list', 'كل الحركات'],
  ['statement', 'book', 'كشف حساب'],
  ['wallets', 'cash', 'البنوك والخزائن والعُهد'],
  ['§', '', 'تقارير'],
  ['ready', 'list', 'تقارير جاهزة'],
  ['reports', 'chart', 'صمّم تقريرك'],
  ['trend', 'trend', 'مقارنة بند شهر بشهر'],
  ['pl', 'scale', 'قائمة الدخل والميزانية'],
  ['tb', 'book', 'ميزان المراجعة'],
  ['§', '', 'إعداد'],
  ['close', 'lock', 'إقفال الشهور والتعديلات'],
  ['settings', 'gear', 'إعدادات الشركة']
];
function sideOpen() { return UI.sideOpen === null ? !isNarrow() : UI.sideOpen; }
function layout(r, title, inner) {
  const c = company(r.cid), b = book(r.cid);
  const open = sideOpen(), narrow = isNarrow();
  const cls = narrow ? (open ? 'side open' : 'side') : (open ? 'side' : 'side rail');
  const RO = typeof Cloud !== 'undefined' && Cloud.ro;
  const nav = NAV.filter(([p, , l]) => !RO || (p === '§' ? !['تسجيل', 'إعداد'].includes(l) : !RO_PAGES.includes(p))).map(([p, i, l]) => p === '§' ? '<div class="navsec">' + l + '</div>' : '<a class="nav' + (r.page === p || (p === 'wallets' && r.page === 'wallet') ? ' on' : '') + '" href="#/c/' + c.id + '/' + p + '" title="' + l + '">' + ic(i) + '<span class="lbl">' + l + '</span></a>').join('');
  return '<div class="app"><aside class="' + cls + '" id="side">' +
    '<div class="top"><a class="back" href="#/">' + ic('home') + '<span>كل الشركات</span></a><button class="iconbtn" data-act="side" aria-label="' + (open ? 'تصغير القائمة' : 'فتح القائمة') + '" title="' + (open ? 'تصغير القائمة' : 'فتح القائمة') + '">' + ic(narrow ? 'x' : (open ? 'coll' : 'expd')) + '</button></div>' +
    '<div class="co"><div class="logo" style="background:' + c.color + '">' + esc(c.name.slice(0, 1)) + '</div><div class="txt"><div class="n">' + esc(c.name) + '</div><div class="m">' + esc(coMeta(c, b)) + '</div></div></div>' +
    '<nav aria-label="أقسام الشركة" style="display:flex;flex-direction:column;gap:2px">' + nav + '</nav>' +
    '<div class="status" id="status"></div></aside>' +
    '<div class="scrim' + (narrow && open ? ' open' : '') + '" data-act="side"></div>' +
    '<main class="main"><div class="mtop"><button class="iconbtn" data-act="side" aria-label="القائمة">' + ic('menu') + '</button><div class="logo" style="width:34px;height:34px;font-size:15px;background:' + c.color + '">' + esc(c.name.slice(0, 1)) + '</div><b style="flex:1">' + esc(c.name) + '</b><a class="iconbtn" style="background:var(--acc);color:#fff;border:0" href="#/c/' + c.id + '/expense" aria-label="مصروف جديد">' + ic('plus') + '</a></div>' +
    inner + '</main></div>';
}
function coMeta(c, b) { const n = sellBranches(b).length; return (COUNTRIES[c.country] || COUNTRIES.OT).n + ' · ' + (c.sym || c.currency) + (c.vatOn ? ' · ضريبة ' + c.vatRate + '%' : ' · بدون ضريبة') + ' · ' + (n === 1 ? 'فرع واحد' : n + ' فروع'); }
function renderStatus() {
  const el = $('#status'); if (!el) return;
  let h = '';
  if (!Store.ok) h += '<span class="w">⚠ المتصفح لا يحفظ — احفظ نسخة احتياطية</span>';
  else if (Store.err) h += '<span class="w">⚠ ' + esc(Store.err) + '</span>';
  else h += '<span class="ok">✓ محفوظ على الجهاز' + (Store.lastSave ? ' · ' + Store.lastSave.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '') + '</span>';
  if (!(typeof Cloud !== 'undefined' && Cloud.on)) h += Store.fh && Store.fileOk ? '<span class="ok">✓ يُحفظ في ملف: ' + esc(Store.fh.name) + '</span>' : '<a href="#/data" style="color:#F2C46D">ربط ملف الحفظ والنسخ الاحتياطي ›</a>';
  h += typeof cloudStatusHtml === 'function' ? cloudStatusHtml() : '';
  el.innerHTML = h;
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act="side"]');
  if (t) { UI.sideOpen = !sideOpen(); render(); }
});

// ---------- render
// screens added by later parts: EXTRA_VIEWS.page = view function (and AFTER.page for its binder)
const EXTRA_VIEWS = {};
function render() {
  const r = route();
  let html = '';
  try {
    if (r.page === 'home') html = vHome();
    else if (r.page === 'new') html = vNew();
    else if (r.page === 'data') html = vData();
    else {
      const V = { dash: vDash, expense: vExpense, revenue: vRevenue, transfer: vTransfer, collect: vTransfer, close: vClose, payroll: vPayroll, journal: vJournal, entries: vEntries, wallets: vWallets, wallet: vWallet, statement: vStatement, drafts: vDrafts, follow: vFollow, reports: vReports, ready: vReady, trend: vTrend, pl: vPL, tb: vTB, settings: vSettings }[r.page] || EXTRA_VIEWS[r.page] || vDash;
      html = V(r);
    }
  } catch (err) { ERRORS.push({ t: new Date().toISOString(), m: err.message, s: err.stack }); html = '<div class="homewrap"><div class="note r">حدثت مشكلة في عرض هذه الصفحة. افتح <a href="#/data">صفحة البيانات</a> واضغط "نسخ تقرير المشكلة" وأرسله إليّ.</div></div>'; }
  $('#root').innerHTML = html;
  renderStatus();
  const after = AFTER[r.page === 'collect' ? 'transfer' : r.page]; if (after) { try { after(r); } catch (err) { ERRORS.push({ t: new Date().toISOString(), m: err.message, s: err.stack }); } }
  try { bindPeriod(); } catch (err) { ERRORS.push({ t: new Date().toISOString(), m: 'period: ' + err.message }); }
}
const AFTER = {};

// ---------- home
function vHome() {
  const cards = DB.companies.map((c) => {
    const b = book(c.id); const m = ym(today());
    const res = pnlByMonth(b, m + '-01', m + '-31'); const s = sumPnl(res, [m]);
    const liq = wallets(b).reduce((t, a) => t + walletSigned(b, a), 0);
    return '<a class="cocard" href="#/c/' + c.id + '/dash" data-name="' + esc((c.name + ' ' + (c.alias || '')).toLowerCase()) + '"><div class="row" style="gap:14px"><div class="logo" style="width:52px;height:52px;font-size:22px;background:' + c.color + '">' + esc(c.name.slice(0, 1)) + '</div><div style="display:flex;flex-direction:column;gap:3px"><b style="font-size:19px">' + esc(c.name) + '</b><span class="sub">' + esc(coMeta(c, b)) + '</span></div></div>' +
      (b.entries.length ? '<div class="grid g-f2" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:auto"><div><div class="num" style="font-size:20px;font-weight:700;text-align:right">' + f0(s.rev) + '</div><div class="sub">مبيعات ' + ymShort(m) + ' (بدون ضريبة)</div></div><div><div class="num" style="font-size:20px;font-weight:700;text-align:right;color:var(--acc)">' + f0(liq) + '</div><div class="sub">رصيد الحسابات النقدية</div></div></div><span class="sub" style="border-top:1px solid var(--line2);padding-top:10px">' + b.entries.length + ' حركة مسجلة</span>' : '<span class="tag w" style="margin-top:auto;align-self:flex-start">لا توجد حركات بعد — ابدأ بالأرصدة الافتتاحية</span>') + '</a>';
  }).join('');
  return '<header class="homehead"><div class="row"><div class="logo" style="width:36px;height:36px;font-size:16px;background:#14161B">ح</div><b style="font-size:18px">نظام المحاسبة</b><span class="sub hide-m">مكتب هيثم</span></div><a class="btn sm" href="#/data">' + ic('db', 16) + 'البيانات والنسخ الاحتياطي</a></header>' +
    '<div class="homewrap"><div><h1 style="font-size:34px">مرحبًا يا هيثم</h1><p class="sub" style="font-size:16px;margin:8px 0 0">اكتب اسم الشركة أو اخترها من القائمة أدناه.</p></div>' +
    (!Store.ok ? '<div class="note r">هذا المتصفح لا يسمح بالحفظ، وأي بيانات تسجلها ستضيع عند إغلاق الصفحة. افتح البرنامج من Chrome أو Edge.</div>' : '') +
    '<label class="search">' + ic('search') + '<input id="q" aria-label="بحث عن شركة" placeholder="مثال: كومبير" autocomplete="off"></label>' +
    '<div class="cos" id="cos">' + cards + '<a class="cocard add" href="#/new"><div class="logo" style="background:#14161B;border-radius:50%">' + ic('plus') + '</div><b>شركة جديدة</b><span class="sub">الدولة والعملة والضريبة والفروع</span></a>' + (DB.companies.some((c) => c.demo) ? '' : '<button class="cocard add" id="demoBtn" style="cursor:pointer;font:inherit"><div class="logo" style="background:#B7791F;border-radius:50%">' + ic('chart') + '</div><b>شركة تجريبية</b><span class="sub">كومبير بأرقام وهمية لاستعراض التقارير</span></button>') + '</div></div>';
}
AFTER.home = () => {
  if (AFTER._homeDemo) AFTER._homeDemo();
  const q = $('#q'); if (!q) return;
  q.addEventListener('input', () => { const v = q.value.trim().toLowerCase(); $$('#cos .cocard[data-name]').forEach((el) => { el.style.display = !v || el.dataset.name.includes(v) ? '' : 'none'; }); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const el = $$('#cos .cocard[data-name]').find((x) => x.style.display !== 'none'); if (el) location.hash = el.getAttribute('href'); } });
  if (!isNarrow()) q.focus();
};

// ---------- new company wizard
const NEWC = { country: 'EG', vatOn: false, vatRate: 14, tpl: 'trade', main: false, vatFrom: '' };
function vNew() {
  const C = COUNTRIES[NEWC.country];
  const ctry = Object.keys(COUNTRIES).map((k) => '<button class="chip g' + (k === NEWC.country ? ' on' : '') + '" data-c="' + k + '">' + COUNTRIES[k].n + '</button>').join('');
  const tpls = [['kumpir', 'كومبير (من ملفك)', 'الفروع الثلاثة، والبنوك والتطبيقات والعُهد، وبنود المصروفات وأصناف البقالة'], ['food', 'مطاعم وفود ترك', 'قنوات بيع، تكلفة مبيعات، تطبيقات توصيل'], ['trade', 'تجاري', 'مشتريات ومبيعات ومخزون'], ['svc', 'خدمات', 'إيرادات خدمات ومصروفات تشغيل']]
    .map(([k, l, d]) => '<button class="card" data-t="' + k + '" style="text-align:right;cursor:pointer;display:flex;flex-direction:column;gap:6px;' + (k === NEWC.tpl ? 'border:1.5px solid var(--acc);background:var(--accs)' : '') + '"><b>' + l + '</b><span class="sub" style="line-height:1.6">' + d + '</span></button>').join('');
  return '<header class="homehead"><a class="btn sm" href="#/">' + ic('home', 16) + 'كل الشركات</a><b>تأسيس شركة جديدة</b></header><div class="homewrap" style="max-width:820px">' +
    '<div class="card grid" style="gap:20px">' +
    '<div class="grid g-f2"><label class="f">اسم الشركة<input class="in" id="nName" placeholder="مثال: عنب ماركت"></label><label class="f">اسم بديل للبحث (اختياري)<input class="in" id="nAlias" placeholder="enab"></label></div>' +
    '<div class="grid" style="gap:8px"><span class="sub" style="font-weight:600">الدولة</span><div class="chips">' + ctry + '</div></div>' +
    '<div class="grid g-f3"><label class="f">العملة<input class="in" id="nCur" value="' + esc(C.cur) + '"></label><label class="f">رمز العملة<input class="in" id="nSym" value="' + esc(C.sym) + '"></label><label class="f">كود العملة<input class="in num" id="nCode" value="' + esc(C.code) + '"></label></div>' +
    '<div class="card" style="background:var(--bg);border:0;display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between"><div><b>مسجلة في ضريبة القيمة المضافة؟</b><div class="sub">إذا اخترت "لا" فلن يحسب البرنامج أي ضريبة، ويمكنك تفعيلها لاحقًا من الإعدادات.</div></div><div class="row"><button class="toggle' + (NEWC.vatOn ? ' on' : '') + '" id="nVat"><i></i>' + (NEWC.vatOn ? 'نعم' : 'لا') + '</button>' + (NEWC.vatOn ? '<label class="f" style="width:100px">النسبة %<input class="in num" id="nRate" value="' + NEWC.vatRate + '"></label><label class="f">تاريخ التسجيل<input type="date" class="in" id="nFrom" value="' + esc(NEWC.vatFrom || today()) + '"></label>' : '') + '</div></div>' +
    '<div class="grid" style="gap:8px"><span class="sub" style="font-weight:600">النموذج</span><div class="grid g-2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))">' + tpls + '</div></div>' +
    '<label class="f">الفروع (اكتب الأسماء مفصولة بفاصلة)<input class="in" id="nBr" placeholder="اتركها فارغة إن كان فرعًا واحدًا" value="' + (NEWC.tpl === 'kumpir' ? 'المحمدية، المروة، النسيم' : '') + '"></label>' +
    '<button class="toggle' + (NEWC.main ? ' on' : '') + '" id="nMain" style="align-self:flex-start"><i></i>يوجد مركز مصروفات "الرئيسي" (ليس فرع بيع)</button>' +
    '<div class="note">تُقفل العملة بعد أول حركة، لتبقى جميع الأرقام بعملة واحدة. يمكنك تعديل الفروع والحسابات والبنود لاحقًا من الإعدادات.</div>' +
    '<div class="row"><button class="btn p" id="nGo">إنشاء الشركة</button><a class="btn" href="#/">إلغاء</a></div></div></div>';
}
AFTER.new = () => {
  const keep = () => { NEWC._name = $('#nName').value; NEWC._alias = $('#nAlias').value; NEWC._br = $('#nBr').value; if ($('#nRate')) NEWC.vatRate = num($('#nRate').value); if ($('#nFrom')) NEWC.vatFrom = $('#nFrom').value; };
  const restore = () => { if (NEWC._name) $('#nName').value = NEWC._name; if (NEWC._alias) $('#nAlias').value = NEWC._alias; if (NEWC._br !== undefined && !NEWC._tplChanged) $('#nBr').value = NEWC._br; NEWC._tplChanged = false; };
  restore();
  $$('[data-c]').forEach((el) => el.onclick = () => { keep(); NEWC.country = el.dataset.c; NEWC.vatRate = COUNTRIES[NEWC.country].vat; render(); });
  $$('[data-t]').forEach((el) => el.onclick = () => { keep(); NEWC.tpl = el.dataset.t; if (NEWC.tpl === 'kumpir') { NEWC.country = 'SA'; NEWC.vatOn = false; NEWC.vatRate = 15; NEWC.main = true; if (!NEWC._name) NEWC._name = 'كومبير'; NEWC._tplChanged = true; } render(); });
  $('#nVat').onclick = () => { keep(); NEWC.vatOn = !NEWC.vatOn; render(); };
  $('#nMain').onclick = () => { keep(); NEWC.main = !NEWC.main; render(); };
  $('#nGo').onclick = () => {
    const name = $('#nName').value.trim(); if (!name) { toast('اكتب اسم الشركة'); $('#nName').focus(); return; }
    const c = { id: uid(), name, alias: $('#nAlias').value.trim(), country: NEWC.country, currency: $('#nCur').value.trim(), sym: $('#nSym').value.trim(), code: $('#nCode').value.trim(), vatOn: NEWC.vatOn, vatRate: NEWC.vatOn ? num(($('#nRate') || {}).value || NEWC.vatRate) : 0, vatFrom: NEWC.vatOn ? (($('#nFrom') || {}).value || today()) : '', color: COLORS[DB.companies.length % COLORS.length], created: new Date().toISOString() };
    const brs = $('#nBr').value.split(/[,،\n]/);
    DB.companies.push(c); DB.books[c.id] = newBook(c, { tpl: NEWC.tpl, branches: brs, main: NEWC.main });
    save(); Object.assign(NEWC, { country: 'EG', vatOn: false, vatRate: 14, tpl: 'trade', main: false, vatFrom: '', _name: '', _alias: '', _br: undefined });
    toast('تم إنشاء الشركة'); go('#/c/' + c.id + '/settings');
  };
};

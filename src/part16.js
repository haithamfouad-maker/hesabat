
// ---------- activity log (cloud only): who signed in, what they opened, downloaded, printed, and the editor's changes.
// Stored at activity/{id}. Rules: anyone signed in may CREATE their own lines; only the editor may read/delete.
const ACT_KEEP_DAYS = 90;
const ACT_NAMES = { login: 'دخول', logout: 'خروج', view: 'فتح شاشة', dl: 'تنزيل ملف', print: 'طباعة / PDF', drill: 'تفاصيل رقم', add: 'إضافة قيد', edit: 'تعديل قيد', del: 'حذف قيد', imp: 'استيراد', other: 'أخرى' };
const PAGE_NAMES = { home: 'الرئيسية', data: 'البيانات', dash: 'لوحة التحكم', expense: 'مصروف', revenue: 'إيراد يومي', transfer: 'تحويل / سداد', collect: 'تحصيل المالك', close: 'إقفال الشهور', payroll: 'الموظفون والمرتبات', journal: 'قيد يدوي', entries: 'كل الحركات', wallets: 'البنوك والخزائن والعهد', wallet: 'كشف حساب', reports: 'صمّم تقريرك', ready: 'تقارير جاهزة', trend: 'مقارنة شهر بشهر', pl: 'قائمة الدخل والميزانية', tb: 'ميزان المراجعة', settings: 'الإعدادات' };
function actDevice() {
  const u = navigator.userAgent || '';
  const dev = /iPhone|iPad/.test(u) ? 'آيفون/آيباد' : /Android/.test(u) ? 'أندرويد' : /Windows/.test(u) ? 'ويندوز' : /Mac OS/.test(u) ? 'ماك' : 'جهاز آخر';
  const br = /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : /Firefox\//.test(u) ? 'Firefox' : '';
  return dev + (br ? ' · ' + br : '');
}
const ACTQ = [];
function logAct(act, detail, cid) {
  try {
    if (!Cloud.on || !Cloud.user || !Cloud.FB || Cloud.state === 'login') return;
    if (Cloud.role === 'editor' && (act === 'view' || act === 'drill')) return; // your own browsing would only drown the log
    const now = new Date();
    ACTQ.push({ email: Cloud.user.email, name: Cloud.user.name || '', role: Cloud.role || '', act, detail: String(detail || '').slice(0, 280), cid: cid || '', co: cid ? ((company(cid) || {}).name || '') : '', at: now.toISOString(), dev: actDevice() });
    clearTimeout(logAct.t); logAct.t = setTimeout(actFlush, 1200);
  } catch (e) { logErr(e, 'part16:21'); }
}
let _actBusy = false;
async function actFlush() {
  if (_actBusy) return; _actBusy = true;
  try {
    while (ACTQ.length) {
      const x = ACTQ[0];
      if (!Cloud.user || x.email !== Cloud.user.email) { ACTQ.shift(); continue; } // signed out / someone else now: drop
      // the security rules accept a viewer's line only under a company they may view: sign-in/out lines take their first company
      if (Cloud.role !== 'editor' && !x.cid) {
        if (!DB.companies.length) { if ((x.tries = (x.tries || 0) + 1) > 12) ACTQ.shift(); else setTimeout(actFlush, 5000); break; }
        x.cid = DB.companies[0].id; x.co = DB.companies[0].name || '';
      }
      ACTQ.shift(); delete x.tries;
      const id = x.at.replace(/[^0-9]/g, '') + '-' + Math.random().toString(36).slice(2, 7);
      try { await Cloud.FB.set('activity/' + id, x); } catch (e) { ERRORS.push({ t: new Date().toISOString(), m: 'activity: ' + (e && (e.code || e.message)) }); }
    }
  } finally { _actBusy = false; }
}
window.addEventListener('pagehide', () => { if (ACTQ.length) actFlush(); });
// sign-in once per browser session, sign-out
const _onUser16 = Cloud.onUser.bind(Cloud);
Cloud.onUser = async function (u) {
  await _onUser16(u);
  try { if (u && !sessionStorage.getItem('act-in-' + u.email)) { sessionStorage.setItem('act-in-' + u.email, '1'); logAct('login', 'تسجيل الدخول'); actFlush(); } } catch (e) { logErr(e, 'part16:40'); }
};
const _signOut16 = Cloud.signOut.bind(Cloud);
Cloud.signOut = async function () { logAct('logout', 'تسجيل الخروج'); try { await actFlush(); } catch (e) { logErr(e, 'part16:43'); } try { sessionStorage.clear(); } catch (e) { logErr(e, 'part16:43'); } return _signOut16(); };
// screens opened (only when the page changes)
let _actLast = '';
window.addEventListener('hashchange', () => setTimeout(() => {
  const r = route(); const key = (r.cid || '') + '|' + r.page + '|' + (r.arg || '');
  if (key === _actLast) return; _actLast = key;
  let d = PAGE_NAMES[r.page] || r.page;
  if (r.page === 'wallet' && r.cid) { const a = acc(book(r.cid) || { accounts: [] }, r.arg); if (a) d += ': ' + a.name; }
  if (r.page === 'ready' && typeof READY !== 'undefined') { const x = READY.find((y) => y[0] === (UI.readyTab || 'a')); if (x) d += ': ' + x[1]; }
  logAct('view', d, r.cid);
}, 50));
// downloads, print, drill-down
offerFile = hook('offerFile', offerFile, function (next, name, blob) { logAct('dl', name, route().cid); return next.apply(this, [].slice.call(arguments, 1)); });
window.addEventListener('beforeprint', () => { const r = route(); logAct('print', PAGE_NAMES[r.page] || r.page, r.cid); });
openDD = hook('openDD', openDD, function (next, cid, spec) { logAct('drill', (spec && spec.t || '') + (spec && spec.from ? ' (' + spec.from + ' → ' + (spec.to || '') + ')' : ''), cid); return next.apply(this, [].slice.call(arguments, 1)); });
// the editor's own changes
addEntry = hook('addEntry', addEntry, function (next, cid, e) {
  const isEdit = !!(e && e.id && (book(cid) || { entries: [] }).entries.some((x) => x.id === e.id));
  const out = next.apply(this, [].slice.call(arguments, 1));
  try {
    const k = (KIND[e.kind] || [e.kind])[0]; const amt = (e.lines || []).reduce((t, l) => t + (+l.dr || 0), 0);
    if (isEdit) logAct('edit', k + ' · ' + (e.date || '') + (e.memo ? ' · ' + e.memo : '') + ' · ' + f2(amt), cid);
    else {
      const B = addEntry._b = addEntry._b || { cid, n: 0, first: '', sum: 0, dates: [] };
      B.cid = cid; B.n++; B.sum += amt; B.dates.push(e.date || ''); if (B.n === 1) B.first = k + ' · ' + (e.date || '') + (e.memo ? ' · ' + e.memo : '') + ' · ' + f2(amt);
      clearTimeout(addEntry._t); addEntry._t = setTimeout(() => { const b2 = addEntry._b; addEntry._b = null; if (!b2) return; const ds = b2.dates.filter(Boolean).sort();
        logAct(b2.n === 1 ? 'add' : 'imp', b2.n === 1 ? b2.first : 'إضافة ' + b2.n + ' قيد مرة واحدة (من ' + ds[0] + ' إلى ' + ds[ds.length - 1] + ') · إجمالي ' + f2(b2.sum), b2.cid); }, 700);
    }
  } catch (er) { }
  return out;
});
deleteWithLinks = hook('deleteWithLinks', deleteWithLinks, function (next, cid, id) {
  try { const e = book(cid).entries.find((x) => x.id === id); if (e) logAct('del', (KIND[e.kind] || [e.kind])[0] + ' رقم ' + (e.no || '') + ' · ' + e.date + (e.memo ? ' · ' + e.memo : '') + ' · ' + f2(e.lines.reduce((t, l) => t + (+l.dr || 0), 0)), cid); } catch (er) { }
  return next.apply(this, [].slice.call(arguments, 1));
});
// ---------- the log viewer (editor only, on the data page)
async function actLoad() {
  const L = await Cloud.FB.list('activity');
  const cut = new Date(Date.now() - ACT_KEEP_DAYS * 86400000).toISOString();
  const old = L.filter((x) => (x.data.at || '') < cut);
  old.slice(0, 400).forEach((x) => { Cloud.FB.del('activity/' + x.id).catch(() => { }); });
  return L.filter((x) => (x.data.at || '') >= cut).map((x) => x.data).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
}
function actTime(iso) { try { const d = new Date(iso); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); } catch (e) { return iso; } }
async function showActivity() {
  modal('<div class="row"><h2 class="sp">سجل النشاط</h2><button class="iconbtn" data-close="1" style="background:var(--line2);color:var(--ink)" aria-label="إغلاق">' + ic('x') + '</button></div><div class="empty" id="actBody">جارٍ التحميل…</div>', (m) => {
    $$('.box [data-close]', m).forEach((x) => x.onclick = closeModal); m.querySelector('.box').style.width = 'min(1100px,100%)';
  });
  let L; try { L = await actLoad(); } catch (e) { const el = $('#actBody'); if (el) el.innerHTML = 'تعذّر تحميل السجل. لو دي أول مرة: حدّث قواعد الأمان في Firebase (ملف قواعد-الأمان.txt).<div class="sub" dir="ltr">' + esc(e && (e.code || e.message) || '') + '</div>'; return; }
  const F = UI.actF = UI.actF || { who: '', act: '', from: '', to: '' };
  const people = Array.from(new Set(L.map((x) => x.email))).sort();
  const draw = () => {
    const rows = L.filter((x) => (!F.who || x.email === F.who) && (!F.act || x.act === F.act) && (!F.from || x.at.slice(0, 10) >= F.from) && (!F.to || x.at.slice(0, 10) <= F.to));
    const lastIn = {}; L.forEach((x) => { if (x.act === 'login' && !lastIn[x.email]) lastIn[x.email] = x.at; });
    const el = $('#actBody'); if (!el) return; el.className = '';
    el.innerHTML = '<div class="grid" style="gap:12px">' +
      (people.length ? '<div class="row" style="gap:8px;flex-wrap:wrap">' + people.map((p) => '<span class="ddpill" style="background:' + (p === EDITOR_EMAIL ? 'var(--line2);color:var(--ink)' : 'var(--accs)') + '" dir="ltr">' + esc(p) + (lastIn[p] ? ' · آخر دخول ' + esc(actTime(lastIn[p])) : '') + '</span>').join('') + '</div>' : '') +
      '<div class="row noprint" style="gap:8px;flex-wrap:wrap"><select class="in" id="afW" style="width:auto"><option value="">كل الأشخاص</option>' + people.map((p) => '<option' + (p === F.who ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select>' +
      '<select class="in" id="afA" style="width:auto"><option value="">كل الأنشطة</option>' + Object.keys(ACT_NAMES).map((k) => '<option value="' + k + '"' + (k === F.act ? ' selected' : '') + '>' + ACT_NAMES[k] + '</option>').join('') + '</select>' +
      '<label class="row" style="gap:6px">من<input type="date" class="in" id="afF" value="' + esc(F.from) + '" style="width:auto"></label><label class="row" style="gap:6px">إلى<input type="date" class="in" id="afT" value="' + esc(F.to) + '" style="width:auto"></label>' +
      '<button class="btn sm" id="afX">' + ic('dl', 14) + 'Excel</button><span class="sub sp" style="text-align:left">' + rows.length + ' نشاط · يُحذف تلقائيًا بعد ' + ACT_KEEP_DAYS + ' يوم</span></div>' +
      (rows.length ? '<div class="ddtw" style="max-height:60vh;overflow:auto"><table class="ddt"><thead><tr><th>الوقت</th><th>الشخص</th><th>النشاط</th><th>التفاصيل</th><th>الشركة</th><th>الجهاز</th></tr></thead><tbody>' +
        rows.slice(0, 1500).map((x) => '<tr><td class="num" style="white-space:nowrap">' + esc(actTime(x.at)) + '</td><td dir="ltr" style="text-align:right">' + esc(x.email) + '</td><td><span class="tag' + (x.act === 'login' ? ' a' : x.act === 'dl' || x.act === 'print' ? ' w' : x.act === 'del' ? ' r' : '') + '">' + esc(ACT_NAMES[x.act] || x.act) + '</span></td><td style="white-space:normal">' + esc(x.detail || '') + '</td><td>' + esc(x.co || '') + '</td><td class="sub">' + esc(x.dev || '') + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="empty">لا يوجد نشاط بهذه الفلاتر</div>') + '</div>';
    $('#afW').onchange = (e) => { F.who = e.target.value; draw(); };
    $('#afA').onchange = (e) => { F.act = e.target.value; draw(); };
    $('#afF').onchange = (e) => { F.from = e.target.value; draw(); };
    $('#afT').onchange = (e) => { F.to = e.target.value; draw(); };
    $('#afX').onclick = () => hookBase('offerFile')('سجل النشاط.xlsx', new Blob([buildXlsx([{ name: 'سجل النشاط', rows: [['الوقت', 'الإيميل', 'الاسم', 'النشاط', 'التفاصيل', 'الشركة', 'الجهاز']].concat(rows.map((x) => [actTime(x.at), x.email, x.name || '', ACT_NAMES[x.act] || x.act, x.detail || '', x.co || '', x.dev || ''])), widths: [17, 28, 18, 14, 50, 14, 18] }])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  };
  draw();
}
cloudDataSection = hook('cloudDataSection', cloudDataSection, async function (next) {
  const w = $('#root .homewrap') || $('#root');
  if (w && !Cloud.ro && Cloud.state === 'ready' && !$('#actCard')) {
    w.insertAdjacentHTML('beforeend', '<div class="card row" id="actCard" style="gap:12px;flex-wrap:wrap"><div class="sp"><h2>سجل النشاط</h2><div class="sub" style="line-height:1.8">مين دخل والساعة كام، فتح أنهي شاشات، نزّل أو طبع إيه، وتعديلاتك على القيود. ظاهر ليك إنت بس.</div></div><button class="btn p" id="actOpen">' + ic('list', 16) + 'عرض السجل</button></div>');
    $('#actOpen').onclick = showActivity;
  }
  return next.apply(this, [].slice.call(arguments, 1));
});

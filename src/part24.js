
// ================= v4.9 — "مراجعة": one screen with everything that needs the accountant's attention (editor only)
// Groups: data errors (must fix) · open months (what closing would ask) · things that look wrong (worth a look).
NAV.splice(NAV.findIndex((x) => x[0] === '§' && x[2] === 'متابعة') + 1, 0, ['review', 'check', 'مراجعة']);
RO_PAGES.push('review');
PAGE_NAMES.review = 'مراجعة';

function reviewItems(cid) {
  const c = company(cid), b = book(cid); const T = today(); const cm = ym(T); const out = { err: [], month: [], look: [] };
  const nos = (es) => es.slice(0, 12).map((e) => ({ id: e.id, no: e.no }));
  // 1) data errors
  const unb = [], delAcc = [], delBr = [];
  b.entries.forEach((e) => {
    if (!entryBalanced(e)) unb.push(e);
    if (e.lines.some((l) => !acc(b, l.a))) delAcc.push(e);
    if (e.lines.some((l) => l.b && !b.branches.find((x) => x.id === l.b))) delBr.push(e);
  });
  if (unb.length) out.err.push({ t: unb.length + ' حركة المدين فيها مش مساوي الدائن', es: nos(unb) });
  if (delAcc.length) out.err.push({ t: delAcc.length + ' حركة عليها حساب اتمسح', es: nos(delAcc) });
  if (delBr.length) out.err.push({ t: delBr.length + ' حركة عليها فرع اتمسح', es: nos(delBr) });
  const revSeen = {}, revDup = [];
  b.entries.forEach((e) => { if (e.kind === 'rev' && e.meta) { const k = e.date + '|' + e.meta.br; if (revSeen[k]) revDup.push(revSeen[k], e); else revSeen[k] = e; } });
  if (revDup.length) out.err.push({ t: 'إيراد متسجّل مرتين لنفس الفرع في نفس اليوم', es: nos([...new Set(revDup)]) });
  // 2) open months: what the close wizard would ask, for every month that isn't closed yet (last 6 at most)
  let from = c.lock ? addMonths(c.lock, 1) : firstMonth(b); if (from < addMonths(cm, -5)) from = addMonths(cm, -5);
  const seenT = new Set();
  monthRange(from, cm).forEach((M) => {
    closeSteps(cid, M).forEach((s) => {
      if (s.ok) return;
      if (M === cm && (s.rec || /مرتبات/.test(s.t))) return; // the current month can't be reconciled or paid yet
      if (/المسودات|مقدمًا|مستحقات/.test(s.t)) { if (seenT.has(s.t)) return; seenT.add(s.t); out.month.push({ t: s.t, d: s.d, go: s.go }); return; }
      out.month.push({ t: ymLabel(M) + ': ' + s.t, d: s.d, go: s.rec ? ['close', 'افتح الإقفال', M] : s.go });
    });
  });
  // 3) worth a look
  const fut = b.entries.filter((e) => e.date > T && e.kind !== 'amort'); // prepaid installments are scheduled ahead on purpose
  if (fut.length) out.look.push({ t: fut.length + ' حركة تاريخها لسه ما جاش', es: nos(fut) });
  wallets(b).forEach((a) => { if (a.type !== 'asset') return; const v = walletSigned2(b, a); if (v < -0.005) out.look.push({ t: 'رصيد ' + a.name + ' بالسالب: ' + f2(v), go: ['wallet', 'كشف الحساب', '', a.id] }); });
  const sig = {}, dup = [];
  b.entries.forEach((e) => {
    if (e.kind !== 'exp') return; const L = e.lines.find((l) => l.dr > 0); if (!L) return;
    const k = e.date + '|' + L.a + '|' + (L.b || '') + '|' + L.dr + '|' + (L.tag || '');
    if (sig[k]) dup.push(sig[k], e); else sig[k] = e;
  });
  if (dup.length) out.look.push({ t: 'مصروفات شكلها متسجّلة مرتين (نفس اليوم والبند والفرع والمبلغ)', es: nos([...new Set(dup)]) });
  return out;
}
function reviewCount(cid) { try { const R = reviewItems(cid); return R.err.length + R.month.length + R.look.length; } catch (e) { logErr(e, 'reviewCount'); return 0; } }

function vReview(r) {
  const R = reviewItems(r.cid);
  const item = (x, cls) => '<div class="it" style="align-items:flex-start"><div style="display:flex;flex-direction:column;gap:6px"><b>' + esc(x.t) + '</b>' + (x.d ? '<span class="sub">' + esc(x.d) + '</span>' : '') +
    (x.es ? '<span class="row" style="gap:6px;flex-wrap:wrap">' + x.es.map((e) => '<button class="btn sm" data-rve="' + esc(e.id) + '">حركة ' + esc(String(e.no)) + '</button>').join('') + '</span>' : '') + '</div>' +
    (x.go ? '<button class="btn sm ' + cls + '" data-rvgo="' + esc(x.go[0]) + '" data-rvm="' + esc(x.go[2] || '') + '" data-rva="' + esc(x.go[3] || '') + '">' + esc(x.go[1]) + '</button>' : '') + '</div>';
  const sec = (title, sub, L, cls, okText) => '<div class="card grid" style="gap:8px"><div class="row"><h2 class="sp">' + title + '</h2>' + (L.length ? '<span class="tag ' + (cls === 'r' ? 'r' : 'a') + '">' + L.length + '</span>' : '<span class="tag">✓</span>') + '</div>' +
    '<div class="sub">' + sub + '</div>' + (L.length ? '<div class="list">' + L.map((x) => item(x, cls)).join('') + '</div>' : '<div class="note">✓ ' + okText + '</div>') + '</div>';
  const n = R.err.length + R.month.length + R.look.length;
  return layout(r, 'مراجعة', '<div class="grid" style="gap:16px">' +
    '<div class="note' + (n ? ' w' : '') + '">' + (n ? 'فيه ' + n + ' حاجة محتاجة تبص عليها. اضغط على رقم الحركة عشان تفتحها، أو على الزرار اللي جنب كل سطر.' : '✓ كله تمام، مفيش حاجة محتاجة مراجعة.') + '</div>' +
    sec('أخطاء لازم تتصلح', 'حاجات غلط في البيانات نفسها.', R.err, 'r', 'مفيش أخطاء في البيانات') +
    sec('الشهور المفتوحة', 'اللي الإقفال هيسألك عليه، لكل شهر لسه ما اتقفلش.', R.month, 'a', 'الشهور المفتوحة مكتملة') +
    sec('حاجات شكلها غريب', 'مش لازم تكون غلط، بس تستاهل نظرة.', R.look, 'a', 'مفيش حاجة غريبة') + '</div>');
}
EXTRA_VIEWS.review = vReview;
AFTER.review = (r) => {
  $$('[data-rve]').forEach((x) => x.onclick = () => showEntry(r.cid, x.dataset.rve));
  $$('[data-rvgo]').forEach((x) => x.onclick = () => {
    const p = x.dataset.rvgo, m = x.dataset.rvm, a = x.dataset.rva;
    if (m && p === 'payroll') { UI.payM = m; UI.payTab = 'sheet'; }
    if (m && p === 'close') { UI.wzM = m; UI.wzCid = r.cid; }
    go('#/c/' + r.cid + '/' + p + (a ? '/' + a : ''));
  });
};
// the count next to "مراجعة" in the side menu
render = hook('render', render, function (next) {
  next();
  try {
    const r = route(); if (!r.cid || (typeof Cloud !== 'undefined' && Cloud.ro)) return;
    const a = $('#side a.nav[href$="/review"]'); if (!a || $('.rvn', a)) return;
    const n = reviewCount(r.cid); if (n) a.insertAdjacentHTML('beforeend', '<span class="tag r rvn" style="margin-inline-start:auto;padding:0 7px">' + n + '</span>');
  } catch (e) { logErr(e, 'review badge'); }
});

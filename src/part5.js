// ---------- expense form
let EXP = null;
function freshExp(cid) {
  const b = book(cid); const ws = wallets(b), ex = expAccs(b);
  return { cid, date: today(), etype: 'paid', months: 12, src: (ws[0] || {}).id || '', acc: (ex[0] || {}).id || '', tag: '', amount: '', vatInc: true, mode: 'single', br: (allBranches(b)[0] || {}).id || '', sel: Object.fromEntries(sellBranches(b).map((x) => [x.id, true])), pct: {}, memo: '' };
}
const ETYPES = [['paid', 'مدفوع'], ['accrued', 'مستحق (لم يُدفع بعد)'], ['prepaid', 'مقدم (يُوزَّع على شهور)']];
function expShares(b, E, net) {
  if (E.mode === 'single') { if (!E.br) return { err: 'اختر الفرع' }; return { shares: [{ b: E.br, v: net, p: 100 }] }; }
  const brs = allBranches(b).filter((x) => E.sel[x.id]); if (!brs.length) return { err: 'اختر فرعًا واحدًا على الأقل' };
  let w, note = '';
  if (E.mode === 'eq') w = brs.map(() => 1);
  else if (E.mode === 'rev') {
    const k = ym(E.date); const res = pnlByMonth(b, k + '-01', k + '-31');
    w = brs.map((x) => Math.max(0, sumPnl(res, [k], x.id).rev));
    if (!w.some((v) => v > 0)) { w = brs.map(() => 1); note = 'لا توجد مبيعات مسجلة في ' + ymLabel(k) + ' لهذه الفروع، فوُزِّع بالتساوي.'; }
  } else { w = brs.map((x) => num(E.pct[x.id])); const s = w.reduce((a, v) => a + v, 0); if (Math.abs(s - 100) > 0.01) return { err: 'يجب أن يكون مجموع النسب 100% (الحالي ' + r2(s) + '%)' }; }
  const tot = w.reduce((a, v) => a + v, 0); const parts = splitAmount(net, w);
  return { shares: brs.map((x, i) => ({ b: x.id, v: parts[i], p: w[i] / tot * 100 })), note };
}
function expCompute(cid, E) {
  const b = book(cid), c = company(cid);
  const gross = r2(num(E.amount)); if (!(gross > 0)) return { err: 'أدخل المبلغ' };
  if (!E.acc) return { err: 'اختر البند' };
  if (E.etype !== 'accrued' && !E.src) return { err: 'اختر مصدر الدفع' };
  const emp = E.emp ? empOf(b, E.emp) : null;
  if (emp && E.advance) {
    if (E.etype !== 'paid') return { err: 'السلفة تُسجَّل كمصروف مدفوع فقط' };
    const advA = sysAcc(b, 'advances'); if (!advA) return { err: 'حساب سلف الموظفين غير موجود' };
    return { lines: [{ a: advA.id, b: emp.branch, dr: gross, cr: 0, emp: emp.id, n: 'سلفة — ' + emp.name }, { a: E.src, b: emp.branch, dr: 0, cr: gross, n: 'سلفة — ' + emp.name }], shares: [{ b: emp.branch, v: gross, p: 100 }], gross, net: gross, vat: 0, adv: true };
  }
  const vOn = vatActive(c, E.date) && E.vatInc; const net = vOn ? r2(gross / (1 + c.vatRate / 100)) : gross; const vat = r2(gross - net);
  const sh = expShares(b, E, net); if (sh.err) return { err: sh.err };
  const credit = E.etype === 'accrued' ? sysAcc(b, 'accrued').id : E.src;
  const crBranch = E.mode === 'single' ? E.br : null;
  let lines, amort = null;
  if (E.etype === 'prepaid') {
    const n = Math.max(1, Math.min(60, Math.round(num(E.months)))); const pp = sysAcc(b, 'prepaid').id;
    lines = [{ a: pp, b: null, dr: net, cr: 0 }];
    if (vat) lines.push({ a: sysAcc(b, 'vatIn').id, b: null, dr: vat, cr: 0 });
    lines.push({ a: credit, b: crBranch, dr: 0, cr: gross });
    const per = splitAmount(net, Array.from({ length: n }, () => 1)); amort = [];
    for (let i = 0; i < n; i++) {
      const k = addMonths(E.pstart && E.pstart >= ym(E.date) ? E.pstart : ym(E.date), i); const parts = splitAmount(per[i], sh.shares.map((x) => x.v || 0.000001));
      const L = sh.shares.map((x, j) => ({ a: E.acc, b: x.b, dr: parts[j], cr: 0, tag: E.tag || undefined })).filter((l) => l.dr);
      L.push({ a: pp, b: null, dr: 0, cr: per[i] }); amort.push({ date: lastDay(k), lines: L, i: i + 1, n });
    }
  } else {
    lines = sh.shares.filter((x) => x.v).map((x) => ({ a: E.acc, b: x.b, dr: x.v, cr: 0, tag: E.tag || undefined, emp: emp ? emp.id : undefined, n: emp ? emp.name : undefined }));
    if (vat) lines.push({ a: sysAcc(b, 'vatIn').id, b: null, dr: vat, cr: 0 });
    lines.push({ a: credit, b: crBranch, dr: 0, cr: gross });
  }
  return { lines, amort, shares: sh.shares, gross, net, vat, note: sh.note, vOn };
}
function srcOptions(b, sel) {
  const ws = wallets(b); const byG = {};
  ws.forEach((a) => { const g = acc(b, a.parent); const k = g ? g.name : ''; (byG[k] = byG[k] || []).push(a); });
  const ow = ownerAcc(b);
  return Object.keys(byG).map((k) => '<optgroup label="' + esc(k) + '">' + byG[k].map((a) => '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</optgroup>').join('') +
    (ow ? '<optgroup label="نادر"><option value="' + ow.id + '"' + (ow.id === sel ? ' selected' : '') + '>دفعها المالك (جاري المالك)</option></optgroup>' : '');
}
function jrPreview(b, lines) {
  const th = 'style="background:transparent;color:#B9BDC6;border-color:#2A2D35"';
  return '<div class="tw"><table style="background:transparent;color:#fff"><thead><tr><th ' + th + '>الحساب</th><th ' + th + '>الفرع</th><th class="l" ' + th + '>مدين</th><th class="l" ' + th + '>دائن</th></tr></thead><tbody>' +
    lines.map((l) => '<tr><td style="border-color:#22252C;white-space:normal">' + (l.cr ? '<span style="color:#9CA1AB">إلى </span>' : 'من ') + esc(acc(b, l.a).name) + (l.tag ? ' · ' + esc(l.tag) : '') + '</td><td style="border-color:#22252C;color:#B9BDC6">' + esc(branchName(b, l.b)) + '</td><td class="l num" style="border-color:#22252C">' + (l.dr ? f2(l.dr) : '') + '</td><td class="l num" style="border-color:#22252C;color:#7FD1C6">' + (l.cr ? f2(l.cr) : '') + '</td></tr>').join('') + '</tbody></table></div>';
}
function vExpense(r) {
  const c = company(r.cid), b = book(r.cid);
  if (!EXP || EXP.cid !== r.cid) EXP = freshExp(r.cid);
  const E = EXP; const res = expCompute(r.cid, E);
  const A = acc(b, E.acc) || {};
  const modes = [['single', 'فرع واحد']].concat(allBranches(b).length > 1 ? [['eq', 'بالتساوي'], ['rev', 'حسب مبيعات الفرع'], ['pct', 'بنسب أحددها']] : []);
  const groups = b.accounts.filter((g) => g.group && g.level === 3 && g.type === 'expense').sort((x, y) => x.code.localeCompare(y.code)).map((g) => { const its = expAccs(b).filter((a) => a.parent === g.id); return its.length ? '<optgroup label="' + esc(g.name) + '">' + its.map((a) => '<option value="' + a.id + '"' + (a.id === E.acc ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</optgroup>' : ''; }).join('');
  const brList = E.mode === 'single' ? '<label class="f">الفرع<select class="in" data-f="br">' + brOptions(b, E.br) + '</select></label>' :
    '<div class="grid" style="gap:8px">' + allBranches(b).map((x) => { const sh = res.shares && res.shares.find((s) => s.b === x.id); return '<div class="row" style="gap:12px;padding:6px 0;border-bottom:1px solid var(--line2)"><button class="toggle' + (E.sel[x.id] ? ' on' : '') + '" data-sel="' + x.id + '" style="min-width:150px"><i></i>' + esc(x.name) + '</button>' + (E.mode === 'pct' && E.sel[x.id] ? '<label class="f" style="width:96px"><input class="in num" data-pct="' + x.id + '" value="' + esc(E.pct[x.id] || '') + '" placeholder="%" inputmode="decimal"></label>' : '') + '<span class="sp"></span>' + (sh ? '<span class="sub num">' + r2(sh.p) + '%</span><b class="num" style="min-width:90px;text-align:left">' + f2(sh.v) + '</b>' : '') + '</div>'; }).join('') + '</div>';
  let preview;
  if (res.err) preview = '<div class="empty" style="padding:24px">' + esc(res.err) + '</div>';
  else {
    preview = jrPreview(b, res.lines) + '<div style="color:#7FD1C6;font-size:13px" class="row">' + ic('check', 16) + 'القيد متوازن · ' + f2(res.gross) + '</div>';
    if (res.amort) preview += '<div style="border-top:1px solid #2A2D35;padding-top:12px"><b>وسيُنشأ كل شهر قيد استهلاك (' + res.amort.length + ' شهور):</b><div class="sub" style="color:#B9BDC6;margin:4px 0 8px">أول شهر ' + ymLabel(ym(res.amort[0].date)) + ' وآخر شهر ' + ymLabel(ym(res.amort[res.amort.length - 1].date)) + '</div><div style="margin:0 0 10px;display:grid;gap:3px">' + res.amort.slice(0, 24).map((x) => '<div class="row" style="font-size:13px"><span class="sp num">' + x.i + ' · ' + x.date + '</span><span class="num">' + f2(x.lines.filter((l) => l.dr).reduce((t, l) => t + l.dr, 0)) + '</span></div>').join('') + '</div>' + jrPreview(b, res.amort[0].lines) + '</div>';
    if (res.adv) preview += '<div class="note" style="margin-top:4px">سلفة على المرتب: لا تُحسب مصروفًا الآن، وتُخصم تلقائيًا في شيت مرتبات الشهر.</div>';
    if (E.etype === 'accrued') preview += '<div class="note" style="margin-top:4px">عند سداده لاحقًا: من شاشة "تحويل / سداد" اختر من المصدر إلى "مصروفات مستحقة".</div>';
    if (res.note) preview += '<div class="note w">' + esc(res.note) + '</div>';
  }
  const locked = lockedFor(r.cid, E.date);
  return layout(r, 'مصروف',
    '<div class="head"><div><div class="sub">' + esc(c.name) + ' · المصروفات</div><h1>' + (E.editId ? 'تعديل مصروف' : 'مصروف جديد') + '</h1></div>' + (E.editId ? '<button class="btn" id="eCancel">إلغاء التعديل</button>' : '') + '</div>' +
    '<div class="grid g-2" style="align-items:start"><div class="card grid" style="gap:18px">' +
    '<div class="chips">' + ETYPES.map(([k, l]) => '<button class="chip g' + (E.etype === k ? ' on' : '') + '" data-et="' + k + '">' + l + '</button>').join('') + '</div>' +
    '<div class="grid g-f2"><label class="f">' + (E.etype === 'prepaid' ? 'تاريخ الدفع (وأول شهر)' : 'التاريخ') + '<input type="date" class="in" data-f="date" value="' + esc(E.date) + '"></label>' +
    (E.etype === 'accrued' ? '<label class="f">الدائن<input class="in" value="مصروفات مستحقة" disabled></label>' : '<label class="f">مصدر الدفع<select class="in" data-f="src">' + srcOptions(b, E.src) + '</select></label>') +
    '<label class="f">البند<select class="in" data-f="acc">' + groups + '</select></label>' +
    (groupKeyOf(b, A) === 'payroll' && (b.employees || []).length ? '<label class="f">الموظف<select class="in" data-f="emp"><option value="">— بدون موظف —</option>' + b.employees.filter((x) => x.active !== false || empStillOpen(b, x) || x.id === E.emp).map((x) => '<option value="' + x.id + '"' + (x.id === E.emp ? ' selected' : '') + '>' + esc(x.name + ' — ' + branchName(b, x.branch) + (x.active === false ? ' (متوقف)' : '')) + '</option>').join('') + '</select></label>' + (E.emp ? '<div class="chips" style="align-self:end"><button class="chip g' + (E.advance ? ' on' : '') + '" data-adv="1">سلفة على المرتب</button><button class="chip g' + (!E.advance ? ' on' : '') + '" data-adv="0">مصروف مرتبات مباشر</button></div>' : '<span></span>') : '') +
    (A.tags && b.tags.length ? '<label class="f">صنف البقالة<select class="in" data-f="tag"><option value="">— بدون —</option>' + b.tags.map((t) => '<option' + (t === E.tag ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>' : (E.etype === 'prepaid' ? '' : '<span></span>')) +
    (E.etype === 'prepaid' ? '<label class="f">عدد الشهور<input class="in num" data-f="months" value="' + esc(E.months) + '" inputmode="numeric"></label><label class="f">أول قسط في شهر<select class="in" data-f="pstart">' + monthRange(ym(E.date), addMonths(ym(E.date), 12)).map((k) => '<option value="' + k + '"' + ((E.pstart || ym(E.date)) === k ? ' selected' : '') + '>' + ymLabel(k) + (k === ym(E.date) ? ' (شهر الدفع)' : '') + '</option>').join('') + '</select></label>' : '') + '</div>' +
    (locked ? '<div class="note w">هذا التاريخ يقع في شهر مقفل، وستُسأل قبل الحفظ.</div>' : '') +
    '<div class="card row" style="background:var(--bg);border:0;gap:14px"><label class="f sp">المبلغ<input class="in big num" data-f="amount" value="' + esc(E.amount) + '" inputmode="decimal" placeholder="0.00" style="text-align:right"></label>' + (vatActive(c, E.date) ? '<button class="toggle' + (E.vatInc ? ' on' : '') + '" id="eVat"><i></i>شامل ضريبة ' + c.vatRate + '%</button>' : '') + '</div>' +
    (res.adv ? '<div class="sub">الفرع: ' + esc(branchName(b, (empOf(b, E.emp) || {}).branch)) + ' (فرع الموظف)</div>' : '<div class="grid" style="gap:10px"><b>التوزيع على الفروع</b><div class="chips">' + modes.map(([k, l]) => '<button class="chip g' + (E.mode === k ? ' on' : '') + '" data-mode="' + k + '">' + l + '</button>').join('') + '</div>' + brList + '</div>') +
    '<label class="f">ملاحظة (اختياري)<input class="in" data-f="memo" value="' + esc(E.memo) + '" placeholder="مثال: رقم الفاتورة أو اسم المورد"></label>' +
    '<div class="row"><button class="btn p" id="eSave"' + (res.err ? ' disabled' : '') + '>' + (E.editId ? 'حفظ التعديل' : 'حفظ وترحيل') + '</button>' + (E.editId ? '' : '<button class="btn" id="eSaveNew"' + (res.err ? ' disabled' : '') + '>حفظ وتسجيل آخر</button>') + '</div></div>' +
    '<div class="card grid" style="background:var(--dark);color:#fff;border:0;gap:12px"><div><h2>القيد الذي سيُنشأ</h2><div class="sub" style="color:#B9BDC6">يتحدث مع كل تغيير</div></div>' + preview + '</div></div>');
}
AFTER.expense = (r) => {
  const E = EXP;
  $$('[data-f]').forEach((el) => {
    const k = el.dataset.f;
    const live = k === 'amount' || k === 'memo' || k === 'months';
    el.addEventListener(live ? 'input' : 'change', () => { E[k] = el.value; if (k === 'acc') { E.tag = ''; E.emp = ''; } if (k === 'emp') E.advance = !!el.value; if (live) { if (k !== 'memo') refreshSoon(el); } else render(); });
  });
  $$('[data-pct]').forEach((el) => el.addEventListener('input', () => { E.pct[el.dataset.pct] = el.value; refreshSoon(el); }));
  $$('[data-sel]').forEach((el) => el.onclick = () => { E.sel[el.dataset.sel] = !E.sel[el.dataset.sel]; render(); });
  $$('[data-mode]').forEach((el) => el.onclick = () => { E.mode = el.dataset.mode; render(); });
  $$('[data-et]').forEach((el) => el.onclick = () => { E.etype = el.dataset.et; render(); });
  $$('[data-adv]').forEach((el) => el.onclick = () => { E.advance = el.dataset.adv === '1'; render(); });
  const v = $('#eVat'); if (v) v.onclick = () => { E.vatInc = !E.vatInc; render(); };
  const doSave = (again) => {
    const res = expCompute(r.cid, E); if (res.err) { toast(res.err); return; }
    const b = book(r.cid); const old = E.editId ? b.entries.find((x) => x.id === E.editId) : null;
    const dates = [E.date].concat(res.amort ? res.amort.map((x) => x.date) : []).concat(old ? [old.date].concat(linkedOf(b, old.id).map((x) => x.date)) : []);
    const desc = (acc(b, E.acc) || {}).name + (E.memo ? ' — ' + E.memo : '');
    guarded(r.cid, dates, E.editId ? 'تعديل' : 'إضافة', desc, () => {
      try {
        const meta = JSON.parse(JSON.stringify(E)); delete meta.editId; delete meta.cid;
        if (old) book(r.cid).entries = book(r.cid).entries.filter((x) => x.link !== old.id);
        const main = addEntry(r.cid, { id: E.editId, kind: 'exp', date: E.date, memo: E.memo, lines: res.lines, meta });
        if (res.amort) res.amort.forEach((x) => addEntry(r.cid, { kind: 'amort', date: x.date, memo: (E.memo ? E.memo + ' · ' : '') + 'شهر ' + x.i + ' من ' + x.n, lines: x.lines, link: main.id }));
        toast(E.editId ? 'تم التعديل' : 'تم التسجيل ✓'); custodyWarn(r.cid);
        const keep = { date: E.date, src: E.src, mode: E.mode, sel: E.sel, br: E.br, acc: E.acc, etype: E.etype };
        EXP = freshExp(r.cid); if (again) Object.assign(EXP, keep);
        if (again) render(); else go('#/c/' + r.cid + '/entries');
        return res.gross;
      } catch (err) { toast(err.message); return false; }
    });
  };
  $('#eSave').onclick = () => doSave(false);
  const sn = $('#eSaveNew'); if (sn) sn.onclick = () => doSave(true);
  const ca = $('#eCancel'); if (ca) ca.onclick = () => { EXP = null; go('#/c/' + r.cid + '/entries'); };
};
// re-render but keep focus & caret in the field being typed in
function refreshKeep(el) {
  const sel = el.dataset.f ? '[data-f="' + el.dataset.f + '"]' : el.dataset.pct ? '[data-pct="' + el.dataset.pct + '"]' : el.dataset.amt ? '[data-amt="' + el.dataset.amt + '"]' : el.hasAttribute('data-diff') ? '[data-diff]' : null;
  const pos = el.selectionStart; render(); if (sel) { const n = $(sel); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { logErr(e, 'part5:142'); } } }
}
// while typing a number, redraw the page (totals, preview, save button) once the typing pauses, not on every key:
// a full redraw on each key made typing feel heavy on a big book. Never redraw while a mouse button is down
// (it would swallow the click on "save"); and keep the focus where the user moved it meanwhile.
let REFRESH_T = null, PTR_DOWN = false;
document.addEventListener('pointerdown', () => { PTR_DOWN = true; }, true);
document.addEventListener('pointerup', () => { PTR_DOWN = false; }, true);
function refreshSoon(el) {
  clearTimeout(REFRESH_T);
  REFRESH_T = setTimeout(function fire() {
    if (PTR_DOWN) { REFRESH_T = setTimeout(fire, 120); return; }
    REFRESH_T = null; const a = document.activeElement;
    if (a && a !== el && a.tagName === 'INPUT' && (a.dataset.f || a.dataset.pct || a.dataset.amt || a.hasAttribute('data-diff'))) refreshKeep(a);
    else if (a === el && el.isConnected) refreshKeep(el);
    else { const y = window.scrollY; render(); window.scrollTo(0, y); }
  }, 300);
}
// a redraw still waiting when the page changes (or the form is saved) must not run on the new page
function refreshCancel() { clearTimeout(REFRESH_T); REFRESH_T = null; }
window.addEventListener('hashchange', refreshCancel);

// ---------- daily revenue
let REV = null;
function freshRev(cid) { const b = book(cid); return { cid, date: today(), br: (sellBranches(b)[0] || {}).id || '', amts: {}, memo: '' }; }
function chanAcc(b, ch, brId) { if (ch.acc === '@cash') { const x = b.branches.find((y) => y.id === brId); return (x && x.cash) || ((wallets(b).find((a) => groupKeyOf(b, a) === 'brCash') || wallets(b)[0]) || {}).id; } return ch.acc; }
function revCompute(cid, R) {
  const b = book(cid), c = company(cid); if (!R.br) return { err: 'اختر الفرع' };
  let total = 0, netT = 0, vatT = 0; const rate = vatActive(c, R.date) ? c.vatRate : 0; const rows = [];
  const dr = [], com = [], sales = {}, used = {};
  b.channels.forEach((ch) => {
    const g = r2(num(R.amts[ch.id])); if (!g) return; total += g;
    const cr = R.rates && R.rates[ch.id] != null ? +R.rates[ch.id] : (ch.rate || 0); used[ch.id] = cr; // keep the rate the entry was recorded with
    const net = r2(g / (1 + rate / 100)), vat = r2(g - net), cm = r2(g * cr / 100);
    const sa = ch.sales && acc(b, ch.sales) ? ch.sales : sysAcc(b, 'sales').id; sales[sa] = r2((sales[sa] || 0) + net);
    const wa = chanAcc(b, ch, R.br); if (!wa || !acc(b, wa)) { rows.push({ ch, err: true }); return; }
    netT += net; vatT += vat;
    dr.push({ a: wa, b: R.br, dr: g, cr: 0, n: 'إيراد ' + ch.name, ch: ch.id });
    if (cm) com.push({ ch, wa, cm, cr });
    rows.push({ ch, g, net, vat, com: cm, rec: r2(g - cm) });
  });
  if (rows.some((x) => x.err)) return { err: 'توجد قناة بيع غير مرتبطة بحساب — راجع الإعدادات' };
  if (!total) return { err: 'اكتب مبلغ قناة واحدة على الأقل' };
  const diff = r2(num(R.diff)); const cashA = chanAcc(b, { acc: '@cash' }, R.br);
  // part 1: all channels → sales (one line), part 2: each channel's commission
  const lines = dr.slice();
  const sk = Object.keys(sales); sk.forEach((a) => lines.push({ a, b: R.br, dr: 0, cr: sales[a], n: sk.length === 1 ? 'إجمالي مبيعات اليوم' : acc(b, a).name }));
  if (r2(vatT)) lines.push({ a: sysAcc(b, 'vatOut').id, b: null, dr: 0, cr: r2(vatT) });
  com.forEach((x, i) => lines.push({ a: x.ch.com && acc(b, x.ch.com) ? x.ch.com : sysAcc(b, 'commission').id, b: R.br, dr: x.cm, cr: 0, n: 'عمولة ' + x.ch.name + ' ' + x.cr + '%', sec: i === 0 ? 'com' : undefined, ch: x.ch.id }));
  com.forEach((x) => lines.push({ a: x.wa, b: R.br, dr: 0, cr: x.cm, n: 'عمولة ' + x.ch.name, ch: x.ch.id }));
  if (diff) {
    const cd = sysAcc(b, 'cashdiff').id;
    if (diff > 0) { lines.push({ a: cashA, b: R.br, dr: diff, cr: 0, n: 'زيادة في الكاش', sec: 'diff' }); lines.push({ a: cd, b: R.br, dr: 0, cr: diff, n: 'زيادة في الكاش' }); }
    else { lines.push({ a: cd, b: R.br, dr: -diff, cr: 0, n: 'عجز في الكاش', sec: 'diff' }); lines.push({ a: cashA, b: R.br, dr: 0, cr: -diff, n: 'عجز في الكاش' }); }
  }
  return { lines, rows, total: r2(total), rate, diff, used };
}
function vRevenue(r) {
  const c = company(r.cid), b = book(r.cid);
  if (!REV || REV.cid !== r.cid) REV = freshRev(r.cid);
  const R = REV, res = revCompute(r.cid, R);
  const dup = !R.editId && b.entries.some((e) => e.kind === 'rev' && e.date === R.date && e.meta && e.meta.br === R.br);
  return layout(r, 'إيراد يومي',
    '<div class="head"><div><div class="sub">' + esc(c.name) + ' · الإيرادات</div><h1>' + (R.editId ? 'تعديل إيراد' : 'إيراد يومي') + '</h1></div>' + (R.editId ? '<button class="btn" id="rCancel">إلغاء التعديل</button>' : '') + '</div>' +
    (sellBranches(b).length ? '' : '<div class="note w">لا توجد فروع بيع. أضف فرعًا من الإعدادات.</div>') +
    '<div class="grid g-2" style="align-items:start"><div class="card grid" style="gap:16px"><div class="grid g-f2"><label class="f">التاريخ<input type="date" class="in" data-f="date" value="' + esc(R.date) + '"></label><label class="f">الفرع<select class="in" data-f="br">' + brOptions(b, R.br, undefined, true) + '</select></label></div>' +
    (dup ? '<div class="note w">يوجد إيراد مسجل لهذا الفرع في اليوم نفسه. تأكد من عدم تكراره.</div>' : '') +
    '<div class="grid" style="gap:10px"><b>المبالغ حسب قناة البيع' + (vatActive(c, R.date) ? ' (شاملة الضريبة)' : '') + '</b>' + b.channels.map((ch) => '<div class="row" style="gap:12px"><span style="min-width:130px">' + esc(ch.name) + (ch.rate ? ' <span class="sub">عمولة ' + ch.rate + '%</span>' : '') + '</span><input class="in num sp" style="text-align:right;max-width:240px" data-amt="' + ch.id + '" value="' + esc(R.amts[ch.id] || '') + '" inputmode="decimal" placeholder="0.00"></div>').join('') + '</div>' +
    '<div class="card row" style="background:var(--bg);border:0;gap:12px"><label class="f sp">فرق الكاش (زيادة + / عجز −)<input class="in num" data-diff="1" value="' + esc(R.diff || '') + '" inputmode="decimal" placeholder="0" style="text-align:right;max-width:200px"></label><span class="sub" style="flex:1;min-width:200px;line-height:1.7">الفرق بين الكاش الفعلي في الدرج وكاش السيستم. يُسجَّل في حساب "عجز وزيادة الخزينة" ولا يؤثر على المبيعات.</span></div>' +
    '<label class="f">ملاحظة (اختياري)<input class="in" data-f="memo" value="' + esc(R.memo) + '"></label>' +
    '<button class="btn p" id="rSave" style="align-self:flex-start"' + (res.err ? ' disabled' : '') + '>' + (R.editId ? 'حفظ التعديل' : 'حفظ وترحيل') + '</button></div>' +
    '<div class="card grid" style="gap:10px"><h2>الملخص</h2>' + (res.err ? '<div class="empty">' + esc(res.err) + '</div>' : '<div class="tw"><table><thead><tr><th>القناة</th><th class="l">الإجمالي</th><th class="l">العمولة</th><th class="l">الضريبة</th><th class="l">الصافي في الحساب</th></tr></thead><tbody>' + res.rows.map((x) => '<tr><td>' + esc(x.ch.name) + '</td><td class="l num">' + f2(x.g) + '</td><td class="l num">' + f2(x.com) + '</td><td class="l num">' + f2(x.vat) + '</td><td class="l num" style="font-weight:600">' + f2(x.rec) + '</td></tr>').join('') + '<tr class="tot"><td>الإجمالي</td><td class="l num">' + f2(res.total) + '</td><td class="l num">' + f2(res.rows.reduce((t, x) => t + x.com, 0)) + '</td><td class="l num">' + f2(res.rows.reduce((t, x) => t + x.vat, 0)) + '</td><td class="l num">' + f2(res.rows.reduce((t, x) => t + x.rec, 0)) + '</td></tr></tbody></table></div><h2 style="margin-top:8px">القيد</h2>' + entryTableLight(book(r.cid), res.lines)) + '</div></div>');
}
AFTER.revenue = (r) => {
  const R = REV;
  $$('[data-f]').forEach((el) => { const k = el.dataset.f; el.addEventListener(k === 'memo' ? 'input' : 'change', () => { R[k] = el.value; if (k !== 'memo') render(); }); });
  $$('[data-amt]').forEach((el) => el.addEventListener('input', () => { R.amts[el.dataset.amt] = el.value; refreshSoon(el); }));
  const dfx = $('[data-diff]'); if (dfx) dfx.addEventListener('input', () => { R.diff = dfx.value; refreshSoon(dfx); });
  $('#rSave').onclick = () => {
    const res = revCompute(r.cid, R); if (res.err) { toast(res.err); return; }
    const b = book(r.cid); const old = R.editId ? b.entries.find((x) => x.id === R.editId) : null;
    guarded(r.cid, [R.date].concat(old ? [old.date] : []), R.editId ? 'تعديل' : 'إضافة', 'إيراد ' + branchName(b, R.br), () => {
      try { const meta = JSON.parse(JSON.stringify(R)); delete meta.editId; delete meta.cid; meta.rates = res.used; addEntry(r.cid, { id: R.editId, kind: 'rev', date: R.date, memo: R.memo, lines: res.lines, meta }); toast(R.editId ? 'تم التعديل' : 'تم التسجيل ✓'); const keep = R.editId ? null : { date: R.date }; REV = freshRev(r.cid); if (keep) { REV.date = keep.date; const brs = sellBranches(book(r.cid)); const i = brs.findIndex((x) => x.id === R.br); REV.br = (brs[i + 1] || brs[0]).id; render(); } else go('#/c/' + r.cid + '/entries'); return res.total; } catch (err) { toast(err.message); return false; }
    });
  };
  const ca = $('#rCancel'); if (ca) ca.onclick = () => { REV = null; go('#/c/' + r.cid + '/entries'); };
};

// ---------- transfer / settlement / owner collection
let TRF = null;
function moveOptions(b, sel) {
  const list = leafAccs(b).filter((a) => a.wallet || a.type === 'liability' || a.sys === 'owner');
  const byG = {}; list.forEach((a) => { const g = acc(b, a.parent); const k = g ? g.name : ''; (byG[k] = byG[k] || []).push(a); });
  return '<option value="">— اختر —</option>' + Object.keys(byG).map((k) => '<optgroup label="' + esc(k) + '">' + byG[k].map((a) => '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('') + '</optgroup>').join('');
}
function vTransfer(r) {
  const c = company(r.cid), b = book(r.cid); const isOwner = r.page === 'collect';
  if (!TRF || TRF.cid !== r.cid || (TRF.mode !== (isOwner ? 'owner' : 'trf') && !TRF.editId)) {
    const ws = wallets(b); const tr0 = ws.find((a) => groupKeyOf(b, a) === 'brCash') || ws[0] || {};
    TRF = isOwner ? { cid: r.cid, mode: 'owner', date: today(), from: tr0.id || '', to: (ownerAcc(b) || {}).id, amount: '', br: (b.branches.find((x) => x.cash === tr0.id) || {}).id || '', memo: 'تحصيل المالك' } : { cid: r.cid, mode: 'trf', date: today(), from: (ws[0] || {}).id || '', to: (ws[1] || {}).id || '', amount: '', br: '', memo: '' };
  }
  const T = TRF; const fa = acc(b, T.from), ta2 = acc(b, T.to); const amt = r2(num(T.amount));
  const bal = fa ? walletSigned(b, fa) : 0;
  return layout(r, isOwner ? 'تحصيل المالك' : 'تحويل',
    '<div class="head"><div><div class="sub">' + esc(c.name) + '</div><h1>' + (T.editId ? 'تعديل' : isOwner ? 'تحصيل المالك' : 'تحويل / سداد') + '</h1></div></div>' +
    '<div class="grid g-2" style="align-items:start"><div class="card grid" style="gap:16px">' +
    (isOwner ? '<div class="note">يجمع المالك النقدية من الخزينة ويأخذها، فتُسجَّل <b>مسحوبات على جاري المالك</b>. وإذا علمت لاحقًا أنه صرف منها مصروفات للشركة، فسجّل المصروف بتاريخه واختر مصدر الدفع "دفعها المالك"، فتُخصم من مسحوباته.</div>' :
      '<div class="note">أمثلة: من بنك الفرنسي إلى كارت مدى · سداد فيزا المشتريات (من البنك إلى فيزا المشتريات) · سداد مصروف مستحق · تحصيل هنقرستيشن في البنك · صرف عهدة.<br><b>"من"</b> = الحساب الذي خرج منه المبلغ، و<b>"إلى"</b> = الحساب الذي دخل فيه المبلغ أو سُدِّد.</div>') +
    '<div class="grid g-f2"><label class="f">التاريخ<input type="date" class="in" data-f="date" value="' + esc(T.date) + '"></label><label class="f">المبلغ<input class="in num" data-f="amount" value="' + esc(T.amount) + '" inputmode="decimal" style="text-align:right"></label>' +
    '<label class="f">من' + (isOwner ? ' (الخزينة التي جُمعت)' : '') + '<select class="in" data-f="from">' + moveOptions(b, T.from) + '</select>' + (fa ? '<span class="sub">الرصيد الحالي: <span class="num">' + f2(bal) + '</span></span>' : '') + '</label>' +
    '<label class="f">إلى<select class="in" data-f="to"' + (isOwner ? ' disabled' : '') + '>' + moveOptions(b, T.to) + '</select></label>' +
    '<label class="f">الفرع (اختياري)<select class="in" data-f="br">' + brOptions(b, T.br, '— بدون —') + '</select></label><label class="f">ملاحظة<input class="in" data-f="memo" value="' + esc(T.memo) + '"></label></div>' +
    (isOwner && fa && amt && Math.abs(amt - bal) > 0.005 ? '<div class="note w">المبلغ مختلف عن رصيد الخزينة (' + f2(bal) + '). إذا جمع المالك كامل ما فيها، فاجعل المبلغ مساويًا للرصيد.</div>' : '') +
    '<div class="row"><button class="btn p" id="tSave">' + (T.editId ? 'حفظ التعديل' : 'حفظ') + '</button>' + (isOwner && fa ? '<button class="btn" id="tAll">كامل رصيد الخزينة</button>' : '') + (T.editId ? '<button class="btn" id="tCancel">إلغاء</button>' : '') + '</div></div>' +
    '<div class="card grid" style="background:var(--dark);color:#fff;border:0;gap:12px"><h2>القيد</h2>' + (fa && ta2 && amt > 0 && T.from !== T.to ? jrPreview(b, [{ a: T.to, b: T.br || null, dr: amt, cr: 0 }, { a: T.from, b: T.br || null, dr: 0, cr: amt }]) : '<div class="empty" style="padding:20px">اختر الحسابين وأدخل المبلغ</div>') + '</div></div>');
}
AFTER.transfer = (r) => {
  const T = TRF;
  $$('[data-f]').forEach((el) => { const k = el.dataset.f; el.addEventListener(k === 'memo' ? 'input' : 'change', () => { T[k] = el.value; if (k === 'from' && T.mode === 'owner') { const x = book(r.cid).branches.find((y) => y.cash === T.from); T.br = x ? x.id : ''; } if (k !== 'memo') render(); }); if (k === 'amount') el.addEventListener('input', () => { T.amount = el.value; }); });
  const all = $('#tAll'); if (all) all.onclick = () => { T.amount = String(walletSigned(book(r.cid), acc(book(r.cid), T.from))); render(); };
  $('#tSave').onclick = () => {
    const amt = r2(num(T.amount)); if (!(amt > 0)) return toast('أدخل المبلغ'); if (!T.from || !T.to || T.from === T.to) return toast('اختر حسابين مختلفين');
    const b = book(r.cid); const old = T.editId ? b.entries.find((x) => x.id === T.editId) : null;
    guarded(r.cid, [T.date].concat(old ? [old.date] : []), T.editId ? 'تعديل' : 'إضافة', (acc(b, T.from) || {}).name + ' ← ' + (acc(b, T.to) || {}).name, () => {
      try { const meta = JSON.parse(JSON.stringify(T)); delete meta.editId; delete meta.cid; addEntry(r.cid, { id: T.editId, kind: 'trf', date: T.date, memo: T.memo, lines: [{ a: T.to, b: T.br || null, dr: amt, cr: 0 }, { a: T.from, b: T.br || null, dr: 0, cr: amt }], meta }); toast('تم التسجيل ✓'); custodyWarn(r.cid); const m = T.mode; TRF = null; go('#/c/' + r.cid + '/' + (m === 'owner' ? 'wallets' : 'entries')); return amt; } catch (err) { toast(err.message); return false; }
    });
  };
  const ca = $('#tCancel'); if (ca) ca.onclick = () => { TRF = null; go('#/c/' + r.cid + '/entries'); };
};

// ---------- manual journal / opening balances
let JR = null;
function vJournal(r) {
  const c = company(r.cid), b = book(r.cid);
  if (!JR || JR.cid !== r.cid || (r.arg === 'open' && !JR.open && !JR.editId)) JR = { cid: r.cid, date: today(), memo: r.arg === 'open' ? 'أرصدة افتتاحية' : '', open: r.arg === 'open', lines: [{ a: '', b: '', dr: '', cr: '' }, { a: '', b: '', dr: '', cr: '' }] };
  const J = JR; let d = 0, cr = 0; J.lines.forEach((l) => { d += num(l.dr); cr += num(l.cr); });
  const diff = r2(d - cr);
  const accs = leafAccs(b).sort((x, y) => x.code.localeCompare(y.code));
  const opts = (sel) => '<option value="">— اختر —</option>' + Object.keys(TYPES).map((t) => '<optgroup label="' + TYPES[t] + '">' + accs.filter((a) => a.type === t).map((a) => '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.code + ' · ' + a.name + ' (' + ((acc(b, a.parent) || {}).name || '') + ')') + '</option>').join('') + '</optgroup>').join('');
  return layout(r, 'قيد يدوي',
    '<div class="head"><div><div class="sub">' + esc(c.name) + '</div><h1>' + (J.open ? 'الأرصدة الافتتاحية' : (J.editId ? 'تعديل قيد' : 'قيد يدوي')) + '</h1></div></div>' +
    (J.open ? '<div class="note">أدخل رصيد كل حساب في تاريخ البداية: البنوك والخزائن والعُهد في خانة "مدين"، والدائنون والموردون في خانة "دائن". ثم اضغط "موازنة على الأرصدة الافتتاحية" ليُقفل البرنامج الفرق في حساب الأرصدة الافتتاحية.</div>' : '') +
    '<div class="card grid" style="gap:14px"><div class="grid g-f2"><label class="f">التاريخ<input type="date" class="in" data-j="date" value="' + esc(J.date) + '"></label><label class="f">البيان<input class="in" data-j="memo" value="' + esc(J.memo) + '"></label></div>' +
    '<div class="tw"><table><thead><tr><th style="min-width:220px">الحساب</th><th style="min-width:130px">الفرع</th><th style="min-width:120px">صنف البقالة</th><th class="l" style="min-width:120px">مدين</th><th class="l" style="min-width:120px">دائن</th><th style="min-width:200px">بيان السطر</th><th></th></tr></thead><tbody>' +
    J.lines.map((l, i) => '<tr><td><select class="in" data-l="' + i + '" data-k="a">' + opts(l.a) + '</select></td><td><select class="in" data-l="' + i + '" data-k="b">' + brOptions(b, l.b, '—') + '</select></td><td>' + ((acc(b, l.a) || {}).tags && b.tags.length ? '<select class="in" data-l="' + i + '" data-k="tag"><option value="">— اختر الصنف —</option>' + b.tags.map((t) => '<option' + (t === l.tag ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>' : '<span class="sub">—</span>') + '</td><td><input class="in num" data-l="' + i + '" data-k="dr" value="' + esc(l.dr) + '" inputmode="decimal"></td><td><input class="in num" data-l="' + i + '" data-k="cr" value="' + esc(l.cr) + '" inputmode="decimal"></td><td><input class="in" data-l="' + i + '" data-k="n" value="' + esc(l.n || '') + '" placeholder="مثال: فاتورة كهرباء أكتوبر"></td><td><button class="btn sm r" data-rm="' + i + '" aria-label="حذف السطر">' + ic('x', 14) + '</button></td></tr>').join('') +
    '<tr class="tot"><td colspan="3">الإجمالي</td><td class="l num" id="jD">' + f2(d) + '</td><td class="l num" id="jC">' + f2(cr) + '</td><td></td><td></td></tr></tbody></table></div>' +
    '<div class="row"><button class="btn sm" id="jAdd">' + ic('plus', 14) + 'سطر</button>' + (J.open ? '' : '<button class="btn sm" id="jTpl">' + ic('dl', 14) + 'نموذج إكسيل</button><label class="btn sm">' + ic('plus', 14) + 'رفع من إكسيل<input type="file" id="jXl" accept=".xlsx" style="display:none"></label>') + (J.open ? '<button class="btn sm" id="jBal">موازنة على الأرصدة الافتتاحية</button>' : '') + '<span class="sp"></span><span id="jDiff" class="' + (diff ? 'tag r' : 'tag a') + '">' + (diff ? 'الفرق ' + f2(diff) : 'متوازن') + '</span></div>' +
    '<div class="row"><button class="btn p" id="jSave">حفظ القيد</button>' + (J.editId ? '<button class="btn" id="jCancel">إلغاء</button>' : '') + '</div></div>');
}
AFTER.journal = (r) => {
  const J = JR;
  $$('[data-j]').forEach((el) => el.addEventListener('input', () => { J[el.dataset.j] = el.value; }));
  $$('[data-l]').forEach((el) => {
    const i = +el.dataset.l, k = el.dataset.k;
    el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
      J.lines[i][k] = el.value; if (k === 'a') { J.lines[i].tag = ''; delete J.lines[i].emp; delete J.lines[i].ch; if (i < J.lines.length - 1) render(); }
      if (el.tagName !== 'SELECT') { let d = 0, c = 0; J.lines.forEach((l) => { d += num(l.dr); c += num(l.cr); }); const diff = r2(d - c); $('#jD').textContent = f2(d); $('#jC').textContent = f2(c); const t = $('#jDiff'); t.className = diff ? 'tag r' : 'tag a'; t.textContent = diff ? 'الفرق ' + f2(diff) : 'متوازن'; }
      if (k === 'a' && i === J.lines.length - 1) { J.lines.push({ a: '', b: '', dr: '', cr: '' }); render(); }
    });
  });
  $$('[data-rm]').forEach((el) => el.onclick = () => { J.lines.splice(+el.dataset.rm, 1); if (!J.lines.length) J.lines.push({ a: '', b: '', dr: '', cr: '' }); render(); });
  $('#jAdd').onclick = () => { J.lines.push({ a: '', b: '', dr: '', cr: '' }); render(); };
  const tp = $('#jTpl'); if (tp) tp.onclick = () => downloadJournalTemplate(r.cid);
  const xl = $('#jXl'); if (xl) xl.onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) importJournalXlsx(r.cid, f); };
  const bal = $('#jBal'); if (bal) bal.onclick = () => {
    const b = book(r.cid); const op = sysAcc(b, 'opening').id; J.lines = J.lines.filter((l) => l.a !== op && (l.a || num(l.dr) || num(l.cr)));
    let d = 0, c = 0; J.lines.forEach((l) => { d += num(l.dr); c += num(l.cr); }); const diff = r2(d - c);
    if (diff) J.lines.push(diff > 0 ? { a: op, b: '', dr: '', cr: String(diff) } : { a: op, b: '', dr: String(-diff), cr: '' });
    J.lines.push({ a: '', b: '', dr: '', cr: '' }); render();
  };
  $('#jSave').onclick = () => {
    const lines = J.lines.filter((l) => l.a && (num(l.dr) || num(l.cr))).map((l) => { const o = { a: l.a, b: l.b || null, dr: num(l.dr), cr: num(l.cr), tag: l.tag || undefined }; ['n', 'ch', 'emp', 'sec'].forEach((k) => { if (l[k] !== undefined && l[k] !== null && l[k] !== '') o[k] = l[k]; }); return o; });
    if (lines.length < 2) return toast('يحتاج القيد إلى سطرين على الأقل');
    let d = 0, c = 0; lines.forEach((l) => { d += l.dr; c += l.cr; }); if (Math.abs(r2(d - c)) > 0.005) return toast('القيد غير متوازن — الفرق ' + f2(d - c));
    const bk = book(r.cid); const old = J.editId ? bk.entries.find((x) => x.id === J.editId) : null;
    guarded(r.cid, [J.date].concat(old ? [old.date] : []), J.editId ? 'تعديل' : 'إضافة', J.memo || 'قيد يدوي', () => { try { addEntry(r.cid, Object.assign({ id: J.editId, kind: J.open ? 'open' : (old && old.kind !== 'open' ? old.kind : 'jr'), date: J.date, memo: J.memo, lines }, old && old.meta ? { meta: old.meta } : {}, old && old.payM ? { payM: old.payM } : {})); toast('تم التسجيل ✓'); custodyWarn(r.cid); JR = null; go('#/c/' + r.cid + '/entries'); return d; } catch (err) { toast(err.message); return false; } });
  };
  const ca = $('#jCancel'); if (ca) ca.onclick = () => { JR = null; go('#/c/' + r.cid + '/entries'); };
};

// ---------- entries list
function vEntries(r) {
  const c = company(r.cid), b = book(r.cid), F = UI.entF;
  if (UI.entCid !== r.cid) { UI.entCid = r.cid; Object.assign(F, { q: '', kind: '', br: '', m: '' }); }
  let list = (UI._entShown || b.entries).slice();
  if (F.kind) list = list.filter((e) => e.kind === F.kind);
  if (F.br) list = list.filter((e) => e.lines.some((l) => l.b === F.br));
  const PR = perRange(); list = list.filter((e) => e.date >= PR.from && e.date <= PR.to);
  if (F.q) { const q = F.q.toLowerCase(); list = list.filter((e) => (entryDesc(b, e) + ' ' + e.no + ' ' + e.lines.map((l) => (acc(b, l.a) || {}).name + ' ' + (l.tag || '')).join(' ')).toLowerCase().includes(q)); }
  list.sort((x, y) => (y.date + y.ts).localeCompare(x.date + x.ts));
  const shown = UI.entSig2 ? list : list.slice(0, 300); UI.entSig2 = 0;
  return layout(r, 'كل الحركات',
    '<div class="head"><div><div class="sub">' + esc(c.name) + '</div><h1>كل الحركات</h1></div><div class="row noprint"><a class="btn a" href="#/c/' + c.id + '/expense">' + ic('plus', 16) + 'مصروف</a><a class="btn" href="#/c/' + c.id + '/revenue">إيراد</a><button class="btn" id="enCsv">' + ic('dl', 16) + 'Excel</button></div></div>' +
    '<div class="card row noprint" style="gap:10px"><input class="in sp" id="fQ" placeholder="بحث: بند، صنف، ملاحظة، رقم…" value="' + esc(F.q) + '" style="min-width:200px"><select class="in" id="fK" style="width:auto"><option value="">كل الأنواع</option>' + Object.keys(KIND).map((k) => '<option value="' + k + '"' + (F.kind === k ? ' selected' : '') + '>' + KIND[k][0] + '</option>').join('') + '</select><select class="in" id="fB" style="width:auto">' + brOptions(b, F.br, 'كل الفروع') + '</select></div>' + periodBar() +
    '<div class="card">' + '<div class="sub" style="margin-bottom:8px">' + list.length + ' حركة' + (list.length > 300 ? ' (معروض أول 300 — ضيّق البحث)' : '') + ' · إجمالي ' + f2(list.reduce((t, e) => t + entryAmount(e), 0)) + '</div>' + entriesTable(b, c.id, shown, { actions: true }) + '</div>');
}
AFTER.entries = (r) => {
  const F = UI.entF; const q = $('#fQ');
  q.addEventListener('input', () => { F.q = q.value; clearTimeout(UI._qt); UI._qt = setTimeout(() => refreshKeepId('fQ'), 250); });
  $('#fK').onchange = (e) => { F.kind = e.target.value; render(); };
  $('#fB').onchange = (e) => { F.br = e.target.value; render(); };
  $('#enCsv').onclick = () => { const b = book(r.cid); const rows = [['رقم', 'التاريخ', 'النوع', 'الحساب', 'صنف', 'الفرع', 'مدين', 'دائن', 'البيان']]; b.entries.slice().sort((x, y) => x.date.localeCompare(y.date)).forEach((e) => e.lines.forEach((l) => rows.push([e.no, e.date, KIND[e.kind][0], (acc(b, l.a) || {}).name, l.tag || '', branchName(b, l.b), l.dr, l.cr, e.memo || '']))); downloadCSV(company(r.cid).name + ' - الحركات.csv', rows); };
  bindEntryTable(r.cid);
};
function refreshKeepId(id) { const el = $('#' + id); const pos = el ? el.selectionStart : 0; render(); const n = $('#' + id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { logErr(e, 'part5:327'); } } }

// ---------- wallets
function vWallets(r) {
  const c = company(r.cid), b = book(r.cid);
  const ws = wallets(b); const tot = ws.reduce((t, a) => t + walletSigned(b, a), 0);
  return layout(r, 'الحسابات النقدية',
    '<div class="head"><div><div class="sub">' + esc(c.name) + '</div><h1>البنوك والخزائن والعُهد</h1></div><a class="btn" href="#/c/' + c.id + '/transfer">' + ic('swap', 16) + 'تحويل</a></div>' +
    '<div class="card"><div class="tw"><table><thead><tr><th>الحساب</th><th>النوع</th><th class="l">الرصيد</th></tr></thead><tbody>' + ws.map((a) => { const v = walletSigned(b, a); return '<tr class="click" data-go="#/c/' + c.id + '/wallet/' + a.id + '"><td style="font-weight:600">' + esc(a.name) + '</td><td><span class="tag">' + (a.type === 'liability' ? 'دائن / التزام' : 'نقدية') + '</span></td><td class="l num ' + (v < 0 ? 'up' : '') + '" style="font-weight:700">' + f2(v) + '</td></tr>'; }).join('') + '<tr class="tot"><td colspan="2">الإجمالي</td><td class="l num">' + f2(tot) + '</td></tr></tbody></table></div><p class="sub" style="margin:12px 0 0">تُحتسب الحسابات الدائنة (مثل بطاقة الائتمان وبكري) بالسالب. اضغط على أي حساب لعرض كشف حسابه.</p></div>');
}
AFTER.wallets = () => { $$('[data-go]').forEach((tr) => tr.onclick = () => go(tr.dataset.go)); };
function vWallet(r) {
  const c = company(r.cid), b = book(r.cid), a = acc(b, r.arg);
  if (!a) return layout(r, '', '<div class="empty">الحساب غير موجود</div>');
  const sign = (a.type === 'asset' || a.type === 'expense') ? 1 : -1;
  const PR = perRange(); let open = 0;
  b.entries.forEach((e) => { if (e.date < PR.from) e.lines.forEach((l) => { if (l.a === a.id) open += sign * (l.dr - l.cr); }); }); open = r2(open);
  let bal = open; const rows = [];
  b.entries.filter((e) => e.date >= PR.from && e.date <= PR.to).sort((x, y) => (x.date + x.ts).localeCompare(y.date + y.ts)).forEach((e) => e.lines.forEach((l) => { if (l.a !== a.id) return; bal = r2(bal + sign * (l.dr - l.cr)); rows.push({ e, l, bal }); }));
  rows.reverse();
  return layout(r, a.name,
    '<div class="head"><div><div class="sub">' + esc(c.name) + ' · كشف حساب</div><h1>' + esc(a.name) + '</h1></div><div class="row noprint"><button class="btn" id="wCsv">' + ic('dl', 16) + 'Excel</button><button class="btn" onclick="window.print()">' + ic('print', 16) + 'PDF</button></div></div>' +
    periodBar() + '<div class="grid g-kpi"><div class="card kpi"><span class="sub">رصيد أول المدة</span><span class="v num">' + f2(open) + '</span></div><div class="card kpi d"><span class="sub">رصيد آخر المدة</span><span class="v num">' + f2(sign === 1 || a.type !== 'liability' ? bal : bal) + '</span><span class="sub">' + esc(c.sym) + '</span></div><div class="card kpi"><span class="sub">عدد الحركات</span><span class="v num">' + rows.length + '</span></div></div>' +
    '<div class="card"><div class="tw"><table><thead><tr><th>التاريخ</th><th>رقم</th><th>البيان</th><th>الفرع</th><th class="l">' + (sign === 1 ? 'داخل' : 'زيادة') + '</th><th class="l">' + (sign === 1 ? 'خارج' : 'نقص') + '</th><th class="l">الرصيد</th></tr></thead><tbody>' +
    '<tr style="background:#F4F3EE;font-weight:600"><td class="num">' + PR.from + '</td><td></td><td>رصيد أول المدة</td><td></td><td></td><td></td><td class="l num">' + f2(open) + '</td></tr>' + (rows.length ? rows.map(({ e, l, bal }) => '<tr class="click" data-view="' + e.id + '"><td class="num">' + e.date + '</td><td class="num" style="color:var(--mute)">' + e.no + '</td><td style="white-space:normal;min-width:180px">' + esc(entryDesc(b, e)) + '</td><td>' + esc(branchName(b, l.b)) + '</td><td class="l num">' + ((sign === 1 ? l.dr : l.cr) ? f2(sign === 1 ? l.dr : l.cr) : '') + '</td><td class="l num">' + ((sign === 1 ? l.cr : l.dr) ? f2(sign === 1 ? l.cr : l.dr) : '') + '</td><td class="l num" style="font-weight:600">' + f2(bal) + '</td></tr>').join('') : '<tr><td colspan="7"><div class="empty">لا توجد حركات</div></td></tr>') + '</tbody></table></div></div>');
}
AFTER.wallet = (r) => {
  bindEntryTable(r.cid);
  $('#wCsv') && ($('#wCsv').onclick = () => { const b = book(r.cid), a = acc(b, r.arg); const sign = a.type === 'asset' ? 1 : -1; let bal = 0; const rows = [['التاريخ', 'رقم', 'البيان', 'الفرع', 'مدين', 'دائن', 'الرصيد']]; b.entries.slice().sort((x, y) => (x.date + x.ts).localeCompare(y.date + y.ts)).forEach((e) => e.lines.forEach((l) => { if (l.a !== a.id) return; bal = r2(bal + sign * (l.dr - l.cr)); rows.push([e.date, e.no, entryDesc(b, e), branchName(b, l.b), l.dr, l.cr, bal]); })); downloadCSV(a.name + '.csv', rows); });
};
function downloadCSV(name, rows) {
  const csv = '﻿' + rows.map((r) => r.map((v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
  offerFile(name, new Blob([csv], { type: 'text/csv;charset=utf-8' }));
}

function entryTableLight(b, lines) {
  let out = '<div class="tw"><table><thead><tr><th>الحساب</th><th>البيان</th><th class="l">مدين</th><th class="l">دائن</th></tr></thead><tbody>';
  const sec1 = lines.some((l) => l.sec === 'com' || l.sec === 'diff');
  if (sec1) out += '<tr><td colspan="4" style="background:var(--accs);color:var(--acc2);font-weight:700">أولًا: الإيراد</td></tr>';
  lines.forEach((l) => {
    if (l.sec === 'com') out += '<tr><td colspan="4" style="background:var(--warns);color:#7A4A00;font-weight:700">ثانيًا: العمولات</td></tr>';
    if (l.sec === 'diff') out += '<tr><td colspan="4" style="background:#EEECE6;font-weight:700">' + (lines.some((x) => x.sec === 'com') ? 'ثالثًا' : 'ثانيًا') + ': فروقات الخزينة</td></tr>';
    out += '<tr><td style="white-space:normal">' + (l.cr ? '<span class="sub">إلى </span>' : 'من ') + esc(acc(b, l.a).name) + '</td><td class="sub" style="white-space:normal">' + esc(l.n || '') + '</td><td class="l num">' + (l.dr ? f2(l.dr) : '') + '</td><td class="l num">' + (l.cr ? f2(l.cr) : '') + '</td></tr>';
  });
  return out + '</tbody></table></div>';
}

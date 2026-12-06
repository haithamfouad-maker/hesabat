
// ---------- unified period filter (default: current month)
const PERS = [['cur', 'الشهر الحالي'], ['prev', 'الشهر السابق'], ['last3', 'آخر 3 أشهر'], ['year', 'السنة الحالية'], ['custom', 'من … إلى']];
function perRange() {
  const P = UI.per || (UI.per = { p: 'cur' }); const k = ym(today()); let f, t;
  if (P.p === 'prev') { const q = addMonths(k, -1); f = q + '-01'; t = lastDay(q); }
  else if (P.p === 'last3') { f = addMonths(k, -2) + '-01'; t = lastDay(k); }
  else if (P.p === 'year') { f = k.slice(0, 4) + '-01-01'; t = k.slice(0, 4) + '-12-31'; }
  else if (P.p === 'custom') { f = P.from || k + '-01'; t = P.to || lastDay(k); }
  else { f = k + '-01'; t = lastDay(k); }
  if (f > t) { const x = f; f = t; t = x; }
  return { from: f, to: t };
}
function perLabel() {
  const P = UI.per || { p: 'cur' }; const R = perRange();
  if (P.p === 'cur' || P.p === 'prev') return ymLabel(ym(R.from));
  if (P.p === 'year') return 'سنة ' + R.from.slice(0, 4);
  if (ym(R.from) === ym(R.to) && R.from.slice(8) === '01' && R.to === lastDay(ym(R.to))) return ymLabel(ym(R.from));
  return R.from + ' إلى ' + R.to;
}
function periodBar() {
  const P = UI.per || (UI.per = { p: 'cur' }); const R = perRange();
  return '<div class="card row noprint" style="gap:8px;padding:12px 14px"><span class="sub" style="font-weight:600">المدة:</span><div class="chips">' + PERS.map(([k, l]) => '<button class="chip' + (P.p === k ? ' on' : '') + '" data-per="' + k + '">' + l + '</button>').join('') + '</div>' +
    (P.p === 'custom' ? '<label class="f" style="flex-direction:row;align-items:center;gap:6px">من<input type="date" class="in" id="perF" value="' + R.from + '" style="width:auto;height:40px"></label><label class="f" style="flex-direction:row;align-items:center;gap:6px">إلى<input type="date" class="in" id="perT" value="' + R.to + '" style="width:auto;height:40px"></label>' : '<span class="sub num">' + R.from + ' ← ' + R.to + '</span>') + '</div>';
}
function bindPeriod() {
  $$('[data-per]').forEach((el) => el.onclick = () => { const P = UI.per; if (el.dataset.per === 'custom' && P.p !== 'custom') { const R = perRange(); P.from = R.from; P.to = R.to; } P.p = el.dataset.per; render(); });
  const f = $('#perF'), t = $('#perT');
  if (f) f.onchange = () => { UI.per.from = f.value; render(); };
  if (t) t.onchange = () => { UI.per.to = t.value; render(); };
}

// ---------- system accounts added after v2.2 (safe to run repeatedly)
function ensureSys2(b) {
  // an account whose lines carry a grocery item must offer the item list when edited
  try { const T = new Set(); (b.entries || []).forEach((e) => e.lines.forEach((l) => { if (l.tag) T.add(l.a); })); b.accounts.forEach((a) => { if (T.has(a.id) && !a.tags) a.tags = true; }); } catch (e) { logErr(e, 'part10:36'); }
  const G = (k) => b.accounts.find((a) => a.group && a.key === k);
  const g51 = b.accounts.find((a) => a.group && a.level === 2 && a.code === '51'); if (g51 && g51.name === 'تكلفة المبيعات') g51.name = 'تكلفة المبيعات (مشتريات خامات)';
  const gc = G('cogs'); if (gc && gc.name === 'تكلفة المبيعات') gc.name = 'مشتريات خامات';
  const need = [['cashdiff', 'gen', 'عجز وزيادة الخزينة'], ['advances', 'receivables', 'سلف الموظفين'], ['salPay', 'accrued', 'مرتبات مستحقة']];
  need.forEach(([sys, k, n]) => { if (!b.accounts.some((a) => a.sys === sys)) { const g = G(k); if (g) addAccount(b, g.id, n, { sys }); } });
  if (!b.accounts.some((a) => a.sys === 'salary')) { const g = G('payroll'); if (g) { const ex = b.accounts.find((a) => !a.group && a.parent === g.id && /مرتبات/.test(a.name)); if (ex) ex.sys = 'salary'; else addAccount(b, g.id, 'مرتبات وأجور', { sys: 'salary' }); } }
  b.employees = b.employees || []; b.payrolls = b.payrolls || {};
}

// ---------- payroll
const empOf = (b, id) => (b.employees || []).find((x) => x.id === id);
function empLines(b, empId, accSys, upto, excludePayM) {
  const A = sysAcc(b, accSys); if (!A) return 0; let v = 0;
  b.entries.forEach((e) => { if (upto && e.date > upto) return; if (excludePayM && e.payM === excludePayM) return; e.lines.forEach((l) => { if (l.a === A.id && l.emp === empId) v += l.dr - l.cr; }); });
  return r2(v);
}
const empAdvance = (b, id, upto, exM) => empLines(b, id, 'advances', upto, exM); // debit balance = owed by employee
const empPayable = (b, id, upto) => -empLines(b, id, 'salPay', upto); // credit balance = owed to employee
function empInMonth(e, m) { const s = m + '-01', t = lastDay(m); if (e.start && e.start > t) return false; if (e.end && e.end < s) return false; return e.active !== false || !!(e.end && e.end >= s); } // a stopped employee still appears in the months he worked
// a stopped employee stays in the list while he is owed money or his last month isn't posted yet
// status of an employee within a payroll month (shown on the sheet itself)
function empMonthState(b, e, m) {
  const s = m + '-01', t = lastDay(m); const dd = (d) => d.slice(8, 10) + '/' + d.slice(5, 7);
  const owe = r2(Math.max(0, empPayable(b, e.id)));
  const oweH = owe > 0.004 && e.active === false ? '<span class="tag w" style="margin-top:4px">ليه مستحق ' + f2(owe) + '</span>' : '';
  if (e.end && e.end >= s && e.end <= t) return { k: 'stop', h: '<div><span class="tag">متوقف من ' + dd(e.end) + '</span> ' + oweH + '</div>' };
  if (e.active === false) return { k: 'stop', h: '<div><span class="tag">متوقف</span> ' + oweH + '</div>' };
  if (e.start && e.start > s && e.start <= t) return { k: 'new', h: '<div><span class="tag a">جديد من ' + dd(e.start) + '</span></div>' };
  return { k: 'full', h: '' };
}
function empSheetSummary(b, rows, m) {
  const S = rows.map((x) => [x.e, empMonthState(b, x.e, m).k]); const stop = S.filter((x) => x[1] === 'stop'), nw = S.filter((x) => x[1] === 'new');
  const f = UI.payFil || 'all'; const chip = (k, l) => '<button class="chip' + (f === k ? ' on' : '') + '" data-pfil="' + k + '">' + l + '</button>';
  return '<div class="row" style="gap:10px;flex-wrap:wrap"><div class="sp">' + rows.length + ' موظف' + (stop.length ? ' · منهم <b>' + stop.length + ' متوقف</b> (' + stop.map((x) => esc(x[0].name)).join('، ') + ')' : '') + (nw.length ? ' · <b>' + nw.length + ' جديد</b> (' + nw.map((x) => esc(x[0].name)).join('، ') + ')' : '') + '</div><div class="chips noprint">' + chip('all', 'الكل') + chip('full', 'الشغّالين') + chip('stop', 'المتوقفين') + chip('new', 'الجداد') + '</div></div>';
}
function empStillOpen(b, e) {
  if (e.active !== false) return true;
  if (Math.abs(empPayable(b, e.id)) > 0.004 || Math.abs(empAdvance(b, e.id)) > 0.004) return true;
  if (e.end) { const P = b.payrolls[ym(e.end)]; if (!(P && P.posted && b.entries.find((x) => x.id === P.posted))) return true; }
  return false;
}
function defaultDays(e, m) {
  const s = m + '-01', t = lastDay(m); const a = e.start && e.start > s ? e.start : s, z = e.end && e.end < t ? e.end : t;
  if (a === s && z === t) return 30;
  const d = (x) => new Date(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10)); return Math.max(0, Math.round((d(z) - d(a)) / 86400000) + 1);
}
function payrollRows(b, m) {
  const P = (b.payrolls[m] = b.payrolls[m] || { rows: {} }); const end = lastDay(m);
  return b.employees.filter((e) => empInMonth(e, m)).map((e) => {
    const o = P.rows[e.id] || {}; const daily = r2((+e.basic || 0) / 30);
    const days = o.days !== undefined && o.days !== '' ? num(o.days) : defaultDays(e, m);
    const dRaw = (+e.basic || 0) / 30; const due = days >= 30 ? r2(+e.basic || 0) : r2(dRaw * days), ot = num(o.ot), otAmt = r2(ot * dRaw * 1.5), bonus = num(o.bonus), allow = o.allow !== undefined && o.allow !== '' ? num(o.allow) : num(e.allow), ded = num(o.ded);
    const gross = r2(due + otAmt + bonus + allow - ded);
    const outAdv = Math.max(0, empAdvance(b, e.id, end, m));
    const adv = o.adv !== undefined && o.adv !== '' ? num(o.adv) : Math.min(outAdv, Math.max(0, gross));
    return { e, o, daily, days, due, ot, otAmt, bonus, allow, ded, gross, outAdv, adv: r2(adv), net: r2(gross - adv) };
  });
}
// ---------- salary payment: by branch, each person with his own date and source (default: the bank)
const payBank = (ws) => (ws.find((a) => /بنك/.test(a.name)) || ws[0] || {}).id;
function payState(b) {
  UI.payD = UI.payD || today(); UI.paySel = UI.paySel || {};
  const ws = wallets(b).filter((a) => a.type === 'asset'); UI.payS = ws.some((a) => a.id === UI.payS) ? UI.payS : payBank(ws);
  const due = b.employees.map((e) => ({ e, v: empPayable(b, e.id) })).filter((x) => x.v > 0.004);
  due.forEach((x) => { const S = UI.paySel[x.e.id] = UI.paySel[x.e.id] || { on: false, amt: '', src: UI.payS, date: UI.payD }; if (!ws.some((a) => a.id === S.src)) S.src = UI.payS; });
  return { ws, due };
}
function payGroups(b) { // [{ id, name, rows }] in the order of the branches
  const { due } = payState(b); const g = {};
  due.forEach((x) => { (g[x.e.branch || ''] = g[x.e.branch || ''] || []).push(x); });
  const order = b.branches.map((x) => x.id).filter((id) => g[id]).concat(Object.keys(g).filter((id) => id && !b.branches.some((x) => x.id === id))).concat(g[''] ? [''] : []);
  return order.map((id) => ({ id, name: id ? branchName(b, id) : 'بدون فرع', rows: g[id] }));
}
function paySummary(b) {
  const { due } = payState(b); let n = 0, t = 0;
  due.forEach((x) => { const S = UI.paySel[x.e.id]; if (!S.on) return; const a = S.amt === '' ? x.v : r2(num(S.amt)); if (a > 0) { n++; t += a; } });
  return n ? 'المحدد: ' + n + ' موظف · إجمالي ' + f2(t) : 'لسه ما اخترتش حد';
}
function payView(b) {
  const { ws, due } = payState(b);
  if (!due.length) return '<div class="card grid" style="gap:12px"><h2>صرف الرواتب</h2><div class="empty">لا توجد رواتب مستحقة غير مصروفة.</div></div>';
  const opt = (sel) => ws.map((a) => '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.name) + '</option>').join('');
  const all = due.every((x) => UI.paySel[x.e.id].on);
  const top = '<div class="card grid" style="gap:12px"><div class="row" style="gap:10px;flex-wrap:wrap"><h2 class="sp">صرف الرواتب</h2>' +
    '<button class="btn" id="payAll">' + (all ? 'إلغاء تحديد الكل' : 'تحديد كل الموظفين') + '</button></div>' +
    '<div class="row" style="gap:12px;flex-wrap:wrap;align-items:flex-end"><label class="f">تاريخ الكل<input type="date" class="in" id="payDAll" value="' + esc(UI.payD) + '" style="width:auto"></label>' +
    '<label class="f">مصدر الصرف للكل<select class="in" id="paySAll" style="height:44px">' + opt(UI.payS) + '</select></label>' +
    '<span class="sub" style="line-height:1.8">أي واحد تغيّره من الاتنين ده بيتحط على كل الموظفين. وبعدها تقدر تغيّر لفرع أو لموظف لوحده.</span></div></div>';
  const head = '<thead><tr><th></th><th>الموظف</th><th class="l">المستحق له</th><th class="l">المبلغ المصروف</th><th>تاريخ الصرف</th><th>مصدر الصرف</th></tr></thead>';
  const body = payGroups(b).map((g) => {
    const on = g.rows.every((x) => UI.paySel[x.e.id].on); const tot = r2(g.rows.reduce((t, x) => t + x.v, 0)); const f = UI.paySel[g.rows[0].e.id];
    const same = (k) => g.rows.every((x) => UI.paySel[x.e.id][k] === f[k]);
    const hdr = '<tr class="payg"><td><button class="toggle' + (on ? ' on' : '') + '" data-pbon="' + esc(g.id) + '" aria-label="تحديد الفرع"><i></i></button></td>' +
      '<td style="font-weight:700">' + esc(g.name) + ' <span class="sub">(' + g.rows.length + ')</span></td><td class="l num" style="font-weight:700">' + f2(tot) + '</td><td></td>' +
      '<td><input type="date" class="in" data-pbd="' + esc(g.id) + '" value="' + (same('date') ? esc(f.date) : '') + '" style="height:38px" title="تاريخ الفرع كله"></td>' +
      '<td><select class="in" data-pbs="' + esc(g.id) + '" style="height:38px" title="مصدر الفرع كله">' + (same('src') ? '' : '<option value="">— مختلط —</option>') + opt(same('src') ? f.src : '') + '</select></td></tr>';
    return hdr + g.rows.map((x) => {
      const S = UI.paySel[x.e.id];
      return '<tr><td><button class="toggle' + (S.on ? ' on' : '') + '" data-pon="' + x.e.id + '" aria-label="اختيار"><i></i></button></td><td style="font-weight:600">' + esc(x.e.name) + '</td><td class="l num">' + f2(x.v) + '</td>' +
        '<td class="l"><input class="in num" data-pamt="' + x.e.id + '" value="' + esc(S.amt) + '" placeholder="' + f2(x.v) + '" inputmode="decimal" style="width:120px;height:38px;text-align:right"></td>' +
        '<td><input type="date" class="in" data-pdt="' + x.e.id + '" value="' + esc(S.date) + '" style="height:38px"></td>' +
        '<td><select class="in" data-psrc="' + x.e.id + '" style="height:38px">' + opt(S.src) + '</select></td></tr>';
    }).join('');
  }).join('');
  return top + '<div class="card grid" style="gap:12px"><div class="tw"><table>' + head + '<tbody>' + body + '</tbody></table></div>' +
    '<div class="sub">المبلغ المصروف: سيبه فاضي لصرف كل المستحق، أو اكتب جزء منه (والباقي يفضل مستحق). بيتعمل قيد لكل تاريخ ومصدر: من ح/ مرتبات مستحقة إلى ح/ المصدر.</div>' +
    '<div class="row" style="gap:12px;flex-wrap:wrap"><button class="btn p" id="payGo">صرف المحدد</button><b id="paySum">' + esc(paySummary(b)) + '</b></div></div>';
}
function payBind(r) {
  const b = book(r.cid); const { due } = payState(b); const ids = due.map((x) => x.e.id);
  const rowsOf = (bid) => due.filter((x) => (x.e.branch || '') === bid).map((x) => x.e.id);
  const set = (list, k, v) => { list.forEach((id) => { UI.paySel[id][k] = v; }); render(); };
  const dA = $('#payDAll'); if (dA) dA.onchange = () => { UI.payD = dA.value || today(); set(ids, 'date', UI.payD); };
  const sA = $('#paySAll'); if (sA) sA.onchange = () => { UI.payS = sA.value; set(ids, 'src', sA.value); };
  const pa = $('#payAll'); if (pa) pa.onclick = () => { const all = ids.every((id) => UI.paySel[id].on); set(ids, 'on', !all); };
  $$('[data-pbon]').forEach((x) => x.onclick = () => { const l = rowsOf(x.dataset.pbon); set(l, 'on', !l.every((id) => UI.paySel[id].on)); });
  $$('[data-pbd]').forEach((x) => x.onchange = () => { if (x.value) set(rowsOf(x.dataset.pbd), 'date', x.value); });
  $$('[data-pbs]').forEach((x) => x.onchange = () => { if (x.value) set(rowsOf(x.dataset.pbs), 'src', x.value); });
  $$('[data-pon]').forEach((x) => x.onclick = () => { UI.paySel[x.dataset.pon].on = !UI.paySel[x.dataset.pon].on; render(); });
  $$('[data-pdt]').forEach((x) => x.onchange = () => { if (x.value) { UI.paySel[x.dataset.pdt].date = x.value; render(); } });
  $$('[data-psrc]').forEach((x) => x.onchange = () => { UI.paySel[x.dataset.psrc].src = x.value; render(); });
  $$('[data-pamt]').forEach((x) => x.addEventListener('input', () => { UI.paySel[x.dataset.pamt].amt = x.value; const el = $('#paySum'); if (el) el.textContent = paySummary(b); }));
  const pg = $('#payGo'); if (pg) pg.onclick = () => {
    const sp = sysAcc(b, 'salPay').id; const groups = {}; let err = '';
    b.employees.forEach((e) => {
      const S = UI.paySel[e.id]; if (!S || !S.on) return; const dueV = empPayable(b, e.id); if (dueV <= 0) return;
      const amt = S.amt === '' ? dueV : r2(num(S.amt)); if (!(amt > 0)) return;
      if (amt > dueV + 0.005) err = 'المبلغ المصروف لـ' + e.name + ' أكبر من المستحق له';
      if (!S.date) err = 'اكتب تاريخ الصرف لـ' + e.name;
      const k = S.date + '|' + S.src; (groups[k] = groups[k] || { d: S.date, s: S.src, list: [] }).list.push({ e, amt });
    });
    if (err) return toast(err); const gs = Object.values(groups); if (!gs.length) return toast('اختر موظفًا واحدًا على الأقل');
    guarded(r.cid, [...new Set(gs.map((g) => g.d))], 'إضافة', 'صرف رواتب', () => {
      let tot = 0;
      try { gs.forEach((g) => { const t = r2(g.list.reduce((x, y) => x + y.amt, 0)); tot += t; addEntry(r.cid, { kind: 'salpay', date: g.d, memo: 'صرف رواتب من ' + acc(b, g.s).name, lines: g.list.map((x) => ({ a: sp, b: x.e.branch, dr: x.amt, cr: 0, emp: x.e.id, n: x.e.name })).concat([{ a: g.s, b: null, dr: 0, cr: t }]) }); }); }
      catch (e) { toast(e.message); return false; }
      const keep = {}; Object.keys(UI.paySel).forEach((id) => { if (!gs.some((g) => g.list.some((x) => x.e.id === id))) keep[id] = UI.paySel[id]; });
      UI.paySel = keep; toast('تم صرف الرواتب ✓'); custodyWarn(r.cid); render(); return tot;
    });
  };
}

function vPayroll(r) {
  const c = company(r.cid), b = book(r.cid); ensureSys2(b);
  UI.payTab = UI.payTab || 'sheet'; UI.payM = UI.payM || ym(today());
  const tabs = [['emps', 'الموظفون'], ['sheet', 'شيت المرتبات'], ['pay', 'صرف الرواتب']];
  let body = '';
  if (UI.payTab === 'emps') {
    const hid = b.employees.filter((e) => !empStillOpen(b, e)); const EL = UI.empAll ? b.employees : b.employees.filter((e) => empStillOpen(b, e));
    const owe = EL.reduce((t, e) => t + Math.max(0, empPayable(b, e.id)), 0);
    body = '<div class="card grid" style="gap:12px"><div class="row" style="flex-wrap:wrap"><h2 class="sp">الموظفون (' + EL.length + ')</h2>' + (hid.length ? '<button class="btn sm" id="eAll">' + (UI.empAll ? 'إخفاء المتوقفين المسدَّدين' : 'إظهار المتوقفين المسدَّدين (' + hid.length + ')') + '</button>' : '') + '<button class="btn p" id="eAdd">' + ic('plus', 16) + 'موظف جديد</button></div>' +
      (owe > 0.004 ? '<div class="note">إجمالي المستحق للموظفين ولم يُصرف: <b class="num">' + f2(owe) + '</b></div>' : '') +
      (b.employees.length ? '<div class="tw"><table><thead><tr><th>الاسم</th><th>الوظيفة</th><th>الفرع</th><th class="l">الراتب الأساسي</th><th>تاريخ التعيين</th><th>الحالة</th><th class="l">سلف قائمة</th><th class="l">مستحق له</th><th></th></tr></thead><tbody>' +
        EL.map((e) => '<tr' + (e.active === false ? ' style="opacity:' + (empStillOpen(b, e) ? '.8' : '.5') + '"' : '') + '><td style="font-weight:600">' + esc(e.name) + '</td><td>' + esc(e.role || '') + '</td><td>' + esc(branchName(b, e.branch)) + '</td><td class="l num">' + f2(e.basic) + '</td><td class="num">' + esc(e.start || '—') + '</td><td>' + (e.active === false ? '<span class="tag">متوقف' + (e.end ? ' من ' + esc(e.end) : '') + '</span>' + (empStillOpen(b, e) ? ' <span class="tag w">لم يُسوَّ بعد</span>' : '') : '<span class="tag a">نشط</span>') + '</td><td class="l num"' + (Math.abs(empAdvance(b, e.id)) >= 0.005 ? dd({ t: 'سلف ' + e.name, sub: 'كل حركات السلف حتى اليوم', x: empAdvance(b, e.id), f: (ee, l) => l.a === (sysAcc(b, 'advances') || {}).id && l.emp === e.id ? l.dr - l.cr : 0 }) : '') + '>' + f2(empAdvance(b, e.id)) + '</td><td class="l num">' + f2(empPayable(b, e.id)) + '</td><td class="l"><button class="btn sm" data-estm="' + e.id + '">كشف حساب</button> <button class="btn sm" data-eed="' + e.id + '">تعديل</button></td></tr>').join('') + '</tbody></table></div>' : '<div class="empty">لا يوجد موظفون بعد. أضف الموظفين ليظهروا في شاشة المصروف عند تسجيل السلف، وفي شيت المرتبات.</div>') + '</div>';
  } else if (UI.payTab === 'sheet') {
    const m = UI.payM; const rows = payrollRows(b, m); const P = b.payrolls[m]; const posted = P.posted && b.entries.find((e) => e.id === P.posted);
    const T = (k) => r2(rows.reduce((t, x) => t + x[k], 0));
    const inp = (x, k, v) => '<input class="in num" data-pr="' + x.e.id + '" data-k="' + k + '" value="' + esc(v) + '" inputmode="decimal" style="width:84px;height:38px;text-align:right">';
    body = '<div class="card grid" style="gap:12px"><div class="row"><h2 class="sp">شيت مرتبات ' + ymLabel(m) + '</h2><select class="in" id="pM" style="width:auto">' + monthRange(addMonths(ym(today()), -12), addMonths(ym(today()), 1)).reverse().map((k) => '<option value="' + k + '"' + (k === m ? ' selected' : '') + '>' + ymLabel(k) + '</option>').join('') + '</select><button class="btn" id="pCsv">' + ic('dl', 16) + 'Excel</button><button class="btn" id="pTpl">' + ic('dl', 16) + 'قالب المرتبات</button><label class="btn a">' + ic('up', 16) + 'رفع القالب<input type="file" id="pUp" accept=".xlsx" hidden></label></div>' +
      '<div class="note">الأوفرتايم = أيام الأوفرتايم × (الأساسي ÷ 30) × 1.5 — على الأساسي بس، والبدلات والحوافز مش داخلة فيه.</div>' +
      (posted ? '<div class="note">✓ تم ترحيل مرتبات هذا الشهر (الحركة رقم ' + posted.no + '). أي تعديل بعد ذلك يحتاج إعادة الترحيل.</div>' : '<div class="note w">لم تُرحَّل مرتبات هذا الشهر بعد.</div>') +
      (rows.length ? empSheetSummary(b, rows, m) + '<div class="tw pfil-' + (UI.payFil || 'all') + '"><table><thead><tr><th>الموظف</th><th>الفرع</th><th class="l">الأساسي</th><th class="l">اليومية</th><th class="l">أيام العمل</th><th class="l">المستحق</th><th class="l">أيام أوفرتايم</th><th class="l">الأوفرتايم</th><th class="l">حوافز</th><th class="l">بدلات</th><th class="l">خصومات</th><th class="l">الإجمالي</th><th class="l">خصم السلف</th><th class="l">الصافي</th></tr></thead><tbody>' +
        rows.map((x) => { const C = (k, st) => '<td class="l num" data-c="' + x.e.id + ':' + k + '"' + (st ? ' style="' + st + '"' : '') + '>' + f2(x[k]) + '</td>'; const st = empMonthState(b, x.e, m); return '<tr class="' + (st.k === 'stop' ? 'emp-stop' : st.k === 'new' ? 'emp-new' : '') + '" data-est="' + st.k + '"><td style="font-weight:600">' + esc(x.e.name) + '<div class="sub">' + esc(x.e.role || '') + '</div>' + st.h + '</td><td>' + esc(branchName(b, x.e.branch)) + '</td><td class="l num">' + f0(x.e.basic) + '</td><td class="l num">' + f2(x.daily) + '</td><td class="l">' + inp(x, 'days', x.days) + '</td>' + C('due') + '<td class="l">' + inp(x, 'ot', x.o.ot || '') + '</td>' + C('otAmt') + '<td class="l">' + inp(x, 'bonus', x.o.bonus || '') + '</td><td class="l">' + inp(x, 'allow', x.o.allow || '') + '</td><td class="l">' + inp(x, 'ded', x.o.ded || '') + '</td>' + C('gross', 'font-weight:600') + '<td class="l">' + inp(x, 'adv', x.adv) + (x.outAdv ? '<div class="sub num">من ' + f2(x.outAdv) + '</div>' : '') + '</td>' + C('net', 'font-weight:700;' + (x.net < 0 ? 'color:var(--bad)' : '')) + '</tr>'; }).join('') +
        '<tr class="tot"><td colspan="5">الإجمالي (' + rows.length + ' موظف)</td><td class="l num" data-t="due">' + f2(T('due')) + '</td><td></td><td class="l num" data-t="otAmt">' + f2(T('otAmt')) + '</td><td class="l num" data-t="bonus">' + f2(T('bonus')) + '</td><td class="l num" data-t="allow">' + f2(T('allow')) + '</td><td class="l num" data-t="ded">' + f2(T('ded')) + '</td><td class="l num" data-t="gross">' + f2(T('gross')) + '</td><td class="l num" data-t="adv">' + f2(T('adv')) + '</td><td class="l num" style="color:var(--acc)" data-t="net">' + f2(T('net')) + '</td></tr></tbody></table></div>' +
        '<div class="sub" style="line-height:1.8">اليومية = الأساسي ÷ 30 · الأوفرتايم = الأيام × اليومية × 1.5 · خصم السلف يُقترح تلقائيًا من رصيد سلف الموظف ويمكن تعديله.</div>' +
        '<div class="card" style="background:var(--dark);color:#fff;border:0"><b>قيد الترحيل (آخر يوم في الشهر)</b><div class="sub" style="color:#B9BDC6;line-height:1.9;margin-top:6px">من ح/ مرتبات وأجور (على فرع كل موظف): <span class="num" data-t="gross">' + f2(T('gross')) + '</span><br>إلى ح/ سلف الموظفين: <span class="num" data-t="adv">' + f2(T('adv')) + '</span><br>إلى ح/ مرتبات مستحقة: <span class="num" data-t="net">' + f2(T('net')) + '</span></div></div>' +
        '<div class="row"><button class="btn p" id="pPost"' + (rows.some((x) => x.net < 0) ? ' disabled' : '') + '>' + (posted ? 'إعادة الترحيل' : 'ترحيل المرتبات') + '</button>' + (rows.some((x) => x.net < 0) ? '<span class="tag r">يوجد صافي بالسالب — راجع خصم السلف</span>' : '') + '</div>'
        : '<div class="empty">لا يوجد موظفون نشطون في هذا الشهر. أضفهم من تبويب "الموظفون".</div>') + '</div>';
  } else {
    body = payView(b);
  }
  return layout(r, 'المرتبات', '<div class="head"><div><div class="sub">' + esc(c.name) + '</div><h1>الموظفون والمرتبات</h1></div></div><div class="seg">' + tabs.map(([k, l]) => '<button class="' + (UI.payTab === k ? 'on' : '') + '" data-ptab="' + k + '">' + l + '</button>').join('') + '</div>' + body);
}
function empDialog(cid, id) {
  const b = book(cid); const e = id ? empOf(b, id) : { id: '', name: '', role: '', branch: (allBranches(b)[0] || {}).id, basic: '', start: today(), end: '', active: true };
  modal('<h2>' + (id ? 'تعديل موظف' : 'موظف جديد') + '</h2><div class="grid g-f2"><label class="f">الاسم<input class="in" id="emN" value="' + esc(e.name) + '"></label><label class="f">الوظيفة<input class="in" id="emR" value="' + esc(e.role || '') + '"></label><label class="f">الفرع<select class="in" id="emB">' + brOptions(b, e.branch) + '</select></label><label class="f">الراتب الأساسي<input class="in num" id="emS" value="' + esc(e.basic) + '" inputmode="decimal"></label><label class="f">بدل ثابت شهري (خارج حساب الأوفرتايم)<input class="in num" id="emL" value="' + esc(e.allow || '') + '" inputmode="decimal"></label><label class="f">تاريخ التعيين<input type="date" class="in" id="emD" value="' + esc(e.start || '') + '"></label><label class="f">تاريخ ترك العمل (اختياري)<input type="date" class="in" id="emE" value="' + esc(e.end || '') + '"></label></div><button class="toggle' + (e.active !== false ? ' on' : '') + '" id="emA" style="align-self:flex-start"><i></i>نشط</button><div class="row"><button class="btn p" id="emOk">حفظ</button><button class="btn" data-close="1">إلغاء</button></div>', (m) => {
    $('.box [data-close]', m).onclick = closeModal; $('#emA', m).onclick = (ev) => ev.currentTarget.classList.toggle('on');
    $('#emOk', m).onclick = () => { const n = $('#emN', m).value.trim(); if (!n) return toast('اكتب الاسم'); const x = id ? e : { id: uid() }; Object.assign(x, { name: n, role: $('#emR', m).value.trim(), branch: $('#emB', m).value, basic: num($('#emS', m).value), allow: num($('#emL', m).value), start: $('#emD', m).value, end: $('#emE', m).value, active: $('#emA', m).classList.contains('on') }); if (!id) b.employees.push(x); save(); closeModal(); toast('تم الحفظ'); render(); };
  });
}
function empStatement(cid, id) {
  const b = book(cid), e = empOf(b, id); const adv = sysAcc(b, 'advances'), sp = sysAcc(b, 'salPay'), sal = sysAcc(b, 'salary');
  const rows = []; b.entries.slice().sort((x, y) => (x.date + x.ts).localeCompare(y.date + y.ts)).forEach((en) => en.lines.forEach((l) => { if (l.emp !== id) return; rows.push({ en, l }); }));
  const lab = (l) => l.a === adv.id ? (l.dr ? 'سلفة' : 'خصم سلفة من المرتب') : l.a === sp.id ? (l.cr ? 'صافي مرتب مستحق' : 'صرف راتب') : l.a === (sal || {}).id ? 'إجمالي المرتب' : (acc(b, l.a) || {}).name;
  modal('<div class="row"><h2 class="sp">كشف حساب: ' + esc(e.name) + '</h2><button class="iconbtn" data-close="1" style="background:var(--line2);color:var(--ink)" aria-label="إغلاق">' + ic('x') + '</button></div><div class="grid g-f2" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="card kpi"><span class="sub">سلف قائمة عليه</span><span class="v num">' + f2(empAdvance(b, id)) + '</span></div><div class="card kpi"><span class="sub">مستحق له</span><span class="v num">' + f2(empPayable(b, id)) + '</span></div></div>' +
    '<div class="tw"><table><thead><tr><th>التاريخ</th><th>البيان</th><th class="l">المبلغ</th></tr></thead><tbody>' + (rows.length ? rows.map(({ en, l }) => '<tr><td class="num">' + en.date + '</td><td>' + esc(lab(l)) + '</td><td class="l num">' + f2(l.dr || l.cr) + '</td></tr>').join('') : '<tr><td colspan="3"><div class="empty">لا توجد حركات</div></td></tr>') + '</tbody></table></div>', (m) => { $$('.box [data-close]', m).forEach((x) => x.onclick = closeModal); });
}
function payrollLines(b, rows) {
  const sal = sysAcc(b, 'salary').id, adv = sysAcc(b, 'advances').id, sp = sysAcc(b, 'salPay').id; const lines = [];
  rows.forEach((x) => { if (x.gross) lines.push({ a: sal, b: x.e.branch, dr: x.gross, cr: 0, emp: x.e.id, n: x.e.name }); });
  rows.forEach((x) => { if (x.adv) lines.push({ a: adv, b: x.e.branch, dr: 0, cr: x.adv, emp: x.e.id, n: 'خصم سلفة — ' + x.e.name }); });
  rows.forEach((x) => { if (x.net) lines.push({ a: sp, b: x.e.branch, dr: 0, cr: x.net, emp: x.e.id, n: x.e.name }); });
  return lines;
}
AFTER.payroll = (r) => {
  const b = book(r.cid);
  $$('[data-ptab]').forEach((x) => x.onclick = () => { UI.payTab = x.dataset.ptab; render(); });
  const ea = $('#eAdd'); if (ea) ea.onclick = () => empDialog(r.cid);
  const eal = $('#eAll'); if (eal) eal.onclick = () => { UI.empAll = !UI.empAll; render(); };
  $$('[data-eed]').forEach((x) => x.onclick = () => empDialog(r.cid, x.dataset.eed));
  $$('[data-estm]').forEach((x) => x.onclick = () => empStatement(r.cid, x.dataset.estm));
  const pm = $('#pM'); if (pm) pm.onchange = () => { UI.payM = pm.value; render(); };
  const pt = $('#pTpl'); if (pt) pt.onclick = () => payrollTemplate(r.cid, UI.payM);
  const pu = $('#pUp'); if (pu) pu.onchange = async (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) payrollImport(r.cid, UI.payM, f); };
  // update numbers in place (no full re-render, so clicks on buttons right after editing are not lost)
  $$('[data-pr]').forEach((el) => el.addEventListener('input', () => {
    const m = UI.payM; const P = b.payrolls[m] = b.payrolls[m] || { rows: {} }; const o = P.rows[el.dataset.pr] = P.rows[el.dataset.pr] || {}; o[el.dataset.k] = el.value; save();
    const rows = payrollRows(b, m);
    rows.forEach((x) => { ['due', 'otAmt', 'gross', 'net'].forEach((k) => { const td = $('[data-c="' + x.e.id + ':' + k + '"]'); if (td) { td.textContent = f2(x[k]); if (k === 'net') td.style.color = x.net < 0 ? 'var(--bad)' : ''; } }); const ai = $('[data-pr="' + x.e.id + '"][data-k="adv"]'); if (ai && ai !== el && (x.o.adv === undefined || x.o.adv === '')) ai.value = x.adv; });
    ['due', 'otAmt', 'bonus', 'allow', 'ded', 'gross', 'adv', 'net'].forEach((k) => { const v = f2(rows.reduce((t, x) => t + x[k], 0)); $$('[data-t="' + k + '"]').forEach((n) => n.textContent = v); });
    const pp = $('#pPost'); if (pp) pp.disabled = rows.some((x) => x.net < 0);
  }));
  $$('[data-pfil]').forEach((x) => x.onclick = () => { UI.payFil = x.dataset.pfil; render(); });
  const pc = $('#pCsv'); if (pc) pc.onclick = () => { const m = UI.payM; const rows = payrollRows(b, m); downloadCSV(company(r.cid).name + ' - مرتبات ' + ymLabel(m) + '.csv', [['الموظف', 'الوظيفة', 'الفرع', 'الأساسي', 'اليومية', 'أيام العمل', 'المستحق', 'أيام أوفرتايم', 'الأوفرتايم', 'حوافز', 'بدلات', 'خصومات', 'الإجمالي', 'خصم السلف', 'الصافي']].concat(rows.map((x) => [x.e.name, x.e.role || '', branchName(b, x.e.branch), x.e.basic, x.daily, x.days, x.due, x.ot, x.otAmt, x.bonus, x.allow, x.ded, x.gross, x.adv, x.net]))); };
  const pp = $('#pPost'); if (pp) pp.onclick = () => {
    const m = UI.payM; const rows = payrollRows(b, m); const P = b.payrolls[m]; const old = P.posted && b.entries.find((e) => e.id === P.posted); const d = lastDay(m);
    const sal = sysAcc(b, 'salary').id, adv = sysAcc(b, 'advances').id, sp = sysAcc(b, 'salPay').id;
    const lines = payrollLines(b, rows);
    if (!lines.length) return toast('لا توجد مبالغ للترحيل');
    guarded(r.cid, [d].concat(old ? [old.date] : []), old ? 'تعديل' : 'إضافة', 'مرتبات ' + ymLabel(m), () => {
      try { if (old) b.entries = b.entries.filter((e) => e.id !== old.id); const en = addEntry(r.cid, { kind: 'payroll', date: d, memo: 'مرتبات ' + ymLabel(m), lines, payM: m }); P.posted = en.id; save(); toast('تم ترحيل المرتبات ✓'); render(); return rows.reduce((t, x) => t + x.gross, 0); } catch (e) { toast(e.message); return false; }
    });
  };
  if (UI.payTab === 'pay') payBind(r);
};

// ---------- payroll Excel template (employees + this month's sheet in one file)
const PT_HEAD = ['الفرع', 'الاسم', 'الوظيفة', 'الأساسي', 'بدل ثابت', 'تاريخ التعيين', 'آخر يوم عمل', 'نشط (نعم/لا)', 'أيام العمل', 'أيام أوفرتايم', 'حوافز', 'بدلات الشهر', 'خصومات'];
function payrollTemplate(cid, m) {
  const b = book(cid); const P = (b.payrolls[m] = b.payrolls[m] || { rows: {} });
  const rows = [PT_HEAD].concat(b.employees.map((e) => { const o = P.rows[e.id] || {}; return [branchName(b, e.branch), e.name, e.role || '', +e.basic || 0, +e.allow || '', e.start || '', e.end || '', e.active === false ? 'لا' : 'نعم', o.days !== undefined && o.days !== '' ? +o.days : '', o.ot || '', o.bonus || '', o.allow || '', o.ded || '']; }));
  const brs = allBranches(b).map((x) => x.name);
  saveBytes(company(cid).name + ' - قالب مرتبات ' + ymLabel(m) + '.xlsx', buildXlsx([{ name: 'المرتبات', rows, widths: [12, 18, 14, 11, 10, 13, 13, 11, 10, 11, 9, 11, 9], validations: [{ col: 'A', rows: 500, ref: 'Lists!$A$1:$A$' + brs.length }, { col: 'H', rows: 500, ref: 'Lists!$B$1:$B$2' }] }, { name: 'Lists', rows: brs.map((x, i) => [x, i === 0 ? 'نعم' : i === 1 ? 'لا' : '']) }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast('اتحمّل القالب — املاه وارفعه من "رفع القالب"');
}
async function payrollImport(cid, m, file) {
  const b = book(cid); let R;
  try { R = await readXlsxRows(file); } catch (e) { return toast('تعذّرت قراءة الملف'); }
  const head = (R[0] || []).map((x) => String(x || '').trim()); const ix = (n) => head.indexOf(n);
  if (ix('الاسم') < 0 || ix('الأساسي') < 0) return toast('ده مش قالب المرتبات — نزّل القالب من الزرار');
  const brBy = {}; allBranches(b).forEach((x) => brBy[x.name.trim()] = x.id);
  const plan = []; const errs = [];
  R.slice(1).forEach((row, i) => {
    const g = (n) => { const k = ix(n); const v = k < 0 ? '' : row[k]; return v == null ? '' : v; }; const name = String(g('الاسم') || '').trim(); if (!name) return;
    const bn = String(g('الفرع') || '').trim(); const br = brBy[bn];
    if (!br) { errs.push('صف ' + (i + 2) + ': الفرع "' + bn + '" مش موجود'); return; }
    const basic = num(g('الأساسي')); if (!(basic > 0)) { errs.push('صف ' + (i + 2) + ' (' + name + '): الأساسي فاضي'); return; }
    const ex = b.employees.find((e) => e.name.trim() === name && e.branch === br) || b.employees.find((e) => e.name.trim() === name);
    const d = (v) => v === '' || v == null ? '' : (xlDate(v) || '');
    plan.push({ ex, emp: { name, role: String(g('الوظيفة') || '').trim(), branch: br, basic, allow: num(g('بدل ثابت')), start: d(g('تاريخ التعيين')) || (ex && ex.start) || m + '-01', end: d(g('آخر يوم عمل')), active: String(g('نشط (نعم/لا)') || 'نعم').trim() !== 'لا' },
      mon: { days: g('أيام العمل') === '' ? '' : String(g('أيام العمل')), ot: String(g('أيام أوفرتايم') || ''), bonus: String(g('حوافز') || ''), allow: String(g('بدلات الشهر') || ''), ded: String(g('خصومات') || '') } });
  });
  const nNew = plan.filter((p) => !p.ex).length, nUp = plan.length - nNew;
  modal('<h2>مراجعة قالب المرتبات — ' + ymLabel(m) + '</h2><div class="grid g-kpi"><div class="card kpi"><span class="sub">موظفين جدد</span><span class="v num">' + nNew + '</span></div><div class="card kpi"><span class="sub">موظفين هيتحدّثوا</span><span class="v num">' + nUp + '</span></div></div>' +
    (errs.length ? '<div class="note r">' + errs.map(esc).join('<br>') + '<br>الصفوف دي مش هتترفع.</div>' : '') +
    '<div class="tw" style="max-height:280px"><table><thead><tr><th>الموظف</th><th>الفرع</th><th class="l">الأساسي</th><th class="l">أيام</th><th class="l">أوفرتايم</th><th class="l">حوافز</th><th></th></tr></thead><tbody>' + plan.map((p) => '<tr><td>' + esc(p.emp.name) + '</td><td>' + esc(branchName(b, p.emp.branch)) + '</td><td class="l num">' + f2(p.emp.basic) + '</td><td class="l num">' + esc(p.mon.days) + '</td><td class="l num">' + esc(p.mon.ot) + '</td><td class="l num">' + esc(p.mon.bonus) + '</td><td><span class="tag">' + (p.ex ? 'تحديث' : 'جديد') + '</span></td></tr>').join('') + '</tbody></table></div>' +
    '<div class="row"><button class="btn p" id="ptOk">حفظ</button><button class="btn" data-close="1">إلغاء</button></div>', (md) => {
    $('[data-close]', md).onclick = closeModal;
    $('#ptOk', md).onclick = () => {
      const P = (b.payrolls[m] = b.payrolls[m] || { rows: {} });
      plan.forEach((p) => { let e = p.ex; if (!e) { e = { id: uid() }; b.employees.push(e); } Object.assign(e, p.emp); P.rows[e.id] = Object.assign({}, P.rows[e.id] || {}, p.mon); });
      save(); closeModal(); toast('تم — ' + plan.length + ' موظف ✓' + (P.posted ? ' · المرتبات متّرحلة قبل كده: اعمل "ترحيل" تاني عشان تتحدث' : '')); render();
    };
  });
}

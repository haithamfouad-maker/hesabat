
// ---------- demo company with realistic fake data (separate from real data)
function seedDemo() {
  let seed = 20261114; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const R = (a, b) => a + (b - a) * rnd(); const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const c = { id: uid(), name: 'كومبير — تجريبي', alias: 'demo تجريبي', country: 'SA', currency: 'ريال سعودي', sym: 'ر.س', code: 'SAR', vatOn: false, vatRate: 15, vatFrom: '', color: '#B7791F', created: new Date().toISOString(), demo: true };
  DB.companies.push(c); const b = newBook(c, { tpl: 'kumpir', branches: ['المحمدية', 'المروة', 'النسيم'], main: true }); DB.books[c.id] = b;
  const cid = c.id; const A = (n) => b.accounts.find((a) => a.name === n && !a.group).id;
  const [muh, marwa, nasim, main] = b.branches; const sells = [muh, marwa, nasim];
  const bank = A('بنك الفرنسي'), mada = A('كارت مدى'), card = A('فيزا المشتريات'), ayman = A('عهدة أيمن'), bakry = A('بكري (دائن)'), hs = A('هنقرستيشن'), kita = A('كيتا');
  const owner = ownerAcc(b).id, accrued = sysAcc(b, 'accrued').id;
  const cust = Object.fromEntries(sells.map((x) => [x.id, A('عهدة ' + x.name)]));
  const ch = Object.fromEntries(b.channels.map((x) => [x.name, x.id]));
  const ex = (date, accName, src, amount, opt) => {
    const o = opt || {}; const E = Object.assign({ cid, date, etype: 'paid', months: 12, src, acc: A(accName), tag: '', amount: String(r2(amount)), vatInc: false, mode: 'single', br: muh.id, sel: Object.fromEntries(sells.map((x) => [x.id, true])), pct: {}, memo: '' }, o);
    const res = expCompute(cid, E); if (res.err) throw new Error(res.err + ' @' + date + ' ' + accName);
    const meta = JSON.parse(JSON.stringify(E)); delete meta.cid;
    const m = addEntry(cid, { kind: 'exp', date, memo: E.memo, lines: res.lines, meta });
    if (res.amort) res.amort.forEach((x) => addEntry(cid, { kind: 'amort', date: x.date, memo: 'شهر ' + x.i + ' من ' + x.n, lines: x.lines, link: m.id }));
    return m;
  };
  const trf = (date, from, to, amount, br, memo, mode) => { const amt = r2(amount); if (amt <= 0) return; addEntry(cid, { kind: 'trf', date, memo: memo || '', lines: [{ a: to, b: br || null, dr: amt, cr: 0 }, { a: from, b: br || null, dr: 0, cr: amt }], meta: { mode: mode || 'trf', date, from, to, amount: String(amt), br: br || '', memo: memo || '' } }); };
  const rev = (date, br, amts, diff) => { const Rr = { cid, date, br: br.id, amts, memo: '', diff: diff ? String(diff) : '' }; const res = revCompute(cid, Rr); if (res.err) return; const meta = JSON.parse(JSON.stringify(Rr)); delete meta.cid; addEntry(cid, { kind: 'rev', date, memo: '', lines: res.lines, meta }); };
  const bal = (id, d) => accBalance(b, id, d);
  const fmtD = (dt) => dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
  const endD = new Date(); endD.setDate(endD.getDate() - 1);
  const start = addMonths(ym(today()), -3) + '-01';
  const d0 = new Date(+start.slice(0, 4), +start.slice(5, 7) - 1, 1);
  // opening balances
  const op = sysAcc(b, 'opening').id; const ol = [[bank, 150000], [mada, 10000], [ayman, 2000]];
  sells.forEach((x) => { ol.push([x.cash, 500]); ol.push([cust[x.id], 800]); });
  const lines = ol.map(([a, v]) => ({ a, b: null, dr: v, cr: 0 })); lines.push({ a: card, b: null, dr: 0, cr: 4000 });
  const tot = ol.reduce((t, x) => t + x[1], 0) - 4000; lines.push({ a: op, b: null, dr: 0, cr: tot });
  addEntry(cid, { kind: 'open', date: start, memo: 'أرصدة افتتاحية', lines });
  const base = { [muh.id]: { bank: 1250, hs: 250, kita: 65, cash: 100 }, [marwa.id]: { bank: 600, hs: 245, kita: 200, cash: 70 }, [nasim.id]: { bank: 520, hs: 220, kita: 150, cash: 80 } };
  const tags = ['بطاطس', 'استربس', 'موزاريلا', 'ذرة', 'شيتوس', 'زيتون', 'شيبسي', 'زبدة', 'رانش', 'فاصوليا', 'شيدر', 'مخلل', 'سجق', 'هالوبينو', 'مايونيز', 'كاتشب'];
  // employees (from the payroll sheet structure)
  ensureSys2(b);
  const st0 = addMonths(ym(today()), -6) + '-01';
  [['عمر', 'المالك', main, 20000], ['أيمن', 'مشتريات', main, 2500], ['حسن شعيب', 'التسويق', main, 5000], ['سلمان', 'كاشير', muh, 1800], ['بلال', 'عامل مطبخ', muh, 1800], ['وليد', 'مشرف تشغيل', muh, 2000], ['حسن', 'كاشير', marwa, 2000], ['كامران', 'عامل مطبخ', marwa, 1800], ['سعيد', 'كاشير', nasim, 1800], ['فيصل', 'عامل مطبخ', nasim, 1800]]
    .forEach(([n, r, br, s]) => b.employees.push({ id: uid(), name: n, role: r, branch: br.id, basic: s, start: st0, end: '', active: true }));
  const salAcc = sysAcc(b, 'salary'); const salPay = sysAcc(b, 'salPay').id;
  const brStaff = b.employees.filter((e) => e.branch !== main.id);
  const payFrom = (e) => (e.branch === marwa.id || e.branch === nasim.id) ? mada : bank;
  let i = 0;
  for (let dt = new Date(d0); dt <= endD; dt.setDate(dt.getDate() + 1), i++) {
    const d = fmtD(dt); const day = dt.getDate(); const dow = dt.getDay(); const k = ym(d);
    const isLast = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate() === day;
    if (i === 0) {
      ex(d, 'إيجار', bank, 36000, { etype: 'prepaid', months: 12, mode: 'eq', memo: 'إيجار سنوي للفروع' });
      ex(d, 'بقالة ومواد خام', bakry, 3200, { br: muh.id, tag: 'بطاطس', memo: 'دفعها بكري' });
    }
    if (day === 1) { ex(d, 'إنترنت واتصالات', bank, 345, { mode: 'eq' }); trf(d, bank, mada, 5000, '', 'تحويل للمدى'); }
    if (day === 3) { // pay last month's net salaries, per employee, from two sources
      const groups = {}; b.employees.forEach((e) => { const due = empPayable(b, e.id, d); if (due > 0) (groups[payFrom(e)] = groups[payFrom(e)] || []).push({ e, amt: due }); });
      Object.keys(groups).forEach((s) => { const g = groups[s]; const t = r2(g.reduce((x, y) => x + y.amt, 0)); if (s === mada && bal(mada, d) < t) trf(d, bank, mada, Math.ceil((t - bal(mada, d) + 500) / 1000) * 1000, '', 'تحويل للمدى لصرف الرواتب'); addEntry(cid, { kind: 'salpay', date: d, memo: 'صرف رواتب من ' + acc(b, s).name, lines: g.map((x) => ({ a: salPay, b: x.e.branch, dr: x.amt, cr: 0, emp: x.e.id, n: x.e.name })).concat([{ a: s, b: null, dr: 0, cr: t }]) }); });
    }
    if (day === 12 || day === 22) { // salary advances during the month
      const n = 1 + Math.floor(rnd() * 2); for (let t = 0; t < n; t++) { const e = pick(brStaff); const br = b.branches.find((y) => y.id === e.branch); const v = pick([200, 300, 400, 500]); if (bal(br.cash, d) >= v) ex(d, salAcc.name, br.cash, v, { emp: e.id, advance: true, br: e.branch }); }
    }
    if (day === 5) { const cb = -walletSigned(b, acc(b, card)); if (cb > 0) trf(d, bank, card, cb, '', 'سداد فيزا المشتريات'); }
    if (day === 20 && i > 30 && bal(bakry, d) > 0) trf(d, bank, bakry, 3200, '', 'سداد بكري');
    sells.forEach((x) => {
      const f = base[x.id], w = (dow === 4 || dow === 5) ? 1.35 : 1; const m = () => R(0.7, 1.3) * w;
      const dif = rnd() < 0.14 ? r2((rnd() < 0.6 ? -1 : 1) * R(3, 45)) : 0; // cash over / short
      rev(d, x, { [ch['البنك / الشبكة']]: r2(f.bank * m()), [ch['هنقرستيشن']]: r2(f.hs * m()), [ch['كيتا']]: rnd() < 0.85 ? r2(f.kita * m()) : 0, [ch['كاش']]: r2(f.cash * m()) }, dif);
      if (rnd() < 0.5) ex(d, 'مياه', cust[x.id], 15, { br: x.id });
      if (i % 3 === sells.indexOf(x)) ex(d, 'غاز', cust[x.id], pick([38, 76]), { br: x.id });
      if (dow === 6) {
        const n = 3 + Math.floor(rnd() * 2); for (let t = 0; t < n; t++) ex(d, 'بقالة ومواد خام', card, R(200, 1500), { br: x.id, tag: pick(tags) });
        ex(d, 'مياه شرب', ayman, pick([44, 88]), { br: x.id });
        trf(d, x.cash, cust[x.id], 230, x.id, 'تعزيز عهدة الفرع');
      }
      if (dow === 2 && (i % 14 < 7)) ex(d, 'مشروبات', bank, R(800, 1900), { br: x.id, memo: 'بيبسي' });
      if (rnd() < 0.06) ex(d, pick(['أدوات نظافة', 'أدوات مطبخ', 'صيانة']), ayman, R(60, 700), { br: x.id });
    });
    if (i % 4 === 0) ex(d, 'بنزين ومواصلات', card, R(80, 96), { br: main.id });
    if (rnd() < 0.3) ex(d, 'مواقف سيارات', ayman, 10, { br: main.id });
    if (rnd() < 0.08) ex(d, 'تغليف', bank, R(1500, 6000), { br: main.id });
    if (i % 14 === 7) trf(d, bank, ayman, 1600, '', 'تعزيز عهدة أيمن');
    if (dow === 0) { const v = bal(hs, d); if (v > 0) trf(d, hs, bank, v, '', 'تحويل هنقرستيشن للبنك'); if (i % 14 < 7) { const kv = bal(kita, d); if (kv > 0) trf(d, kita, bank, kv, '', 'تحويل كيتا للبنك'); } }
    if (day === 15 || isLast) sells.forEach((x) => { const v = bal(x.cash, d); if (v > 0) trf(d, x.cash, owner, v, x.id, 'تحصيل المالك', 'owner'); });
    if (isLast) { // month-end payroll from the payroll sheet (overtime / bonus / deductions vary)
      const P = (b.payrolls[k] = { rows: {} });
      brStaff.forEach((e) => { const o = {}; if (rnd() < 0.35) o.ot = String(1 + Math.floor(rnd() * 4)); if (rnd() < 0.15) o.bonus = String(pick([100, 150, 200])); if (rnd() < 0.1) o.ded = String(pick([50, 100])); if (Object.keys(o).length) P.rows[e.id] = o; });
      const rows = payrollRows(b, k); const L = payrollLines(b, rows);
      if (L.length) { const en = addEntry(cid, { kind: 'payroll', date: d, memo: 'مرتبات ' + ymLabel(k), lines: L, payM: k }); P.posted = en.id; }
    }
  }
  // a few advances early this month (deducted when this month's payroll is posted)
  const dAdv = ym(today()) + '-0' + Math.min(5, Math.max(1, new Date().getDate() - 1));
  [[4, 500, cust[muh.id]], [5, 700, cust[muh.id]], [6, 400, cust[marwa.id]]].forEach(([k, v, src]) => { const e = b.employees[k]; if (dAdv <= today()) ex(dAdv, salAcc.name, src, v, { emp: e.id, advance: true, br: e.branch }); });
  // close older months, then a late expense paid by the owner in a closed month
  const lockM = addMonths(ym(today()), -2); c.lock = lockM;
  const lateD = lockM + '-20';
  const lateE = ex(lateD, 'صيانة', owner, 1000, { br: muh.id, memo: 'صيانة دفعها المالك من الكاش — وصل خبرها متأخر' });
  logAdjust(cid, [lateD], 'إضافة', entryDesc(b, lateE), 1000);
  save(); return c;
}
AFTER._homeDemo = () => {
  const btn = $('#demoBtn'); if (!btn) return;
  btn.onclick = () => confirmBox('سيُنشأ "كومبير — تجريبي" بأرقام وهمية لآخر ثلاثة أشهر تقريبًا. لن تتأثر بياناتك الحقيقية، ويمكنك حذف الشركة التجريبية من إعداداتها في أي وقت.', 'إنشاء', () => { try { const c = seedDemo(); toast('تم إنشاء الشركة التجريبية'); go('#/c/' + c.id + '/dash'); } catch (e) { ERRORS.push({ t: new Date().toISOString(), m: 'demo: ' + e.message }); toast('تعذّر إنشاء البيانات التجريبية'); } });
};

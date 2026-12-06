// salary payment by branch: per-branch / per-person date and source, partial amounts, select-all with the bank as default.
// usage: node pay.js ../index.html [shot.png]
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
(async () => {
  const br = await chromium.launch(); const pg = await br.newPage({ viewport: { width: 1300, height: 1100 } }); const pe = [];
  pg.on('pageerror', (e) => pe.push(e.message));
  const W = (t = 350) => pg.waitForTimeout(t);
  await pg.goto(file + '#/'); await W(400);
  const cid = await pg.evaluate(async () => { const c = seedDemo(); await Store.flush(); return c.id; });
  await pg.goto(file + '#/c/' + cid + '/payroll'); await W(500);
  await pg.evaluate(() => { UI.payM = ym(today()); UI.payTab = 'sheet'; render(); }); await W(400);
  await pg.click('#pPost'); await W(500); await pg.evaluate(() => closeModal());
  await pg.evaluate(() => { UI.payTab = 'pay'; render(); }); await W(400);
  const dues = () => pg.evaluate(() => { const b = book(route().cid); const o = {}; b.employees.forEach((e) => { o[e.name] = empPayable(b, e.id); }); return o; });
  const d0 = await dues(); const nEmp = Object.values(d0).filter((v) => v > 0.004).length;
  const res = { groups: await pg.locator('tr.payg').count(), none: (await pg.locator('#paySum').innerText()).includes('لسه') };
  // select all: everybody on, all sources are the bank
  await pg.click('#payAll'); await W();
  res.allOn = (await pg.locator('[data-pon].on').count()) === nEmp;
  res.bank = await pg.evaluate(() => [...document.querySelectorAll('[data-psrc]')].every((s) => /بنك/.test(s.selectedOptions[0].text)));
  await pg.click('#payAll'); await W(); res.cleared = (await pg.locator('[data-pon].on').count()) === 0;
  // first branch: its own date, one person from a cash box, one person half paid
  const g = await pg.evaluate(() => [...document.querySelectorAll('[data-pbon]')].map((x) => x.dataset.pbon));
  const info = await pg.evaluate((id) => { const b = book(route().cid); const list = b.employees.filter((e) => (e.branch || '') === id && empPayable(b, e.id) > 0.004); const cash = wallets(b).find((a) => a.type === 'asset' && /خزينة/.test(a.name)); return { ids: list.map((e) => e.id), names: list.map((e) => e.name), cash: cash.id, due1: empPayable(b, list[1].id) }; }, g[0]);
  await pg.locator('[data-pbd="' + g[0] + '"]').fill('2026-12-01'); await W();
  await pg.locator('[data-psrc="' + info.ids[0] + '"]').selectOption(info.cash); await W();
  await pg.locator('[data-pamt="' + info.ids[1] + '"]').fill(String(info.due1 / 2));
  res.liveSum = (await pg.locator('#paySum').innerText()).includes('لسه') ? 'still none (expected: nobody ticked)' : 'changed';
  await pg.locator('[data-pbon="' + g[0] + '"]').click(); await W();
  res.sumAfterTick = (await pg.locator('#paySum').innerText());
  await pg.click('#payGo'); await W(600); await pg.evaluate(() => closeModal());
  const d1 = await dues();
  const e1 = await pg.evaluate(() => { const b = book(route().cid); return b.entries.filter((e) => e.kind === 'salpay' && e.date === '2026-12-01').map((e) => e.memo + ' ×' + (e.lines.length - 1)); });
  res.branch1 = { entries: e1, firstPaid: d1[info.names[0]] < 0.005, halfLeft: Math.abs(d1[info.names[1]] - info.due1 / 2) < 0.01, otherBranchesUntouched: Object.entries(d0).filter(([n, v]) => v > 0.004 && !info.names.includes(n)).every(([n, v]) => Math.abs(d1[n] - v) < 0.005) };
  // everybody left, one date, the bank
  await pg.locator('#payDAll').fill('2026-12-06'); await W(); await pg.click('#payAll'); await W();
  if (process.argv[3]) await pg.screenshot({ path: process.argv[3], fullPage: true });
  await pg.click('#payGo'); await W(600); await pg.evaluate(() => closeModal());
  const d2 = await dues();
  const e2 = await pg.evaluate(() => { const b = book(route().cid); return b.entries.filter((e) => e.kind === 'salpay' && e.date === '2026-12-06').map((e) => e.memo + ' ×' + (e.lines.length - 1)); });
  res.rest = { entries: e2, allPaid: Object.values(d2).every((v) => v < 0.005) };
  const errs = await pg.evaluate(() => ERRORS.map((x) => x.m));
  const ok = res.groups >= 3 && res.none && res.allOn && res.bank && res.cleared && e1.length === 2 && res.branch1.firstPaid && res.branch1.halfLeft && res.branch1.otherBranchesUntouched && e2.length === 1 && res.rest.allPaid && !errs.length && !pe.length;
  console.log(JSON.stringify(Object.assign(res, { errs, pe }), null, 1)); console.log(ok ? 'PAY OK' : 'PAY FAIL'); await br.close(); process.exit(ok ? 0 : 1);
})();

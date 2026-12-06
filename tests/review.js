// review screen: plant known problems in the demo company and check each one is listed. usage: node review.js ../index.html [shot.png]
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
(async () => {
  const br = await chromium.launch(); const pg = await br.newPage({ viewport: { width: 1300, height: 1000 } }); const pe = [];
  pg.on('pageerror', (e) => pe.push(e.message));
  await pg.goto(file + '#/'); await pg.waitForTimeout(500);
  const cid = await pg.evaluate(async () => {
    const c = seedDemo(); const b = book(c.id);
    const exp = b.entries.find((e) => e.kind === 'exp'); const copy = JSON.parse(JSON.stringify(exp)); delete copy.id; addEntry(c.id, copy); // duplicate expense
    const L = b.accounts.filter((a) => !a.group);
    const fut = new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10);
    addEntry(c.id, { kind: 'jr', date: fut, memo: 'future', lines: [{ a: L[0].id, dr: 5, cr: 0 }, { a: L[1].id, dr: 0, cr: 5 }] }); // future date
    const cash = wallets(b).find((a) => a.type === 'asset');
    addEntry(c.id, { kind: 'jr', date: today(), memo: 'big', lines: [{ a: cash.id, dr: 0, cr: 9999999 }, { a: L.find((a) => a.type === 'expense').id, dr: 9999999, cr: 0 }] }); // negative cash
    b.entries.push({ id: 'bad1', no: 99999, kind: 'jr', date: today(), lines: [{ a: L[0].id, dr: 10, cr: 0 }, { a: L[1].id, dr: 0, cr: 7 }] }); // unbalanced
    await Store.flush(); return c.id; });
  await pg.goto(file + '#/c/' + cid + '/review'); await pg.waitForTimeout(600);
  const txt = await pg.evaluate(() => document.querySelector('#root').innerText);
  const badge = await pg.evaluate(() => (document.querySelector('#side a.nav[href$="/review"] .rvn') || {}).textContent || '');
  const want = { unbalanced: 'المدين فيها مش مساوي', future: 'تاريخها لسه ما جاش', negative: 'بالسالب', duplicate: 'شكلها متسجّلة مرتين', month: 'الشهور المفتوحة' };
  const got = Object.fromEntries(Object.entries(want).map(([k, v]) => [k, txt.includes(v)]));
  await pg.locator('[data-rve]').first().click(); await pg.waitForTimeout(300);
  const opened = await pg.evaluate(() => !!(document.querySelector('#modal') && document.querySelector('#modal').innerText.includes('حركة رقم')));
  if (process.argv[3]) { await pg.evaluate(() => closeModal()); await pg.screenshot({ path: process.argv[3], fullPage: true }); }
  const errs = await pg.evaluate(() => ERRORS.map((x) => x.m));
  const ok = Object.values(got).every(Boolean) && +badge > 0 && opened && !errs.length && !pe.length;
  console.log(JSON.stringify({ got, badge, opened, errs, pe }), ok ? 'REVIEW OK' : 'REVIEW FAIL');
  await br.close(); process.exit(ok ? 0 : 1);
})();

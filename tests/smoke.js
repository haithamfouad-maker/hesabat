// usage: node smoke.js <path/to/index.html>
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
const PAGES = ['review','dash','expense','revenue','transfer','collect','journal','payroll','entries','statement','wallets','ready','reports','trend','pl','tb','close','settings','drafts','follow','trash'];
(async () => {
  const br = await chromium.launch(); let fails = 0;
  for (const beta of ['1', '0']) {
    const pg = await br.newPage({ viewport: { width: 1300, height: 900 } });
    const perr = []; pg.on('pageerror', (e) => perr.push(String(e.message).slice(0, 200)));
    await pg.goto(file + '#/'); await pg.waitForTimeout(600);
    await pg.evaluate((b) => localStorage.setItem('hesabat-beta', b), beta);
    const cid = await pg.evaluate(async () => { const c = seedDemo(); await Store.flush(); return c.id; });
    await pg.reload(); await pg.waitForTimeout(800);
    const n0 = await pg.evaluate((c) => book(c) && book(c).entries.length, cid);
    for (const p of PAGES) {
      await pg.goto(file + '#/c/' + cid + '/' + p); await pg.waitForTimeout(250);
      const len = await pg.evaluate(() => document.querySelector('#root').innerText.length);
      if (len < 50) { console.log('EMPTY', beta, p); fails++; }
    }
    // ready reports a..f, statement for first wallet, show/edit an entry
    await pg.evaluate((c) => { const b = book(c); const e = b.entries[5]; showEntry(c, e.id); }, cid); await pg.waitForTimeout(200);
    const errs = await pg.evaluate(() => ERRORS.map((x) => x.m));
    console.log('beta=' + beta, 'entries', n0, 'ERRORS', JSON.stringify(errs), 'pageerrors', JSON.stringify(perr));
    if (errs.length || perr.length || !n0) fails++;
    await pg.close();
  }
  await br.close(); console.log(fails ? 'SMOKE FAIL ' + fails : 'SMOKE OK'); process.exit(fails ? 1 : 0);
})();

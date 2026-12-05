// dumps visible text of every page for both UI modes -> stdout JSON (for comparing builds)
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
const PAGES = ['dash','expense','revenue','transfer','collect','journal','payroll','entries','statement','wallets','ready','reports','trend','pl','tb','close','settings','drafts','follow','trash','data'];
(async () => {
  const br = await chromium.launch(); const out = {};
  for (const beta of ['1', '0']) {
    const pg = await br.newPage({ viewport: { width: 1300, height: 900 } });
    await pg.addInitScript(() => { Math.random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); const D = Date; const T = new D('2026-12-05T10:00:00Z').getTime(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } }; });
    await pg.goto(file + '#/'); await pg.waitForTimeout(500);
    await pg.evaluate((b) => localStorage.setItem('hesabat-beta', b), beta);
    const cid = await pg.evaluate(async () => { const c = seedDemo(); await Store.flush(); return c.id; });
    await pg.reload(); await pg.waitForTimeout(700);
    for (const p of PAGES) {
      await pg.goto(file + '#/c/' + cid + '/' + p); await pg.waitForTimeout(250);
      out[beta + ':' + p] = (await pg.evaluate(() => document.querySelector('#root').innerText)).replace(/4\.[67]\.0/g, 'V');
    }
    const rd = await pg.evaluate((c) => { const b = book(c); return typeof readyData === 'function' ? 'y' : 'n'; }, cid);
    await pg.close();
  }
  await br.close(); console.log(JSON.stringify(out));
})();

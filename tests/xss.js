// put an HTML payload into every text the user (or an Excel file) can supply, then open every screen
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
const PAGES = ['review','dash','expense','revenue','transfer','collect','journal','payroll','entries','statement','wallets','ready','reports','trend','pl','tb','close','settings','drafts','follow','trash'];
(async () => {
  const br = await chromium.launch(); const hits = [];
  for (const beta of ['1', '0']) {
    const pg = await br.newPage({ viewport: { width: 1300, height: 900 } });
    await pg.goto(file + '#/'); await pg.waitForTimeout(500);
    await pg.evaluate((b) => localStorage.setItem('hesabat-beta', b), beta);
    const cid = await pg.evaluate(async () => {
      const c = seedDemo(); const b = book(c.id); let n = 0;
      const P = () => '<img src=x onerror="window.__x=window.__x||[];window.__x.push(location.hash+\' ' + (n++) + '\')">';
      c.name = 'شركة' + P(); b.branches.forEach((x) => x.name += P()); b.accounts.forEach((x) => x.name += P());
      b.employees.forEach((x) => { x.name += P(); x.role = (x.role || '') + P(); }); b.channels.forEach((x) => x.name += P());
      b.tags = b.tags.map((t) => t + P()); b.entries.forEach((e, i) => { e.memo = (e.memo || '') + P(); e.lines.forEach((l) => { if (i % 3 === 0) l.n = 'ب' + P(); if (l.tag) l.tag += P(); }); });
      b.jdrafts = [{ id: 'd1', date: today(), memo: 'م' + P(), src: 'f' + P() + '.xlsx', lines: [{ a: b.accounts.find((a) => !a.group).id, dr: 5, cr: 0, n: P(), acc: 'x' + P() }], errs: ['e' + P()] }];
      c.viewers = ['a' + P() + '@x.com']; window.__map = n;
      await Store.flush(); return c.id; });
    await pg.reload(); await pg.waitForTimeout(700);
    for (const p of PAGES) { await pg.goto(file + '#/c/' + cid + '/' + p); await pg.waitForTimeout(300); }
    await pg.goto(file + '#/'); await pg.waitForTimeout(300);
    await pg.goto(file + '#/c/' + cid + '/entries'); await pg.waitForTimeout(300);
    await pg.evaluate((c) => { const b = book(c); showEntry(c, b.entries[0].id); }, cid); await pg.waitForTimeout(300);
    await pg.evaluate(() => closeModal && closeModal());
    // ready reports a..f and drill-down
    await pg.goto(file + '#/c/' + cid + '/ready'); await pg.waitForTimeout(300);
    for (const k of ['a','b','c','d','e','f']) { const el = pg.locator('[data-rd="' + k + '"]'); if (await el.count()) { await el.first().click(); await pg.waitForTimeout(300); const dd = pg.locator('[data-dd]'); if (await dd.count()) { await dd.first().dispatchEvent('click'); await pg.waitForTimeout(300); await pg.evaluate(() => typeof closeDD === 'function' && closeDD()); } } }
    const x = await pg.evaluate(() => window.__x || []);
    hits.push(...x.map((h) => 'beta' + beta + ' ' + h));
    await pg.close();
  }
  const pages = {}; hits.forEach((h) => { const k = h.split(' ')[0] + ' ' + h.split(' ')[1].split('/').slice(3).join('/'); pages[k] = (pages[k] || 0) + 1; });
  console.log(JSON.stringify(pages, null, 1)); console.log(hits.length ? 'XSS FOUND ' + hits.length : 'XSS CLEAN'); await br.close(); process.exit(hits.length ? 1 : 0);
})();

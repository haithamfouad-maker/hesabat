// The books add up: every entry balances, the trial balance balances, the balance sheet balances,
// and the income statement's net profit equals revenue minus expenses taken straight from the entry lines.
// Checked on the demo company, then again after a sales-return entry on a new revenue account.
// usage: node books.js ../index.html
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
(async () => {
  const br = await chromium.launch(); const pg = await (await br.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  const pe = []; pg.on('pageerror', (e) => pe.push(e.message));
  await pg.goto(file + '#/'); await pg.waitForTimeout(400);
  const cid = await pg.evaluate(async () => { const c = seedDemo(); await Store.flush(); return c.id; });
  const check = (label) => pg.evaluate(async ([cid, label]) => {
    const b = book(cid); const bad = [];
    b.entries.forEach((e) => { const d = e.lines.reduce((x, l) => x + l.dr, 0), c = e.lines.reduce((x, l) => x + l.cr, 0); if (Math.abs(d - c) > 0.005) bad.push(e.no); });
    const T = totalsByAcc(b); let D = 0, C = 0; b.accounts.filter((a) => a.level === 1).forEach((a) => { D += T[a.id].d; C += T[a.id].c; });
    const root = (t) => b.accounts.find((a) => a.level === 1 && a.type === t);
    const val = (t) => { const v = T[root(t).id]; return (t === 'asset' || t === 'expense') ? v.d - v.c : v.c - v.d; };
    const bs = val('asset') - (val('liability') + val('equity') + val('revenue') - val('expense'));
    // the income statement on screen, for the current month
    location.hash = '#/c/' + cid + '/pl'; await new Promise((r) => setTimeout(r, 300)); render();
    const PR = perRange(); let rev = 0, exp = 0;
    iterLines(b, { from: PR.from, to: PR.to }).forEach(({ l }) => { const a = acc(b, l.a); if (!a) return; if (a.type === 'revenue') rev += l.cr - l.dr; if (a.type === 'expense') exp += l.dr - l.cr; });
    const row = [...document.querySelectorAll('.plt tr')].find((tr) => tr.cells[0] && tr.cells[0].textContent.trim() === 'صافي الربح');
    const shown = row ? +row.cells[row.cells.length - 1].textContent.replace(/[^\d.\-]/g, '') : NaN;
    const sales = [...document.querySelectorAll('.plt tr.pls')].find((tr) => tr.cells[0].textContent.includes('المبيعات'));
    return { label, unbalancedEntries: bad, tb: Math.round((D - C) * 100) / 100, bs: Math.round(bs * 100) / 100, netShown: shown, netLines: Math.round((rev - exp)), sales: sales ? +sales.cells[sales.cells.length - 1].textContent.replace(/[^\d.\-]/g, '') : NaN, rev: Math.round(rev) };
  }, [cid, label]);
  const a = await check('demo');
  // a sales return of 11 in cash, on a new revenue account under sales
  await pg.evaluate((cid) => { const b = book(cid); const s = b.accounts.find((x) => x.sys === 'sales');
    const ret = addAccount(b, s.parent, 'مردودات المبيعات', { type: 'revenue' });
    const cash = b.accounts.find((x) => x.type === 'asset' && !x.group && b.entries.some((e) => e.lines.some((l) => l.a === x.id && l.dr > 0)));
    addEntry(cid, { kind: 'jr', date: today(), memo: 'مرتجع', lines: [{ a: ret.id || ret, b: b.branches[0].id, dr: 11, cr: 0 }, { a: cash.id, dr: 0, cr: 11 }] }); }, cid);
  const z = await check('after return');
  const fine = (x) => !x.unbalancedEntries.length && Math.abs(x.tb) < 0.01 && Math.abs(x.bs) < 0.01 && Math.abs(x.netShown - x.netLines) <= 1;
  const ok = fine(a) && fine(z) && Math.abs((a.sales - z.sales) - 11) <= 1 && Math.abs((a.netShown - z.netShown) - 11) <= 1 && !pe.length;
  console.log(JSON.stringify({ a, z, pe }), ok ? 'BOOKS OK' : 'BOOKS FAIL'); await br.close(); process.exit(ok ? 0 : 1);
})();

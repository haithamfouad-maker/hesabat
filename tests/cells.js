// Excel-like cell selection: drag over cells -> sum bar; a plain click still opens the row; Ctrl+click adds; Esc clears; Ctrl+C copies.
// usage: node cells.js ../index.html [shot.png]
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 1300, height: 900 } });
  const pg = await ctx.newPage(); const pe = []; pg.on('pageerror', (e) => pe.push(e.message));
  const W = (t = 250) => pg.waitForTimeout(t);
  await pg.goto(file + '#/'); await W(400);
  const cid = await pg.evaluate(async () => { const c = seedDemo(); await Store.flush(); return c.id; });
  const hash = () => pg.evaluate(() => location.hash);
  await pg.goto(file + '#/c/' + cid + '/wallets'); await W(500);
  const here = await hash();
  // the balance column of the first 4 rows
  const info = await pg.evaluate(() => { const t = document.querySelector('.tw table'); const k = [...t.tHead.rows[0].cells].length - 1; const rows = [...t.tBodies[0].rows].filter((r) => !r.classList.contains('tot')).slice(0, 4);
    const nums = rows.map((r) => +r.cells[k].textContent.replace(/[^\d.\-]/g, '')); return { k, nums, sum: nums.reduce((a, b) => a + b, 0) }; });
  const cell = (r) => pg.locator('.tw table tbody tr').nth(r).locator('td').nth(info.k);
  const box = async (r) => { const b = await cell(r).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const res = {};
  // 1b) account statement: a drag down "مدين" that drifts into "الفرع" stays in "مدين" until the pointer passes the middle of "الفرع"
  {
    const aid = await pg.evaluate((c) => book(c).accounts.find((a) => a.sys === 'sales').id, cid);
    await pg.setViewportSize({ width: 1300, height: 2000 });
    await pg.goto(file + '#/c/' + cid + '/wallet/' + aid); await W(500);
    const T = pg.locator('.tw table').first();
    const kd = await T.evaluate((t) => [...t.tHead.rows[0].cells].findIndex((c) => c.textContent.trim().startsWith('مدين')));
    const kb = await T.evaluate((t) => [...t.tHead.rows[0].cells].findIndex((c) => c.textContent.trim().startsWith('الفرع')));
    const td = (r, k) => T.locator('tbody tr').nth(r).locator('td').nth(k);
    const d0 = await td(1, kd).boundingBox(), d5 = await td(5, kd).boundingBox(), br5 = await td(5, kb).boundingBox();
    const drag = async (x2) => { await pg.keyboard.press('Escape'); await pg.mouse.move(d0.x + d0.width / 2, d0.y + d0.height / 2); await pg.mouse.down(); await pg.mouse.move(x2, d5.y + d5.height / 2, { steps: 10 }); await pg.mouse.up(); await W();
      return pg.evaluate(() => [...new Set([...document.querySelectorAll('td.xsel')].map((c) => c.cellIndex))].sort()); };
    const side = br5.x > d5.x ? (f) => br5.x + br5.width * f : (f) => br5.x + br5.width * (1 - f);
    const one = await drag(side(0.4)), two = await drag(side(0.7));
    res.drift = JSON.stringify(one) === JSON.stringify([kd]); res.wide = JSON.stringify(two) === JSON.stringify([kb, kd].sort());
    await pg.keyboard.press('Escape');
    await pg.setViewportSize({ width: 1300, height: 900 }); await pg.goto(file + '#/c/' + cid + '/wallets'); await W(500);
  }
  // 1) drag over 4 cells
  const a = await box(0), z = await box(3);
  await pg.mouse.move(a.x, a.y); await pg.mouse.down(); await pg.mouse.move(z.x, z.y, { steps: 8 }); await pg.mouse.up(); await W();
  const barTxt = await pg.evaluate(() => (document.getElementById('xbar') || {}).innerText || '');
  const fmt = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  res.selected = await pg.locator('td.xsel').count();
  res.sumShown = barTxt.includes(fmt(info.sum));
  res.noNavigation = (await hash()) === here;
  if (process.argv[3]) await pg.screenshot({ path: process.argv[3] });
  // 2) copy gives one number per line
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => { });
  const copied = await pg.evaluate(() => new Promise((res) => { document.addEventListener('copy', (e) => setTimeout(() => res('fired'), 0), { once: true }); document.execCommand('copy'); }));
  res.copyEvent = copied === 'fired';
  const tsv = await pg.evaluate(() => { let out = null; const f = (e) => { out = e.clipboardData && e.clipboardData.getData('text/plain'); }; const dt = new DataTransfer(); const ev = new ClipboardEvent('copy', { clipboardData: dt, cancelable: true, bubbles: true }); document.dispatchEvent(ev); return dt.getData('text/plain'); });
  res.tsvLines = tsv.split('\n').length === info.nums.length && tsv.split('\n').every((l) => l.split('\t').length === 1 && !isNaN(+l));
  // 3) Escape clears
  await pg.keyboard.press('Escape'); await W(100);
  res.cleared = (await pg.locator('td.xsel').count()) === 0 && (await pg.locator('#xbar').count()) === 0;
  // 4) a plain click on a row still navigates
  const n = await pg.locator('.tw table tbody tr').first().locator('td').first().boundingBox();
  await pg.mouse.click(n.x + n.width / 2, n.y + n.height / 2); await W(500);
  res.clickStillWorks = (await hash()) !== here;
  // 5) Ctrl+click adds single cells
  await pg.goto(file + '#/c/' + cid + '/wallets'); await W(500);
  await pg.keyboard.down('Control'); await cell(0).click(); await cell(2).click(); await pg.keyboard.up('Control'); await W(150);
  res.ctrlTwo = (await pg.locator('td.xsel').count()) === 2 && (await hash()).endsWith('/wallets');
  // 6) a table with a total row and inputs does not break (payroll)
  await pg.goto(file + '#/c/' + cid + '/tb'); await W(500);
  const t1 = await pg.locator('.tw table tbody tr').nth(2).locator('td').nth(3).boundingBox(), t2 = await pg.locator('.tw table tbody tr').nth(6).locator('td').nth(4).boundingBox();
  await pg.mouse.move(t1.x + 5, t1.y + 5); await pg.mouse.down(); await pg.mouse.move(t2.x + 5, t2.y + 5, { steps: 6 }); await pg.mouse.up(); await W();
  res.tbSelection = (await pg.locator('td.xsel').count()) >= 8 && (await pg.locator('#xbar').count()) === 1 && (await pg.evaluate(() => location.hash)).endsWith('/tb');
  const errs = await pg.evaluate(() => ERRORS.map((x) => x.m));
  const ok = res.drift && res.wide && res.selected === 4 && res.sumShown && res.noNavigation && res.copyEvent && res.tsvLines && res.cleared && res.clickStillWorks && res.ctrlTwo && res.tbSelection && !errs.length && !pe.length;
  console.log(JSON.stringify(Object.assign(res, { expectedSum: info.sum, errs, pe })), ok ? 'CELLS OK' : 'CELLS FAIL'); await br.close(); process.exit(ok ? 0 : 1);
})();

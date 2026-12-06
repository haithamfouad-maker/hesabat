// click-to-sort on column titles: payroll sheet by name (A-Z, Z-A) and by amount, kept after a redraw. usage: node sort.js ../index.html
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
(async () => {
  const br = await chromium.launch(); const pg = await br.newPage({ viewport: { width: 1300, height: 900 } }); const pe = [];
  pg.on('pageerror', (e) => pe.push(e.message));
  await pg.goto(file + '#/'); await pg.waitForTimeout(400);
  const cid = await pg.evaluate(async () => { const c = seedDemo(); await Store.flush(); return c.id; });
  await pg.goto(file + '#/c/' + cid + '/payroll'); await pg.waitForTimeout(700);
  const T = 'table:has(th.srt:text-is("الموظف↕")), table:has(th.srt-on)';
  const col = (name) => pg.evaluate((n) => { const t = [...document.querySelectorAll('.tw table')].find((x) => x.tHead && [...x.tHead.rows[0].cells].some((c) => c.dataset.srtT === 'الموظف'));
    const k = [...t.tHead.rows[0].cells].findIndex((c) => c.dataset.srtT === n);
    return [...t.tBodies[0].rows].filter((r) => !r.classList.contains('tot')).map((r) => { const c = r.cells[k]; const i = c.querySelector('input'); return (i ? i.value : c.textContent).trim(); }); }, name);
  const click = (name) => pg.evaluate((n) => { const t = [...document.querySelectorAll('.tw table')].find((x) => x.tHead && [...x.tHead.rows[0].cells].some((c) => c.dataset.srtT === 'الموظف'));
    [...t.tHead.rows[0].cells].find((c) => c.dataset.srtT === n).click(); }, name);
  const sortedAr = (a, d) => { const b = a.slice().sort((x, y) => x.localeCompare(y, 'ar', { numeric: true, sensitivity: 'base' }) * d); return JSON.stringify(a) === JSON.stringify(b); };
  const numsOk = (a, d) => { const n = a.map((s) => +s.replace(/,/g, '')); return n.every((v, i) => !i || (v - n[i - 1]) * d >= 0); };
  const firstName = (a) => a.map((s) => s.split('\n')[0]);
  await click('الموظف'); const az = firstName(await col('الموظف'));
  await click('الموظف'); const za = firstName(await col('الموظف'));
  await click('المستحق'); const up = await col('المستحق');
  await click('المستحق'); const down = await col('المستحق');
  // redraw (another month and back) keeps the chosen order
  await pg.evaluate(() => render()); await pg.waitForTimeout(400); const kept = await col('المستحق');
  const arrow = await pg.evaluate(() => (document.querySelector('.tw th.srt-on .sar') || {}).textContent);
  const nSortable = await pg.evaluate(() => document.querySelectorAll('.tw th.srt').length);
  const res = { az: sortedAr(az, 1), za: sortedAr(za, -1), up: numsOk(up, 1), down: numsOk(down, -1), kept: JSON.stringify(kept) === JSON.stringify(down), arrow, nSortable, pe };
  const ok = res.az && res.za && res.up && res.down && res.kept && arrow === '▼' && nSortable > 3 && !pe.length;
  console.log(JSON.stringify(res), ok ? 'SORT OK' : 'SORT FAIL'); await br.close(); process.exit(ok ? 0 : 1);
})();

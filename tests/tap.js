// button feedback: a save-like button ignores a second press right after the first; other buttons don't. usage: node tap.js ../index.html
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
(async () => {
  const br = await chromium.launch(); const pg = await br.newPage(); const pe = []; pg.on('pageerror', (e) => pe.push(e.message));
  await pg.goto(file + '#/'); await pg.waitForTimeout(500);
  await pg.evaluate(() => {
    window.__n = { save: 0, other: 0 };
    document.body.insertAdjacentHTML('beforeend', '<button class="btn p" id="tS">حفظ</button><button class="btn" id="tO">إضافة سطر</button>');
    document.getElementById('tS').onclick = () => window.__n.save++; document.getElementById('tO').onclick = () => window.__n.other++;
  });
  await pg.click('#tS'); await pg.click('#tS', { force: true }); await pg.click('#tO'); await pg.click('#tO');
  const busy = await pg.evaluate(() => document.getElementById('tS').classList.contains('busy'));
  const tap = await pg.evaluate(() => document.getElementById('tO').classList.contains('tap'));
  await pg.waitForTimeout(1000); await pg.click('#tS');
  const n = await pg.evaluate(() => window.__n);
  const ok = n.save === 2 && n.other === 2 && busy && tap && !pe.length;
  console.log(JSON.stringify({ n, busy, tap, pe }), ok ? 'TAP OK' : 'TAP FAIL'); await br.close(); process.exit(ok ? 0 : 1);
})();

// Typing a number in the expense / daily revenue forms does not redraw the page on every key (it made typing heavy
// on a big book): the page is redrawn once the typing pauses, the typed value is kept, the focus stays in the field,
// and the save button then works. usage: node typing.js ../index.html
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
(async () => {
  const br = await chromium.launch(); const pg = await (await br.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const pe = []; pg.on('pageerror', (e) => pe.push(e.message)); const W = (t) => pg.waitForTimeout(t);
  await pg.goto(file + '#/'); await W(400);
  const cid = await pg.evaluate(async () => { const c = seedDemo(); await Store.flush(); return c.id; });
  await pg.evaluate(() => { const r0 = render; window.__renders = 0; render = function () { window.__renders++; return r0.apply(this, arguments); }; });
  const res = {};
  // expense
  await pg.goto(file + '#/c/' + cid + '/expense'); await W(600);
  await pg.locator('[data-f="amount"]').first().click();
  const n0 = await pg.evaluate(() => window.__renders);
  await pg.keyboard.type('1234.5', { delay: 30 });
  res.expRendersWhileTyping = (await pg.evaluate(() => window.__renders)) - n0;
  await W(500);
  res.expValue = await pg.locator('[data-f="amount"]').first().inputValue();
  res.expFocus = await pg.evaluate(() => document.activeElement && document.activeElement.dataset.f === 'amount');
  res.expRedrawnOnce = (await pg.evaluate(() => window.__renders)) - n0 === 1;
  res.previewShows = await pg.evaluate(() => document.body.innerText.includes('1,234.50'));
  // save right after typing (the button is pressed before the pause redraw would run)
  const e0 = await pg.evaluate((cid) => book(cid).entries.length, cid);
  await pg.locator('[data-f="amount"]').first().fill(''); await pg.locator('[data-f="amount"]').first().click(); await pg.keyboard.type('321', { delay: 20 });
  await W(400); await pg.locator('#eSave').click(); await W(700);
  res.saved = (await pg.evaluate((cid) => book(cid).entries.length, cid)) === e0 + 1 && (await pg.evaluate((cid) => book(cid).entries.some((e) => e.lines.some((l) => l.dr === 321)), cid));
  // revenue: type in two fields one after the other with Tab; both values kept
  await pg.goto(file + '#/c/' + cid + '/revenue'); await W(600);
  const amts = pg.locator('[data-amt]');
  await amts.nth(0).click(); await pg.keyboard.type('700', { delay: 30 }); await pg.keyboard.press('Tab'); await pg.keyboard.type('55', { delay: 30 }); await W(600);
  res.revValues = [await pg.locator('[data-amt]').nth(0).inputValue(), await pg.locator('[data-amt]').nth(1).inputValue()];
  res.revFocusSecond = await pg.evaluate(() => { const a = document.activeElement; const all = [...document.querySelectorAll('[data-amt]')]; return all.indexOf(a) === 1; });
  // leaving the page with a redraw pending does not redraw the new page with the old form
  await pg.goto(file + '#/c/' + cid + '/expense'); await W(600);
  await pg.locator('[data-f="amount"]').first().click(); await pg.keyboard.type('9', { delay: 10 });
  await pg.evaluate((cid) => { location.hash = '#/c/' + cid + '/entries'; }, cid); await W(700);
  res.leftCleanly = (await pg.evaluate(() => location.hash)).endsWith('/entries') && (await pg.locator('[data-f="amount"]').count()) === 0;
  const errs = await pg.evaluate(() => ERRORS.map((x) => x.m));
  const ok = res.expRendersWhileTyping === 0 && res.expValue === '1234.5' && res.expFocus && res.expRedrawnOnce && res.previewShows && res.revValues[0] === '700' && res.revValues[1] === '55' && res.revFocusSecond && res.leftCleanly && res.saved && !errs.length && !pe.length;
  console.log(JSON.stringify(Object.assign(res, { errs, pe })), ok ? 'TYPING OK' : 'TYPING FAIL'); await br.close(); process.exit(ok ? 0 : 1);
})();

// usage: node <test>.js ../index.html  (see run.sh)
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
(async () => { const br = await chromium.launch(); const pg = await br.newPage(); const pe = []; pg.on('pageerror', (e) => pe.push(e.message));
  await pg.goto(file + '#/'); await pg.waitForTimeout(500);
  const r = await pg.evaluate(() => { const c = seedDemo(); const b = book(c.id); const L = b.accounts.filter((a) => !a.group);
    const e = addEntry(c.id, { kind: 'jr', date: today(), memo: 'أصل', lines: [{ a: L[0].id, dr: 100, cr: 0 }, { a: L[1].id, dr: 0, cr: 99.97 }] });
    const rf = e.rfix; const e2 = addEntry(c.id, { id: e.id, kind: 'jr', date: today(), memo: 'معدّل', lines: [{ a: L[0].id, dr: 150, cr: 0 }, { a: L[1].id, dr: 0, cr: 150 }] });
    let bad = ''; try { addEntry(c.id, { kind: 'jr', date: today(), lines: [{ a: L[0].id, dr: 100, cr: 0 }, { a: L[1].id, dr: 0, cr: 90 }] }); } catch (x) { bad = x.message; }
    showEntry(c.id, e.id); return { rf, rf2: e2.rfix, hist: e2.hist.length, histAmt: e2.hist[0].lines[0].dr, no: e2.no === e.no, bad, modal: document.querySelector('#modal').innerText.includes('النسخ السابقة') }; });
  const ok = r.rf === 0.03 && r.hist === 1 && r.histAmt === 100 && r.no && r.bad && r.modal && !pe.length;
  console.log(JSON.stringify(r), 'errors', pe, ok ? 'HIST OK' : 'HIST FAIL'); await br.close(); process.exit(ok ? 0 : 1); })();

// two devices + simulated Firestore. usage: node sync2.js <index.html>
const { chromium } = require('playwright');
const file = 'file://' + require('path').resolve(process.argv[2]);
const hashStr = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + '.' + s.length; };
const srv = new Map(); // path -> data
const devs = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function coll(path) { const n = path.split('/').length; return [...srv.keys()].filter((k) => k.startsWith(path + '/') && k.split('/').length === n + 1); }
async function deliver(d) {
  if (!d.online) return;
  for (const [key, L] of Object.entries(d.listeners)) {
    const path = key === 'co' ? 'companies' : 'companies/' + key + '/docs';
    const now = {}; coll(path).forEach((k) => { now[k.split('/').pop()] = srv.get(k); });
    const ch = [];
    Object.keys(now).forEach((id) => { const j = JSON.stringify(now[id]); if (L.seen[id] !== j) ch.push({ type: L.seen[id] ? 'modified' : 'added', id, data: now[id], local: false }); });
    Object.keys(L.seen).forEach((id) => { if (!(id in now)) ch.push({ type: 'removed', id, data: {}, local: false }); });
    L.seen = {}; Object.keys(now).forEach((id) => { L.seen[id] = JSON.stringify(now[id]); });
    if (ch.length || !L.first) { L.first = true; await d.page.evaluate(([k, c]) => window.__deliver(k, c), [key, ch]).catch(() => {}); }
  }
}
const changed = () => { devs.forEach((d) => deliver(d)); };
async function device(name) {
  const ctx = await chromium.launch().then((b) => b.newContext());
  const page = await ctx.newPage(); const d = { name, page, online: true, listeners: {}, queue: [] };
  page.on('pageerror', (e) => console.log(name, 'PAGEERROR', e.message));
  await page.exposeFunction('__fb', async (op, a, b, c) => {
    if (op === 'listen') { d.listeners[a] = { seen: {}, first: false }; setTimeout(() => deliver(d), 10); return; }
    if (op === 'unlisten') { delete d.listeners[a]; return; }
    const off = () => { const e = { code: 'unavailable', message: 'offline' }; throw e; };
    if (op === 'set' || op === 'del') {
      const apply = () => { if (op === 'set') srv.set(a, b); else srv.delete(a); changed(); };
      if (!d.online) { await new Promise((res) => d.queue.push(() => { apply(); res(); })); return; } // SDK queues offline writes
      apply(); return;
    }
    if (!d.online) off();
    if (op === 'get') return srv.has(a) ? srv.get(a) : null;
    if (op === 'list') return coll(a).map((k) => ({ id: k.split('/').pop(), data: srv.get(k) }));
    if (op === 'setIf') {
      const cur = srv.has(a) ? hashStr(srv.get(a).j || '') : undefined;
      if (cur !== (c === null ? undefined : c)) return { stale: true };
      if (b === null) srv.delete(a); else srv.set(a, b); changed(); return { ok: true };
    }
  });
  await page.addInitScript(() => {
    const cbs = {};
    window.__deliver = (k, ch) => { const f = cbs[k]; if (f) f(ch, false); };
    window.FB_MOCK = {
      init: async () => {}, onAuth(cb) { setTimeout(() => cb({ email: 'hfouadbusiness@gmail.com', name: 'H' }), 0); },
      signIn: async () => {}, signOut: async () => {},
      listenCompanies(email, ed, cb) { cbs.co = cb; __fb('listen', 'co'); return () => { delete cbs.co; __fb('unlisten', 'co'); }; },
      listenDocs(cid, cb) { cbs[cid] = cb; __fb('listen', cid); return () => { delete cbs[cid]; __fb('unlisten', cid); }; },
      set: (p, x) => __fb('set', p, x), del: (p) => __fb('del', p), get: (p) => __fb('get', p), list: (p) => __fb('list', p),
      setIf: async (p, x, e) => { const r = await __fb('setIf', p, x, e === undefined ? null : e); if (r && r.stale) { const er = new Error('stale'); er.code = 'stale'; throw er; } }
    };
    if (!window.__old) {} // keep setIf
  });
  if (process.env.OLD) await page.addInitScript(() => { setTimeout(() => { delete window.FB_MOCK.setIf; }, 0); });
  await page.goto(file + '#/'); await sleep(800);
  d.setOnline = async (v) => { d.online = v; if (v) { const q = d.queue; d.queue = []; q.forEach((f) => f()); await deliver(d); await page.evaluate(() => window.dispatchEvent(new Event('online'))); } };
  devs.push(d); return d;
}
const idle = async (d) => { for (let i = 0; i < 100; i++) { await sleep(150); const s = await d.page.evaluate(() => ({ n: Cloud.inflight, t: !!Cloud.timer && Cloud.inflight === 0 })); if (s.n === 0) { await sleep(1500); if ((await d.page.evaluate(() => Cloud.inflight)) === 0) return; } } };
const ev = (d, f, a) => d.page.evaluate(f, a);
(async () => {
  const A = await device('A');
  const cid = await ev(A, () => { const c = seedDemo(); save(); return c.id; }); await idle(A);
  const B = await device('B'); await sleep(1500); await idle(B);
  const cnt = (d) => ev(d, (c) => (book(c) ? book(c).entries.length : -1), cid);
  console.log('loaded A/B', await cnt(A), await cnt(B));
  const M = await ev(A, () => today().slice(0, 7));
  const pick = await ev(A, ([c, m]) => { const b = book(c); const es = b.entries.filter((e) => ym(e.date) === m && e.kind === 'jr' || ym(e.date) === m); return { z: es[0].id, w: es[1].id }; }, [cid, M]);
  const mk = (memo) => ([c, memo]) => { const b = book(c); const L = b.accounts.filter((a) => !a.group); addEntry(c, { kind: 'jr', date: today(), memo, lines: [{ a: L[0].id, dr: 123, cr: 0 }, { a: L[1].id, dr: 0, cr: 123 }] }); };
  // A goes offline and works
  await A.setOnline(false);
  await ev(A, mk('X-from-A'), [cid, 'X-from-A']);
  await ev(A, ([c, z]) => { const b = book(c); b.entries = b.entries.filter((e) => e.id !== z); save(); }, [cid, pick.z]);
  await ev(A, ([c]) => { const b = book(c); b.employees.push({ id: 'empA', name: 'موظف من A', active: true, basic: 1000 }); save(); }, [cid]);
  await sleep(2000);
  // B keeps working online
  await ev(B, mk('Y-from-B'), [cid, 'Y-from-B']);
  await ev(B, ([c]) => { const b = book(c); b.tags.push('صنف من B'); save(); }, [cid]);
  await idle(B);
  // A reconnects
  await A.setOnline(true); await sleep(1500); await idle(A); await sleep(1500); await idle(B);
  const state = (d) => ev(d, ([c, m]) => { const b = book(c); const es = b.entries; const nos = es.map((e) => e.no);
    return { n: es.length, X: es.some((e) => e.memo === 'X-from-A'), Y: es.some((e) => e.memo === 'Y-from-B'), Zgone: true, dupNo: nos.length - new Set(nos).size,
      emp: b.employees.some((e) => e.id === 'empA'), tag: b.tags.includes('صنف من B'), sig: JSON.stringify(es.filter((e) => ym(e.date) === m).map((e) => e.id).sort()), errs: ERRORS.map((x) => x.m) }; }, [cid, M]);
  const sa = await state(A), sb = await state(B);
  sa.Zgone = await ev(A, ([c, z]) => !book(c).entries.some((e) => e.id === z), [cid, pick.z]);
  sb.Zgone = await ev(B, ([c, z]) => !book(c).entries.some((e) => e.id === z), [cid, pick.z]);
  for (const [n, s] of [['A', sa], ['B', sb]]) console.log(n, JSON.stringify({ n: s.n, X: s.X, Y: s.Y, Zgone: s.Zgone, dupNo: s.dupNo, emp: s.emp, tag: s.tag, errs: s.errs }));
  const ok = sa.X && sa.Y && sb.X && sb.Y && sa.Zgone && sb.Zgone && !sa.dupNo && !sb.dupNo && sa.emp && sb.emp && sa.tag && sb.tag && sa.sig === sb.sig;
  console.log('devices identical:', sa.sig === sb.sig, ok ? 'SYNC OK' : 'SYNC FAIL');
  process.exit(ok ? 0 : 1);
})();

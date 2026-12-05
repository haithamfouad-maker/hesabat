
// =====================================================================
// Cloud: Google sign-in + Firestore sync + read-only viewers + daily cloud backup
// Active only on the published site (github.io) — the local/trial copy works as before.
// Data layout:  companies/{cid}            {j: company JSON, viewers: [emails], editor}
//               companies/{cid}/docs/core  {j: book without entries}
//               companies/{cid}/docs/m-YYYY-MM-N  {j: that month's entries (chunk N)}
//               backups/{YYYY-MM-DD} {n, size, at, z} + backups/{d}/chunks/{i} {b}
// =====================================================================
const EDITOR_EMAIL = 'hfouadbusiness@gmail.com';
const FB_CONFIG = {
  apiKey: 'AIzaSyCYR-voAK7eAYjTCp18jBgVAuyN20eWIXA',
  authDomain: 'hesabat-ac050.firebaseapp.com',
  projectId: 'hesabat-ac050',
  storageBucket: 'hesabat-ac050.firebasestorage.app',
  messagingSenderId: '869992356000',
  appId: '1:869992356000:web:6c35fcfcc210e93bc191c5'
};
const FB_VER = '10.14.1';
const CLOUD_MODE = /\.github\.io$/i.test(location.hostname) || !!window.FB_MOCK;
const RO_PAGES = ['drafts', 'follow', 'expense', 'revenue', 'transfer', 'collect', 'journal', 'payroll', 'close', 'settings'];

// ---------- thin adapter over the Firebase compat SDK (a test mock can replace it)
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); }); }
const FBReal = {
  async init() {
    const base = 'https://www.gstatic.com/firebasejs/' + FB_VER + '/';
    await loadScript(base + 'firebase-app-compat.js');
    await Promise.all([loadScript(base + 'firebase-auth-compat.js'), loadScript(base + 'firebase-firestore-compat.js')]);
    firebase.initializeApp(FB_CONFIG);
    this.auth = firebase.auth(); this.db = firebase.firestore();
    try { await this.db.enablePersistence({ synchronizeTabs: true }); } catch (e) { /* another tab / unsupported: works online only */ }
  },
  onAuth(cb) { this.auth.onAuthStateChanged((u) => cb(u ? { email: String(u.email || '').toLowerCase(), name: u.displayName || '', photo: u.photoURL || '' } : null)); },
  async signIn() {
    const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    try { await this.auth.signInWithPopup(p); }
    catch (e) { if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) return this.auth.signInWithRedirect(p); throw e; }
  },
  signOut() { return this.auth.signOut(); },
  _map(snap) { return snap.docChanges().map((ch) => ({ type: ch.type, id: ch.doc.id, data: ch.doc.data(), local: ch.doc.metadata.hasPendingWrites })); },
  listenCompanies(email, editor, cb, err) {
    let q = this.db.collection('companies'); if (!editor) q = q.where('viewers', 'array-contains', email);
    return q.onSnapshot((s) => cb(this._map(s), s.metadata.fromCache), err);
  },
  listenDocs(cid, cb, err) { return this.db.collection('companies').doc(cid).collection('docs').onSnapshot((s) => cb(this._map(s), s.metadata.fromCache), err); },
  set(path, data) { return this.db.doc(path).set(data); },
  del(path) { return this.db.doc(path).delete(); },
  async get(path) { const s = await this.db.doc(path).get(); return s.exists ? s.data() : null; },
  async list(path) { const s = await this.db.collection(path).get(); return s.docs.map((d) => ({ id: d.id, data: d.data() })); },
  pending() { return this.db.waitForPendingWrites(); },
  // write only if the server copy is still the one we last synced (expect = its hash, undefined = must not exist).
  // A transaction needs the server, so nothing is queued blindly while offline.
  setIf(path, data, expect) {
    const ref = this.db.doc(path);
    return this.db.runTransaction(async (t) => {
      const s = await t.get(ref); const cur = s.exists ? hashStr(s.data().j || '') : undefined;
      if (cur !== expect) { const e = new Error('stale'); e.code = 'stale'; throw e; }
      if (data === null) t.delete(ref); else t.set(ref, data);
    });
  }
};

// ---------- helpers
function hashStr(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + '.' + s.length; }
const u8len = (s) => new TextEncoder().encode(s).length;
function chunkEntries(list) { // keep every doc well under Firestore's 1 MB limit
  const out = []; let cur = [], size = 2;
  list.forEach((e) => { const n = u8len(JSON.stringify(e)) + 1; if (cur.length && size + n > 800000) { out.push(cur); cur = []; size = 2; } cur.push(e); size += n; });
  out.push(cur); return out;
}
function cloudParts(c) { // key -> json string
  const b = book(c.id); const out = {};
  const core = Object.assign({}, b); delete core.entries; out.core = JSON.stringify(core);
  const byM = {}; b.entries.forEach((e) => { (byM[ym(e.date)] = byM[ym(e.date)] || []).push(e); });
  Object.keys(byM).forEach((m) => { const list = byM[m].slice().sort((x, y) => (x.no || 0) - (y.no || 0)); chunkEntries(list).forEach((ch, i) => { out['m-' + m + '-' + i] = JSON.stringify(ch); }); });
  return out;
}
const monthOfKey = (k) => k.slice(2, 9);

// ---------- 3-way merge (base = last copy both sides agreed on)
// Arrays of {id} merge item by item; plain values/objects take the side that changed; when both changed
// an entry keeps its newest edit and anything else keeps the server copy (the conflict is logged + snapshotted).
const jeq = (x, y) => x === y || (x !== undefined && y !== undefined && JSON.stringify(x) === JSON.stringify(y));
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const newerOf = (x, y) => ((x.edited || x.ts || '') > (y.edited || y.ts || '') ? x : y);
function merge3(B, L, R, note) {
  if (jeq(L, R)) return L;
  if (jeq(B, L)) return R;
  if (jeq(B, R)) return L;
  if (L === undefined) { note(); return R; } // removed here, changed there: keep the change
  if (R === undefined) { note(); return L; }
  if (isObj(L) && isObj(R) && !L.lines) {
    const b = isObj(B) ? B : {}; const out = {};
    new Set(Object.keys(R).concat(Object.keys(L))).forEach((k) => { const v = merge3(b[k], L[k], R[k], note); if (v !== undefined) out[k] = v; });
    return out;
  }
  if (Array.isArray(L) && Array.isArray(R)) {
    const b = Array.isArray(B) ? B : []; const all = L.concat(R, b);
    if (all.every((x) => isObj(x) && x.id != null)) return mergeById(b, L, R, note);
    if (all.every((x) => x === null || typeof x !== 'object')) { const bs = new Set(b), ls = new Set(L), rs = new Set(R); return R.filter((x) => !(bs.has(x) && !ls.has(x))).concat(L.filter((x) => !bs.has(x) && !rs.has(x))); }
  }
  note(); return (isObj(L) && isObj(R) && L.lines) ? newerOf(L, R) : R;
}
function mergeById(B, L, R, note) {
  const m = (a) => new Map(a.map((x) => [x.id, x])); const bm = m(B), lm = m(L), rm = m(R); const out = [], seen = new Set();
  const take = (id) => { if (seen.has(id)) return; seen.add(id); const v = merge3(bm.get(id), lm.get(id), rm.get(id), note); if (v !== undefined) out.push(v); };
  R.forEach((x) => take(x.id)); L.forEach((x) => take(x.id));
  return out;
}
const chunkNo = (k) => +k.slice(k.lastIndexOf('-') + 1);

// ---------- sync engine
const Cloud = {
  on: CLOUD_MODE, state: CLOUD_MODE ? 'loading' : 'off', user: null, role: null, err: '',
  FB: null, hash: {}, base: {}, sent: {}, again: false, stale: 0, retryT: null, deleting: {}, remote: {}, pendingCo: {}, unsub: {}, unsubCo: null, firstDocs: {}, coLoaded: false,
  ready: false, inflight: 0, timer: null, lastOk: null, conflicts: 0, deferRender: false,
  get ro() { return this.on && this.role === 'viewer'; },
  async start() {
    if (!this.on) return;
    this.FB = window.FB_MOCK || FBReal;
    const last = await Store.get('cloud-user'); if (last) { this.user = last.user; this.role = last.role; }
    try { await this.FB.init(); }
    catch (e) { // offline and SDK not cached: keep working on this device's copy, push later
      ERRORS.push({ t: new Date().toISOString(), m: 'cloud init: ' + e.message });
      if (this.user) { this.state = 'offline'; this.hash = (await Store.get('cloud-hash')) || {}; this.base = (await Store.get('cloud-base')) || {}; } else { this.state = 'login'; this.err = 'لا يوجد اتصال بالإنترنت لتسجيل الدخول.'; }
      render(); return;
    }
    this.FB.onAuth((u) => this.onUser(u));
  },
  async onUser(u) {
    if (!u) { this.stopListeners(); this.user = null; this.role = null; this.state = 'login'; render(); return; }
    const prev = await Store.get('cloud-user');
    if (prev && prev.user && prev.user.email !== u.email) await this.wipeLocal(); // different person on this device
    this.user = u; this.role = u.email === EDITOR_EMAIL ? 'editor' : 'viewer';
    await Store.set('cloud-user', { user: u, role: this.role });
    this.hash = (await Store.get('cloud-hash')) || {}; this.base = (await Store.get('cloud-base')) || {};
    this.state = 'syncing'; this.ready = false; this.coLoaded = false; this.firstDocs = {};
    render();
    this.stopListeners();
    this.unsubCo = this.FB.listenCompanies(u.email, this.role === 'editor', (ch, fromCache) => this.onCompanies(ch, fromCache), (e) => this.fail(e));
  },
  fail(e) { ERRORS.push({ t: new Date().toISOString(), m: 'cloud: ' + (e && (e.code || e.message)) }); this.err = (e && e.code === 'permission-denied') ? 'لا توجد صلاحية' : 'تعذّر الاتصال بالسحابة'; if (!this.ready) { this.ready = true; this.state = 'ready'; } renderStatus(); },
  stopListeners() { if (this.unsubCo) { try { this.unsubCo(); } catch (e) { logErr(e, 'part12:102'); } this.unsubCo = null; } Object.values(this.unsub).forEach((f) => { try { f(); } catch (e) { logErr(e, 'part12:102'); } }); this.unsub = {}; },
  onCompanies(changes, fromCache) {
    changes.forEach((ch) => {
      const cid = ch.id;
      if (ch.type === 'removed') { this.dropCompany(cid); return; }
      let c; try { c = JSON.parse(ch.data.j); } catch (e) { return; }
      const h = hashStr(ch.data.j); const H = (this.hash[cid] = this.hash[cid] || {});
      const i = DB.companies.findIndex((x) => x.id === cid);
      if (i >= 0) {
        if (h !== H._co) {
          const L = DB.companies[i]; const bj = this.baseJson(cid, '_co', JSON.stringify(L));
          const m = merge3(bj === undefined ? undefined : JSON.parse(bj), L, c, () => this.conflict(cid, '_co'));
          DB.companies[i] = m; if (!jeq(m, c)) this.schedule();
        }
        this.synced(cid, '_co', ch.data.j);
      } else if (DB.books[cid]) { DB.companies.push(c); this.synced(cid, '_co', ch.data.j); }
      else this.pendingCo[cid] = { c, h };
      if (!this.unsub[cid]) this.unsub[cid] = this.FB.listenDocs(cid, (d, fc) => this.onDocs(cid, d, fc), (e) => this.fail(e));
    });
    if (!this.coLoaded) { this.coLoaded = true; this.knownRemote = new Set(changes.filter((x) => x.type !== 'removed').map((x) => x.id)); }
    this.afterRemote();
  },
  dropCompany(cid) {
    if (this.unsub[cid]) { try { this.unsub[cid](); } catch (e) { logErr(e, 'part12:122'); } delete this.unsub[cid]; }
    DB.companies = DB.companies.filter((x) => x.id !== cid); delete DB.books[cid]; delete this.hash[cid]; delete this.base[cid]; delete this.remote[cid]; delete this.pendingCo[cid];
  },
  onDocs(cid, changes, fromCache) {
    const R = (this.remote[cid] = this.remote[cid] || {}); const H = (this.hash[cid] = this.hash[cid] || {});
    const touched = new Set();
    changes.forEach((ch) => { if (ch.type === 'removed') delete R[ch.id]; else R[ch.id] = ch.data.j; touched.add(ch.id); });
    if (!this.firstDocs[cid]) Object.keys(H).filter((k) => k !== '_co' && k !== 'core' && !(k in R)).forEach((k) => touched.add(k));
    // a new company arrives: build its book once core is here
    if (!DB.books[cid] && R.core) {
      const P = this.pendingCo[cid]; if (!P) { this.firstDocs[cid] = true; this.afterRemote(); return; }
      const bk = JSON.parse(R.core); bk.entries = [];
      Object.keys(R).filter((k) => k[0] === 'm').forEach((k) => { bk.entries = bk.entries.concat(JSON.parse(R[k])); this.synced(cid, k, R[k]); });
      bk.entries.sort((x, y) => (x.no || 0) - (y.no || 0));
      DB.books[cid] = bk; this.synced(cid, 'core', R.core); DB.companies.push(P.c); H._co = P.h; delete this.pendingCo[cid];
      try { migrateTree(bk); ensureSys2(bk); } catch (e) { logErr(e, 'part12:137'); }
    } else if (DB.books[cid]) {
      // merge what arrived with this device's copy (nothing unsent here is overwritten)
      const local = cloudParts(company(cid) || { id: cid });
      const months = new Set(); let core = false;
      touched.forEach((k) => {
        const rj = R[k]; const rh = rj === undefined ? undefined : hashStr(rj);
        if (rh === H[k]) return; // our own echo / nothing new
        if (k === 'core') core = rj !== undefined; else months.add(monthOfKey(k));
      });
      if (core) {
        const b = DB.books[cid]; const bj = this.baseJson(cid, 'core', local.core);
        const L = JSON.parse(local.core), Rc = JSON.parse(R.core);
        const m = merge3(bj === undefined ? undefined : JSON.parse(bj), L, Rc, () => this.conflict(cid, 'core'));
        m.entries = b.entries; DB.books[cid] = m; this.synced(cid, 'core', R.core);
      }
      const b = DB.books[cid]; let changed = false;
      months.forEach((mo) => {
        const keys = Object.keys(R).filter((k) => k.startsWith('m-' + mo + '-')).sort((x, y) => chunkNo(x) - chunkNo(y));
        let rl = []; keys.forEach((k) => { rl = rl.concat(JSON.parse(R[k])); });
        const bl = this.baseMonth(cid, mo, local);
        const ll = b.entries.filter((e) => ym(e.date) === mo);
        const merged = merge3(bl, ll, rl, () => this.conflict(cid, 'm-' + mo));
        keys.forEach((k) => this.synced(cid, k, R[k]));
        Object.keys(H).filter((k) => k.startsWith('m-' + mo + '-') && !keys.includes(k)).forEach((k) => this.synced(cid, k, undefined));
        const ids = new Set(merged.map((e) => e.id));
        b.entries = b.entries.filter((e) => ym(e.date) !== mo && !ids.has(e.id)).concat(merged);
        if (!jeq(merged, rl)) changed = true;
      });
      if (months.size) {
        if (this.renumber(b, R)) changed = true;
        b.entries.sort((x, y) => (x.no || 0) - (y.no || 0));
        b.seq = Math.max(b.seq || 0, ...b.entries.map((e) => e.no || 0));
      }
      if (changed) this.schedule();
    }
    this.firstDocs[cid] = true;
    this.afterRemote();
  },
  // H[k] = hash of the copy both sides agree on, base[k] = that copy (used as the merge base)
  synced(cid, k, json) {
    const H = (this.hash[cid] = this.hash[cid] || {}), B = (this.base[cid] = this.base[cid] || {});
    if (json === undefined || json === null) { delete H[k]; delete B[k]; } else { H[k] = hashStr(json); B[k] = json; }
  },
  baseJson(cid, k, localJson) {
    const h = (this.hash[cid] || {})[k]; if (h === undefined) return undefined;
    const b = (this.base[cid] || {})[k]; if (b !== undefined && hashStr(b) === h) return b;
    if (localJson !== undefined && hashStr(localJson) === h) return localJson; // nothing changed here since the last sync
    return undefined; // unknown (older version): merge keeps both sides' entries
  },
  baseMonth(cid, mo, local) {
    const keys = Object.keys(this.hash[cid] || {}).filter((k) => k.startsWith('m-' + mo + '-')).sort((x, y) => chunkNo(x) - chunkNo(y));
    let out = [];
    for (const k of keys) { const j = this.baseJson(cid, k, local[k]); if (j === undefined) return undefined; out = out.concat(JSON.parse(j)); }
    return out;
  },
  // two devices offline can hand out the same entry number: the one already on the server keeps it
  renumber(b, R) {
    const byNo = {}; b.entries.forEach((e) => { if (e.no) (byNo[e.no] = byNo[e.no] || []).push(e); });
    const dups = Object.values(byNo).filter((g) => g.length > 1); if (!dups.length) return false;
    const onServer = new Set(); Object.keys(R).filter((k) => k[0] === 'm').forEach((k) => JSON.parse(R[k]).forEach((e) => onServer.add(e.id)));
    let seq = Math.max(b.seq || 0, ...b.entries.map((e) => e.no || 0)), n = 0;
    dups.forEach((g) => {
      const keep = g.find((e) => onServer.has(e.id)) || g[0];
      g.filter((e) => e !== keep).forEach((e) => { e.no = ++seq; n++; });
    });
    if (n) { b.seq = seq; ERRORS.push({ t: new Date().toISOString(), m: 'sync: renumbered ' + n + ' entries (same number on two devices)' }); }
    return n > 0;
  },
  async refetch(cid) { // the server moved on since our last sync: read it now, merge, then push again
    try {
      const co = await this.FB.get('companies/' + cid); if (co) this.onCompanies([{ type: 'modified', id: cid, data: co }]);
      const docs = await this.FB.list('companies/' + cid + '/docs'); const have = new Set(docs.map((d) => d.id));
      const ch = docs.map((d) => ({ type: 'modified', id: d.id, data: d.data }));
      Object.keys(this.remote[cid] || {}).forEach((k) => { if (!have.has(k)) ch.push({ type: 'removed', id: k }); });
      this.onDocs(cid, ch);
    } catch (e) { logErr(e, 'refetch'); }
  },
  conflict(cid, k) { this.conflicts++; ERRORS.push({ t: new Date().toISOString(), m: 'sync conflict ' + cid + ' ' + k + ' (remote kept)' }); try { Store.set('conflict-' + Date.now(), JSON.stringify(DB)); } catch (e) { logErr(e, 'part12:160'); } },
  afterRemote() {
    if (!this.ready && this.coLoaded && [...(this.knownRemote || [])].every((cid) => this.firstDocs[cid])) {
      this.ready = true; this.state = 'ready';
      // companies only on this device: synced before → deleted elsewhere; never synced → new, upload (editor) / drop (viewer)
      DB.companies.slice().forEach((c) => {
        if (this.knownRemote.has(c.id)) return;
        if (this.role !== 'editor' || (this.hash[c.id] && this.hash[c.id]._co)) this.dropCompany(c.id);
      });
      if (this.role === 'editor') { this.schedule(); setTimeout(() => this.dailyBackup(), 4000); }
    }
    Store.schedule(); this.persist();
    this.softRender();
  },
  persist() { Store.set('cloud-hash', this.hash); Store.set('cloud-base', this.base); },
  softRender() {
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('#root') && route().page !== 'home') { this.deferRender = true; renderStatus(); return; }
    if ($('#modal') && $('#modal').innerHTML) { this.deferRender = true; renderStatus(); return; }
    this.deferRender = false; render();
  },
  schedule() { if (!this.on || this.role !== 'editor') return; clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 1200); },
  push() {
    if (!this.ready || this.role !== 'editor' || this.state === 'login') return;
    if (!this.FB || this.state === 'offline') { renderStatus(); return; }
    const S = this.sent;
    // a write only counts as synced after the server confirms it; unconfirmed writes are re-sent after a reload
    // each write is conditional on the server still holding our last synced copy (see FB.setIf);
    // one write per document at a time, so the condition always refers to a confirmed state
    const stale = new Set();
    const w = (cid, k, h, json, path) => {
      if (S[cid] && S[cid][k] !== undefined) { this.again = true; return; }
      const expect = (this.hash[cid] || {})[k];
      const data = json === null ? null : (k === '_co' ? json : { j: json });
      const f = this.FB.setIf ? () => this.FB.setIf(path, data, expect) : () => (data === null ? this.FB.del(path) : this.FB.set(path, data));
      (S[cid] = S[cid] || {})[k] = h; this.inflight++; renderStatus();
      Promise.resolve().then(f).then(() => {
        this.lastOk = new Date(); this.err = ''; this.stale = 0;
        this.synced(cid, k, json === null ? undefined : (k === '_co' ? json.j : json)); this.persist();
      }).catch((e) => {
        if (e && e.code === 'stale') { stale.add(cid); return; }
        this.err = e && e.code === 'permission-denied' ? 'لا توجد صلاحية للكتابة' : 'تعذّر الرفع — سيُعاد المحاولة';
        ERRORS.push({ t: new Date().toISOString(), m: 'push ' + cid + '/' + k + ': ' + (e && (e.code || e.message)) });
        clearTimeout(this.retryT); this.retryT = setTimeout(() => this.schedule(), 30000);
      }).finally(() => {
        delete S[cid][k]; this.inflight--; renderStatus();
        if (this.inflight > 0) return;
        if (stale.size && this.stale++ < 5) { const L = [...stale]; stale.clear(); Promise.all(L.map((c) => this.refetch(c))).then(() => this.schedule()); }
        else if (stale.size) { stale.clear(); this.err = 'تعذّر الرفع: البيانات على السحابة اتغيّرت — أعد فتح الصفحة'; renderStatus(); }
        else if (this.again) { this.again = false; this.schedule(); }
      });
    };
    const cur = (cid, k) => (this.hash[cid] || {})[k];
    const ids = new Set(DB.companies.map((c) => c.id));
    DB.companies.forEach((c) => {
      if (!DB.books[c.id]) return;
      const cj = JSON.stringify(c), ch = hashStr(cj);
      if (cur(c.id, '_co') !== ch) { const viewers = (c.viewers || []).map((x) => String(x).toLowerCase()); w(c.id, '_co', ch, { j: cj, viewers, editor: EDITOR_EMAIL, at: new Date().toISOString() }, 'companies/' + c.id); }
      const parts = cloudParts(c);
      Object.keys(parts).forEach((k) => { const h = hashStr(parts[k]); if (cur(c.id, k) !== h) w(c.id, k, h, parts[k], 'companies/' + c.id + '/docs/' + k); });
      Object.keys(this.hash[c.id] || {}).forEach((k) => { if (k !== '_co' && !(k in parts)) w(c.id, k, null, null, 'companies/' + c.id + '/docs/' + k); });
    });
    Object.keys(this.hash).filter((cid) => !ids.has(cid) && !this.pendingCo[cid] && !this.deleting[cid]).forEach((cid) => {
      this.deleting[cid] = true; const keys = new Set(Object.keys(this.hash[cid]).filter((k) => k !== '_co').concat(Object.keys(this.remote[cid] || {})));
      this.inflight++; renderStatus();
      Promise.all([...keys].map((k) => this.FB.del('companies/' + cid + '/docs/' + k))).then(() => this.FB.del('companies/' + cid))
        .then(() => { delete this.hash[cid]; delete this.base[cid]; delete this.remote[cid]; this.persist(); this.lastOk = new Date(); })
        .catch((e) => ERRORS.push({ t: new Date().toISOString(), m: 'delete company: ' + (e && (e.code || e.message)) }))
        .finally(() => { delete this.deleting[cid]; this.inflight--; renderStatus(); });
    });
  },
  async signIn() { this.err = ''; try { await this.FB.signIn(); } catch (e) { this.err = e && e.code === 'auth/popup-closed-by-user' ? '' : 'تعذّر تسجيل الدخول' + (e && e.code ? ' (' + e.code + ')' : ''); render(); } },
  async signOut() {
    const go2 = async () => { this.stopListeners(); await this.wipeLocal(); try { await this.FB.signOut(); } catch (e) { logErr(e, 'part12:219'); } location.hash = '#/'; };
    if (this.inflight > 0) confirmBox('توجد تعديلات لم تُرفع للسحابة بعد (لا يوجد إنترنت). إذا خرجت الآن ستضيع من هذا الجهاز. هل تريد الخروج؟', 'خروج', go2, true);
    else confirmBox('تسجيل الخروج من هذا الجهاز؟ ستُمسح النسخة المحفوظة على الجهاز، وتبقى بياناتك كاملة في السحابة.', 'خروج', go2);
  },
  async wipeLocal() {
    DB = { v: 1, companies: [], books: {} }; this.hash = {}; this.base = {}; this.sent = {}; this.remote = {}; this.pendingCo = {};
    const keys = Store.ok ? await new Promise((res) => { const t = Store.idb.transaction('kv').objectStore('kv').getAllKeys(); t.onsuccess = () => res(t.result); t.onerror = () => res([]); }) : [];
    for (const k of keys) await new Promise((r) => { const t = Store.idb.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = r; t.onerror = r; });
  },
  // ---------- daily backup in the cloud (editor), last 14 days
  async dailyBackup(force) {
    if (this.role !== 'editor' || !this.FB || this.state !== 'ready') return;
    const d = today();
    try {
      if (!force && await this.FB.get('backups/' + d)) return;
      const json = JSON.stringify(DB); let payload = json, z = false;
      if (window.CompressionStream) { const buf = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); payload = btoa(s); z = true; }
      const parts = []; for (let i = 0; i < payload.length; i += 700000) parts.push(payload.slice(i, i + 700000));
      if (!z) { /* plain JSON may hold Arabic (2 bytes/char): smaller pieces */ parts.length = 0; for (let i = 0; i < payload.length; i += 300000) parts.push(payload.slice(i, i + 300000)); }
      for (let i = 0; i < parts.length; i++) await this.FB.set('backups/' + d + '/chunks/' + i, { b: parts[i] });
      await this.FB.set('backups/' + d, { n: parts.length, z, size: json.length, at: new Date().toISOString(), companies: DB.companies.map((c) => c.name) });
      const all = (await this.FB.list('backups')).map((x) => x.id).sort();
      while (all.length > 14) { const old = all.shift(); const meta = await this.FB.get('backups/' + old); for (let i = 0; i < ((meta && meta.n) || 0); i++) await this.FB.del('backups/' + old + '/chunks/' + i); await this.FB.del('backups/' + old); }
      this.lastBackup = d; renderStatus();
    } catch (e) { ERRORS.push({ t: new Date().toISOString(), m: 'backup: ' + (e.code || e.message) }); }
  },
  async listBackups() { return (await this.FB.list('backups')).map((x) => Object.assign({ id: x.id }, x.data)).sort((a, b) => (a.id < b.id ? 1 : -1)); },
  async readBackup(id) {
    const meta = await this.FB.get('backups/' + id); if (!meta) throw new Error('النسخة غير موجودة');
    let s = ''; for (let i = 0; i < meta.n; i++) { const c = await this.FB.get('backups/' + id + '/chunks/' + i); s += c ? c.b : ''; }
    if (!meta.z) return JSON.parse(s);
    const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
};

// ---------- hook into the app
save = hook('save', save, function (next) { next(); Cloud.schedule(); });
addEntry = hook('addEntry', addEntry, function (next, cid, e) { if (Cloud.ro) throw new Error('حسابك للمشاهدة فقط'); return next(cid, e); });
guarded = hook('guarded', guarded, function (next) { if (Cloud.ro) { toast('حسابك للمشاهدة فقط'); return; } return next.apply(this, [].slice.call(arguments, 1)); });
askDelete = hook('askDelete', askDelete, function (next) { if (Cloud.ro) return toast('حسابك للمشاهدة فقط'); return next.apply(this, [].slice.call(arguments, 1)); });
editEntry = hook('editEntry', editEntry, function (next) { if (Cloud.ro) return toast('حسابك للمشاهدة فقط'); return next.apply(this, [].slice.call(arguments, 1)); });
window.addEventListener('hashchange', () => { if (Cloud.deferRender) Cloud.deferRender = false; });
window.addEventListener('online', () => { renderStatus(); if (Cloud.state === 'offline') location.reload(); else Cloud.schedule(); });
window.addEventListener('offline', () => renderStatus());

function cloudStatusHtml() {
  if (!Cloud.on) return '<span>نسخة محلية — بدون مزامنة</span>';
  let h = '';
  if (Cloud.state === 'syncing') h = '<span>⟳ جارٍ التحميل من السحابة…</span>';
  else if (Cloud.state === 'offline' || !navigator.onLine) h = '<span class="w">⚠ لا يوجد إنترنت — التعديلات محفوظة على الجهاز وتُرفع تلقائيًا</span>';
  else if (Cloud.err) h = '<span class="w">⚠ ' + esc(Cloud.err) + '</span>';
  else if (Cloud.inflight > 0) h = '<span>⟳ جارٍ الرفع للسحابة…</span>';
  else h = '<span class="ok">✓ متزامن مع السحابة' + (Cloud.lastOk ? ' · ' + Cloud.lastOk.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '') + '</span>';
  if (Cloud.deferRender) h += '<a href="javascript:void 0" onclick="Cloud.deferRender=false;render()" style="color:#F2C46D">وصلت تحديثات جديدة — اعرضها ›</a>';
  if (Cloud.user) h += '<span>' + (Cloud.ro ? '👁 مشاهدة فقط · ' : '') + esc(Cloud.user.email) + ' · <a href="javascript:void 0" onclick="Cloud.signOut()" style="color:inherit;text-decoration:underline">خروج</a></span>';
  return h;
}
function vLogin() {
  return '<div style="min-height:100vh;display:grid;place-items:center;padding:20px"><div class="card grid" style="gap:18px;max-width:400px;width:100%;text-align:center;padding:32px 26px">' +
    '<div class="logo" style="width:60px;height:60px;font-size:26px;background:#14161B;margin:0 auto">ح</div><div><h1 style="font-size:26px">نظام الحسابات</h1><p class="sub" style="margin:8px 0 0;line-height:1.8">سجّل الدخول بحساب جوجل. لن ترى إلا الشركات المسموح لك بها.</p></div>' +
    (Cloud.state === 'loading' ? '<div class="sub">جارٍ التحميل…</div>' : '<button class="btn p" id="gIn" style="justify-content:center;height:50px;font-size:16px"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>الدخول بحساب جوجل</button>') +
    (Cloud.err ? '<div class="note r">' + esc(Cloud.err) + '</div>' : '') + '</div></div>';
}
render = hook('render', render, function (next) {
  document.body.classList.toggle('ro', Cloud.ro);
  if (Cloud.on && (Cloud.state === 'loading' || Cloud.state === 'login')) {
    $('#root').innerHTML = vLogin(); const g = $('#gIn'); if (g) g.onclick = () => { g.disabled = true; Cloud.signIn(); }; return;
  }
  if (Cloud.ro) { const r = route(); if (r.cid && RO_PAGES.includes(r.page)) { location.replace('#/c/' + r.cid + '/dash'); return; } if (r.page === 'data' || r.page === 'new') { location.replace('#/'); return; } }
  next();
  if (Cloud.on && route().page === 'home') {
    const w = $('.homewrap');
    if (w && Cloud.state === 'syncing' && !DB.companies.length) w.insertAdjacentHTML('beforeend', '<div class="card"><div class="empty">جارٍ تحميل الشركات من السحابة…</div></div>');
    if (w && Cloud.ro && Cloud.ready && !DB.companies.length) w.insertAdjacentHTML('beforeend', '<div class="note w">لم تُمنح صلاحية مشاهدة أي شركة بعد. اطلب من المحاسب إضافة إيميلك <b dir="ltr">' + esc(Cloud.user.email) + '</b>، ثم أعد فتح الصفحة.</div>');
    const hh = $('.homehead'); if (hh && Cloud.user) hh.insertAdjacentHTML('beforeend', '<div class="row" style="gap:8px"><span class="sub hide-m" dir="ltr">' + esc(Cloud.user.email) + '</span><button class="btn sm" onclick="Cloud.signOut()">خروج</button></div>');
    if (Cloud.ro) { const h1 = $('.homewrap h1'); if (h1) h1.textContent = 'مرحبًا' + (Cloud.user.name ? ' يا ' + Cloud.user.name.split(' ')[0] : ''); }
  }
  if (Cloud.on && route().page === 'data') cloudDataSection();
  if (Cloud.on && route().page === 'settings' && !Cloud.ro) viewersSection(route().cid);
});

// ---------- settings: who can view this company
function viewersSection(cid) {
  const c = company(cid); if (!c) return; const host = $('main.main'); if (!host) return;
  const list = c.viewers || [];
  host.insertAdjacentHTML('beforeend', '<div class="card grid" style="gap:12px;margin-top:16px" id="vwCard"><h2>من يشاهد هذه الشركة</h2><div class="sub" style="line-height:1.8">أضف إيميل جوجل لصاحب الشركة أو الإداريين. يدخلون من نفس الرابط ويرون التقارير والأرقام فقط — لا يستطيعون الإضافة أو التعديل أو الحذف. أنت وحدك (<span dir="ltr">' + EDITOR_EMAIL + '</span>) من يعدّل.</div>' +
    (list.length ? '<div class="grid" style="gap:6px">' + list.map((e) => '<div class="row" style="justify-content:space-between;border:1px solid var(--line);border-radius:10px;padding:8px 12px"><span dir="ltr">' + esc(e) + '</span><button class="btn sm r" data-vwdel="' + esc(e) + '">إزالة</button></div>').join('') + '</div>' : '<div class="sub">لا يوجد مشاهدون بعد.</div>') +
    '<div class="row" style="gap:8px"><input class="in sp" id="vwIn" dir="ltr" placeholder="name@gmail.com" style="max-width:320px"><button class="btn p" id="vwAdd">إضافة</button></div></div>');
  $('#vwAdd').onclick = () => {
    const v = $('#vwIn').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return toast('اكتب إيميلًا صحيحًا');
    if (v === EDITOR_EMAIL) return toast('هذا إيميلك أنت (المحاسب)');
    c.viewers = Array.from(new Set((c.viewers || []).concat([v]))); save(); toast('تمت الإضافة ✓'); render();
  };
  $$('[data-vwdel]').forEach((x) => x.onclick = () => confirmBox('إزالة صلاحية المشاهدة عن ' + esc(x.dataset.vwdel) + '؟', 'إزالة', () => { c.viewers = (c.viewers || []).filter((y) => y !== x.dataset.vwdel); save(); render(); }, true));
}
// ---------- data page: cloud backups
async function cloudDataSection() {
  const w = $('#root .homewrap') || $('#root'); if (!w || Cloud.ro || Cloud.state !== 'ready') return;
  w.insertAdjacentHTML('beforeend', '<div class="card grid" style="gap:10px" id="cbCard"><h2>النسخ الاحتياطية على السحابة</h2><div class="sub" style="line-height:1.8">تُحفظ نسخة كاملة تلقائيًا مرة كل يوم عند فتح البرنامج، وتبقى آخر 14 نسخة.</div><div id="cbList" class="sub">جارٍ التحميل…</div><button class="btn" id="cbNow" style="align-self:flex-start">حفظ نسخة الآن</button></div>');
  $('#cbNow').onclick = async () => { $('#cbNow').disabled = true; await Cloud.dailyBackup(true); toast('تم حفظ النسخة ✓'); render(); };
  try {
    const L = await Cloud.listBackups(); const el = $('#cbList'); if (!el) return;
    el.innerHTML = L.length ? L.map((b) => '<div class="it"><span>نسخة يوم <span class="num">' + esc(b.id) + '</span> · ' + esc((b.companies || []).join('، ')) + '</span><button class="btn sm" data-cb="' + esc(b.id) + '">استعادة</button></div>').join('') : 'لا توجد نسخ بعد.';
    $$('[data-cb]').forEach((x) => x.onclick = () => confirmBox('استعادة بيانات يوم ' + esc(x.dataset.cb) + '؟ ستحل محل البيانات الحالية في السحابة وعلى كل الأجهزة. (تُحفظ نسخة من الحالية على هذا الجهاز أولًا)', 'استعادة', async () => {
      try { const d = await Cloud.readBackup(x.dataset.cb); await Store.set('before-restore', JSON.stringify(DB)); DB = d; save(); toast('تمت الاستعادة'); go('#/'); render(); } catch (e) { toast('تعذّرت الاستعادة: ' + e.message); }
    }));
  } catch (e) { const el = $('#cbList'); if (el) el.textContent = 'تعذّر تحميل القائمة'; }
}
// offline app shell (published site only)
if (CLOUD_MODE && 'serviceWorker' in navigator && location.protocol === 'https:') { window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { }); }); }

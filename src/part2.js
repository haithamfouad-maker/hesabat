'use strict';
const APP_VERSION = '4.11.0';
// ---------- helpers
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
const r2 = (n) => Math.round((+n + Number.EPSILON) * 100) / 100;
const SHOWDEC = () => { try { return localStorage.getItem('hesabat-dec') !== '0'; } catch (e) { return true; } };
const f0 = (n) => SHOWDEC() ? (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(+n || 0).toLocaleString('en-US');
const fk = (n) => Math.round(+n || 0).toLocaleString('en-US'); // whole numbers (chart axes)
const f2 = (n) => (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pad = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const ym = (d) => d.slice(0, 7);
const ymLabel = (k) => MONTHS[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4);
const ymShort = (k) => MONTHS[+k.slice(5, 7) - 1];
const addMonths = (k, n) => { let y = +k.slice(0, 4), m = +k.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + pad(m + 1); };
const monthRange = (from, to) => { const out = []; let k = from; let g = 0; while (k <= to && g++ < 240) { out.push(k); k = addMonths(k, 1); } return out; };
const num = (v) => { const x = parseFloat(String(v ?? '').replace(/,/g, '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))); return isFinite(x) ? x : 0; };

const ERRORS = [];
// ---------- extension hooks
// A later part extends an earlier function by adding a layer here (newest layer runs outermost, the same order
// the old copy-and-wrap style had). Screen layers (views, after-render binders, render) are isolated: if one
// layer throws, it is logged and the layer below still produces the screen, so one bad add-on can't blank a page.
const HOOKS = {};
const UI_HOOK = /^(render$|v[A-Z]|AFTER\.|entriesTable$|bindEntryTable$|showEntry$|entryDesc$|svModal$|cloudDataSection$|showImport$)/;
function hook(name, current, layer) {
  let H = HOOKS[name];
  if (!H || H.fn !== current) H = HOOKS[name] = { base: current, layers: [], fn: current };
  H.layers.push(layer);
  const ui = UI_HOOK.test(name); let fn = H.base;
  H.layers.forEach((L, k) => {
    const next = fn;
    fn = ui ? function (...a) {
      let called = false, out;
      const nx = function (...b) { called = true; out = next.apply(this, b); return out; };
      try { return L.call(this, nx, ...a); } catch (e) { logErr(e, name + ' layer ' + (k + 1)); return called ? out : next.apply(this, a); }
    } : function (...a) { return L.call(this, next, ...a); };
  });
  H.fn = fn; return fn;
}
const hookBase = (name) => (HOOKS[name] || {}).base;
// silent failures are recorded (deduplicated, last 200) so problems can be traced from the data page
function logErr(e, where) { try { const m = (where ? where + ': ' : '') + String(e && (e.message || e.code) || e); const last = ERRORS[ERRORS.length - 1]; if (last && last.m === m) { last.n = (last.n || 1) + 1; return; } ERRORS.push({ t: new Date().toISOString(), m }); if (ERRORS.length > 200) ERRORS.splice(0, ERRORS.length - 200); } catch (x) { } }
window.addEventListener('error', (e) => { ERRORS.push({ t: new Date().toISOString(), m: String(e.message), s: (e.filename || '') + ':' + (e.lineno || '') }); });
window.addEventListener('unhandledrejection', (e) => { ERRORS.push({ t: new Date().toISOString(), m: String(e.reason && e.reason.message || e.reason) }); });

const ICON = {
  up: '<path d="M12 20V8M6 14l6-6 6 6M4 4h16"/>',
  dash: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  rev: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  exp: '<path d="M3 7l6 6 4-4 8 8"/><path d="M15 17h6v-6"/>',
  swap: '<path d="M7 7h13l-4-4M17 17H4l4 4"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  book: '<path d="M4 4h12a4 4 0 014 4v12H8a4 4 0 01-4-4V4z"/><path d="M8 8h8M8 12h6"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  trend: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-6"/>',
  scale: '<path d="M12 3v18M5 7h14M5 7l-3 7a3.5 3.5 0 006 0L5 7zM19 7l-3 7a3.5 3.5 0 006 0l-3-7z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  coll: '<path d="M9 6l6 6-6 6"/><path d="M4 4v16"/>',
  expd: '<path d="M15 6l-6 6 6 6"/><path d="M20 4v16"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.5-4.5"/>',
  dl: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>',
  print: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2"/><rect x="6" y="14" width="12" height="7"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M16 4.5a3.5 3.5 0 010 7M22 20c0-3-2-5.2-5-5.8"/>',
  move: '<path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>'
};
const ic = (k, s = 18) => '<svg aria-hidden="true" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICON[k] || '') + '</svg>';

// ---------- storage
const Store = {
  idb: null, ok: false, fh: null, fileOk: false, lastSave: null, saving: false, timer: null, err: null,
  open() {
    return new Promise((res) => {
      try {
        const r = indexedDB.open('hesabat-db', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => { this.idb = r.result; this.ok = true; res(); };
        r.onerror = () => { this.err = String(r.error); res(); };
      } catch (e) { this.err = String(e); res(); }
    });
  },
  get(k) {
    if (!this.ok) return Promise.resolve(undefined);
    return new Promise((res) => { try { const t = this.idb.transaction('kv').objectStore('kv').get(k); t.onsuccess = () => res(t.result); t.onerror = () => res(undefined); } catch (e) { res(undefined); } });
  },
  set(k, v) {
    if (!this.ok) return Promise.resolve(false);
    return new Promise((res) => { try { const t = this.idb.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = () => res(false); } catch (e) { res(false); } });
  },
  schedule() { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 250); },
  async flush() {
    this.timer = null;
    this.saving = true;
    const json = JSON.stringify(DB);
    const okI = await this.set('db', json);
    let okF = true;
    if (this.fh && this.fileOk) {
      try { const w = await this.fh.createWritable(); await w.write(json); await w.close(); } catch (e) { okF = false; this.fileOk = false; ERRORS.push({ t: new Date().toISOString(), m: 'file save: ' + e.message }); }
    }
    // daily snapshot
    const d = today();
    const snapKey = 'snap-' + d;
    const has = await this.get(snapKey);
    if (!has) { await this.set(snapKey, json); await this.prune(); }
    this.saving = false; this.lastSave = new Date(); this.err = okI ? null : 'تعذر الحفظ في المتصفح';
    if (!okF) this.err = 'توقف الحفظ في الملف — افتح صفحة البيانات';
    renderStatus();
  },
  async prune() {
    if (!this.ok) return;
    const keys = await new Promise((res) => { const t = this.idb.transaction('kv').objectStore('kv').getAllKeys(); t.onsuccess = () => res(t.result); t.onerror = () => res([]); });
    const snaps = keys.filter((k) => String(k).startsWith('snap-')).sort();
    while (snaps.length > 14) { const k = snaps.shift(); await new Promise((r) => { const t = this.idb.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = r; t.onerror = r; }); }
  },
  async snapshots() {
    if (!this.ok) return [];
    const keys = await new Promise((res) => { const t = this.idb.transaction('kv').objectStore('kv').getAllKeys(); t.onsuccess = () => res(t.result); t.onerror = () => res([]); });
    return keys.filter((k) => String(k).startsWith('snap-') || k === 'before-restore').sort().reverse();
  }
};
let DB = { v: 1, companies: [], books: {} };
function save() { Store.schedule(); }
// a save is delayed 250 ms; when the tab is hidden or closed, write it now
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && Store.timer) { clearTimeout(Store.timer); Store.timer = null; Store.flush(); } });

// ---------- model helpers
const TYPES = { asset: 'أصول', liability: 'خصوم', equity: 'حقوق ملكية', revenue: 'إيرادات', expense: 'مصروفات' };
const CATS = { COGS: 'مشتريات خامات (تكلفة مبيعات مبدئية)', OP: 'تشغيل', GEN: 'عمومية' };
const COUNTRIES = {
  EG: { n: 'مصر', cur: 'جنيه مصري', code: 'EGP', sym: 'ج.م', vat: 14 },
  SA: { n: 'السعودية', cur: 'ريال سعودي', code: 'SAR', sym: 'ر.س', vat: 15 },
  AE: { n: 'الإمارات', cur: 'درهم إماراتي', code: 'AED', sym: 'د.إ', vat: 5 },
  GB: { n: 'بريطانيا', cur: 'جنيه إسترليني', code: 'GBP', sym: '£', vat: 20 },
  OT: { n: 'دولة أخرى', cur: 'عملة أخرى', code: 'XXX', sym: '', vat: 0 }
};
const COLORS = ['#0E6B63', '#6B3FA0', '#B7791F', '#2F5D9E', '#A1361F', '#3F6B2A', '#7A4E9E', '#14161B'];
const book = (cid) => DB.books[cid];
const company = (cid) => DB.companies.find((c) => c.id === cid);
const acc = (b, id) => b.accounts.find((a) => a.id === id);
const branchName = (b, id) => { if (!id) return '—'; const x = b.branches.find((y) => y.id === id); return x ? x.name : '؟'; };
const wallets = (b) => b.accounts.filter((a) => a.wallet && !a.archived && !a.group).sort((x, y) => x.code.localeCompare(y.code));
const expAccs = (b) => b.accounts.filter((a) => a.type === 'expense' && !a.archived && !a.group);
const leafAccs = (b) => b.accounts.filter((a) => !a.group && !a.archived);
const sysAcc = (b, key) => b.accounts.find((a) => a.sys === key);
const sellBranches = (b) => b.branches.filter((x) => x.sells && !x.archived);
const allBranches = (b) => b.branches.filter((x) => !x.archived);

function mkAcc(code, name, type, extra) { return Object.assign({ id: uid(), code: String(code), name, type }, extra || {}); }

function baseAccounts(tpl) {
  const A = [];
  const L = (k, name, type, extra) => { const x = mkAcc('0', name, type, Object.assign({ _k: k }, extra || {})); A.push(x); return x; };
  L('cash', 'البنك', 'asset', { wallet: true });
  L('cash', 'الخزينة الرئيسية', 'asset', { wallet: true });
  L('inv', 'المخزون', 'asset', { sys: 'inventory' });
  L('prepaid', 'مصروفات مقدمة', 'asset', { sys: 'prepaid' });
  L('otherDr', 'ضريبة القيمة المضافة — مدخلات', 'asset', { sys: 'vatIn' });
  L('fixed', 'معدات وأصول ثابتة', 'asset');
  L('creditors', 'الموردين', 'liability', { wallet: true });
  L('accrued', 'مصروفات مستحقة', 'liability', { sys: 'accrued' });
  L('taxes', 'ضريبة القيمة المضافة — مخرجات', 'liability', { sys: 'vatOut' });
  L('capital', 'رأس المال', 'equity');
  L('owner', 'جاري المالك', 'equity', { sys: 'owner' });
  L('retained', 'الأرباح المرحّلة', 'equity');
  L('opening', 'أرصدة افتتاحية', 'equity', { sys: 'opening' });
  L('sales', 'المبيعات', 'revenue', { sys: 'sales' });
  L('otherRev', 'إيرادات أخرى', 'revenue');
  const E = (k, name, extra) => L(k, name, 'expense', extra);
  if (tpl === 'food' || tpl === 'kumpir') { E('cogs', 'بقالة ومواد خام', { tags: true }); E('cogs', 'مشروبات'); E('cogs', 'مياه شرب'); }
  else if (tpl === 'trade') { E('cogs', 'تكلفة البضاعة المباعة', { tags: true }); E('cogs', 'شحن ومصاريف مشتريات'); }
  else E('cogs', 'تكلفة الخدمة');
  E('payroll', 'مرتبات وأجور');
  if (tpl === 'kumpir') E('payroll', 'أجور غير منتظمة');
  E('util', 'إيجار'); E('util', 'كهرباء'); E('util', 'مياه'); E('util', 'غاز'); E('util', 'إنترنت واتصالات');
  E('fees', 'عمولات منصات وقنوات البيع', { sys: 'commission' }); E('fees', 'رسوم بنكية');
  E('opOther', 'صيانة'); E('opOther', 'أدوات نظافة'); E('opOther', 'تسويق'); E('opOther', 'بنزين ومواصلات'); E('opOther', 'تغليف'); E('opOther', 'مصروفات حكومية');
  if (tpl === 'food' || tpl === 'kumpir') { E('opOther', 'أدوات مطبخ'); E('opOther', 'وجبات العاملين'); E('opOther', 'ثلج'); }
  if (tpl === 'kumpir') { E('opOther', 'مواقف سيارات'); E('opOther', 'إيجار غرفة'); E('opOther', 'تجارب منتجات'); }
  E('gen', 'أدوات مكتبية'); E('gen', 'عجز وزيادة الخزينة', { sys: 'cashdiff' }); E('gen', 'مصروفات أخرى');
  return A;
}

function newBook(c, opts) {
  const tpl = opts.tpl;
  const b = { branches: [], accounts: baseAccounts(tpl), tags: [], channels: [], entries: [], seq: 0, adjust: [], settings: {} };
  const names = (opts.branches || []).map((s) => s.trim()).filter(Boolean);
  if (!names.length) names.push('الفرع الرئيسي');
  names.forEach((n) => b.branches.push({ id: uid(), name: n, sells: true }));
  if (opts.main) b.branches.push({ id: uid(), name: 'الرئيسي', sells: false });
  const W = (k, name, type) => { const a = mkAcc('0', name, type, { wallet: true, _k: k }); b.accounts.push(a); return a; };
  const bank = b.accounts.find((a) => a.name === 'البنك'), tr = b.accounts.find((a) => a.name === 'الخزينة الرئيسية');
  if (tpl === 'kumpir') {
    bank.name = 'بنك الفرنسي';
    b.accounts = b.accounts.filter((a) => a !== tr);
    W('cash', 'كارت مدى', 'asset');
    const hs = W('apps', 'هنقرستيشن', 'asset'); const kt = W('apps', 'كيتا', 'asset');
    b.branches.filter((x) => x.sells).forEach((x) => { const a = W('brCash', 'خزينة ' + x.name, 'asset'); x.cash = a.id; });
    W('custody', 'عهدة أيمن', 'asset');
    b.branches.filter((x) => x.sells).forEach((x) => W('custody', 'عهدة ' + x.name, 'asset'));
    const wl = W('custody', 'عهدة وليد', 'asset'); wl.archived = true;
    W('cards', 'فيزا المشتريات', 'liability');
    W('otherCr', 'بكري (دائن)', 'liability');
    b.tags = ['زبدة', 'شيدر', 'موزاريلا', 'ذرة', 'فاصوليا', 'زيتون', 'مخلل', 'هالوبينو', 'مايونيز', 'كاتشب', 'رانش', 'سجق', 'استربس', 'شيتوس', 'بطاطس', 'شيبسي', 'زيت', 'بهارات', 'ملح', 'نكهات', 'فلفل'];
    b.channels = [
      { id: uid(), name: 'كيتا', rate: 37.5, acc: kt.id },
      { id: uid(), name: 'البنك / الشبكة', rate: 0.8, acc: bank.id },
      { id: uid(), name: 'هنقرستيشن', rate: 25.5, acc: hs.id },
      { id: uid(), name: 'كاش', rate: 0, acc: '@cash' }
    ];
  } else {
    b.branches.forEach((x) => { if (x.sells) x.cash = tr.id; });
    b.channels = [{ id: uid(), name: 'كاش', rate: 0, acc: '@cash' }, { id: uid(), name: 'بنك / فيزا', rate: 0, acc: bank.id }];
  }
  migrateTree(b); ensureSys2(b);
  return b;
}

// ---------- journal
function entryBalanced(e) { let d = 0, c = 0; e.lines.forEach((l) => { d += +l.dr || 0; c += +l.cr || 0; }); return Math.abs(d - c) < 0.005; }
function addEntry(cid, e) {
  const b = book(cid);
  e.lines = e.lines.filter((l) => (+l.dr || 0) !== 0 || (+l.cr || 0) !== 0).map((l) => ({ a: l.a, b: l.b || null, dr: r2(l.dr || 0), cr: r2(l.cr || 0), tag: l.tag || undefined, n: l.n || undefined, sec: l.sec || undefined, emp: l.emp || undefined, ch: l.ch || undefined, inst: l.inst || undefined }));
  // fix rounding drift (max 0.05) on the last credit line
  let d = 0, c = 0; e.lines.forEach((l) => { d += l.dr; c += l.cr; });
  const diff = r2(d - c);
  // a rounding gap (commission %, branch split) up to 0.05 goes on the last credit line; it is kept on the entry (rfix) so it shows
  delete e.rfix;
  if (diff !== 0 && Math.abs(diff) <= 0.05) { const L = e.lines.slice().reverse().find((l) => l.cr > 0) || e.lines[e.lines.length - 1]; if (L.cr > 0) L.cr = r2(L.cr + diff); else L.dr = r2(L.dr - diff); e.rfix = diff; }
  if (!e.lines.length) throw new Error('القيد فارغ');
  if (!entryBalanced(e)) throw new Error('القيد غير متوازن');
  for (const l of e.lines) { const A = acc(b, l.a); if (!A) throw new Error('حساب غير موجود'); if (A.group) throw new Error('"' + A.name + '" حساب رئيسي — اختر حسابًا تفصيليًا تحته'); }
  if (e.id) {
    const i = b.entries.findIndex((x) => x.id === e.id);
    if (i >= 0) {
      const p = b.entries[i]; e.no = p.no; e.ts = p.ts; e.edited = new Date().toISOString();
      // edit history: the version being replaced (last 10), so a change to a closed month can always be traced
      const was = { at: p.edited || p.ts, date: p.date, memo: p.memo || '', lines: p.lines };
      const same = was.date === e.date && was.memo === (e.memo || '') && JSON.stringify(was.lines) === JSON.stringify(e.lines);
      e.hist = same ? p.hist : (p.hist || []).concat([was]).slice(-10); if (!e.hist) delete e.hist;
      b.entries[i] = e; save(); return e;
    }
  }
  e.id = uid(); e.no = ++b.seq; e.ts = new Date().toISOString();
  b.entries.push(e); save(); return e;
}

// split amount by weights into rounded parts summing exactly
function splitAmount(total, weights) {
  const s = weights.reduce((a, w) => a + w, 0);
  if (!s) return weights.map(() => 0);
  const parts = weights.map((w) => r2(total * w / s));
  const diff = r2(total - parts.reduce((a, p) => a + p, 0));
  if (diff) { let k = weights.length - 1; while (k > 0 && !weights[k]) k--; parts[k] = r2(parts[k] + diff); }
  return parts;
}

// ---------- queries
function iterLines(b, f) { const out = []; for (const e of b.entries) { if (f.from && e.date < f.from) continue; if (f.to && e.date > f.to) continue; for (const l of e.lines) out.push({ e, l }); } return out; }
function accBalance(b, accId, upto) {
  const a = acc(b, accId); let d = 0, c = 0;
  for (const e of b.entries) { if (upto && e.date > upto) continue; for (const l of e.lines) if (l.a === accId) { d += l.dr; c += l.cr; } }
  return (a.type === 'asset' || a.type === 'expense') ? r2(d - c) : r2(c - d);
}
function walletSigned(b, a) { const v = accBalance(b, a.id); return a.type === 'liability' ? -v : v; }
// revenue (net, without VAT) & expenses per month per branch
function pnlByMonth(b, from, to) {
  const res = {}; // res[ym][branchId|'_'] = {rev,exp,cogs}
  for (const { e, l } of iterLines(b, { from, to })) {
    const a = acc(b, l.a); if (!a) continue;
    if (a.type !== 'revenue' && a.type !== 'expense') continue;
    const k = ym(e.date), br = l.b || '_';
    res[k] = res[k] || {}; const o = res[k][br] = res[k][br] || { rev: 0, exp: 0, cogs: 0 };
    if (a.type === 'revenue') o.rev += l.cr - l.dr; else { o.exp += l.dr - l.cr; if (a.cat === 'COGS') o.cogs += l.dr - l.cr; }
  }
  return res;
}
function sumPnl(res, months, brFilter) {
  let rev = 0, exp = 0;
  months.forEach((m) => { const o = res[m] || {}; Object.keys(o).forEach((br) => { if (brFilter && br !== brFilter) return; rev += o[br].rev; exp += o[br].exp; }); });
  return { rev: r2(rev), exp: r2(exp) };
}
function firstMonth(b) { let m = null; b.entries.forEach((e) => { const k = ym(e.date); if (!m || k < m) m = k; }); return m || ym(today()); }

// ---------- chart-of-accounts tree (4 levels, auto codes)
// L1 = 1 digit, L2 = +1 digit, L3 = +2 digits, L4 (posting accounts) = +2 digits
const TREE = [
  ['1', 'الأصول', 'asset', [
    ['11', 'الأصول المتداولة', [['cash', '1101', 'النقدية والبنوك'], ['brCash', '1102', 'خزائن الفروع'], ['custody', '1103', 'العُهد'], ['apps', '1104', 'مدينون — منصات التوصيل'], ['receivables', '1105', 'مدينون آخرون'], ['inv', '1106', 'المخزون'], ['prepaid', '1107', 'مصروفات مقدمة'], ['otherDr', '1108', 'أرصدة مدينة أخرى']]],
    ['12', 'الأصول الثابتة', [['fixed', '1201', 'الأصول الثابتة']]]]],
  ['2', 'الخصوم', 'liability', [
    ['21', 'الخصوم المتداولة', [['creditors', '2101', 'الموردين'], ['cards', '2102', 'بطاقات الائتمان'], ['otherCr', '2103', 'دائنون آخرون'], ['accrued', '2104', 'مصروفات مستحقة'], ['taxes', '2105', 'ضرائب مستحقة'], ['unearned', '2106', 'إيرادات مقدمة']]],
    ['22', 'الخصوم طويلة الأجل', [['loans', '2201', 'القروض']]]]],
  ['3', 'حقوق الملكية', 'equity', [
    ['31', 'رأس المال والشركاء', [['capital', '3101', 'رأس المال'], ['owner', '3102', 'جاري المالك / الشركاء']]],
    ['32', 'الأرباح', [['retained', '3201', 'الأرباح المرحّلة']]],
    ['33', 'أرصدة افتتاحية', [['opening', '3301', 'أرصدة افتتاحية']]]]],
  ['4', 'الإيرادات', 'revenue', [
    ['41', 'إيرادات النشاط', [['sales', '4101', 'المبيعات']]],
    ['42', 'إيرادات أخرى', [['otherRev', '4201', 'إيرادات أخرى'], ['accruedRev', '4202', 'إيرادات مستحقة']]]]],
  ['5', 'المصروفات', 'expense', [
    ['51', 'تكلفة المبيعات (مشتريات خامات)', [['cogs', '5101', 'مشتريات خامات']], 'COGS'],
    ['52', 'مصروفات التشغيل', [['payroll', '5201', 'الأجور والمرتبات'], ['util', '5202', 'الإيجار والمرافق'], ['fees', '5203', 'العمولات والرسوم'], ['opOther', '5204', 'مصروفات تشغيل أخرى']], 'OP'],
    ['53', 'مصروفات عمومية وإدارية', [['gen', '5301', 'مصروفات عمومية']], 'GEN']]]
];
function placeKey(a) {
  if (a._k) return a._k;
  const n = a.name;
  if (a.type === 'asset') { if (a.sys === 'inventory') return 'inv'; if (/مقدمة/.test(n)) return 'prepaid'; if (a.sys === 'vatIn') return 'otherDr'; if (/أصول ثابتة|معدات/.test(n)) return 'fixed'; if (a.wallet) { if (/عهدة/.test(n)) return 'custody'; if (/خزنة|خزينة/.test(n) && !/الرئيسية/.test(n)) return 'brCash'; if (/هنقرستيشن|كيتا|تطبيق|طلبات|جاهز/.test(n)) return 'apps'; return 'cash'; } return 'otherDr'; }
  if (a.type === 'liability') { if (a.sys === 'vatOut') return 'taxes'; if (/مستحقة/.test(n)) return 'accrued'; if (/كارت|ائتمان|فيزا/.test(n)) return 'cards'; if (/بكري/.test(n)) return 'otherCr'; return 'creditors'; }
  if (a.type === 'equity') { if (a.sys === 'opening') return 'opening'; if (/رأس المال/.test(n)) return 'capital'; if (/مرحّلة|مرحلة/.test(n)) return 'retained'; return 'owner'; }
  if (a.type === 'revenue') return a.sys === 'sales' ? 'sales' : 'otherRev';
  if (a.cat === 'COGS') return 'cogs'; if (a.cat === 'GEN') return 'gen';
  if (/مرتب|أجور|أجر/.test(n)) return 'payroll'; if (/إيجار|كهرباء|^مياه$|غاز|إنترنت|اتصالات/.test(n)) return 'util'; if (/عمولات|رسوم بنكية/.test(n)) return 'fees'; return 'opOther';
}
function migrateTree(b) {
  if (b.treeV === 1) return;
  const G = {}; const groups = [];
  TREE.forEach(([c1, n1, type, l2s]) => {
    const g1 = { id: uid(), code: c1, name: n1, type, level: 1, group: true, parent: null }; groups.push(g1);
    l2s.forEach(([c2, n2, l3s, cat]) => {
      const g2 = { id: uid(), code: c2, name: n2, type, level: 2, group: true, parent: g1.id, cat: cat || undefined }; groups.push(g2);
      l3s.forEach(([key, c3, n3]) => { const g3 = { id: uid(), code: c3, name: n3, type, level: 3, group: true, parent: g2.id, cat: cat || undefined, key }; groups.push(g3); G[key] = g3; });
    });
  });
  const leaves = b.accounts.filter((a) => !a.group).sort((x, y) => String(x.code).localeCompare(String(y.code)));
  const cnt = {};
  leaves.forEach((a) => { const g = G[placeKey(a)] || G.otherDr; delete a._k; a.parent = g.id; a.level = 4; if (a.type === 'expense') a.cat = g.cat; cnt[g.id] = (cnt[g.id] || 0) + 1; a.code = g.code + pad(cnt[g.id]); });
  b.accounts = groups.concat(leaves); b.treeV = 1;
  const need = [['prepaid', 'مصروفات مقدمة', 'asset', 'prepaid'], ['accrued', 'مصروفات مستحقة', 'liability', 'accrued'], ['owner', 'جاري المالك', 'equity', 'owner']];
  need.forEach(([k, n, t, sys]) => { if (!b.accounts.some((a) => a.sys === sys)) { const ex = b.accounts.find((a) => !a.group && a.name === n); if (ex) ex.sys = sys; else addAccount(b, G[k].id, n, { sys }); } });
  if (!b.adjust) b.adjust = [];
}
const kids = (b, id) => b.accounts.filter((a) => a.parent === id).sort((x, y) => x.code.localeCompare(y.code));
function nextCode(b, parent) {
  const sib = kids(b, parent.id); const w = parent.level === 1 ? 1 : 2;
  const used = sib.map((a) => +a.code.slice(parent.code.length)); let n = 1; while (used.includes(n)) n++;
  if (w === 1 && n > 9) throw new Error('لا توجد أكواد متاحة تحت ' + parent.name);
  return parent.code + (w === 1 ? String(n) : pad(n));
}
function addAccount(b, parentId, name, extra) {
  const p = acc(b, parentId); if (!p || !p.group || p.level >= 4) throw new Error('اختر حسابًا رئيسيًا');
  const a = Object.assign({ id: uid(), code: nextCode(b, p), name, type: p.type, level: p.level + 1, parent: p.id }, p.level + 1 < 4 ? { group: true } : {}, extra || {});
  const l2 = ancestorAt(b, a, 2); if (a.type === 'expense') a.cat = (l2 && l2.cat) || 'OP';
  b.accounts.push(a); return a;
}
function ancestorAt(b, a, lvl) { let x = a; while (x && x.level > lvl) x = acc(b, x.parent); return x && x.level === lvl ? x : null; }
function recodeUnder(b, g) { kids(b, g.id).forEach((k, i) => { const w = g.level === 1 ? 1 : 2; k.code = g.code + (w === 1 ? String(i + 1) : pad(i + 1)); if (k.group) recodeUnder(b, k); }); }
function moveAccount(b, id, newParentId) {
  const a = acc(b, id), p = acc(b, newParentId);
  if (!a || !p || p.level !== a.level - 1 || p.type !== a.type) throw new Error('هذا النقل غير مسموح');
  const old = acc(b, a.parent); a.parent = p.id; a.code = 'zz';
  a.code = nextCode(b, p); if (a.group) recodeUnder(b, a);
  if (a.type === 'expense') { const setCat = (x) => { const l2 = ancestorAt(b, x, 2); x.cat = (l2 && l2.cat) || 'OP'; kids(b, x.id).forEach(setCat); }; setCat(a); }
  void old;
}
function totalsByAcc(b, upto, from) {
  const t = {}; b.entries.forEach((e) => { if (upto && e.date > upto) return; if (from && e.date < from) return; e.lines.forEach((l) => { const o = t[l.a] = t[l.a] || { d: 0, c: 0 }; o.d += l.dr; o.c += l.cr; }); });
  const roll = (x) => { if (!x.group) return t[x.id] || { d: 0, c: 0 }; const s = { d: 0, c: 0 }; kids(b, x.id).forEach((k) => { const v = roll(k); s.d += v.d; s.c += v.c; }); t[x.id] = s; return s; };
  b.accounts.filter((a) => a.level === 1).forEach(roll); return t;
}

// ---------- VAT by date, period lock, alerts
const vatActive = (c, date) => !!c.vatOn && (!c.vatFrom || date >= c.vatFrom);
const ownerAcc = (b) => sysAcc(b, 'owner');
const groupKeyOf = (b, a) => { const p = acc(b, a.parent); return p ? p.key : null; };
function negCustody(b) { return wallets(b).filter((a) => groupKeyOf(b, a) === 'custody').map((a) => [a, accBalance(b, a.id)]).filter(([, v]) => v < -0.005); }
const lockedFor = (cid, date) => { const c = company(cid); return !!(c.lock && date && ym(date) <= c.lock); };
const lastDay = (k) => k + '-' + pad(new Date(+k.slice(0, 4), +k.slice(5, 7), 0).getDate());
function logAdjust(cid, dates, action, desc, amount) { const b = book(cid); b.adjust = b.adjust || []; b.adjust.push({ ts: new Date().toISOString(), months: Array.from(new Set(dates.map(ym))).sort(), action, desc, amount: r2(amount || 0) }); save(); }
// runs fn() directly, or after a warning when any date falls in a closed month
function guarded(cid, dates, action, desc, fn) {
  const lk = dates.filter((d) => lockedFor(cid, d));
  if (!lk.length) { fn(); return; }
  const months = Array.from(new Set(lk.map(ym))).sort().map(ymLabel).join('، ');
  confirmBox('هذه الحركة تقع في شهر مقفل (' + months + ').<br>ستُسجَّل في شهرها الفعلي، فتتغير أرقام هذا الشهر عمّا سُلِّم، وتُضاف إلى قائمة "تعديلات على شهور مقفلة".', 'نعم، متابعة', () => { const amt = fn(); if (amt !== false) logAdjust(cid, lk, action, desc, amt); }, false);
}
const linkedOf = (b, id) => b.entries.filter((e) => e.link === id);
function deleteWithLinks(cid, id) { const b = book(cid); b.entries = b.entries.filter((e) => e.id !== id && e.link !== id); save(); }
function custodyWarn(cid) { const n = negCustody(book(cid)); if (n.length) setTimeout(() => toast('⚠ ' + n.map(([a, v]) => a.name + ' بالسالب ' + f0(v)).join('، ')), 2700); }

// ---------- file downloads: Claude viewer capability when present, plain browser download otherwise
let DLNS;
async function getDL() { if (DLNS !== undefined) return DLNS; try { DLNS = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('downloads') : null; } catch (e) { DLNS = null; } return DLNS; }
async function offerFile(name, blob) {
  const d = await getDL();
  if (d) { try { await d.save({ filename: name, data: blob }); } catch (e) { if (!e || e.code !== 'declined') toast('تعذّر التنزيل في هذه الصفحة — استخدم ملف البرنامج على جهازك'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}

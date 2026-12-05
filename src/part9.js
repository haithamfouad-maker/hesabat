
// ---------- tiny XLSX writer/reader (no external libraries)
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipStore(files) { // files: [{name, data:string}] -> Uint8Array (no compression)
  const enc = new TextEncoder(); const parts = []; const central = []; let off = 0;
  files.forEach((f) => {
    const nm = enc.encode(f.name), d = enc.encode(f.data), crc = crc32(d);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(h.buffer), nm, d);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + d.length;
  });
  const cs = central.reduce((t, x) => t + x.length, 0);
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  const all = parts.concat(central, [new Uint8Array(e.buffer)]); const out = new Uint8Array(all.reduce((t, x) => t + x.length, 0)); let p = 0; all.forEach((x) => { out.set(x, p); p += x.length; }); return out;
}
async function unzip(buf) { // -> {name: string}
  const u8 = new Uint8Array(buf), dv = new DataView(buf); let eo = -1;
  for (let i = u8.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { eo = i; break; }
  if (eo < 0) throw new Error('الملف ليس ملف Excel صالحًا');
  const n = dv.getUint16(eo + 10, true); let p = dv.getUint32(eo + 16, true); const out = {}; const dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (!/\.xml$|\.rels$/.test(name)) continue;
    const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true); const raw = u8.subarray(ds, ds + csz);
    let data;
    if (meth === 0) data = raw; else if (meth === 8) { const st = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')); data = new Uint8Array(await new Response(st).arrayBuffer()); } else continue;
    out[name] = dec.decode(data);
  }
  return out;
}
const xesc = (s) => String(s ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const colL = (i) => String.fromCharCode(65 + i);
function buildXlsx(sheets, names) { // sheets: [{name, rows:[[...]], widths:[], validations:[{col, rows, ref}] }]
  const ws = sheets.map((sh) => {
    const rows = sh.rows.map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((v, ci) => v === '' || v === null || v === undefined ? '' : (typeof v === 'number' ? '<c r="' + colL(ci) + (ri + 1) + '"' + (ri === 0 || (sh.bold && sh.bold.includes(ri)) ? ' s="1"' : '') + '><v>' + v + '</v></c>' : '<c r="' + colL(ci) + (ri + 1) + '" t="inlineStr"' + (ri === 0 || (sh.bold && sh.bold.includes(ri)) ? ' s="1"' : '') + '><is><t>' + xesc(v) + '</t></is></c>')).join('') + '</row>').join('');
    const cols = sh.widths ? '<cols>' + sh.widths.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols>' : '';
    const dvs = sh.validations && sh.validations.length ? '<dataValidations count="' + sh.validations.length + '">' + sh.validations.map((v) => '<dataValidation type="list" allowBlank="1" showErrorMessage="1"' + (v.soft ? ' errorStyle="information" errorTitle="صنف جديد" error="الصنف ده مش في القائمة — هيتضاف لما ترحّل القيد. دوس OK للتأكيد."' : ' errorTitle="قيمة غير موجودة" error="اختر من القائمة"') + ' sqref="' + v.col + '2:' + v.col + v.rows + '"><formula1>' + v.ref + '</formula1></dataValidation>').join('') + '</dataValidations>' : '';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' + cols + '<sheetData>' + rows + '</sheetData>' + dvs + '</worksheet>';
  });
  const files = [
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map((s, i) => '<sheet name="' + xesc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets>' + (names && names.length ? '<definedNames>' + names.map((n) => '<definedName name="' + n.name + '">' + xesc(n.ref) + '</definedName>').join('') + '</definedNames>' : '') + '</workbook>' },
    { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F0EE"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" xfId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
  ].concat(ws.map((d, i) => ({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: d })));
  return zipStore(files);
}
async function readXlsxRows(file) { // first sheet -> array of arrays (strings/numbers)
  const z = await unzip(await file.arrayBuffer());
  const P = (x) => new DOMParser().parseFromString(x, 'application/xml');
  const ss = z['xl/sharedStrings.xml'] ? Array.from(P(z['xl/sharedStrings.xml']).getElementsByTagName('si')).map((si) => Array.from(si.getElementsByTagName('t')).map((t) => t.textContent).join('')) : [];
  let sheetPath = 'xl/worksheets/sheet1.xml';
  try { const wb = P(z['xl/workbook.xml']); const rid = wb.getElementsByTagName('sheet')[0].getAttribute('r:id'); const rels = P(z['xl/_rels/workbook.xml.rels']); const rel = Array.from(rels.getElementsByTagName('Relationship')).find((x) => x.getAttribute('Id') === rid); if (rel) { const t = rel.getAttribute('Target').replace(/^\/?xl\//, '').replace(/^\//, ''); sheetPath = 'xl/' + t; } } catch (e) { logErr(e, 'part9:57'); }
  if (!z[sheetPath]) throw new Error('مقدرتش أقرأ الشيت الأول في الملف');
  const doc = P(z[sheetPath]); const rows = [];
  Array.from(doc.getElementsByTagName('row')).forEach((row) => {
    const ri = +row.getAttribute('r') - 1; const arr = [];
    Array.from(row.getElementsByTagName('c')).forEach((c) => {
      const ref = c.getAttribute('r'); const ci = ref.replace(/[0-9]/g, '').split('').reduce((t, ch) => t * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const t = c.getAttribute('t'); const v = c.getElementsByTagName('v')[0]; let val = '';
      if (t === 's') val = ss[+v.textContent] || ''; else if (t === 'inlineStr') val = Array.from(c.getElementsByTagName('t')).map((x) => x.textContent).join(''); else if (v) val = t === 'str' || t === 'b' ? v.textContent : +v.textContent;
      arr[ci] = val;
    });
    rows[ri] = arr;
  });
  return rows.map((r) => r || []);
}
function saveBytes(name, bytes, mime) { offerFile(name, new Blob([bytes], { type: mime })); }

// ---------- manual-journal Excel template & import
const JCOLS = ['التاريخ', 'الحساب', 'الفرع', 'صنف البقالة', 'مدين', 'دائن', 'البيان'];
function downloadJournalTemplate(cid) {
  const c = company(cid), b = book(cid);
  const accs = leafAccs(b).sort((x, y) => x.code.localeCompare(y.code)).map((a) => a.name);
  const brs = allBranches(b).map((x) => x.name); const tags = b.tags.slice();
  const n = Math.max(accs.length, brs.length, tags.length) + 1;
  const lists = [['الحسابات', 'الفروع', 'أصناف البقالة']];
  for (let i = 0; i < n - 1; i++) lists.push([accs[i] || '', brs[i] || '', tags[i] || '']);
  const t = today();
  const sample = [JCOLS, [t, (expAccs(b).find((a) => a.tags) || {}).name || '', (sellBranches(b)[0] || {}).name || '', b.tags[0] || '', 100, '', 'مثال — امسح الأسطر دي'], [t, (wallets(b)[0] || {}).name || '', '', '', '', 100, 'مثال']];
  const R = 500;
  const bytes = buildXlsx([
    { name: 'القيد', rows: sample, widths: [14, 30, 16, 16, 14, 14, 34], validations: [{ col: 'B', rows: R, ref: 'qAccounts' }, { col: 'C', rows: R, ref: 'qBranches' }, { col: 'D', rows: R, ref: 'qTags', soft: 1 }] },
    { name: 'القوائم', rows: lists, widths: [34, 18, 18] }
  ], [{ name: 'qAccounts', ref: "'القوائم'!$A$2:$A$" + Math.max(2, accs.length + 1) }, { name: 'qBranches', ref: "'القوائم'!$B$2:$B$" + Math.max(2, brs.length + 1) }, { name: 'qTags', ref: "'القوائم'!$C$2:$C$" + Math.max(2, tags.length + 1) }]);
  saveBytes('نموذج قيد — ' + c.name + '.xlsx', bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast('تم تنزيل النموذج');
}
function xlDate(v) {
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  const s = String(v || '').trim().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); if (m) return m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/); if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '-' + pad(+m[2]) + '-' + pad(+m[1]); }
  return null;
}
let JIMP = null;
async function importJournalXlsx(cid, file) {
  const b = book(cid);
  let rows; try { rows = await readXlsxRows(file); } catch (e) { toast(e.message || 'تعذّرت قراءة الملف'); return; }
  const head = (rows[0] || []).map((x) => String(x || '').trim()); const ix = (n) => head.indexOf(n);
  const miss = JCOLS.slice(0, 6).filter((n) => ix(n) < 0); if (miss.length) { toast('الأعمدة الناقصة: ' + miss.join('، ')); return; }
  const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ');
  const byName = {}; leafAccs(b).forEach((a) => { const k = norm(a.name); (byName[k] = byName[k] || []).push(a); byName[a.code] = [a]; });
  const lines = [];
  rows.slice(1).forEach((r, k) => {
    const get = (n) => r[ix(n)];
    const raw = [get('التاريخ'), get('الحساب'), get('الفرع'), get('صنف البقالة'), get('مدين'), get('دائن')];
    if (raw.every((v) => v === undefined || v === '' || v === null)) return;
    const L = { row: k + 2, date: xlDate(get('التاريخ')), accN: norm(get('الحساب')), brN: norm(get('الفرع')), tag: norm(get('صنف البقالة')), dr: r2(num(get('مدين'))), cr: r2(num(get('دائن'))), note: norm(ix('البيان') >= 0 ? get('البيان') : ''), err: [] };
    if (!L.date) L.err.push('التاريخ غير مفهوم');
    const m = byName[L.accN]; if (!L.accN) L.err.push('الحساب فارغ'); else if (!m) L.err.push('الحساب غير موجود في الشجرة'); else if (m.length > 1) L.err.push('يوجد أكثر من حساب بهذا الاسم — اكتب الكود'); else L.a = m[0].id;
    if (L.brN) { const x = allBranches(b).find((y) => norm(y.name) === L.brN); if (!x) L.err.push('الفرع غير موجود'); else L.b = x.id; }
    if (L.tag) { if (L.a && !acc(b, L.a).tags) L.err.push('الصنف لا يُستخدم إلا مع بند عليه أصناف'); else if (!b.tags.includes(L.tag)) L.err.push('الصنف غير موجود في القائمة'); }
    if (L.dr && L.cr) L.err.push('السطر فيه مدين ودائن معًا'); if (!L.dr && !L.cr) L.err.push('لا يوجد مبلغ'); if (L.dr < 0 || L.cr < 0) L.err.push('مبلغ بالسالب');
    lines.push(L);
  });
  if (!lines.length) { toast('الملف فارغ'); return; }
  const groups = {}; lines.forEach((L) => { const k = L.date || 'بدون تاريخ'; (groups[k] = groups[k] || []).push(L); });
  const G = Object.keys(groups).sort().map((d) => { const ls = groups[d]; const D = r2(ls.reduce((t, l) => t + l.dr, 0)), C = r2(ls.reduce((t, l) => t + l.cr, 0)); return { date: d, lines: ls, D, C, ok: Math.abs(D - C) < 0.005 && ls.every((l) => !l.err.length) && d !== 'بدون تاريخ', locked: lockedFor(cid, d) }; });
  JIMP = { cid, name: file.name, groups: G };
  showImport();
}
function showImport() {
  const I = JIMP, b = book(I.cid); const okAll = I.groups.every((g) => g.ok); const nErr = I.groups.reduce((t, g) => t + g.lines.filter((l) => l.err.length).length, 0);
  const body = I.groups.map((g) => '<div class="card grid" style="gap:8px;padding:14px;' + (g.ok ? '' : 'border-color:#E8C4BC') + '"><div class="row"><b class="sp">قيد يوم <span class="num">' + esc(g.date) + '</span></b>' + (g.locked ? '<span class="tag w">شهر مقفل</span>' : '') + (Math.abs(g.D - g.C) < 0.005 ? '<span class="tag a">متوازن · <span class="num">' + f2(g.D) + '</span></span>' : '<span class="tag r">غير متوازن · الفرق <span class="num">' + f2(g.D - g.C) + '</span></span>') + '</div><div class="tw"><table><thead><tr><th>سطر</th><th>الحساب</th><th>الفرع</th><th>الصنف</th><th class="l">مدين</th><th class="l">دائن</th><th>البيان</th></tr></thead><tbody>' +
    g.lines.map((l) => '<tr' + (l.err.length ? ' style="background:var(--bads)"' : '') + '><td class="num sub">' + l.row + '</td><td style="white-space:normal">' + esc(l.accN) + (l.err.length ? '<div style="color:var(--bad);font-size:12px">' + l.err.map(esc).join(' · ') + '</div>' : '') + '</td><td>' + esc(l.brN || '—') + '</td><td>' + esc(l.tag || '—') + '</td><td class="l num">' + (l.dr ? f2(l.dr) : '') + '</td><td class="l num">' + (l.cr ? f2(l.cr) : '') + '</td><td class="sub" style="white-space:normal">' + esc(l.note) + '</td></tr>').join('') + '</tbody></table></div></div>').join('');
  modal('<div class="row"><h2 class="sp">مراجعة الملف: ' + esc(I.name) + '</h2><button class="iconbtn" data-close="1" style="background:var(--line2);color:var(--ink)" aria-label="إغلاق">' + ic('x') + '</button></div>' +
    '<div class="sub">' + I.groups.length + ' قيد (كل تاريخ قيد مستقل) · ' + I.groups.reduce((t, g) => t + g.lines.length, 0) + ' سطر</div>' +
    (okAll ? '<div class="note">✓ كل الأسطر سليمة وكل القيود متوازنة.</div>' : '<div class="note r">يوجد ' + (nErr ? nErr + ' سطر فيه أخطاء' : '') + (I.groups.some((g) => Math.abs(g.D - g.C) >= 0.005) ? (nErr ? ' و' : '') + 'قيود غير متوازنة' : '') + '. صحّح الملف وارفعه مرة أخرى.</div>') +
    body + '<div class="row"><button class="btn p" id="impOk"' + (okAll ? '' : ' disabled') + '>ترحيل ' + I.groups.length + ' قيد</button><button class="btn" data-close="1">إلغاء</button></div>', (m) => {
    $$('.box [data-close]', m).forEach((x) => x.onclick = closeModal);
    m.querySelector('.box').style.width = 'min(980px,100%)';
    const ok = $('#impOk', m); if (ok) ok.onclick = () => {
      closeModal();
      guarded(I.cid, I.groups.map((g) => g.date), 'إضافة', 'قيود من ملف Excel: ' + I.name, () => {
        let tot = 0;
        try { I.groups.forEach((g) => { addEntry(I.cid, { kind: 'jr', date: g.date, memo: (g.lines.find((l) => l.note) || {}).note || 'من ملف Excel', lines: g.lines.map((l) => ({ a: l.a, b: l.b || null, dr: l.dr, cr: l.cr, tag: l.tag || undefined, n: l.note || undefined })), src: I.name }); tot += g.D; }); }
        catch (e) { toast(e.message); return false; }
        toast('تم ترحيل ' + I.groups.length + ' قيد ✓'); custodyWarn(I.cid); JIMP = null; go('#/c/' + I.cid + '/entries'); render(); return tot;
      });
    };
  });
}

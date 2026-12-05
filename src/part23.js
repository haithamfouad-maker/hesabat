// ---------- v4.5: تعديل إيراد قناة بالجملة (إكسيل)
const BKC = { cid: null, plan: null };
function bkcMonthEntries(b, m) {
  return b.entries.filter((e) => e.kind === 'rev' && e.meta && e.meta.amts && ym(e.date) === m)
    .sort((x, y) => (x.date + String(x.no || 0).padStart(6, '0')).localeCompare(y.date + String(y.no || 0).padStart(6, '0')));
}
const bkcNorm = (s) => String(s == null ? '' : s).replace(/[ً-ٟـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
function openBulkCh(cid) {
  const b = book(cid); BKC.cid = cid; BKC.plan = null;
  const def = b.channels.find((c) => /كيتا|keeta|kita/i.test(c.name)) || b.channels[0];
  const m0 = ym(today());
  modal('<div class="row"><h2 class="sp">تعديل إيراد قناة بالجملة</h2><button class="iconbtn" style="background:var(--line2);color:var(--ink)" data-close="1" aria-label="قفل">' + ic('x') + '</button></div>' +
    '<div class="note">١) نزّل الملف. ٢) اكتب الرقم الصحيح في عمود "المبلغ الجديد" للأيام اللي عايز تغيّرها (الفاضي ما بيتغيرش). ٣) ارفع الملف وراجع المعاينة. ٤) اضغط تطبيق.</div>' +
    '<div class="grid g-f2" style="margin-top:10px"><label class="f">القناة<select class="in" id="bkcCh">' + b.channels.map((c) => '<option value="' + c.id + '"' + (def && c.id === def.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></label>' +
    '<label class="f">الشهر<input type="month" class="in" id="bkcM" value="' + m0 + '"></label></div>' +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn p" id="bkcDl">' + ic('dl', 16) + 'تنزيل ملف التعديل</button><label class="btn">' + ic('up', 16) + 'رفع الملف بعد التعديل<input type="file" id="bkcUp" accept=".xlsx" style="display:none"></label></div>' +
    '<div id="bkcOut" style="margin-top:14px"></div>',
    (m) => {
      $('#bkcDl', m).onclick = () => {
        const chId = $('#bkcCh', m).value, mm = $('#bkcM', m).value; const ch = b.channels.find((c) => c.id === chId);
        if (!ch || !/^\d{4}-\d{2}$/.test(mm)) return toast('اختر القناة والشهر');
        const list = bkcMonthEntries(b, mm); if (!list.length) return toast('مفيش إيراد يومي في ' + ymLabel(mm));
        const rows = [['رقم القيد', 'التاريخ', 'الفرع', 'القناة', 'المبلغ الحالي', 'المبلغ الجديد']].concat(list.map((e) => [e.no, e.date, branchName(b, e.meta.br), ch.name, r2(num(e.meta.amts[ch.id])), '']));
        const guide = [['تعليمات'], ['اكتب الرقم الصحيح في عمود "المبلغ الجديد" (الورقة الأولى) للأيام اللي عايز تغيّرها.'], ['سيب الخانة فاضية لو مش عايز تغيّر اليوم ده.'], ['متغيّرش أعمدة رقم القيد والتاريخ والفرع والقناة والمبلغ الحالي، لأنها اللي بتربط الصف بالقيد.'], ['المبالغ أرقام موجبة فقط.']];
        saveBytes(company(cid).name + ' - تعديل ' + ch.name + ' - ' + mm + '.xlsx', buildXlsx([{ name: 'التعديل', rows, widths: [10, 12, 18, 18, 16, 16] }, { name: 'تعليمات', rows: guide, widths: [70] }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        toast('تم تنزيل الملف');
      };
      $('#bkcUp', m).onchange = async (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) await bkcPreview(cid, f); };
    });
}
async function bkcPreview(cid, file) {
  const b = book(cid); const out = $('#bkcOut'); if (!out) return;
  let rows; try { rows = await readXlsxRows(file); } catch (e) { out.innerHTML = '<div class="note r">مقدرتش أقرأ الملف. تأكد إنه ملف إكسيل (.xlsx).</div>'; return; }
  const head = (rows[0] || []).map((x) => String(x || '').trim()); const ix = (n) => head.indexOf(n);
  const need = ['رقم القيد', 'التاريخ', 'الفرع', 'القناة', 'المبلغ الحالي', 'المبلغ الجديد']; const miss = need.filter((n) => ix(n) < 0);
  if (miss.length) { out.innerHTML = '<div class="note r">الأعمدة الناقصة في الملف: ' + miss.map(esc).join('، ') + '. نزّل الملف من الشاشة دي ومتغيّرش أسماء الأعمدة.</div>'; return; }
  const items = []; const seen = new Set();
  rows.slice(1).forEach((r, k) => {
    const raw = r[ix('المبلغ الجديد')]; if (raw === undefined || raw === null || String(raw).trim() === '') return;
    const it = { row: k + 2, no: String(r[ix('رقم القيد')] || '').trim(), err: [], warn: [] };
    const e = b.entries.find((x) => String(x.no) === it.no && x.kind === 'rev' && x.meta && x.meta.amts);
    const chN = bkcNorm(r[ix('القناة')]); const ch = b.channels.find((c) => bkcNorm(c.name) === chN);
    if (!e) it.err.push('رقم القيد مش موجود أو مش إيراد يومي'); if (!ch) it.err.push('القناة مش معروفة');
    const s = String(raw).trim().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/,/g, '');
    if (!/^-?\d+(\.\d+)?$/.test(s)) it.err.push('المبلغ لازم يكون رقم'); else if (+s < 0) it.err.push('المبلغ مينفعش يكون سالب');
    it.nv = /^-?\d+(\.\d+)?$/.test(s) ? r2(+s) : 0;
    if (e && ch) {
      it.e = e; it.ch = ch; it.date = e.date; it.br = branchName(b, e.meta.br); it.cur = r2(num(e.meta.amts[ch.id]));
      const fd = String(r[ix('التاريخ')] || '').trim(); if (fd && fd !== e.date) it.err.push('التاريخ في الملف مختلف عن القيد');
      if (bkcNorm(r[ix('الفرع')]) !== bkcNorm(it.br)) it.err.push('الفرع في الملف مختلف عن القيد');
      if (Math.abs(r2(num(r[ix('المبلغ الحالي')])) - it.cur) > 0.01) it.err.push('الرقم الحالي اتغيّر بعد التنزيل. نزّل الملف تاني');
      if (lockedFor(cid, e.date)) it.err.push('الشهر مقفول');
      const key = e.id + '|' + ch.id; if (seen.has(key)) it.err.push('الصف مكرر'); seen.add(key);
      if (!it.err.length) {
        if (Math.abs(it.nv - it.cur) < 0.005) it.same = true;
        else if (it.cur > 0 && (it.nv > it.cur * 3 || Math.abs(it.nv - it.cur) / it.cur > 0.5)) it.warn.push('تغيير كبير');
        else if (!it.cur && it.nv) it.warn.push('إضافة مبلغ ليوم مكانش فيه');
      }
    } else { it.date = ''; it.br = ''; it.cur = 0; }
    items.push(it);
  });
  const act = items.filter((x) => !x.same);
  // dry run per entry
  const byE = {}; act.forEach((x) => { if (x.e && !x.err.length) (byE[x.e.id] = byE[x.e.id] || []).push(x); });
  Object.keys(byE).forEach((id) => {
    const arr = byE[id]; const e = arr[0].e; const meta = JSON.parse(JSON.stringify(e.meta)); arr.forEach((x) => { meta.amts[x.ch.id] = String(x.nv); });
    const res = revCompute(cid, Object.assign({}, meta, { cid })); if (res.err) arr.forEach((x) => x.err.push(res.err));
  });
  const errs = act.filter((x) => x.err.length).length, okA = act.filter((x) => !x.err.length);
  const before = r2(okA.reduce((t, x) => t + x.cur, 0)), after = r2(okA.reduce((t, x) => t + x.nv, 0)), nE = new Set(okA.map((x) => x.e.id)).size;
  BKC.plan = errs ? null : { cid, list: okA, nE };
  out.innerHTML = (!items.length ? '<div class="note w">مفيش أي رقم في عمود "المبلغ الجديد".</div>' :
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><span class="ddpill">' + nE + ' قيد هيتعدّل</span><span class="ddpill">الإجمالي قبل <span class="num">' + f2(before) + '</span></span><span class="ddpill">بعد <span class="num">' + f2(after) + '</span></span><span class="ddpill ' + (errs ? 'bad' : 'ok') + '">الفرق <span class="num">' + f2(r2(after - before)) + '</span></span>' + (items.length - act.length ? '<span class="ddpill">' + (items.length - act.length) + ' صف من غير تغيير</span>' : '') + '</div>' +
    '<div class="tw"><table><thead><tr><th>صف</th><th>التاريخ</th><th>الفرع</th><th class="l">الحالي</th><th class="l">الجديد</th><th class="l">الفرق</th><th>ملاحظة</th></tr></thead><tbody>' +
    items.map((x) => '<tr' + (x.err.length ? ' style="background:var(--bads)"' : (x.warn.length ? ' style="background:var(--warns)"' : '')) + '><td class="num sub">' + x.row + '</td><td class="num">' + esc(x.date || '—') + '</td><td>' + esc(x.br || '—') + '</td><td class="l num">' + f2(x.cur) + '</td><td class="l num">' + f2(x.nv) + '</td><td class="l num">' + f2(r2(x.nv - x.cur)) + '</td><td style="white-space:normal">' + (x.err.length ? '<span style="color:var(--bad)">' + x.err.map(esc).join(' · ') + '</span>' : x.same ? '<span class="sub">من غير تغيير</span>' : x.warn.length ? esc(x.warn.join(' · ')) : '✓') + '</td></tr>').join('') + '</tbody></table></div>' +
    (errs ? '<div class="note r" style="margin-top:10px">فيه ' + errs + ' صف فيه خطأ. صلّح الملف وارفعه تاني. مفيش حاجة هتتطبق قبل ما كل الصفوف تبقى سليمة.</div>' :
      (nE ? '<div class="row" style="margin-top:12px;gap:8px"><button class="btn p" id="bkcGo">تطبيق التعديل (' + nE + ' قيد)</button><span class="sub">هيتنزّل ملف نسخة احتياطية قبل التطبيق.</span></div>' : '<div class="note">مفيش أي تغيير فعلي لتطبيقه.</div>')));
  const go = $('#bkcGo'); if (go) go.onclick = () => bkcApply();
}
function bkcApply() {
  const P = BKC.plan; if (!P) return; const cid = P.cid; const b = book(cid);
  const big = P.list.filter((x) => x.warn.length).length;
  const run = () => {
    try { offerFile('نسخة-احتياطية-قبل-تعديل-قناة-' + today() + '.json', new Blob([JSON.stringify(DB, null, 1)], { type: 'application/json' })); } catch (e) { logErr(e, 'part23:84'); }
    const byE = {}; P.list.forEach((x) => { (byE[x.e.id] = byE[x.e.id] || []).push(x); });
    let n = 0, failed = [];
    Object.keys(byE).forEach((id) => {
      const arr = byE[id]; const old = b.entries.find((x) => x.id === id); if (!old) return;
      try {
        const meta = JSON.parse(JSON.stringify(old.meta)); arr.forEach((x) => { meta.amts[x.ch.id] = String(x.nv); });
        const res = revCompute(cid, Object.assign({}, meta, { cid })); if (res.err) throw new Error(res.err);
        meta.rates = res.used; const ne = Object.assign({}, old, { lines: res.lines, meta });
        addEntry(cid, ne); n++;
      } catch (err) { failed.push('قيد ' + old.no + ': ' + err.message); }
    });
    try { logAct('bulkrev', 'تعديل إيراد قناة بالجملة: ' + n + ' قيد', cid); } catch (e) { logErr(e, 'part23:96'); }
    closeModal(); BKC.plan = null; render();
    toast(failed.length ? 'اتعدّل ' + n + ' وفشل ' + failed.length + ': ' + failed[0] : 'اتعدّل ' + n + ' قيد ✓');
  };
  if (big) confirmBox('فيه ' + big + ' يوم تغييرهم كبير (أكتر من 50% أو إضافة مبلغ ليوم فاضي). متأكد إن الأرقام صح؟', 'متأكد، طبّق', run); else run();
}
vRevenue = hook('vRevenue', vRevenue, function (next, r) {
  let h = next.apply(this, [].slice.call(arguments, 1));
  try { if (!isViewer() && !(REV && REV.editId)) h = h.replace('</h1></div>', '</h1></div><button class="btn sm noprint" id="bkcOpen">' + ic('up', 14) + 'تعديل قناة بالجملة (إكسيل)</button>'); } catch (e) { logErr(e, 'part23:105'); }
  return h;
});
AFTER.revenue = hook('AFTER.revenue', AFTER.revenue, (next, r) => { next(r); const x = $('#bkcOpen'); if (x) x.onclick = () => openBulkCh(r.cid); });

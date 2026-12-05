// ---------- settings
function vSettings(r) {
  const c = company(r.cid), b = book(r.cid);
  const locked = b.entries.length > 0;
  const used = (id) => b.entries.some((e) => e.lines.some((l) => l.a === id));
  const brUsed = (id) => b.entries.some((e) => e.lines.some((l) => l.b === id));
  const brRows = b.branches.map((x) => '<tr' + (x.archived ? ' style="opacity:.5"' : '') + '><td><input class="in" data-brn="' + x.id + '" value="' + esc(x.name) + '"></td><td><button class="toggle' + (x.sells ? ' on' : '') + '" data-brs="' + x.id + '"><i></i>' + (x.sells ? 'فرع بيع' : 'مركز مصروفات') + '</button></td><td>' + (x.sells ? '<select class="in" data-brc="' + x.id + '">' + accOptions(wallets(b), x.cash, '— خزينة النقدية —') + '</select>' : '<span class="sub">—</span>') + '</td><td class="l">' + (x.archived ? '<button class="btn sm" data-bra="' + x.id + '">استعادة</button>' : '<button class="btn sm r" data-bra="' + x.id + '">' + (brUsed(x.id) ? 'إيقاف' : 'حذف') + '</button>') + '</td></tr>').join('');
  const chRows = b.channels.map((ch) => '<tr><td><input class="in" data-chn="' + ch.id + '" value="' + esc(ch.name) + '"></td><td><input class="in num" data-chr="' + ch.id + '" value="' + ch.rate + '" style="width:90px"></td><td><select class="in" data-cha="' + ch.id + '"><option value="@cash"' + (ch.acc === '@cash' ? ' selected' : '') + '>خزينة نقدية الفرع</option>' + accOptions(wallets(b).filter((a) => a.type === 'asset'), ch.acc) + '</select></td><td class="l"><button class="btn sm r" data-chd="' + ch.id + '" aria-label="حذف">' + ic('trash', 14) + '</button></td></tr>').join('');
  return layout(r, 'الإعدادات',
    '<div class="head"><div><div class="sub">' + esc(c.name) + '</div><h1>إعدادات الشركة</h1></div></div>' +
    '<div class="card grid" style="gap:14px"><h2>بيانات الشركة</h2><div class="grid g-f3"><label class="f">الاسم<input class="in" id="sName" value="' + esc(c.name) + '"></label><label class="f">اسم للبحث<input class="in" id="sAlias" value="' + esc(c.alias || '') + '"></label><label class="f">اللون<input type="color" class="in" id="sColor" value="' + esc(c.color) + '" style="padding:4px"></label>' +
    '<label class="f">العملة' + (locked ? ' (مقفلة)' : '') + '<input class="in" id="sCur" value="' + esc(c.currency) + '"' + (locked ? ' disabled' : '') + '></label><label class="f">رمز العملة<input class="in" id="sSym" value="' + esc(c.sym || '') + '"' + (locked ? ' disabled' : '') + '></label></div>' +
    '<div class="card" style="background:var(--bg);border:0;display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between"><div><b>ضريبة القيمة المضافة</b><div class="sub">' + (c.vatOn ? 'مفعّلة من ' + esc(c.vatFrom || 'البداية') + ' بنسبة ' + c.vatRate + '%. الحركات السابقة لهذا التاريخ بلا ضريبة.' : 'غير مفعّلة — البرنامج لا يحسب ضريبة.') + '</div></div><button class="btn" id="sVatBtn">' + (c.vatOn ? 'تعديل / إيقاف' : 'تفعيل الضريبة') + '</button></div>' +
    (locked ? '<div class="sub">أُقفلت العملة لوجود حركات مسجلة.</div>' : '') + '<button class="btn p" id="sSave" style="align-self:flex-start">حفظ البيانات</button></div>' +
    '<div class="card grid" style="gap:12px"><div class="row"><h2 class="sp">الفروع</h2><button class="btn sm" id="brAdd">' + ic('plus', 14) + 'فرع</button></div><div class="tw"><table><thead><tr><th>الاسم</th><th>النوع</th><th>خزينة النقدية</th><th></th></tr></thead><tbody>' + brRows + '</tbody></table></div><div class="sub">"مركز مصروفات" مثل الرئيسي: تُسجَّل مصروفاته منفصلة ولا مبيعات عليه. خزينة النقدية هي الحساب الذي يدخل فيه الإيراد النقدي للفرع.</div></div>' +
    '<div class="card grid" style="gap:12px"><div class="row"><h2 class="sp">قنوات البيع والعمولات</h2><button class="btn sm" id="chAdd">' + ic('plus', 14) + 'قناة</button></div><div class="tw"><table><thead><tr><th>القناة</th><th>العمولة %</th><th>حساب الإيداع</th><th></th></tr></thead><tbody>' + chRows + '</tbody></table></div><div class="note w">راجع نسب العمولات: وُضعت مبدئيًا نسب قريبة مما في ملفك، وأنت أعلم بالنسب الحالية.</div></div>' +
    '<div class="card grid" style="gap:12px"><div class="row"><h2 class="sp">أصناف البقالة</h2></div><div class="chips">' + b.tags.map((t, i) => '<span class="chip">' + esc(t) + '<button data-tgd="' + i + '" aria-label="حذف ' + esc(t) + '" style="border:0;background:transparent;cursor:pointer;padding:0;color:var(--mute)">×</button></span>').join('') + '</div><div class="row"><input class="in" id="tgNew" placeholder="صنف جديد" style="max-width:240px"><button class="btn sm" id="tgAdd">إضافة</button></div><div class="sub">تظهر في شاشة المصروف عند اختيار بند مفعّل عليه "أصناف" (مثل بقالة ومواد خام).</div></div>' +
    '<div class="card grid" style="gap:12px"><div class="row" style="flex-wrap:wrap"><h2 class="sp">شجرة الحسابات</h2><button class="btn sm" id="trOpen">فتح الكل</button><button class="btn sm" id="trClose">قفل الكل</button></div><label class="search" style="height:48px;border-radius:12px">' + ic('search') + '<input id="trQ" aria-label="بحث في الحسابات" placeholder="اكتب اسم الحساب أو الكود…" value="' + esc(UI.treeQ || '') + '" autocomplete="off" style="font-size:16px">' + (UI.treeQ ? '<button class="iconbtn" id="trQx" aria-label="مسح البحث" style="width:32px;height:32px;background:var(--line2);color:var(--ink)">' + ic('x', 14) + '</button>' : '') + '</label><div class="sub">أربعة مستويات، والأكواد تُنشأ تلقائيًا. يكون التسجيل على الحسابات التفصيلية (المستوى الرابع) فقط.</div>' + treeHtml(b) + '</div>' +
    '<div class="card grid" style="gap:10px;border-color:#E8C4BC"><h2 style="color:var(--bad)">حذف الشركة</h2><div class="sub">يحذف الشركة وجميع حركاتها من هذا الجهاز. احفظ نسخة احتياطية أولًا.</div><button class="btn r" id="coDel" style="align-self:flex-start">' + ic('trash', 16) + 'حذف الشركة</button></div>');
}
AFTER.settings = (r) => {
  const c = company(r.cid), b = book(r.cid);
  $('#sSave').onclick = () => { c.name = $('#sName').value.trim() || c.name; c.alias = $('#sAlias').value.trim(); c.color = $('#sColor').value; if (!$('#sCur').disabled) { c.currency = $('#sCur').value.trim(); c.sym = $('#sSym').value.trim(); } save(); toast('تم الحفظ'); render(); };
  $$('[data-brn]').forEach((el) => el.onchange = () => { const x = b.branches.find((y) => y.id === el.dataset.brn); x.name = el.value.trim() || x.name; save(); toast('تم الحفظ'); });
  $$('[data-brs]').forEach((el) => el.onclick = () => { const x = b.branches.find((y) => y.id === el.dataset.brs); x.sells = !x.sells; save(); render(); });
  $$('[data-brc]').forEach((el) => el.onchange = () => { const x = b.branches.find((y) => y.id === el.dataset.brc); x.cash = el.value; save(); toast('تم الحفظ'); });
  $$('[data-bra]').forEach((el) => el.onclick = () => { const x = b.branches.find((y) => y.id === el.dataset.bra); const usedB = b.entries.some((e) => e.lines.some((l) => l.b === x.id)); if (x.archived) { x.archived = false; } else if (usedB) { x.archived = true; } else { b.branches = b.branches.filter((y) => y !== x); } save(); render(); });
  $('#brAdd').onclick = () => { b.branches.push({ id: uid(), name: 'فرع جديد', sells: true }); save(); render(); };
  $$('[data-chn]').forEach((el) => el.onchange = () => { b.channels.find((y) => y.id === el.dataset.chn).name = el.value.trim(); save(); toast('تم الحفظ'); });
  $$('[data-chr]').forEach((el) => el.onchange = () => { b.channels.find((y) => y.id === el.dataset.chr).rate = num(el.value); save(); toast('تم الحفظ'); });
  $$('[data-cha]').forEach((el) => el.onchange = () => { b.channels.find((y) => y.id === el.dataset.cha).acc = el.value; save(); toast('تم الحفظ'); });
  $$('[data-chd]').forEach((el) => el.onclick = () => { b.channels = b.channels.filter((y) => y.id !== el.dataset.chd); save(); render(); });
  $('#chAdd').onclick = () => { b.channels.push({ id: uid(), name: 'قناة جديدة', rate: 0, acc: '@cash' }); save(); render(); };
  $$('[data-tgd]').forEach((el) => el.onclick = () => { b.tags.splice(+el.dataset.tgd, 1); save(); render(); });
  $('#tgAdd').onclick = () => { const v = $('#tgNew').value.trim(); if (!v) return; if (!b.tags.includes(v)) b.tags.push(v); save(); render(); };
  bindTree(r);
  $('#sVatBtn').onclick = () => vatDialog(r.cid);
  $('#coDel').onclick = () => modal('<h2>حذف ' + esc(c.name) + '</h2><p style="margin:0;line-height:1.8">اكتب اسم الشركة للتأكيد. سيؤدي ذلك إلى حذف ' + b.entries.length + ' حركة. (ستُحفظ نسخة قبل الحذف في صفحة البيانات)</p><input class="in" id="dn"><div class="row"><button class="btn r" id="dOk">حذف نهائي</button><button class="btn" data-close="1">إلغاء</button></div>', (m) => {
    $('[data-close]', m.querySelector('.box')).onclick = closeModal;
    $('#dOk', m).onclick = async () => { if ($('#dn', m).value.trim() !== c.name) return toast('الاسم غير مطابق'); await Store.set('before-restore', JSON.stringify(DB)); DB.companies = DB.companies.filter((x) => x.id !== c.id); delete DB.books[c.id]; save(); closeModal(); go('#/'); toast('تم الحذف'); };
  });
};


// ---------- account tree UI
UI.treeClosed = UI.treeClosed || {};
function treeHtml(b) {
  const used = new Set(); b.entries.forEach((e) => e.lines.forEach((l) => used.add(l.a)));
  const rows = [];
  const q = (UI.treeQ || '').trim().toLowerCase();
  const hit = new Set(), show = new Set();
  if (q) {
    b.accounts.forEach((a) => { if (a.name.toLowerCase().includes(q) || a.code.startsWith(q)) hit.add(a.id); });
    hit.forEach((id) => { let x = acc(b, id); while (x) { show.add(x.id); x = acc(b, x.parent); } });
  }
  const walk = (x) => {
    if (q && !show.has(x.id)) return;
    const ks = kids(b, x.id); const closed = q ? false : UI.treeClosed[x.id];
    const badges = (x.wallet ? '<span class="tag a">مصدر دفع</span> ' : '') + (x.sys ? '<span class="tag">حساب نظام</span> ' : '') + (x.tags ? '<span class="tag">أصناف</span> ' : '') + (x.archived ? '<span class="tag r">موقوف</span>' : '');
    const bal = x.group ? null : accBalance(b, x.id);
    const acts = [];
    if (x.group && x.level < 4) acts.push('<button class="btn sm" data-tadd="' + x.id + '">' + ic('plus', 14) + (x.level === 3 ? 'حساب' : 'مجموعة') + '</button>');
    if (x.level > 1 && !(x.group && x.key)) acts.push('<button class="btn sm" data-tmv="' + x.id + '" aria-label="نقل">' + ic('move', 14) + '</button>');
    if (!x.group && !x.sys) acts.push(x.archived ? '<button class="btn sm" data-tarc="' + x.id + '">استعادة</button>' : '<button class="btn sm r" data-tarc="' + x.id + '">' + (used.has(x.id) ? 'إيقاف' : 'حذف') + '</button>');
    if (x.group && !x.key && x.level > 1 && !ks.length) acts.push('<button class="btn sm r" data-tdel="' + x.id + '">حذف</button>');
    rows.push('<div class="it trit" data-lvl="' + x.level + '" style="padding:8px 0 8px 0;padding-right:' + ((x.level - 1) * 22) + 'px;' + (x.archived ? 'opacity:.55;' : '') + (hit.has(x.id) ? 'background:#FFF4E0;border-radius:10px;padding-left:8px;' : x.level === 1 ? 'background:#F4F3EE;border-radius:10px;padding-left:8px;' : '') + '">' +
      '<div class="row" style="gap:8px;flex:1;min-width:0;flex-wrap:nowrap">' + (x.group ? '<button class="iconbtn" data-ttg="' + x.id + '" style="width:28px;height:28px;background:transparent;color:var(--mute)" aria-label="' + (closed ? 'فتح' : 'قفل') + '">' + (closed ? '◂' : '▾') + '</button>' : '<span style="width:28px"></span>') +
      '<span class="num" style="color:var(--mute);min-width:62px;font-size:13px">' + esc(x.code) + '</span>' +
      (x.level === 1 ? '<b>' + esc(x.name) + '</b>' : '<input class="in" data-tn="' + x.id + '" value="' + esc(x.name) + '" style="height:38px;' + (x.group ? 'font-weight:600;' : '') + 'max-width:280px">') + '<span class="hide-m">' + badges + '</span></div>' +
      '<div class="row" style="gap:6px;flex-wrap:nowrap">' + (bal !== null && bal ? '<span class="num sub hide-m">' + f2(bal) + '</span>' : '') + acts.join('') + '</div></div>');
    if (x.group && !closed) ks.forEach(walk);
  };
  b.accounts.filter((a) => a.level === 1).sort((x, y) => x.code.localeCompare(y.code)).forEach(walk);
  if (q && !hit.size) return '<div class="empty">لا يوجد حساب بهذا الاسم أو الكود</div>';
  return (q ? '<div class="sub" style="margin-bottom:6px">' + hit.size + ' حسابًا مطابقًا — مظللة باللون الأصفر، مع المجموعات الأعلى منها</div>' : '') + '<div class="list">' + rows.join('') + '</div>';
}
function bindTree(r) {
  const b = book(r.cid);
  $$('[data-ttg]').forEach((el) => el.onclick = () => { UI.treeClosed[el.dataset.ttg] = !UI.treeClosed[el.dataset.ttg]; render(); });
  const tq = $('#trQ'); if (tq) tq.addEventListener('input', () => { UI.treeQ = tq.value; clearTimeout(UI._tq); UI._tq = setTimeout(() => { const y = window.scrollY; refreshKeepId('trQ'); window.scrollTo(0, y); }, 200); });
  const tx = $('#trQx'); if (tx) tx.onclick = () => { UI.treeQ = ''; render(); };
  $('#trOpen').onclick = () => { UI.treeClosed = {}; render(); };
  $('#trClose').onclick = () => { UI.treeClosed = {}; b.accounts.filter((a) => a.group && a.level >= 2).forEach((a) => UI.treeClosed[a.id] = true); render(); };
  $$('[data-tn]').forEach((el) => el.onchange = () => { const a = acc(b, el.dataset.tn); a.name = el.value.trim() || a.name; save(); toast('تم الحفظ'); });
  $$('[data-tarc]').forEach((el) => el.onclick = () => {
    const a = acc(b, el.dataset.tarc); const u = b.entries.some((e) => e.lines.some((l) => l.a === a.id)); const inCh = b.channels.some((ch) => ch.acc === a.id) || b.branches.some((x) => x.cash === a.id);
    if (a.archived) a.archived = false; else if (inCh) return toast('هذا الحساب مرتبط بقناة بيع أو خزينة فرع — غيّر الربط أولًا'); else if (u) a.archived = true; else b.accounts = b.accounts.filter((x) => x !== a);
    save(); render();
  });
  $$('[data-tdel]').forEach((el) => el.onclick = () => { b.accounts = b.accounts.filter((x) => x.id !== el.dataset.tdel); save(); render(); });
  $$('[data-tadd]').forEach((el) => el.onclick = () => {
    const p = acc(b, el.dataset.tadd); const leaf = p.level === 3;
    const opt = leaf ? (p.type === 'asset' || p.type === 'liability' ? '<button class="toggle' + (p.key === 'cash' || p.key === 'brCash' || p.key === 'custody' || p.key === 'apps' || p.key === 'cards' ? ' on' : '') + '" id="taW"><i></i>مصدر دفع / تحويل (بنك، خزينة، عهدة، بطاقة…)</button>' : p.type === 'expense' ? '<button class="toggle" id="taT"><i></i>عليه أصناف (مثل البقالة)</button>' : '') : '';
    modal('<h2>إضافة ' + (leaf ? 'حساب' : 'مجموعة') + ' تحت "' + esc(p.name) + '"</h2><div class="sub">سيكون الكود ' + esc(nextCode(b, p)) + '</div><label class="f">الاسم<input class="in" id="taN"></label>' + opt + '<div class="row"><button class="btn p" id="taOk">إضافة</button><button class="btn" data-close="1">إلغاء</button></div>', (m) => {
      $('.box [data-close]', m).onclick = closeModal;
      $$('.toggle', m).forEach((t) => t.onclick = () => t.classList.toggle('on'));
      $('#taN', m).focus();
      $('#taOk', m).onclick = () => { const n = $('#taN', m).value.trim(); if (!n) return toast('اكتب الاسم'); const ex = {}; const w = $('#taW', m), t = $('#taT', m); if (w && w.classList.contains('on')) ex.wallet = true; if (t && t.classList.contains('on')) ex.tags = true; try { addAccount(b, p.id, n, ex); save(); closeModal(); toast('تمت الإضافة'); render(); } catch (e) { toast(e.message); } };
    });
  });
  $$('[data-tmv]').forEach((el) => el.onclick = () => {
    const a = acc(b, el.dataset.tmv); const opts = b.accounts.filter((g) => g.group && g.level === a.level - 1 && g.type === a.type && g.id !== a.parent).sort((x, y) => x.code.localeCompare(y.code));
    if (!opts.length) return toast('لا يوجد موضع آخر يمكن النقل إليه');
    modal('<h2>نقل "' + esc(a.name) + '"</h2><div class="sub">سيتغير الكود حسب الموضع الجديد، ولن تتأثر الحركات.</div><select class="in" id="mvP">' + opts.map((g) => '<option value="' + g.id + '">' + esc(g.code + ' · ' + g.name) + '</option>').join('') + '</select><div class="row"><button class="btn p" id="mvOk">نقل</button><button class="btn" data-close="1">إلغاء</button></div>', (m) => {
      $('.box [data-close]', m).onclick = closeModal;
      $('#mvOk', m).onclick = () => { try { moveAccount(b, a.id, $('#mvP', m).value); save(); closeModal(); toast('تم النقل'); render(); } catch (e) { toast(e.message); } };
    });
  });
}
function vatDialog(cid) {
  const c = company(cid);
  modal('<h2>ضريبة القيمة المضافة</h2><button class="toggle' + (c.vatOn ? ' on' : '') + '" id="vOn"><i></i>الشركة مسجلة في الضريبة</button><div class="grid g-f2"><label class="f">النسبة %<input class="in num" id="vR" value="' + (c.vatRate || (COUNTRIES[c.country] || {}).vat || 0) + '"></label><label class="f">تاريخ التسجيل<input type="date" class="in" id="vF" value="' + esc(c.vatFrom || today()) + '"></label></div><div class="sub" style="line-height:1.8">تُحسب الضريبة على الحركات المؤرخة من هذا اليوم فصاعدًا فقط، ولن تتغير الحركات السابقة.</div><div class="row"><button class="btn p" id="vOk">حفظ</button><button class="btn" data-close="1">إلغاء</button></div>', (m) => {
    $('.box [data-close]', m).onclick = closeModal; $('#vOn', m).onclick = (e) => e.currentTarget.classList.toggle('on');
    $('#vOk', m).onclick = () => { const on = $('#vOn', m).classList.contains('on'); c.vatOn = on; c.vatRate = on ? num($('#vR', m).value) : c.vatRate; c.vatFrom = on ? ($('#vF', m).value || today()) : ''; save(); closeModal(); toast('تم الحفظ'); render(); };
  });
}

// ---------- closing months & late adjustments
function vClose(r) {
  const c = company(r.cid), b = book(r.cid); const last = ym(today());
  const first = firstMonth(b) < addMonths(last, -11) ? firstMonth(b) : addMonths(last, -11);
  const months = monthRange(first, last).reverse();
  const res = pnlByMonth(b, first + '-01', last + '-31');
  const adj = (b.adjust || []).slice().reverse();
  return layout(r, 'إقفال الشهور',
    '<div class="head"><div><div class="sub">' + esc(c.name) + '</div><h1>إقفال الشهور والتعديلات</h1></div></div>' +
    '<div class="note">أقفل الشهر بعد الانتهاء من حساباته وتسليم تقاريره. أي حركة جديدة أو تعديل أو حذف بتاريخ شهر مقفل يُسجَّل في شهره الفعلي، بعد تنبيهك أولًا، ويُضاف إلى قائمة التعديلات أدناه.</div>' +
    '<div class="card"><div class="tw"><table><thead><tr><th>الشهر</th><th class="l">المبيعات</th><th class="l">المصروفات</th><th class="l">الصافي</th><th>الحالة</th><th></th></tr></thead><tbody>' +
    months.map((k) => { const s = sumPnl(res, [k]); const lk = c.lock && k <= c.lock; const nAdj = (b.adjust || []).filter((a) => a.months.includes(k)).length; return '<tr><td style="font-weight:600">' + ymLabel(k) + '</td><td class="l num">' + f0(s.rev) + '</td><td class="l num">' + f0(s.exp) + '</td><td class="l num">' + f0(s.rev - s.exp) + '</td><td>' + (lk ? '<span class="tag a">' + ic('lock', 12) + ' مقفل</span>' : '<span class="tag">مفتوح</span>') + (nAdj ? ' <span class="tag w">' + nAdj + ' تعديل</span>' : '') + '</td><td class="l">' + (lk ? (k === c.lock ? '<button class="btn sm" data-unlock="' + k + '">فتح</button>' : '') : (k < last || k === last ? '<button class="btn sm p" data-lock="' + k + '">أقفل حتى هذا الشهر</button>' : '')) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
    '<div class="card grid" style="gap:10px"><h2>تعديلات على شهور مقفلة</h2>' + (adj.length ? '<div class="tw"><table><thead><tr><th>وقت التعديل</th><th>الشهر</th><th>العملية</th><th>البيان</th><th class="l">المبلغ</th></tr></thead><tbody>' + adj.map((a) => '<tr><td class="num">' + esc(a.ts.slice(0, 16).replace('T', ' ')) + '</td><td>' + a.months.map(ymLabel).join('، ') + '</td><td><span class="tag ' + (a.action === 'حذف' ? 'r' : 'w') + '">' + esc(a.action) + '</span></td><td style="white-space:normal">' + esc(a.desc) + '</td><td class="l num">' + f2(a.amount) + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="empty">لا توجد تعديلات على شهور مقفلة</div>') + '</div>');
}
AFTER.close = (r) => {
  const c = company(r.cid);
  $$('[data-lock]').forEach((el) => el.onclick = () => confirmBox('هل تريد إقفال الشهور حتى ' + ymLabel(el.dataset.lock) + '؟', 'إقفال', () => { c.lock = el.dataset.lock; save(); toast('تم الإقفال'); render(); }));
  $$('[data-unlock]').forEach((el) => el.onclick = () => confirmBox('هل تريد فتح ' + ymLabel(el.dataset.unlock) + '؟ لن تُسجَّل التعديلات عليه في القائمة بعد ذلك.', 'فتح', () => { const p = addMonths(el.dataset.unlock, -1); c.lock = p < firstMonth(book(r.cid)) ? '' : p; save(); render(); }));
};

// ---------- data, backup & health
function healthCheck() {
  const issues = [];
  DB.companies.forEach((c) => {
    const b = book(c.id); if (!b) { issues.push(c.name + ': ملف الحسابات ناقص'); return; }
    let D = 0, C = 0; const seen = new Set();
    b.entries.forEach((e) => {
      if (!entryBalanced(e)) issues.push(c.name + ': الحركة رقم ' + e.no + ' غير متوازنة');
      e.lines.forEach((l) => { D += l.dr; C += l.cr; if (!acc(b, l.a)) issues.push(c.name + ': الحركة رقم ' + e.no + ' عليها حساب محذوف'); if (l.b && !b.branches.find((x) => x.id === l.b)) issues.push(c.name + ': الحركة رقم ' + e.no + ' عليها فرع محذوف'); });
      if (e.kind === 'rev' && e.meta) { const k = e.date + '|' + e.meta.br; if (seen.has(k)) issues.push(c.name + ': إيراد مكرر للفرع نفسه يوم ' + e.date + ' (راجعه)'); seen.add(k); }
    });
    if (Math.abs(D - C) > 0.01) issues.push(c.name + ': إجمالي المدين لا يساوي الدائن');
  });
  return issues;
}
function vData() {
  const issues = healthCheck(); const fsOk = 'showSaveFilePicker' in window;
  const size = (JSON.stringify(DB).length / 1024).toFixed(0);
  return '<header class="homehead"><a class="btn sm" href="#/">' + ic('home', 16) + 'كل الشركات</a><b>البيانات والنسخ الاحتياطي</b></header><div class="homewrap" style="max-width:860px">' +
    '<div class="card grid" style="gap:12px"><h2>الحفظ</h2><div class="list"><div class="it"><span>الحفظ التلقائي على الجهاز (المتصفح)</span>' + (Store.ok ? '<span class="tag a">مفعّل</span>' : '<span class="tag r">غير مفعّل</span>') + '</div><div class="it"><span>نسخة يومية تلقائية (آخر 14 يومًا)</span>' + (Store.ok ? '<span class="tag a">مفعّل</span>' : '<span class="tag r">—</span>') + '</div><div class="it"><span>الحفظ في ملف على جهازك (مثل مجلد Google Drive)</span>' + (Store.fh && Store.fileOk ? '<span class="tag a">' + esc(Store.fh.name) + '</span>' : Store.fh ? '<span class="tag w">يحتاج إلى تفعيل</span>' : '<span class="tag">غير مرتبط</span>') + '</div><div class="it"><span>حجم البيانات</span><span class="num">' + size + ' KB</span></div></div>' +
    (fsOk ? '<div class="row">' + (Store.fh && !Store.fileOk ? '<button class="btn a" id="fhRe">تفعيل الحفظ في ' + esc(Store.fh.name) + '</button>' : '') + '<button class="btn p" id="fhNew">' + (Store.fh ? 'اختر ملفًا آخر' : 'ربط ملف حفظ') + '</button></div><div class="sub" style="line-height:1.8">اختر موضع الملف داخل مجلد Google Drive على جهازك، ليُحفظ فيه كل تعديل ويُرفع إلى Drive تلقائيًا. عند تغيير نظام التشغيل: افتح البرنامج واضغط "استرجاع من ملف" واختر الملف نفسه.</div>' : '<div class="note w">هذا المتصفح لا يدعم الحفظ المباشر في ملف (وهذا طبيعي على الهاتف). احفظ نسخة احتياطية بالزر أدناه.</div>') + '</div>' +
    '<div class="card grid" style="gap:12px"><h2>إضافة شركة من ملف</h2><p class="sub" style="margin:0;line-height:1.8">لإضافة شركة جاهزة ببياناتها (مثل ملف كومبير). لا يمسح أي شركة موجودة؛ ولو الشركة نفسها موجودة يسألك قبل الاستبدال.</p><label class="btn p" style="align-self:flex-start">' + ic('plus', 16) + 'اختيار ملف الشركة<input type="file" id="coUp" accept=".json,application/json" hidden></label></div>' +
    '<div class="card grid" style="gap:12px"><h2>نسخة احتياطية</h2><div class="row"><button class="btn p" id="bkDl">' + ic('dl', 16) + 'تحميل نسخة احتياطية</button><label class="btn">استرجاع من ملف<input type="file" id="bkUp" accept=".json,application/json" style="display:none"></label></div><div class="sub">يستبدل الاسترجاع جميع البيانات الحالية بمحتوى الملف، مع حفظ نسخة من البيانات الحالية قبله.</div><div id="snaps" class="list"></div></div>' +
    '<div class="card grid" style="gap:12px"><h2>فحص البيانات</h2>' + (issues.length ? '<div class="note r">' + issues.map(esc).join('<br>') + '</div>' : '<div class="note">✓ جميع الحركات متوازنة ولا توجد مشكلات.</div>') + '</div>' +
    '<div class="card grid" style="gap:12px"><h2>عند ظهور مشكلة</h2><div class="sub">اضغط الزر، ثم الصق النص المنسوخ في المحادثة.</div><button class="btn" id="errCp" style="align-self:flex-start">نسخ تقرير المشكلة</button><div class="sub">إصدار البرنامج ' + APP_VERSION + ' · أخطاء مسجلة: ' + ERRORS.length + '</div></div></div>';
}
AFTER.data = async () => {
  const dl = () => offerFile('نسخة-احتياطية-' + today() + '.json', new Blob([JSON.stringify(DB, null, 1)], { type: 'application/json' }));
  $('#bkDl').onclick = dl;
  $('#coUp').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d || !d.hesabatCompany || !d.company || !d.book || !Array.isArray(d.book.entries)) throw new Error('الملف ده مش ملف شركة');
      const c = d.company, ex = DB.companies.find((x) => x.id === c.id);
      const doIt = () => {
        if (ex) DB.companies = DB.companies.filter((x) => x.id !== c.id);
        DB.companies.push(c); DB.books[c.id] = d.book;
        try { migrateTree(d.book); ensureSys2(d.book); } catch (err) { }
        save(); toast('تمت إضافة ' + c.name + ' — ' + d.book.entries.length + ' قيد ✓'); go('#/c/' + c.id + '/dash'); render();
      };
      if (ex) confirmBox('شركة "' + esc(c.name) + '" موجودة بالفعل. استبدالها ببيانات الملف؟ (باقي الشركات لن تتأثر)', 'استبدال', doIt, true); else doIt();
    } catch (err) { toast('تعذّرت الإضافة: ' + err.message); }
    e.target.value = '';
  };
  $('#bkUp').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!d || !Array.isArray(d.companies) || typeof d.books !== 'object') throw new Error('هذا الملف ليس نسخة احتياطية من البرنامج');
      confirmBox('هل تريد استبدال جميع البيانات الحالية (' + DB.companies.length + ' شركة) بمحتوى هذا الملف (' + d.companies.length + ' شركة)؟', 'استرجاع', async () => { await Store.set('before-restore', JSON.stringify(DB)); DB = d; save(); toast('تم الاسترجاع'); go('#/'); render(); });
    } catch (err) { toast(err.message); }
  };
  const fhNew = $('#fhNew'); if (fhNew) fhNew.onclick = async () => { try { const h = await window.showSaveFilePicker({ suggestedName: 'حساباتي.json', types: [{ description: 'ملف بيانات', accept: { 'application/json': ['.json'] } }] }); Store.fh = h; Store.fileOk = true; await Store.set('fh', h); await Store.flush(); toast('تم ربط الملف ✓'); render(); } catch (e) { if (e.name !== 'AbortError') toast('تعذّر ربط الملف'); } };
  const fhRe = $('#fhRe'); if (fhRe) fhRe.onclick = async () => { try { const p = await Store.fh.requestPermission({ mode: 'readwrite' }); Store.fileOk = p === 'granted'; if (Store.fileOk) { await Store.flush(); toast('تم التفعيل ✓'); } render(); } catch (e) { toast('تعذّر التفعيل'); } };
  $('#errCp').onclick = async () => { const rep = JSON.stringify({ v: APP_VERSION, ua: navigator.userAgent, store: { ok: Store.ok, err: Store.err, file: !!Store.fh, fileOk: Store.fileOk }, companies: DB.companies.map((c) => ({ n: c.name, entries: (book(c.id) || { entries: [] }).entries.length })), issues: healthCheck(), errors: ERRORS.slice(-30) }, null, 1); try { await navigator.clipboard.writeText(rep); toast('تم النسخ ✓ الصقه في المحادثة'); } catch (e) { modal('<h2>انسخ هذا النص</h2><textarea class="in" style="height:240px;direction:ltr;font-size:12px">' + esc(rep) + '</textarea><button class="btn" data-close="1">قفل</button>', (m) => { $('.box [data-close]', m).onclick = closeModal; }); } };
  const snaps = await Store.snapshots(); const el = $('#snaps');
  if (el && snaps.length) el.innerHTML = '<div class="sub" style="padding-top:6px">نسخ محفوظة على الجهاز:</div>' + snaps.map((k) => '<div class="it"><span>' + (k === 'before-restore' ? 'قبل آخر استرجاع/حذف' : 'نسخة يوم ' + esc(k.slice(5))) + '</span><button class="btn sm" data-snap="' + esc(k) + '">استعادة هذه النسخة</button></div>').join('');
  $$('[data-snap]').forEach((b) => b.onclick = () => confirmBox('هل تريد استعادة البيانات كما كانت في هذه النسخة؟ (ستُحفظ البيانات الحالية قبلها)', 'استعادة', async () => { const s = await Store.get(b.dataset.snap); if (!s) return toast('النسخة غير موجودة'); const cur = JSON.stringify(DB); DB = JSON.parse(s); await Store.set('before-restore', cur); save(); toast('تمت الاستعادة'); go('#/'); }));
};

// ---------- boot
(async function boot() {
  await Store.open();
  const raw = await Store.get('db');
  if (raw) { try { DB = JSON.parse(raw); } catch (e) { ERRORS.push({ t: new Date().toISOString(), m: 'db parse: ' + e.message }); } }
  Object.values(DB.books || {}).forEach((bk) => { try { migrateTree(bk); ensureSys2(bk); } catch (e) { ERRORS.push({ t: new Date().toISOString(), m: 'migrate: ' + e.message }); } });
  const fh = await Store.get('fh');
  if (fh) { Store.fh = fh; try { Store.fileOk = (await fh.queryPermission({ mode: 'readwrite' })) === 'granted'; } catch (e) { Store.fileOk = false; } }
  UI._n = isNarrow();
  if (navigator.storage && navigator.storage.persist) { try { navigator.storage.persist(); } catch (e) { logErr(e, 'part7:206'); } }
  render();
  if (typeof Cloud !== 'undefined' && Cloud.on) Cloud.start();
})();

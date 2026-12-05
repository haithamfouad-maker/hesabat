// ================= v4.3 — installment advances + notes on prepaid balances
// ---- 1) advance paid back in N monthly installments
expCompute = hook('expCompute', expCompute, function (next, cid, E) {
  const r = next.apply(this, [].slice.call(arguments, 1));
  if (r && r.adv && !r.err && betaOn(cid) && num(E.instN) > 1) {
    const n = Math.max(2, Math.min(36, Math.round(num(E.instN)))); const s = E.instS || addMonths(ym(E.date), 1);
    r.lines[0].inst = { n, s }; r.lines[0].n += ' — تتسدد على ' + n + ' شهور من ' + ymLabel(s);
  }
  return r;
});
vExpense = hook('vExpense', vExpense, function (next, r) {
  let h = next(r);
  if (!betaOn(r.cid) || isViewer() || !EXP || !EXP.advance || !EXP.emp || UI.expTab === 'bulk') return h;
  const n = Math.round(num(EXP.instN)) || 1; const d = EXP.date || today(); const s = EXP.instS || addMonths(ym(d), 1);
  const amt = num(EXP.amount);
  const box = '<div class="card grid" style="grid-column:1/-1;gap:10px;background:var(--surf2,#F8F9FB)"><div class="row" style="gap:12px;flex-wrap:wrap"><label class="f" style="min-width:160px">تتسدد على<select class="in" data-f="instN"><option value="1"' + (n === 1 ? ' selected' : '') + '>مرة واحدة (من مرتب شهر تاريخها)</option>' + [2, 3, 4, 5, 6, 9, 12].map((k) => '<option value="' + k + '"' + (n === k ? ' selected' : '') + '>' + k + ' شهور</option>').join('') + '</select></label>' +
    (n > 1 ? '<label class="f" style="min-width:160px">أول قسط من مرتب<select class="in" data-f="instS">' + monthRange(ym(d), addMonths(ym(d), 12)).map((k) => '<option value="' + k + '"' + (k === s ? ' selected' : '') + '>' + ymLabel(k) + '</option>').join('') + '</select></label>' : '') + '</div>' +
    (n > 1 ? '<div class="sub" style="line-height:1.8">شيت المرتبات هيقترح قسط <b class="num">' + (amt > 0 ? f2(r2(amt / n)) : '—') + '</b> كل شهر لمدة ' + n + ' شهور، من مرتب <b>' + esc(ymLabel(s)) + '</b>. تقدر تعدّل الخصم في أي شهر والباقي بيتظبط لوحده.</div>' : '') + '</div>';
  const k = h.indexOf('data-adv="0">مصروف مرتبات مباشر</button></div>'); if (k < 0) return h;
  const e = h.indexOf('</div>', k) + 6;
  return h.slice(0, e) + box + h.slice(e);
});
// payroll suggestion for employees who have installment advances
function advInstLines(b, empId, end, exM) {
  const A = sysAcc(b, 'advances'); const out = []; if (!A) return out;
  b.entries.forEach((e) => { if (e.date > end || (exM && e.payM === exM)) return; e.lines.forEach((l) => { if (l.a === A.id && l.emp === empId && l.dr > 0 && l.inst) out.push({ amt: l.dr, inst: l.inst }); }); });
  return out;
}
function advSuggest(b, empId, m) {
  const end = lastDay(m); const A = sysAcc(b, 'advances').id; let due = 0, settled = 0;
  b.entries.forEach((e) => {
    if (e.date > end || e.payM === m) return;
    e.lines.forEach((l) => {
      if (l.a !== A || l.emp !== empId) return;
      if (l.cr) settled += l.cr;
      if (l.dr) { if (l.inst) { const k = monthsBetween(l.inst.s, m) + 1; due += k <= 0 ? 0 : k >= l.inst.n ? l.dr : r2(l.dr * k / l.inst.n); } else due += l.dr; }
    });
  });
  return Math.max(0, r2(due - settled));
}
const monthsBetween = (a, z) => (+z.slice(0, 4) - +a.slice(0, 4)) * 12 + (+z.slice(5, 7) - +a.slice(5, 7));
payrollRows = hook('payrollRows', payrollRows, function (next, b, m) {
  const rows = next.apply(this, [].slice.call(arguments, 1));
  rows.forEach((x) => {
    if (x.o.adv !== undefined && x.o.adv !== '') return;
    if (!advInstLines(b, x.e.id, lastDay(m), m).length) return;
    const sug = Math.min(advSuggest(b, x.e.id, m), x.outAdv); const a = r2(Math.min(sug, Math.max(0, x.gross)));
    x.adv = a; x.net = r2(x.gross - a);
  });
  return rows;
});

// ---- 2) notes: what is each prepaid / entry about
entryDesc = hook('entryDesc', entryDesc, function (next, b, e) {
  let s = next.apply(this, [].slice.call(arguments, 1));
  try {
    if (e.kind === 'exp' && e.meta && e.meta.acc && (s === 'مصروف' || s.startsWith('مصروف —') || s.startsWith('مصروف ·'))) {
      const A = acc(b, e.meta.acc); if (A) { const L = e.lines.find((l) => l.tag); s = A.name + (L ? ' · ' + L.tag : '') + (e.memo ? ' — ' + e.memo : '') + (e.meta.etype === 'prepaid' ? ' (مقدم)' : ''); }
    }
  } catch (x) { }
  return s;
});
vFollow = hook('vFollow', vFollow, function (next, r) {
  let h = next(r); if (!betaOn(r.cid)) return h;
  const b = book(r.cid); const F = fuData(b); const fmt = (d) => d.slice(8) + '/' + d.slice(5, 7) + '/' + d.slice(2, 4);
  F.unsched.forEach((x) => {
    const L = []; b.entries.forEach((e) => e.lines.forEach((l) => { if (l.a === x.a.id) L.push({ e, l }); }));
    L.sort((p, q) => q.e.date.localeCompare(p.e.date));
    const det = L.slice(0, 12).map(({ e, l }) => '<div class="sub" style="display:flex;justify-content:space-between;gap:12px;white-space:normal;margin-top:3px"><span>' + fmt(e.date) + ' · قيد ' + e.no + ' — ' + esc(entryDesc(b, e)) + (l.n ? ' <span style="opacity:.8">(' + esc(l.n) + ')</span>' : '') + '</span><b class="num' + (l.cr ? ' neg' : '') + '" style="white-space:nowrap">' + (l.dr ? f2(l.dr) : '(' + f2(l.cr) + ')') + '</b></div>').join('') + (L.length > 12 ? '<div class="sub">+ ' + (L.length - 12) + ' حركة أقدم</div>' : '');
    const cell = '<tr><td>' + esc(x.a.name) + '</td>'; const i = h.indexOf(cell); if (i < 0) return;
    h = h.slice(0, i) + '<tr><td style="white-space:normal"><b>' + esc(x.a.name) + '</b>' + det + '</td>' + h.slice(i + cell.length);
  });
  return h;
});

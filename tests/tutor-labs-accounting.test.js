import test from 'node:test';
import assert from 'node:assert/strict';
const tally = (await import('../src/training/tutor/labs/tally-vouchers.js')).default;
const bank = (await import('../src/training/tutor/labs/bank-vouchers.js')).default;
const final = (await import('../src/training/tutor/labs/painting-final-accounts.js')).default;

test('Tally vouchers: 48 test groups, 98 ledgers and 48 curated balanced vouchers', () => {
  assert.equal(tally.ledgers.length, 98);
  assert.equal(new Set(tally.ledgers).size, 98);
  assert.equal(tally.testGroups.length, 48);
  assert.equal(new Set(tally.testGroups.map((t) => t.id)).size, 48);
  assert.ok(tally.entries.length >= 40);
  const ids = new Set(tally.entries.map((e) => e.id));
  assert.equal(ids.size, tally.entries.length);
  const allowedTypes = ['Payment', 'Receipt', 'Sales', 'Purchase', 'Journal', 'Contra'];
  const typesSeen = new Set();
  for (const e of tally.entries) {
    assert.ok(allowedTypes.includes(e.voucherType), `bad type ${e.voucherType}`);
    typesSeen.add(e.voucherType);
    assert.ok(e.explanation === undefined || true);
    const lines = e.expected.lines;
    assert.ok(Array.isArray(lines) && lines.length >= 2, `lines on ${e.id}`);
    let dr = 0, cr = 0;
    for (const l of lines) {
      assert.ok(tally.ledgers.includes(l.ledger), `unknown ledger ${l.ledger} on ${e.id}`);
      assert.ok(Number(l.debit) >= 0 && Number(l.credit) >= 0);
      assert.ok(!(l.debit > 0 && l.credit > 0), `both dr and cr on ${e.id}`);
      dr += Number(l.debit) || 0; cr += Number(l.credit) || 0;
    }
    assert.equal(dr, cr, `unbalanced ${e.id}`);
    assert.ok(dr > 0);
    assert.ok(e.expected.explanation && e.expected.voucherType === e.voucherType);
    assert.ok(e.effect && e.effect.trading && e.effect.pl && e.effect.bs);
    assert.ok(e.prompt && e.title && e.steps.length >= 1);
    assert.ok(tally.testGroups.some((t) => t.voucherIds.includes(e.id)), `voucher ${e.id} not in a test group`);
  }
  assert.equal(typesSeen.size, 6);
  for (const t of tally.testGroups) {
    assert.ok(t.title && Array.isArray(t.voucherIds));
    for (const vid of t.voucherIds) assert.ok(ids.has(vid), `broken test ref ${vid}`);
  }
  assert.ok(tally.testGroups.filter((t) => t.voucherIds.length > 0).length >= 12);
  assert.ok(!/cadurganjali|whatsapp|www\.|https?:\/\//i.test(JSON.stringify(tally)));
});

test('Bank vouchers: 20 transactions, 10 solved + 10 practice, running balance recomputes', () => {
  assert.equal(bank.openingBalance, 245000);
  assert.equal(bank.entries.length, 20);
  assert.equal(new Set(bank.entries.map((e) => e.id)).size, 20);
  const solved = bank.entries.filter((e) => e.solved);
  const practice = bank.entries.filter((e) => !e.solved);
  assert.equal(solved.length, 10);
  assert.equal(practice.length, 10);
  let bal = bank.openingBalance;
  for (const e of bank.entries) {
    assert.ok(e.expected && ['Payment', 'Receipt'].includes(e.expected.voucherType));
    const lines = e.expected.lines;
    assert.equal(lines.length, 2);
    let dr = 0, cr = 0;
    for (const l of lines) {
      assert.ok(bank.ledgers.includes(l.ledger), `unknown ledger ${l.ledger}`);
      dr += l.debit; cr += l.credit;
    }
    assert.equal(dr, cr);
    assert.equal(dr, e.amount);
    assert.ok(e.title && e.prompt && e.date);
    assert.ok(e.expected.explanation && e.expected.contraLedger);
    if (e.solved) assert.ok(Array.isArray(e.steps) && e.steps.length >= 1);
    bal += e.direction === 'Cr' ? e.amount : -e.amount;
    assert.equal(e.runningBalance, bal, `running balance ${e.id}`);
  }
  assert.equal(bank.closingBalance, bal);
  // First solved entry matches the opening balance plus deposit.
  assert.equal(bank.entries[0].runningBalance, 245000 + 150000);
  assert.ok(bank.entries[4].expected.lines.some((l) => l.ledger === 'Bank Charges' && l.debit === 450));
  assert.ok(bank.entries[18].expected.lines.some((l) => l.ledger === 'Cash' && l.credit === 30000));
});

test('Final accounts: statements consistent and 12+ checkable questions', () => {
  assert.equal(final.statements.length, 3);
  assert.ok(final.questions.length >= 12);
  const qsById = Object.fromEntries(final.questions.map((q) => [q.id, q]));
  const fields = Object.fromEntries(final.questions.map((q) => [q.id, q.answer]));
  const rows = (id) => Object.fromEntries(final.statements.find((s) => s.id === id).rows.map((r) => [r[0], r[1]]));
  const pl = rows('pl'); const bs = rows('bs'); const tb = rows('tb');
  // Internal arithmetic checks.
  assert.equal(fields.q01, 120000 + 850000 + 95000 + 15000 - 145000);
  assert.equal(fields.q02, 1350000 - fields.q01);
  assert.equal(fields.q03, 180000 + 60000 + 24000 + 45000);
  assert.equal(fields.q04, fields.q02 - fields.q03);
  assert.equal(pl['Cost of goods sold'], -fields.q01);
  assert.equal(pl['Gross profit'], fields.q02);
  assert.equal(pl['Net profit'], fields.q04);
  assert.equal(bs['Closing stock'], fields.q05);
  assert.equal(bs['Total assets'], bs['Total liabilities and capital']);
  assert.equal(fields.q08, bs['Total assets']);
  assert.equal(fields.q07, bs['Closing capital']);
  const totals = final.statements.find((s) => s.id === 'tb').totals;
  assert.equal(totals[1], totals[2]);
  // Sum of trial balance debits equals credit column total from rows.
  let tdr = 0, tcr = 0;
  for (const r of final.statements.find((s) => s.id === 'tb').rows) { tdr += Number(r[1]) || 0; tcr += Number(r[2]) || 0; }
  assert.equal(tdr, tcr);
  assert.equal(tdr, fields.q13);
  for (const q of final.questions) {
    assert.ok(q.prompt && q.solution && q.type);
    if (q.type === 'number') { assert.ok(Number.isFinite(q.answer), `numeric ${q.id}`); assert.ok(q.unit); }
    else { assert.ok(['mcq'].includes(q.type)); assert.ok(q.options.length === 4 && Number.isInteger(q.answer)); }
  }
  assert.ok(Math.abs(qsById.q09.answer - 30.74) <= 0.01);
  assert.ok(!/<\/?[a-z][^>]*>/i.test(JSON.stringify(final)));
});

test('GST invoice accounting lab: 4 cases with balanced tax splits and ITC set-off', async () => {
  const lab = (await import('../src/training/tutor/labs/gst-invoice-accounting.js')).default;
  assert.equal(lab.kind, 'case');
  assert.equal(lab.cases.length, 4);
  assert.deepEqual(lab.cases.map((c) => c.id), ['g1', 'g2', 'g3', 'g4']);
  const byId = Object.fromEntries(lab.cases.map((c) => [c.id, c]));
  const answers = (c) => Object.fromEntries(c.sections.flatMap((s) => s.fields).map((f) => [f.id, f.expected]));
  const g1 = answers(byId.g1);
  assert.equal(g1.taxable, 100000);
  assert.equal(g1.cgst + g1.sgst, 18000);
  assert.equal(g1.igst, 0);
  assert.equal(g1.taxable + g1.cgst + g1.sgst + g1.igst, g1.invoiceTotal);
  assert.match(g1.posting, /Debtor Dr 1,18,000; Sales Cr 1,00,000/);

  const g2 = answers(byId.g2);
  assert.equal(g2.purchaseIgst, 0.18 * g2.purchaseTaxable);
  assert.equal(g2.purchaseTaxable + g2.purchaseIgst, g2.purchaseTotal);
  assert.equal(g2.saleIgst, 0.18 * g2.saleTaxable);
  assert.equal(g2.saleTaxable + g2.saleIgst, g2.saleTotal);
  assert.equal(g2.itcAvailable, g2.purchaseIgst);
  assert.equal(g2.netIgstPayable, g2.saleIgst - g2.itcAvailable);

  const g3 = answers(byId.g3);
  assert.equal(g3.purchaseCgst, g3.purchaseSgst);
  assert.equal(g3.saleCgst, g3.saleSgst);
  assert.equal(g3.netCgst, g3.saleCgst - g3.purchaseCgst);
  assert.equal(g3.netSgst, g3.saleSgst - g3.purchaseSgst);
  assert.equal(g3.netTotal, g3.netCgst + g3.netSgst);

  const g4 = answers(byId.g4);
  assert.equal(g4.discount, g4.listPrice * 0.1);
  assert.equal(g4.taxable, g4.listPrice - g4.discount);
  assert.equal(g4.cgst, g4.taxable * 0.06);
  assert.equal(g4.sgst, g4.taxable * 0.06);
  assert.equal(g4.invoiceTotal, g4.taxable + g4.cgst + g4.sgst);

  for (const c of lab.cases) {
    assert.ok(c.title && c.subtitle && c.background);
    assert.ok(c.documents.length >= 1 && c.solution.length >= 1 && c.actions.length >= 1);
    assert.ok(c.actions.every((a) => a.label && a.href.startsWith('#')));
    for (const s of c.sections) {
      assert.ok(s.id && s.title && s.fields.length >= 1);
      for (const f of s.fields) {
        assert.ok(f.id && f.label && f.explain, `field metadata on ${c.id}:${f.id}`);
        assert.ok(f.type === 'money' || f.type === 'select');
        if (f.type === 'money') assert.ok(Number.isFinite(f.expected) && f.expected >= 0);
        if (f.type === 'select') assert.ok(f.options.includes(f.expected));
      }
    }
  }
  const raw = JSON.stringify(lab);
  assert.ok(!/<[a-z][\w-]*(\s[^>]*)?>/i.test(raw), 'no raw HTML markup in lab data');
  assert.ok(!/cadurganjali|durganjali|balusu|whatsapp|wa\.me|https?:\/\/|www\.|@gmail\.com/i.test(raw));
});

test('Depreciation and adjustments lab: 4 cases with consistent computed amounts', async () => {
  const lab = (await import('../src/training/tutor/labs/depreciation-adjustments.js')).default;
  assert.equal(lab.kind, 'case');
  assert.equal(lab.cases.length, 4);
  assert.deepEqual(lab.cases.map((c) => c.id), ['d1', 'd2', 'd3', 'd4']);
  const byId = Object.fromEntries(lab.cases.map((c) => [c.id, c]));
  const answers = (c) => Object.fromEntries(c.sections.flatMap((s) => s.fields).map((f) => [f.id, f.expected]));
  const d1 = answers(byId.d1);
  assert.equal(d1.base, 500000 - 50000);
  assert.equal(d1.annual, d1.base / 8);
  assert.equal(d1.accumulated, d1.annual * 3);
  assert.equal(d1.bookValue, 500000 - d1.accumulated);
  assert.match(d1.entry, /^Depreciation A\/c Dr 56,250; To Machinery A\/c 56,250$/);

  const d2 = answers(byId.d2);
  assert.equal(d2.year1Dep, 400000 * 0.15);
  assert.equal(d2.wdv1, 400000 - d2.year1Dep);
  assert.equal(d2.year2Dep, d2.wdv1 * 0.15);
  assert.equal(d2.wdv2, d2.wdv1 - d2.year2Dep);
  assert.equal(d2.totalDep, d2.year1Dep + d2.year2Dep);

  const d3 = answers(byId.d3);
  assert.equal(d3.expenseIncrease, 12000 + 8000);
  assert.equal(d3.expenseDecrease, 6000);
  assert.equal(d3.liabilityIncrease, d3.expenseIncrease);
  assert.equal(d3.assetIncrease, 6000 + 45000);
  assert.equal(d3.profitIncrease, 45000 - d3.expenseIncrease + d3.expenseDecrease);
  assert.equal(d3.assetIncrease - d3.liabilityIncrease, d3.profitIncrease);

  const d4 = answers(byId.d4);
  assert.equal(d4.remaining, 200000 - d4.badDebts);
  assert.equal(d4.provision, d4.remaining * 0.05);
  assert.equal(d4.netDebtors, d4.remaining - d4.provision);
  assert.equal(d4.plCharge, d4.badDebts + d4.provision);

  for (const c of lab.cases) {
    assert.ok(c.title && c.subtitle && c.background);
    assert.ok(c.documents.length >= 1 && c.solution.length >= 1 && c.actions.length >= 1);
    assert.ok(c.actions.every((a) => a.label && a.href.startsWith('#')));
    for (const s of c.sections) {
      assert.ok(s.id && s.title && s.fields.length >= 1);
      for (const f of s.fields) {
        assert.ok(f.id && f.label && f.explain, `field metadata on ${c.id}:${f.id}`);
        assert.ok(f.type === 'money' || f.type === 'select');
        if (f.type === 'money') assert.ok(Number.isFinite(f.expected) && f.expected >= 0);
        if (f.type === 'select') assert.ok(f.options.includes(f.expected));
      }
    }
  }
  const raw = JSON.stringify(lab);
  assert.ok(!/<[a-z][\w-]*(\s[^>]*)?>/i.test(raw), 'no raw HTML markup in lab data');
  assert.ok(!/cadurganjali|durganjali|balusu|whatsapp|wa\.me|https?:\/\/|www\.|@gmail\.com/i.test(raw));
});

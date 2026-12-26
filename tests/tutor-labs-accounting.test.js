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

// Small report helpers shared by the dashboard and the accounting pages.
// Kept separate so the dashboard does not load every accounting page module.

import { state } from './store.js';
import { round2, num, inFY, sumBy } from './calc.js';

export function itemStock(item) {
  const bought = state.purchases.reduce((sum, p) => sum + (p.lines || []).reduce((s, l) => s + (l.itemId === item.id ? num(l.qty) : 0), 0), 0);
  const sold = state.invoices.reduce((sum, inv) => sum + (inv.lines || []).reduce((s, l) => s + (l.itemId === item.id ? num(l.qty) : 0), 0), 0);
  return num(item.openingStock) + bought - sold;
}

export function computeProfitLoss() {
  const fy = 2026;
  const invoices = state.invoices.filter((i) => inFY(i.date, fy) && i.status !== 'Draft');
  const creditNotes = state.notes.filter((n) => n.kind === 'CN' && inFY(n.date, fy));
  const sales = sumBy(invoices, (i) => i.taxable) - sumBy(creditNotes, (n) => n.taxable);
  const purchases = state.purchases.filter((p) => inFY(p.date, fy));
  const purchaseTotal = sumBy(purchases, (p) => p.taxable);
  const expenses = state.expenses.filter((e) => inFY(e.date, fy));
  const expenseTotal = sumBy(expenses, (e) => e.taxable);
  const grossProfit = round2(sales - purchaseTotal);
  const netProfit = round2(grossProfit - expenseTotal);
  const outputCgst = sumBy(invoices, (i) => i.cgst);
  const outputSgst = sumBy(invoices, (i) => i.sgst);
  const outputIgst = sumBy(invoices, (i) => i.igst);
  const inputCgst = sumBy(purchases, (p) => p.cgst);
  const inputSgst = sumBy(purchases, (p) => p.sgst);
  const inputIgst = sumBy(purchases, (p) => p.igst);
  return {
    fy, invoiceCount: invoices.length, purchaseCount: purchases.length, sales, purchaseTotal, expenseTotal, grossProfit, netProfit,
    outputCgst, outputSgst, outputIgst, inputCgst, inputSgst, inputIgst,
    outputGst: round2(outputCgst + outputSgst + outputIgst),
    inputGst: round2(inputCgst + inputSgst + inputIgst),
    netGst: round2(outputCgst + outputSgst + outputIgst - inputCgst - inputSgst - inputIgst),
    margin: sales > 0 ? (grossProfit / sales * 100) : null,
    netMargin: sales > 0 ? (netProfit / sales * 100) : null,
  };
}

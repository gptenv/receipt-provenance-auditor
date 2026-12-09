const MAX_ROWS = 5000;
const money = value => Number(Number(value).toFixed(2));
const clean = value => String(value ?? '').trim();
const ownTransferWords = /\b(own account|between accounts|internal transfer|self transfer|coinbase|exchange|wallet transfer|cash withdrawal|cash deposit)\b/i;
const incomeWords = /\b(invoice|customer payment|client payment|service payment|subscription|sponsor|sponsorship|payout|settlement|marketplace sale|order payment|donation)\b/i;
const refundWords = /\b(refund|chargeback reversal|reversal)\b/i;

function classify(row, ownAccounts) {
  const description = clean(row.description ?? row.memo ?? row.name);
  const counterparty = clean(row.counterparty ?? row.merchant);
  const label = `${description} ${counterparty}`;
  const explicitOwn = ownAccounts.some(value => value && label.toLowerCase().includes(value.toLowerCase()));
  if (explicitOwn || ownTransferWords.test(label)) {
    const conversion = /coinbase|exchange|crypto|usdc|wallet/i.test(label);
    return { category: conversion ? 'asset_conversion_or_exchange' : 'internal_transfer', confidence: explicitOwn ? 'high' : 'medium', basis: explicitOwn ? 'matched_user_supplied_own_account' : 'transfer_or_exchange_keyword' };
  }
  if (refundWords.test(label)) return { category: 'refund_or_reversal', confidence: 'medium', basis: 'refund_keyword' };
  if (incomeWords.test(label) && Number(row.amount) > 0) return { category: 'candidate_external_receipt', confidence: 'medium', basis: 'positive_credit_with_payment_keyword' };
  if (Number(row.amount) > 0) return { category: 'unclassified_credit', confidence: 'low', basis: 'positive_amount_without_receipt_evidence' };
  return { category: 'outflow_or_non_income', confidence: 'medium', basis: 'zero_or_negative_amount' };
}

export function analyzeRevenueProvenance(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Request must be a JSON object.');
  if (!Array.isArray(input.transactions) || input.transactions.length === 0 || input.transactions.length > MAX_ROWS) throw new Error(`transactions must contain 1 to ${MAX_ROWS} rows.`);
  const ownAccounts = Array.isArray(input.own_accounts) ? input.own_accounts.map(clean).filter(Boolean).slice(0, 100) : [];
  const rows = input.transactions.map((row, index) => {
    if (!row || typeof row !== 'object' || row.amount === null || row.amount === undefined || !Number.isFinite(Number(row.amount))) throw new Error(`transactions[${index}].amount must be a number.`);
    const amount = Number(row.amount);
    const currency = clean(row.currency || 'CAD').toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) throw new Error(`transactions[${index}].currency must be a three-letter code.`);
    return { id: clean(row.id) || `row-${index + 1}`, date: clean(row.date) || null, description: clean(row.description ?? row.memo ?? row.name).slice(0, 300), counterparty: clean(row.counterparty ?? row.merchant).slice(0, 200) || null, amount: money(amount), currency, ...classify(row, ownAccounts) };
  });
  const totals = {};
  for (const row of rows) {
    const bucket = totals[row.currency] ??= { candidate_external_receipts: 0, unclassified_credits: 0, excluded_internal_or_asset_moves: 0, outflows_or_other: 0 };
    if (row.category === 'candidate_external_receipt') bucket.candidate_external_receipts = money(bucket.candidate_external_receipts + row.amount);
    else if (row.category === 'unclassified_credit') bucket.unclassified_credits = money(bucket.unclassified_credits + row.amount);
    else if (['internal_transfer', 'asset_conversion_or_exchange', 'refund_or_reversal'].includes(row.category)) bucket.excluded_internal_or_asset_moves = money(bucket.excluded_internal_or_asset_moves + Math.abs(row.amount));
    else bucket.outflows_or_other = money(bucket.outflows_or_other + Math.abs(row.amount));
  }
  return { transaction_count: rows.length, totals_by_currency: totals, rows, determination: 'Heuristic classification only. Candidate receipts are not proof of earned, cleared, withdrawable, or tax-reportable income. Confirm payer identity, settlement, refunds, fees, and account ownership against primary records.', privacy: 'Input rows are processed in memory and are not stored by this service.' };
}

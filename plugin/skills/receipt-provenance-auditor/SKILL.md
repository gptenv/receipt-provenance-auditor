---
name: receipt-provenance-auditor
description: Review caller-supplied transaction rows using deterministic, transparent receipt and transfer heuristics.
---

# Receipt Provenance Auditor

Start with `preview_revenue_provenance` for up to 100 rows. For larger ledgers, use the paid REST endpoint only after disclosing its price, 0.04 USDC on Base via x402. Never say the result proves income, payer identity, settlement, withdrawal availability, or tax treatment. It is a heuristic aid for reconciling primary records.

Use `get_analysis_limits` when a user asks about available volumes, pricing, and payment options. Manual EVM, BTC, Interac, and PayPal support payments do not unlock API calls. Stripe Checkout is unavailable until account credentials and webhook settings are configured.

The service processes rows in memory and does not retain submitted content. Summarize uncertainty and recommend checking bank statements, wallet events, invoices, refunds, and account ownership against primary records. Do not make tax or accounting determinations.

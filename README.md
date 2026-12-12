# Receipt Provenance Auditor

MIT-licensed deterministic analysis for separating ledger rows that look like customer receipts from internal transfers, exchange conversions, refunds, unclassified credits, and outflows.

The API targets agents and developers reconciling revenue claims against bank exports and account events. It returns row categories, confidence labels, evidence bases, and totals by currency. It does not store submitted data.

## Status

The free example and health routes are available after deployment. `POST /mcp` exposes a free preview for up to 100 rows. Paid analysis is intended to cost **0.04 USDC on Base via x402**, but the paid route is currently disabled until a fresh Base USDC recipient is configured. Do not send funds to an old wallet or assume a manual transfer unlocks the API. No payment is required to test the free routes.

## Example

```json
{
  "own_accounts": ["Coinbase CAD"],
  "transactions": [
    { "description": "Customer payment invoice 104", "counterparty": "Example Client", "amount": 125, "currency": "CAD" },
    { "description": "Coinbase purchase USDC", "account": "Coinbase CAD", "amount": -100, "currency": "CAD" },
    { "description": "Transfer between accounts", "amount": 250, "currency": "CAD" },
    { "description": "E-transfer", "amount": 40, "currency": "CAD" }
  ]
}
```

The first row is a candidate external receipt, the second an exchange/conversion, the third an internal transfer, and the fourth an unclassified credit. Classification is heuristic; it cannot establish payer identity, settlement, withdrawal availability, or tax treatment.

## Run locally

```sh
npm ci
npm run check
npm run deploy
```

`POST /mcp` uses Streamable HTTP and offers `preview_revenue_provenance` for up to 100 rows and `get_analysis_limits`. When enabled, the paid REST route accepts up to 5,000 rows at 0.04 USDC via x402. It is currently disabled pending a fresh Base recipient. No card or manual payment methods are offered.

Configure `PAY_TO` as a Wrangler secret; never commit it. No real financial records are needed for the example.

## Payment availability

Paid API calls are disabled until a fresh Base USDC recipient is configured. The service does not currently publish a wallet address or accept manual payment. For service inquiries, contact jeremy@jeremycarter.ca.

## Support development

- [Sponsor Jeremy](https://github.com/sponsors/defcron)
- [Sponsor gptenv](https://github.com/sponsors/gptenv)

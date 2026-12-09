# Receipt Provenance Auditor

MIT-licensed deterministic analysis for separating ledger rows that look like customer receipts from internal transfers, exchange conversions, refunds, unclassified credits, and outflows.

The API targets agents and developers reconciling revenue claims against bank exports and account events. It returns row categories, confidence labels, evidence bases, and totals by currency. It does not store submitted data.

## Status

The free example and health routes are available after deployment. The paid route is planned at `POST /v1/analyze` for **0.04 USDC on Base via x402**. It intentionally returns HTTP 503 until a fresh recipient address is configured. Do not use the old exposed address.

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

Configure `PAY_TO` only after receiving a fresh Base address. Wrangler secrets/config are not included in Git. No real financial records are needed for the example.

Support: jeremy@jeremycarter.ca

## Support development

- [Sponsor Jeremy](https://github.com/sponsors/defcron)
- [Sponsor gptenv](https://github.com/sponsors/gptenv)

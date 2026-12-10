# Receipt Provenance Auditor

MIT-licensed deterministic analysis for separating ledger rows that look like customer receipts from internal transfers, exchange conversions, refunds, unclassified credits, and outflows.

The API targets agents and developers reconciling revenue claims against bank exports and account events. It returns row categories, confidence labels, evidence bases, and totals by currency. It does not store submitted data.

## Status

The free example and health routes are available after deployment. `POST /v1/analyze` costs **0.04 USDC on Base via x402**. The production Worker currently has the recipient secret configured. `POST /mcp` exposes a free preview for up to 100 rows; paid analysis remains REST x402 only. No real payment is required to test either free route.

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

`POST /mcp` uses Streamable HTTP and offers `preview_revenue_provenance` for up to 100 rows and `get_analysis_limits`. The paid REST route accepts up to 5,000 rows at 0.04 USDC via x402. No Stripe Checkout is currently enabled: the SaladFinder Stripe connector requires reauthentication and no API/webhook secrets are configured. Stripe payment methods require at least US$0.50 per transaction, so direct card checkout would need different pricing from x402; no card payment is currently accepted by this Worker.

Configure `PAY_TO` as a Wrangler secret; never commit it. No real financial records are needed for the example.

## Payment methods

Automated access is available only through the 0.04 USDC Base x402 route. EVM transfers to the listed wallet, Bitcoin, Interac e-Transfer, and PayPal are manual support payments; they do not automatically unlock API calls. Manual payments can be reconciled by email.

- EVM wallet: `0x8CDcbCAC0453b1e94aFf0DDB552d409fea6b7F9F`
- Bitcoin: `bc1q7x4n86m5u8lkekzlqjwqnx2fdjdzm0elgwuud5`
- Interac e-Transfer or PayPal: `jeremy@jeremycarter.ca`

Support: jeremy@jeremycarter.ca

## Support development

- [Sponsor Jeremy](https://github.com/sponsors/defcron)
- [Sponsor gptenv](https://github.com/sponsors/gptenv)

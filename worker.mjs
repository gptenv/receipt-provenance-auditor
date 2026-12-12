import { Hono } from 'hono';
import { HTTPFacilitatorClient } from '@x402/core/server';
import { ExactEvmScheme } from '@x402/evm/exact/server';
import { bazaarResourceServerExtension, declareDiscoveryExtension } from '@x402/extensions/bazaar';
import { paymentMiddleware, x402ResourceServer } from '@x402/hono';
import { analyzeRevenueProvenance } from './core.mjs';
import { McpServer, WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/server';
import { z } from 'zod';

const name = 'Receipt Provenance Auditor';
const operationId = 'analyze_revenue_provenance';
const path = '/v1/analyze';
const network = 'eip155:8453';
const price = '0.04';
const baseUsdc = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const example = { own_accounts: ['Coinbase CAD'], transactions: [
  { id: 'invoice-104', date: '2026-12-08', description: 'Customer payment invoice 104', counterparty: 'Example Client', account: 'Chequing', amount: 125, currency: 'CAD' },
  { id: 'exchange-buy', date: '2026-12-08', description: 'Coinbase purchase USDC', account: 'Coinbase CAD', amount: -100, currency: 'CAD' },
  { id: 'transfer', date: '2026-12-08', description: 'Transfer between accounts', amount: 250, currency: 'CAD' },
  { id: 'unknown', date: '2026-12-08', description: 'E-transfer', amount: 40, currency: 'CAD' },
] };
const schema = { type: 'object', required: ['transactions'], additionalProperties: false, properties: {
  own_accounts: { type: 'array', items: { type: 'string' }, maxItems: 100 },
  transactions: { type: 'array', minItems: 1, maxItems: 5000, items: { type: 'object', required: ['amount'], properties: {
    id: { type: 'string' }, date: { type: 'string' }, description: { type: 'string' }, memo: { type: 'string' }, name: { type: 'string' }, counterparty: { type: 'string' }, merchant: { type: 'string' }, account: { type: 'string' }, amount: { type: 'number' }, currency: { type: 'string' },
  } } },
} };
const app = new Hono();
const paymentServer = new x402ResourceServer(new HTTPFacilitatorClient({ url: 'https://facilitator.payai.network' })).register(network, new ExactEvmScheme()).registerExtension(bazaarResourceServerExtension);
let activeRecipient;
let pay;

app.get('/', c => c.html(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${name}</title><style>body{max-width:54rem;margin:3rem auto;padding:0 1.2rem;font:1rem/1.55 system-ui;color:#171717}pre{background:#f4f4f5;padding:1rem;overflow:auto}</style><main><h1>${name}</h1><p>Classify ledger rows as candidate customer receipts, internal transfers, exchange conversions, refunds, unclassified credits, or outflows—with row-by-row evidence and per-currency totals.</p><p>For agents, developers, and small operators reconciling revenue claims against bank exports and wallet events.</p><p><strong>${/^0x[a-f0-9]{40}$/i.test(c.env.PAY_TO ?? '') ? 'US$0.04 USDC per analysis on Base via x402.' : 'Paid calls are disabled until a recipient is configured.'}</strong> A free sample is available at <a href="/example">/example</a>.</p><p>Deterministic heuristic only; not accounting or tax advice. Candidate receipts are not proof of cleared income. Input is processed in memory and not stored.</p><p><a href="/example">Free example</a> · <a href="/payments">Payment methods</a> · <a href="/openapi.json">API schema</a> · <a href="/llms.txt">Agent instructions</a> · <a href="https://github.com/gptenv/receipt-provenance-auditor">MIT source</a></p><p><a href="https://github.com/sponsors/defcron">Sponsor Jeremy</a> · <a href="https://github.com/sponsors/gptenv">Sponsor gptenv</a></p><h2>API</h2><pre>POST /v1/analyze
Content-Type: application/json

${JSON.stringify(example, null, 2)}</pre><p><a href="mailto:jeremy@jeremycarter.ca">Contact</a></p></main></html>`));
app.get('/health', c => c.json({ status: 'ok', paid_route: /^0x[a-f0-9]{40}$/i.test(c.env.PAY_TO ?? '') ? 'configured' : 'disabled_until_recipient_is_set' }));
app.get('/payments', c => {
  const enabled = /^0x[a-f0-9]{40}$/i.test(c.env.PAY_TO ?? '');
  const status = enabled ? `Paid analysis costs US$${price} in USDC on Base through x402; checkout details are returned by the API.` : 'Paid API calls are currently disabled while the Base USDC recipient is being updated. Do not send funds to a wallet address or assume a manual transfer unlocks the API.';
  return c.html(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Payments · ${name}</title><style>body{max-width:54rem;margin:3rem auto;padding:0 1.2rem;font:1rem/1.55 system-ui;color:#171717}</style><main><h1>Payment methods</h1><p>${status}</p><p>Contact <a href="mailto:jeremy@jeremycarter.ca">jeremy@jeremycarter.ca</a> for service inquiries. No payment is required for the free preview.</p><p><a href="/">Home</a> · <a href="/example">Free example</a></p></main></html>`);
});
app.get('/example', c => c.json({ request: example, result: analyzeRevenueProvenance(example) }));
app.all('/mcp', async c => {
  const server = new McpServer({ name: 'receipt-provenance-auditor', version: '1.0.0' }, { instructions: 'Analyze caller-supplied synthetic or real ledger rows using deterministic heuristics. Start with preview_revenue_provenance, which accepts up to 100 rows for free. Results are candidate classifications only, not proof of income or tax advice. Inputs are processed in memory and not retained.' });
  server.registerTool('preview_revenue_provenance', { title: 'Free ledger provenance preview', description: 'Classify 1 to 100 supplied transaction rows with heuristic evidence labels and per-currency totals. No payment or data retention.', inputSchema: { own_accounts: z.array(z.string()).max(100).optional(), transactions: z.array(z.object({ id: z.string().optional(), date: z.string().optional(), description: z.string().optional(), memo: z.string().optional(), name: z.string().optional(), counterparty: z.string().optional(), merchant: z.string().optional(), account: z.string().optional(), amount: z.number(), currency: z.string().optional() })).min(1).max(100) }, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }, async input => {
    try { const report = analyzeRevenueProvenance(input); return { structuredContent: report, content: [{ type: 'text', text: JSON.stringify(report) }] }; }
    catch (error) { return { isError: true, content: [{ type: 'text', text: error.message }] }; }
  });
  server.registerTool('get_analysis_limits', { title: 'Get service limits and pricing', description: 'Return the free preview limits and current paid-route availability.', inputSchema: {} }, async () => ({ content: [{ type: 'text', text: JSON.stringify({ free_preview_rows: 100, paid_analysis_rows: 5000, paid_route: /^0x[a-f0-9]{40}$/i.test(c.env.PAY_TO ?? '') ? 'POST /v1/analyze' : 'disabled_until_fresh_base_usdc_recipient_is_configured', price_when_enabled: '0.04 USDC on Base via x402', manual_payment_methods: 'not currently offered', stripe_checkout: 'unavailable', manual_payments_unlock_api: false }) }] }));
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  try { await server.connect(transport); return await transport.handleRequest(c.req.raw); }
  finally { await server.close(); }
});
app.get('/llms.txt', c => c.text(`# ${name}\n\nDeterministic categorization of transaction rows. Heuristic only; cannot prove earned income or tax treatment.\n\n- MCP: ${new URL('/mcp', c.req.url).href}; free preview covers up to 100 rows.\n- Example: ${new URL('/example', c.req.url).href}\n- OpenAPI: ${new URL('/openapi.json', c.req.url).href}\n- Paid route: ${/^0x[a-f0-9]{40}$/i.test(c.env.PAY_TO ?? '') ? `POST ${new URL(path, c.req.url).href}; ${price} USDC on Base via x402.` : 'disabled until a fresh Base USDC recipient is configured; no payment address is published.'}\n- Input rows are processed in memory and not retained.\nSupport: jeremy@jeremycarter.ca\n`));
app.get('/openapi.json', c => c.json({ openapi: '3.1.0', info: { title: name, version: '1.0.0', description: 'Heuristic revenue provenance categorization. Not proof of income.' }, paths: { [path]: { post: { operationId, summary: 'Classify supplied ledger transactions', ...( /^0x[a-f0-9]{40}$/i.test(c.env.PAY_TO ?? '') ? { 'x-payment-info': { protocols: [{ x402: {} }], price: { mode: 'fixed', currency: 'USD', amount: price } } } : {}), requestBody: { required: true, content: { 'application/json': { schema, example } } }, responses: { 200: { description: 'Classified rows and totals' }, 400: { description: 'Invalid request' }, 402: { description: /^0x[a-f0-9]{40}$/i.test(c.env.PAY_TO ?? '') ? `Requires ${price} USDC on Base via x402` : 'Not currently available' }, 503: { description: 'Payment configuration unavailable' } } } } } }));
app.get('/.well-known/x402', async c => {
  const recipient = c.env.PAY_TO;
  if (!/^0x[a-f0-9]{40}$/i.test(recipient ?? '')) return c.json({ x402Version: 2, name, resources: [] }, 200, { 'Cache-Control': 'no-store' });
  const resource = { url: new URL(path, c.req.url).href, method: 'POST', description: 'Classify ledger rows by revenue provenance; heuristic only.', network, price_usdc: price, example_url: new URL('/example', c.req.url).href, probe_body: example };
  resource.accepts = [{ scheme: 'exact', network, payTo: recipient, ...(await new ExactEvmScheme().parsePrice(`$${price}`, network)) }];
  return c.json({ x402Version: 2, name, resources: [resource] });
});
app.get('/.well-known/agent.json', c => {
  const recipient = c.env.PAY_TO;
  if (!/^0x[a-f0-9]{40}$/i.test(recipient ?? '')) return c.json({ error: 'Payment configuration unavailable.' }, 503, { 'Cache-Control': 'no-store' });
  return c.json({ version: '1.3', origin: new URL(c.req.url).hostname, display_name: name, description: 'Evidence-basis classification. Heuristic only; not proof of income.', payout_address: recipient, payments: { x402: { networks: [{ network: 'base', asset: 'USDC', contract: baseUsdc }] } }, intents: [{ name: operationId, description: 'Classify supplied ledger rows.', endpoint: path, method: 'POST', price: { amount: 0.04, currency: 'USDC', model: 'per_call', network: 'base' } }] }, 200, { 'Cache-Control': 'no-store' });
});
app.post(path, async (c, next) => {
  const signed = c.req.header('payment-signature');
  if (signed) {
    try { c.set('result', analyzeRevenueProvenance(await c.req.json())); }
    catch (error) { return c.json({ error: error.message }, 400); }
  }
  const recipient = c.env.PAY_TO;
  if (!/^0x[a-f0-9]{40}$/i.test(recipient ?? '')) return c.json({ error: 'Paid endpoint disabled until a valid recipient is configured.' }, 503, { 'Cache-Control': 'no-store' });
  if (activeRecipient !== recipient) {
    pay = paymentMiddleware({ [`POST ${path}`]: { accepts: { scheme: 'exact', network, payTo: recipient, price: `$${price}` }, description: `${name}: deterministic revenue provenance analysis`, mimeType: 'application/json', serviceName: name, extensions: declareDiscoveryExtension({ bodyType: 'json', inputSchema: schema, input: example, output: { example: analyzeRevenueProvenance(example) } }) } }, paymentServer);
    activeRecipient = recipient;
  }
  const response = await pay(c, next);
  if (response) return response;
  if (c.res.status === 200 && c.res.headers.has('payment-response')) {
    try { const receipt = JSON.parse(atob(c.res.headers.get('payment-response'))); if (receipt?.success === true) console.info(JSON.stringify({ event: 'x402_settlement_response', route: path, gross_usdc: price, tx: receipt.transaction })); } catch { /* Ignore unverified receipt data. */ }
  }
});
app.post(path, c => c.get('result') ? c.json(c.get('result')) : c.json({ error: 'A valid x402 payment signature is required.' }, 402));

export default app;

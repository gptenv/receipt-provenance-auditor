import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../worker.mjs';

const recipient='0x8CDcbCAC0453b1e94aFf0DDB552d409fea6b7F9F';

test('free sample remains available and public page reports configured price',async()=>{
  const env={PAY_TO:recipient};
  const sample=await app.request('/example',{},env);
  assert.equal(sample.status,200);
  assert.ok((await sample.json()).result);
  const home=await app.request('/',{},env);
  assert.equal(home.status,200);
  assert.match(await home.text(),/US\$0\.04 USDC per analysis on Base via x402/);
});

test('health and discovery publish the configured Base recipient and price',async()=>{
  const env={PAY_TO:recipient};
  const health=await(await app.request('/health',{},env)).json();
  assert.equal(health.paid_route,'configured');
  const x402=await(await app.request('/.well-known/x402',{},env)).json();
  assert.equal(x402.resources.length,1);
  assert.equal(x402.resources[0].accepts[0].payTo,recipient);
  assert.equal(x402.resources[0].accepts[0].network,'eip155:8453');
  const agent=await(await app.request('/.well-known/agent.json',{},env)).json();
  assert.equal(agent.payout_address,recipient);
  assert.equal(agent.intents[0].price.amount,0.04);
});

test('paid analysis challenges unsigned callers and fails closed without recipient',async()=>{
  const body=JSON.stringify({transactions:[{description:'Customer payment invoice 104',amount:125,currency:'CAD'}]});
  const disabled=await app.request('/v1/analyze',{method:'POST',headers:{'content-type':'application/json'},body},{});
  assert.equal(disabled.status,503);
  const challenge=await app.request('/v1/analyze',{method:'POST',headers:{'content-type':'application/json'},body},{PAY_TO:recipient});
  assert.equal(challenge.status,402);
  assert.ok(challenge.headers.has('payment-required'));
});

test('payment page lists manual methods and distinguishes them from automated API access',async()=>{
  const response=await app.request('/payments',{}, {PAY_TO:recipient});
  const page=await response.text();
  assert.equal(response.status,200);
  assert.ok(page.includes(recipient));
  assert.ok(page.includes('bc1q7x4n86m5u8lkekzlqjwqnx2fdjdzm0elgwuud5'));
  assert.ok(page.includes('jeremy@jeremycarter.ca'));
  assert.match(page,/do not unlock API calls automatically/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  operationFacts, analysisFilters, supplyGroups, requestPrices, priceRequest, businessFacts, businessSummary,
  analysisCsv,
} from '../src/admin-v2/operations-analysis.js';
import { pages, canAccessPage, pageFromHash } from '../src/admin-v2/navigation.mjs';
const now = Date.parse('2026-10-31T12:00:00+08:00'), range = { start:'2026-10-30', end:'2026-10-30' };
const state = { models:[{id:'m',name:'模型',type:'text',serviceMode:'standard'}], providers:[{id:'p',name:'甲',sourceType:'thirdParty'},{id:'q',name:'乙',sourceType:'selfHosted'}], endpoints:[{id:'e',providerId:'p'},{id:'f',providerId:'q'}], requests:[], modelSupplies:[{id:'s',modelId:'m',endpointId:'e'},{id:'t',modelId:'m',endpointId:'f'}], modelSalePrices:[], supplyPrices:[] };
const row = (id, extra={}) => ({ id,requestId:id,createdAt:'2026-10-30T10:00:00+08:00',modelId:'m',endpointId:'e',tenantId:'t',serviceMode:'standard',httpStatus:200,usage:{input:1000000,output:100000,cached:200000},usageConfirmed:true,durationMs:100,ttftMs:0,...extra });
const price = (id, effectiveAt, amount=1000000, extra={}) => ({ id,effectiveAt,status:'已发布',items:[{name:'输入 Token',unit:'百万 Token',currency:'CNY',amount}],...extra });

test('remaining analytics destinations preserve workspace role boundaries',()=>{
  for(const id of ['usage-analysis','user-analysis']) { assert.ok(pages[id]); assert.equal(canAccessPage('运营人员',id),true); assert.equal(canAccessPage('运维人员',id),false); }
  assert.equal(canAccessPage('平台管理员','supply-analysis'),false);
  assert.equal(pageFromHash('#/admin-2/supply-analysis','平台管理员'),'dashboard');
  assert.equal(pages['business-analysis'].groupId,'commerce');
  assert.equal(canAccessPage('运营人员','business-analysis',{commercial:true}),true);
  assert.equal(canAccessPage('运营人员','business-analysis',{commercial:false}),false);
  assert.equal(canAccessPage('运维人员','business-analysis',{commercial:true}),false);
});

test('historical price references are explicit and effective intervals have an exclusive end',()=>{
 const v1=price('v1','2026-10-01T00:00:00+08:00',1000000,{modelId:'m',scope:'model',expiresAt:'2026-10-30T10:00:00+08:00'}),v2=price('v2','2026-10-30T10:00:00+08:00',2000000,{modelId:'m',scope:'model'});
 const fixture={...state,modelSalePrices:[v1,v2]};
 assert.equal(requestPrices(fixture,row('missing')).sale,null);
 assert.equal(requestPrices(fixture,row('version',{priceVersionId:'v1'})).sale.id,'v1');
 assert.equal(priceRequest(v1,row('boundary'),state.models[0]),null);assert.equal(priceRequest(v2,row('boundary'),state.models[0]).amount,2);
 assert.equal(priceRequest(v2,row('before',{createdAt:'2026-10-29T00:00:00+08:00'}),state.models[0]),null);
});

test('cache is not double billed, explicit free price remains zero, missing usage is unknown',()=>{
 const input=price('v','2026-10-01T00:00:00Z'),cached={name:'缓存读取 Token',unit:'百万 Token',currency:'CNY',amount:100000};
 assert.equal(priceRequest({...input,items:[...input.items,cached]},row('a'),state.models[0]).amount,.82);
 assert.equal(priceRequest(price('free','2026-10-01T00:00:00Z',0),row('a'),state.models[0]).amount,0);
 assert.equal(priceRequest(input,row('b',{usage:{}}),state.models[0]),null);
 assert.equal(priceRequest({...input,items:[{...input.items[0],condition:'长上下文'}]},row('c'),state.models[0]),null);
});

test('editing or removing a model preserves receipts and costs from the original snapshots', () => {
  const sale = price('sale', '2026-10-01', 4000000, { scope: 'model', modelId: 'm' });
  const cost = { versionId: 'cost', selectedAt: '2026-10-30T09:00:00+08:00', providerId: 'p',
    items: price('cost', '2026-10-01', 2000000).items };
  const request = row('historical', { purpose: 'customer', serviceId: 'standard:m', modelType: 'text',
    priceSnapshot: sale, procurementSnapshot: cost, priceVersionId: sale.id });
  const changed = { ...state, requests: [request], modelSalePrices: [{ ...sale, items: [] }] };
  const retired = { ...changed, models: [], modelSupplies: [], modelSalePrices: [] };
  for (const workspace of [changed, retired]) {
    const facts = operationFacts(workspace, range, analysisFilters(), now);
    const [receipt] = businessFacts(workspace, facts);
    assert.deepEqual([receipt.sale.amount, receipt.cost.amount, receipt.profit], [4, 2, 2]);
  }
});

test('upstream attempts attribute failover failures and latency to their actual suppliers',()=>{
 const fixture={...state,requests:[row('fallback',{endpointId:'f',durationMs:3600,attempts:[{endpointId:'e',durationMs:3000,error:'upstream_timeout'},{endpointId:'f',durationMs:600,error:null}]})]};
 const facts=operationFacts(fixture,range,analysisFilters(),now);
 const filtered=supplyGroups(state,operationFacts(fixture,range,{...analysisFilters(),providers:['p']},now,true));
 assert.deepEqual(filtered.map(({id,calls,failedAttempts})=>[id,calls,failedAttempts]),[['p',0,1]]);
 const groups=supplyGroups(state,facts),a=groups.find(r=>r.id==='p'),b=groups.find(r=>r.id==='q');
 assert.equal(a?.calls,0);assert.equal(a?.attemptsCount,1);assert.equal(a?.failedAttempts,1);assert.equal(a?.avgMs,3000);
 assert.equal(b?.calls,1);assert.equal(b?.avgMs,600);assert.equal(b?.successRate,100);
 assert.deepEqual(supplyGroups(state,a.rows,true).map(r=>r.id),['e']);
});

test('procurement uses each attempt own usage, not the customer total',()=>{
 const snap=(id)=>({versionId:id,selectedAt:'2026-10-30T09:00:00+08:00',providerId:'p',items:[{name:'总 Token',unit:'百万 Token',currency:'CNY',amount:1000000}]});
 const r=row('attempt-usage',{purpose:'customer',serviceId:'standard:m',priceSnapshot:price('sale','2026-10-01',2000000,{scope:'model',modelId:'m'}),attempts:[{endpointId:'e',error:'upstream_timeout',durationMs:100,usage:{input:100,output:0},procurementSnapshot:snap('a')},{endpointId:'e',error:null,durationMs:100,usage:{input:1000000,output:100000},procurementSnapshot:snap('b')}]});
 const fact=businessFacts(state,[r])[0];assert.equal(fact.purchases[0].cost.amount,.0001);assert.equal(fact.purchases[1].cost.amount,1.1);assert.equal(fact.cost.amount,1.1001);
});

test('an explicitly rejected undispatched request creates no upstream cost or supplier failure',()=>{
 const r=row('preflight',{purpose:'customer',serviceId:'standard:m',billingStatus:'not_billable',httpStatus:401,priceSnapshot:price('sale','2026-10-01',2000000,{scope:'model',modelId:'m'}),attempts:[{endpointId:'e',dispatched:false,error:'auth_rejected',durationMs:0}]});
 const fact=businessFacts(state,[r])[0];assert.equal(fact.sale.amount,0);assert.equal(fact.cost.amount,0);assert.equal(fact.profit,0);assert.equal(supplyGroups(state,[r]).length,0);
});

test('known attempt costs reconcile with supplier totals while missing and mixed-currency attempts keep profit pending',()=>{
 const make=(currency,amount)=>({cost:amount==null?null:{currency,amount},providerId:'p',provider:'甲'});
 const fact={...row('partial-cost'),serviceId:'standard:m',complete:false,sale:{currency:'CNY',amount:10},cost:null,purchases:[make('CNY',2),make('USD',3),make('CNY',null)]};
 const cny=businessSummary([fact],'CNY');assert.equal(cny.income,10);assert.equal(cny.cost,2);assert.equal(cny.profit,null);assert.equal(cny.costPending,1);
 const usd=businessSummary([fact],'USD');assert.equal(usd.calls,1);assert.equal(usd.income,null);assert.equal(usd.cost,3);assert.equal(usd.profit,null);
 assert.equal(businessSummary([fact]).cost,null);
});

test('usage samples and diagnostics do not enter customer receipts', () => {
  const requests = [row('usage-demo-example'), row('metering', { purpose: 'metering-test' }), row('real', { purpose: 'customer' })];
  const facts = operationFacts({ ...state, requests }, range, analysisFilters(), now);
  assert.deepEqual(facts.map(item => item.requestId), ['usage-demo-example', 'real']);
  const receipts = businessFacts(state, facts);
  assert.deepEqual(receipts.map(item => item.requestId), ['real']);
  assert.equal(receipts[0].complete, false);
});

test('CSV preserves negative profits as numbers and neutralizes formulas in text', () => {
  const csv = analysisCsv(['名称', '利润'], [['=HYPERLINK("evil")', -1.4]]);
  assert.ok(csv.includes("'=HYPERLINK"));
  assert.ok(csv.includes('"-1.4"'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAdminState, commitAdminState } from '../src/admin-v2/store.js';
import { simulateRequest } from '../src/admin-v2/domain.js';
import { supplierChannelAssociations } from '../src/admin-v2/supplier-resources.js';
import { routingServices, routingChannels, validateRouteConfig } from '../src/admin-v2/service-routing.js';
import { connectionKeys, connectionCredentialsReady, connectionBlockReason } from '../src/admin-v2/connection-state.js';
import { enterpriseGrant } from '../src/admin-v2/enterprise.js';
import { businessFacts, businessSummary, supplyGroups, operationFacts, analysisFilters } from '../src/admin-v2/operations-analysis.js';
import { usagePreset } from '../src/admin-v2/usage-analysis.js';

const providerId = 'provider-moma';
const owner = state => state.providers.find(row => row.id === providerId);
const price = amount => [{ name: '输入 Token', unit: '百万 Token', currency: 'CNY', listPrice: String(amount) }];
const transact = (state, operation, data) => commitAdminState(state, { type: 'modelOperations', operation, data });
const provider = (state, operation, values) => transact(state, 'provider', { operation, objectId: providerId, values });
const mapping = (state, endpointId) => supplierChannelAssociations(state, owner(state), endpointId)[0];
function fixture(count = 2) {
  let state = parseAdminState(null);
  const model = state.models.find(row => row.id === 'model-2');
  model.serviceMode = 'standard'; model.callsEnabled = true; model.listingStatus = '已上架'; model.openScope = 'all';
  state.modelSupplies = state.modelSupplies.filter(row => row.modelId !== model.id);
  const supplies = [];
  for (let index = 0; index < count; index++) {
    const name = `运行报价连接 ${index + 1}`;
    state = provider(state, 'supplierChannelCreate', { name, interfaceType: 'openai', protocol: 'OpenAI', baseUrl: `https://runtime-${index}.example.invalid/v1`, authMode: 'group', keyGroupId: 'default', models: [{ libraryId: model.id, upstreamModelId: `runtime-model-${index}`, scenarios: price(index + 1) }] });
    const ep = state.endpoints.find(row => row.name === name), row = mapping(state, ep.id), selected = { endpointId: ep.id, associationIds: [row.id] };
    state = provider(state, 'supplierModelsTest', selected); state = provider(state, 'supplierModelsEnable', selected);
    const supply = { id: `runtime-supply-${index}`, modelId: model.id, endpointId: ep.id, catalogueModelId: row.modelId, upstreamModelId: row.upstreamModelId, status: '已启用', validationStatus: '通过', capabilities: { ...model.capabilities } };
    state.modelSupplies.push(supply); supplies.push(supply);
  }
  const liveModel = state.models.find(row => row.id === model.id);
  const sale = { id: 'runtime-sale', modelId: model.id, scope: 'model', serviceModeRevision: liveModel.serviceModeRevision || 0, status: '已发布', version: 1, effectiveAt: new Date(Date.now() - 10000).toISOString(), items: [{ name: '输入', unit: '百万 Token', currency: 'CNY', amount: 8000000 }, { name: '输出', unit: '百万 Token', currency: 'CNY', amount: 16000000 }] };
  state.modelSalePrices.push(sale);
  state.serviceRoutes = state.serviceRoutes.filter(row => row.serviceId !== 'standard:' + model.id);
  state.serviceRoutes.push({ id: 'runtime-route', serviceId: 'standard:' + model.id, activeVersion: 1, versions: [{ version: 1, config: { strategy:'weighted', autoFailover: true, channels: supplies.slice(0, 2).map(row => ({ supplyId: row.id, enabled: true })) } }] });
  const key = state.apiKeys.find(row => row.status === '有效' && state.grants.some(grant => grant.subjectId === row.id));
  key.modelIds = [...new Set([...key.modelIds, model.id])]; state.limits = state.limits.filter(row => row.scopeId !== key.id);
  const grant = state.grants.find(row => row.subjectId === key.id); grant.limit = 1000000000; grant.used = 0;
  const tenantGrant = enterpriseGrant(state, key.tenantId);
  if (tenantGrant) { tenantGrant.modelIds = [...new Set([...tenantGrant.modelIds, model.id])]; tenantGrant.limit = 1000000000; tenantGrant.used = 0; }
  return { state, modelId: model.id, keyId: key.id, supplies };
}
function publishPrice(state, endpointId, amount, expiresAt = null, effectiveAt) {
  const row = mapping(state, endpointId), data = { providerId, endpointId, associationId: row.id, expectedPriceRevision: row.procurementRevision || 0, scenarios: price(amount), effectiveAt, expiresAt };
  return transact(state, 'channelProcurementPublish', { ...data, confirmed: true });
}
const call = (fixture, state = fixture.state, patch = {}) => simulateRequest(state, { requestId: crypto.randomUUID(), keyId: fixture.keyId, modelId: fixture.modelId, ...patch });

test('an entitled commercial API call bills at retail while missing or expired procurement remains pending', t => {
  const base = Date.now(); t.mock.timers.enable({ apis: ['Date'], now: base });
  const f = fixture(1), endpointId = f.supplies[0].endpointId;
  const tenantId = f.state.apiKeys.find(row => row.id === f.keyId).tenantId;
  const modelId = f.state.models.find(row => row.id === f.modelId).modelId;
  const marketOrders = [{ tenantId, callId: modelId }];
  const options = { modelId, marketOrders, allowMissingCost: true };
  const expiresAt = new Date(base + 1000).toISOString();
  const priced = publishPrice(f.state, endpointId, 3, expiresAt);
  assert.equal(call(f, priced, options).request.procurementSnapshot.items[0].amount, 3000000);

  const missing = structuredClone(priced);
  owner(missing).catalogConnections.find(row => row.endpointId === endpointId).procurementVersions = [];
  t.mock.timers.tick(1000);
  for (const state of [missing, priced]) {
    const request = call(f, state, options).request;
    assert.equal(request.httpStatus, 200);
    assert.equal(request.supplyId, f.supplies[0].id);
    assert.equal(request.priceVersionId, 'runtime-sale');
    assert.deepEqual(request.charge, { micros: 11200, currency: 'CNY' });
    assert.equal(request.procurementSnapshot, null);
    assert.equal(request.procurementVersionId, null);
    assert.equal(request.attempts[0].procurementSnapshot, null);
  }
  assert.equal(call(f, missing, { ...options, marketOrders: [] }).request.error, 'order_required');
  assert.equal(call(f, missing, { ...options, purpose: 'gateway-test' }).request.error, 'no_available_endpoint');
  const internal = structuredClone(missing);
  internal.models.find(row => row.id === f.modelId).salesScope = { openScope: 'all' };
  assert.equal(call(f, internal, { ...options, internal: true }).request.error, 'no_available_endpoint');
  missing.endpoints.find(row => row.id === endpointId).frozen = true;
  assert.equal(call(f, missing, options).request.error, 'no_available_endpoint');
});

test('timeouts cannot fall back outside the published set or use an expired permitted backup', t => {
  const base = Date.now(); t.mock.timers.enable({ apis: ['Date'], now: base });
  const f = fixture(3), state = publishPrice(f.state, f.supplies[1].endpointId, 3, new Date(base + 1000).toISOString());
  t.mock.timers.tick(1000);
  const result = call(f, state, { forceTimeout: true });
  assert.equal(result.request.httpStatus, 504); assert.equal(result.request.attempts.at(-1).error, 'fallback_unavailable');
  assert.ok(!result.request.attempts.some(row => row.endpointId === f.supplies[2].endpointId));
  assert.equal(result.request.attempts[0].procurementSnapshot.supplyId, f.supplies[0].id);
  assert.equal(result.state.grants.find(row => row.subjectId === f.keyId).used, 0);
});

test('scheduled procurement is read at request start and does not change an already recorded request', t => {
  const base = Date.now(); t.mock.timers.enable({ apis: ['Date'], now: base });
  const f = fixture(1), state = publishPrice(f.state, f.supplies[0].endpointId, 4, null, new Date(base + 1000).toISOString());
  const first = call(f, state); assert.equal(first.request.procurementSnapshot.items[0].amount, 1000000);
  t.mock.timers.tick(1000);
  const second = call(f, first.state); assert.equal(second.request.procurementSnapshot.items[0].amount, 4000000);
  assert.equal(second.state.requests.find(row => row.id === first.request.id).procurementSnapshot.items[0].amount, 1000000);
});

test('a previously revoked credential is excluded from calls even with enabled metadata', () => {
  const f = fixture(1), state = f.state;
  const key = owner(state).apiKeys.find(row => row.id === owner(state).defaultApiKeyId);
  key.status = 'enabled';
  key.revokedAt = '2026-01-01T00:00:00.000Z';
  const ep = state.endpoints.find(row => row.id === f.supplies[0].endpointId);
  assert.equal(connectionKeys(ep, owner(state)).length, 0); assert.equal(connectionCredentialsReady(ep, owner(state)), false);
  assert.ok(connectionKeys(ep, owner(state), true).some(row => row.id === key.id));
  assert.match(connectionBlockReason(ep, owner(state)), /撤销/);
  assert.equal(call(f, state).request.httpStatus, 503);
});

test('manual diagnostic failure blocks new activation and publication while frozen live qualification keeps serving', () => {
  const f = fixture(1), ep = f.supplies[0].endpointId, original = mapping(f.state, ep), qualified = structuredClone(original.qualification);
  const failed = provider(f.state, 'supplierModelsTest', { endpointId: ep, associationIds: [original.id], scenarios: { [original.id]: 'unauthorized' } });
  const current = mapping(failed, ep), service = routingServices(failed).find(row => row.modelId === f.modelId);
  assert.equal(current.health.result, '失败'); assert.deepEqual(current.qualification, qualified);
  assert.equal(routingChannels(failed, service)[0].available, false);
  assert.equal(routingChannels(failed, service, Date.now(), { runtime: true })[0].available, true);
  assert.throws(() => provider(failed, 'supplierModelsEnable', { endpointId: ep, associationIds: [original.id] }), /健康检测/);
  assert.throws(() => validateRouteConfig(failed, service, { strategy:'weighted', autoFailover: true, channels: [{ supplyId: f.supplies[0].id, enabled: true, weight: 100 }] }), /密钥|健康|检测|连接/);
  assert.equal(call(f, failed).request.httpStatus, 200);
  const connectionFailed = provider(f.state, 'supplierModelTest', { endpointId: ep, associationId: original.id, modelId: original.modelId, scenario: '鉴权失败' });
  const currentEndpoint = connectionFailed.endpoints.find(row => row.id === ep);
  assert.equal(currentEndpoint.connectionTest.result, '失败');
  assert.equal(currentEndpoint.connectionQualification.result, '通过');
  assert.equal(call(f, connectionFailed).request.httpStatus, 200);
});

const measured = (state, request) => businessFacts(state, operationFacts({...state,requests:[request]},usagePreset('today'),analysisFilters()))[0];

test('after quote expiry only a published backup can serve the same sale at a new procurement cost', t => {
  const base = Date.now();
  t.mock.timers.enable({ apis: ['Date'], now: base });
  const f = fixture(3), [primary, backup, excluded] = f.supplies;
  const state = publishPrice(f.state, primary.endpointId, 3, new Date(base + 1000).toISOString());
  const usage = { input: 1000000, output: 0, cached: 0 };
  const first = call(f, state, { usage });
  t.mock.timers.tick(1000);
  const second = call(f, first.state, { usage });
  t.mock.timers.tick(1);
  assert.equal(second.request.httpStatus, 200);
  assert.equal(first.request.endpointId, primary.endpointId);
  assert.equal(second.request.endpointId, backup.endpointId);
  assert.notEqual(second.request.endpointId, excluded.endpointId);
  assert.equal(second.request.procurementSnapshot.items[0].amount, 2000000);
  assert.equal(second.request.priceVersionId, 'runtime-sale');
  assert.equal(first.request.serviceId, second.request.serviceId);
  const facts = [first, second].map(result => measured(second.state, result.request));
  assert.deepEqual(facts.map(row => row.sale?.amount), [8, 8]);
  assert.deepEqual(facts.map(row => row.cost?.amount), [3, 2]);
  assert.equal(businessSummary(facts, 'CNY').profit, 11);
});

test('a failover keeps known service revenue but leaves total procurement and profit pending if the failed attempt lacks usage', t => {
 const base=Date.now();t.mock.timers.enable({apis:['Date'],now:base});const f=fixture(2),result=call(f,f.state,{forceTimeout:true,usage:{input:1000000,output:0,cached:0}});t.mock.timers.tick(1);
 const { request } = result;
 assert.equal(request.httpStatus, 200);
 assert.deepEqual(request.attempts.map(attempt => attempt.procurementSnapshot.items[0].amount), [1000000, 2000000]);
 assert.equal(request.supplyId, f.supplies[1].id);
 assert.equal(request.procurementSnapshot.providerId, providerId);
 const fact=measured(result.state,result.request);assert.equal(fact.sale.amount,8);assert.equal(fact.cost,null);assert.equal(fact.profit,null);assert.equal(fact.purchases.length,2);assert.equal(fact.purchases[0].cost,null);assert.equal(fact.purchases[1].cost.amount,2);
 const summary=businessSummary([fact],'CNY');assert.equal(summary.income,8);assert.equal(summary.cost,2);assert.equal(summary.profit,null);assert.equal(summary.costPending,1);
 const channels=supplyGroups(result.state,operationFacts({...result.state,requests:[result.request]},usagePreset('today'),analysisFilters()),true);assert.equal(channels.reduce((n,r)=>n+r.failedAttempts,0),1);assert.equal(channels.reduce((n,r)=>n+r.calls,0),1);
});

test('operating history uses recorded sales and procurement snapshots after both prices change', t => {
 const base=Date.now();t.mock.timers.enable({apis:['Date'],now:base});const f=fixture(1),s=publishPrice(f.state,f.supplies[0].endpointId,3);
 const first=call(f,s,{usage:{input:1000000,output:0,cached:0}});t.mock.timers.tick(1000);
 const next=publishPrice(first.state,f.supplies[0].endpointId,7);next.modelSalePrices.push({...next.modelSalePrices.find(p=>p.id==='runtime-sale'),id:'runtime-sale-v2',version:2,effectiveAt:new Date(Date.now()).toISOString(),items:[{name:'输入',unit:'百万 Token',currency:'CNY',amount:12000000},{name:'输出',unit:'百万 Token',currency:'CNY',amount:16000000}]});
 const second=call(f,next,{usage:{input:1000000,output:0,cached:0}});t.mock.timers.tick(1);
 for(const price of second.state.modelSalePrices)price.items?.forEach(item=>{item.amount=99000000;});
 const facts=[measured(second.state,first.request),measured(second.state,second.request)];assert.deepEqual(facts.map(r=>r.sale?.amount),[8,12]);assert.deepEqual(facts.map(r=>r.cost?.amount),[3,7]);assert.equal(businessSummary(facts,'CNY').profit,10);
});

test('gateway checks are operational tests and cannot inflate accrued customer revenue', t => {
 const base=Date.now();t.mock.timers.enable({apis:['Date'],now:base});const f=fixture(1),result=call(f,f.state,{purpose:'gateway-test'});t.mock.timers.tick(1);
 assert.equal(businessFacts(result.state,operationFacts({...result.state,requests:[result.request]},usagePreset('today'),analysisFilters())).length,0);
});

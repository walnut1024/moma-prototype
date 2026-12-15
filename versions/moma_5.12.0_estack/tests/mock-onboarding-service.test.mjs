import test from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN_DATA_KEY, workspaceStoragePrefix } from '../src/workspace-storage.mjs';
import {
  mockOnboardingApi as api, setMockScenario, setMockRuntimeState,
  getMockOperationalRequests,
} from '../src/admin-v2/mock-onboarding-service.js';
import { operationFacts, businessFacts, businessSummary, analysisFilters } from '../src/admin-v2/operations-analysis.js';
import { usagePreset } from '../src/admin-v2/usage-analysis.js';

const mockStorageKey = workspaceStoragePrefix + 'onboarding-mock';

function fixture(t) {
  setMockRuntimeState(null);
  let clock = Date.now(), sequence = 0, fetchCalls = 0; const stored = new Map();
  t.mock.method(Date, 'now', () => clock);
  t.mock.method(globalThis, 'fetch', () => { fetchCalls++; throw new Error('mock must not send fetch'); });
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value), removeItem: key => stored.delete(key) } });
  t.after(() => previous ? Object.defineProperty(globalThis, 'localStorage', previous) : delete globalThis.localStorage);
  const op = () => `operation-${++sequence}`, post = (route, body) => api(route, { method: 'POST', body: { operationId: op(), ...body } });
  const channel = (name, credentialId = 'opaque-key', extra = {}) => post('/channels', { providerId: 'supplier', clientChannelId: name, name, baseUrl: 'https://gateway.mock.invalid/v1', interfaceType: 'openai', authMode: 'key', credentialId, ...extra });
  const model = { id: 'model-main', associationId: 'association', upstreamModelId: 'vendor/chat', type: 'text' };
  const prove = async (ch, options = {}) => { const batch = await post('/tests', { channelId: ch.id, models: [{ ...model, ...options }] }); clock += 1000; return api(`/tests/${batch.id}`); };
  const price = (id, extra = {}) => ({ id, amount: 1000000, unit: 'request', currency: 'CNY', effectiveAt: new Date(clock - 60000).toISOString(), ...extra });
  const service = (ch, extra = {}) => post('/services', { publicModelId: `moma/mock-${sequence}`, mode: 'standard', tenantIds: ['tenant-a'], bindings: [{ id: 'binding', channelId: ch.id, model, procurementPrices: [price('cost')] }], salePrices: [price('sale')], route: { version: 1, strategy: 'fixed', channels: [{ bindingId: 'binding', priority: 1, weight: 1 }] }, ...extra });
  const trial = async current => { const identity = await post(`/services/${current.id}/test-identities`, { expectedRevision: current.revision }); return post(`/services/${current.id}/trial`, { trialToken: identity.token }); };
  const publish = async current => {
    await trial(current); const published = await post(`/services/${current.id}/publish`, { expectedRevision: current.revision });
    const local = JSON.parse(stored.get(ADMIN_DATA_KEY) || '{"models":[],"tenants":[],"providers":[],"endpoints":[]}');
    const config = published.published.config;
    const record = { id: current.id, modelId: config.publicModelId, serviceMode: 'standard', listingStatus: '已上架', visibility: '公开', callsEnabled: true, openScope: 'all', platformPublications: [{ serviceId: `standard:${current.id}`, mockServiceId: current.id, source: 'mock' }] };
    local.models = [...local.models.filter(row => row.id !== record.id), record];
    for (const id of [...config.tenantIds, 'tenant-a', 'tenant-b']) if (!local.tenants.some(row => row.id === id)) local.tenants.push({ id, status: '正常' });
    const mock = JSON.parse(stored.get(mockStorageKey));
    for (const channel of mock.channels) {
      if (!local.providers.some(row => row.id === channel.providerId)) local.providers.push({ id: channel.providerId, status: '已启用', catalogModels: [{ modelId: 'mapped-model', libraryId: model.id }], catalogConnections: [] });
      if (!local.endpoints.some(row => row.id === channel.clientChannelId)) {
        local.endpoints.push({ id: channel.clientChannelId, providerId: channel.providerId, status: '运行中' });
        local.providers.find(row => row.id === channel.providerId).catalogConnections.push({ id: model.associationId, modelId: 'mapped-model', endpointId: channel.clientChannelId, upstreamModelId: model.upstreamModelId, enabled: true });
      }
    }
    stored.set(ADMIN_DATA_KEY, JSON.stringify(local)); return published;
  };
  return { op, post, channel, model, prove, price, service, trial, publish, stored, advance: ms => { clock += ms; }, clock: () => clock, fetchCalls: () => fetchCalls };
}

test('embedding and rerank probes count only input tokens and preserve missing usage', async t => {
  const { channel, prove } = fixture(t);
  const ch = await channel('input-only');
  for (const [type, upstreamModelId] of [['rerank', 'Qwen3-Reranker-8B'], ['embedding', 'Qwen3-Embedding-8B']]) {
    setMockScenario('success');
    const [item] = (await prove(ch, { type, upstreamModelId })).items;
    assert.deepEqual(item.usage, { requests: 1, input_tokens: 8, output_tokens: 0, total_tokens: 8 });
    setMockScenario('metering_unknown');
    assert.equal((await prove(ch, { type, upstreamModelId })).items[0].usage, null);
  }
  setMockScenario('success');
});

test('mock credentials and normal requests never fetch or persist raw secrets', async t => {
  const env = fixture(t), secret = 'temporary-not-a-production-secret-12345';
  const key = await env.post('/credentials', { providerId: 'supplier', name: 'Key', secret });
  assert.equal(key.source, 'mock'); assert.equal('secret' in key, false); assert.equal([...env.stored.values()].join('').includes(secret), false);
  const before = env.stored.get(mockStorageKey);
  await assert.rejects(env.post(`/credentials/${key.id}/revoke`, { expectedRevision: key.version }), issue => issue.code === 'not_found');
  await assert.rejects(env.channel('forged-revocation', 'another-key', {
    credential: { id: 'another-key', version: 'fingerprint', status: 'revoked' },
  }), issue => issue.code === 'credential_revoked');
  assert.equal(env.stored.get(mockStorageKey), before);
  const disabled = await env.post(`/credentials/${key.id}/disable`, { expectedRevision: key.version });
  assert.equal(disabled.status, 'disabled');
  const enabled = await env.post(`/credentials/${key.id}/enable`, { expectedRevision: disabled.version });
  assert.equal(enabled.status, 'active');
  const ch = await env.channel('channel', key.id); await env.prove(ch); const current = await env.service(ch); await env.publish(current);
  const client = await env.post('/client-keys', { tenantId: 'tenant-a', serviceIds: [current.id] });
  const response = await api('/client/completions', { method: 'POST', token: client.clientKey, body: { operationId: env.op(), model: current.candidate.publicModelId, messages: [{ role: 'user', content: 'customer text remains visible' }] } });
  assert.equal(JSON.parse(env.stored.get(mockStorageKey)).usage.find(row=>row.identityType==='client').billingStatus,'billable');
  assert.match(response.choices[0].message.content, /customer text remains visible/); assert.equal(response.source, 'mock'); assert.equal('cost' in response, false); assert.equal('actualSupply' in response, false); assert.equal(env.fetchCalls(), 0); assert.equal([...env.stored.values()].join('').includes(client.clientKey), false);
});

test('client authentication and service key scope precede idempotent responses, with caches isolated per customer key', async t => {
  const env = fixture(t), ch = await env.channel('scope'); await env.prove(ch); const current = await env.service(ch); await env.publish(current);
  const other = await env.service(ch);
  const a = await env.post('/client-keys', { tenantId: 'tenant-a', serviceIds: [current.id] }), b = await env.post('/client-keys', { tenantId: 'tenant-a', serviceIds: [current.id] }), forbidden = await env.post('/client-keys', { tenantId: 'tenant-b', serviceIds: [other.id] });
  const body = { operationId: env.op(), model: current.candidate.publicModelId, messages: [{ role: 'user', content: 'scoped content' }] }, request = token => api('/client/completions', { method: 'POST', token, body });
  const first = await request(a.clientKey); assert.equal((await request(a.clientKey)).id, first.id);
  await assert.rejects(request('invalid'), issue => issue.code === 'client_unauthorized'); await assert.rejects(request(forbidden.clientKey), issue => issue.code === 'model_forbidden');
  const second = await request(b.clientKey); assert.notEqual(second.id, first.id); assert.equal((await api('/usage')).clientCount, 2);
  await env.post('/client-keys/' + a.id + '/revoke', { expectedRevision: a.version }); await assert.rejects(request(a.clientKey), issue => issue.code === 'client_unauthorized'); assert.equal((await api('/usage')).clientCount, 2);
});

test('latest failed, unknown or unmetered platform trial blocks older success and preserves one failure receipt on retry', async t => {
  const env = fixture(t), ch = await env.channel('trial-history'); await env.prove(ch); const current = await env.service(ch); await env.trial(current);
  for (const [scenario, status] of [['auth', 'failed'], ['timeout', 'unknown'], ['metering_unknown', 'metering_unknown']]) {
    setMockScenario(scenario); const identity = await env.post('/services/' + current.id + '/test-identities', { expectedRevision: current.revision }), body = { operationId: env.op(), trialToken: identity.token };
    const request = () => api('/services/' + current.id + '/trial', { method: 'POST', body }); let traceId;
    if (scenario === 'metering_unknown') assert.equal((await request()).billingReady, false);
    else await assert.rejects(request(), issue => { traceId = issue.traceId; return issue.code === (scenario === 'timeout' ? 'request_timeout' : 'upstream_unauthorized'); });
    const before = (await api('/services')).services[0].trials; assert.equal(before.at(-1).status, status);
    if (scenario !== 'metering_unknown') { const usage = (await api('/usage')).usage.at(-1); assert.equal(usage.status, status); assert.equal(usage.cost, null); assert.equal(usage.saleTrial, null); assert.equal(usage.usage, null); assert.equal(usage.customerDebited, false); assert.equal(usage.attempts[0].channelId, ch.id); }
    setMockScenario('success');
    if (scenario === 'metering_unknown') assert.equal((await request()).billingReady, false);
    else await assert.rejects(request(), issue => issue.traceId === traceId);
    assert.equal((await api('/services')).services[0].trials.length, before.length);
    await assert.rejects(env.post('/services/' + current.id + '/publish', { expectedRevision: current.revision }), issue => issue.code === 'platform_trial_required');
    await env.trial(current);
  }
  assert.ok((await env.post('/services/' + current.id + '/publish', { expectedRevision: current.revision })).published);
});

test('customer service calls produce immutable operational receipts while platform trials stay outside revenue',async t=>{
 const env=fixture(t),ch=await env.channel('operational-receipt');await env.prove(ch);const current=await env.service(ch);await env.publish(current);
 assert.equal(getMockOperationalRequests().length,0);
 const key=await env.post('/client-keys',{tenantId:'tenant-a',serviceIds:[current.id]});await api('/client/completions',{method:'POST',token:key.clientKey,body:{operationId:env.op(),model:current.candidate.publicModelId,messages:[{role:'user',content:'usage event'}]}});
 const requests=getMockOperationalRequests();assert.equal(requests.length,1);assert.equal(requests[0].tenantId,'tenant-a');assert.equal(requests[0].serviceId,'standard:'+current.id);assert.equal(requests[0].attempts[0].procurementSnapshot.items.length,1);
 const state={models:[{id:current.id,type:'text',name:'模型服务'}],providers:[{id:'supplier',name:'服务商'}],endpoints:[{id:requests[0].endpointId,providerId:'supplier',name:'连接'}],tenants:[{id:'tenant-a',name:'客户'}],requests};
 const facts=businessFacts(state,operationFacts(state,usagePreset('today'),analysisFilters(),Date.now()+1));assert.equal(facts[0].complete,true);assert.ok(facts[0].sale.amount>0);assert.equal(businessSummary(facts,'CNY').pending,0);
 const before=JSON.stringify(requests);await env.post('/scenario',{value:'auth'}).catch(()=>{});assert.equal(JSON.stringify(getMockOperationalRequests()),before);
});

test('a final upstream client failure is retained once without creating customer income or a fake zero cost',async t=>{
 const env=fixture(t),ch=await env.channel('failed-operational');await env.prove(ch);const current=await env.service(ch);await env.publish(current);const key=await env.post('/client-keys',{tenantId:'tenant-a',serviceIds:[current.id]});
 setMockScenario('auth');const body={operationId:env.op(),model:current.candidate.publicModelId,messages:[{role:'user',content:'failure'}]};
 const publicFailure=error=>{assert.equal(error.code,'upstream_unauthorized');assert.equal(error.attempts?.length || 0,0);assert.equal(error.cost,undefined);assert.ok(!JSON.stringify(error).includes('procurementSnapshot'));return true;};
 await assert.rejects(api('/client/completions',{method:'POST',token:key.clientKey,body}),publicFailure);await assert.rejects(api('/client/completions',{method:'POST',token:key.clientKey,body}),publicFailure);
 const requests=getMockOperationalRequests();assert.equal(requests.length,1);assert.equal(requests[0].billingStatus,'not_billable');assert.equal(requests[0].attempts[0].error,'upstream_unauthorized');
 assert.equal(requests[0].attempts[0].procurementSnapshot.items.length,1);
 const state={models:[{id:current.id,type:'text'}],providers:[{id:'supplier'}],endpoints:[{id:requests[0].endpointId,providerId:'supplier'}],requests};
 const facts=businessFacts(state,operationFacts(state,usagePreset('today'),analysisFilters(),Date.now()+1));assert.equal(facts[0].sale.amount,0);assert.equal(facts[0].cost,null);assert.equal(facts[0].profit,null);
});

test('conversation probes keep Chat, Responses and Messages request and response contracts separate',async t=>{
 const env=fixture(t);
 for(const [interfaceType,path,field] of [['openai','chat/completions','messages'],['openai-responses','responses','input'],['anthropic','messages','messages']]){
  const channel=await env.channel(interfaceType,'opaque-key',{interfaceType});
  const batch=await env.post('/tests',{channelId:channel.id,models:[env.model]});
  assert.equal(batch.items[0].request.url,'https://gateway.mock.invalid/v1/'+path);
  assert.ok(batch.items[0].request.body[field]);
  if(interfaceType==='openai-responses')assert.equal('messages' in batch.items[0].request.body,false);
  env.advance(1000);const result=await api('/tests/'+batch.id);
  assert.equal(result.items[0].status,'passed');assert.equal(result.items[0].outputText,'你好');
  if(interfaceType==='openai-responses')await assert.rejects(env.post('/tests',{channelId:channel.id,models:[{...env.model,type:'embedding'}]}),e=>e.code==='invalid_task');
 }
 assert.equal(env.fetchCalls(),0);
});

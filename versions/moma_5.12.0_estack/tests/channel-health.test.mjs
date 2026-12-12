import { legacySupplierState } from './legacy-supplier-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { commitAdminState, persistModelAction } from '../src/admin-v2/store.js';
import { resolveChannelAssociationModel } from '../src/admin-v2/channel-association-model.js';
import { catalogueChannels, channelBlockReason } from '../src/admin-v2/provider-channels.js';
import { connectionFingerprint, connectionTestKey, connectionKeys } from '../src/admin-v2/connection-state.js';
import { supplierChannelAssociations } from '../src/admin-v2/supplier-resources.js';
import { redactDiagnostic } from '../src/admin-v2/channel-selection.js';
import { providerModelConnectivityTest } from '../src/admin-v2/provider-management.js';
import { healthFingerprint } from '../src/admin-v2/channel-health.js';

const state = () => legacySupplierState();
const value = { providerId: 'provider-moma', name: '持久草稿', interfaceType: 'openai', baseUrl: 'https://example.com/v1', keyGroupId: 'default' };
const rows = [{ id: 'r1', libraryId: 'model-2', upstreamModelId: 'vendor/model-1', scenarios: [] }];
const run = (s, operation, data) => commitAdminState(s, { type: 'modelOperations', operation, data });

function ordinaryFixture(legacy = false) {
  const s = state(), provider = s.providers.find(row => row.id === (legacy ? 'provider-self' : value.providerId));
  const association = catalogueChannels(s, provider, legacy ? 'glm-5.3' : 'GLM-5.2')[0];
  return { s, providerId: provider.id, endpointId: association.endpointId, associationId: association.id, modelId: association.modelId };
}
const ordinaryRow = (s, f) => catalogueChannels(s, s.providers.find(row => row.id === f.providerId), f.modelId).find(row => row.id === f.associationId);
function ordinaryJob(s, f) {
  const provider = s.providers.find(row => row.id === f.providerId), association = ordinaryRow(s, f), master = resolveChannelAssociationModel(s, provider, association), operationId = crypto.randomUUID();
  const model = { id: master.id, associationId: association.id, upstreamModelId: association.upstreamModelId, type: master.type };
  return { providerId: provider.id, endpointId: f.endpointId, operationId, serverChannelId: `mock-${f.endpointId}`, associationIds: [association.id], signature: connectionFingerprint(association.endpoint), request: { operationId, channelId: `mock-${f.endpointId}`, models: [model] } };
}
function ordinaryBatch(job, status = 'passed', endedAt = new Date().toISOString()) {
  return { id: crypto.randomUUID(), channelId: job.serverChannelId, providerId: job.providerId, source: 'mock', status: 'completed', signature: 'mock-task-signature', endedAt, items: job.request.models.map(model => ({ id: crypto.randomUUID(), model: { ...model, probe: model.probe || model.type }, status, evidenceSource: 'mock', current: true, endedAt, message: status, usage: null, cost: null })) };
}
const ordinaryReceive = (s, f, batch) => run(s, 'channelTestEvidenceReceipt', { providerId: f.providerId, endpointId: f.endpointId, batch });

test('opted-in single-key connections stop after consecutive auth failures and require fresh recovery evidence', () => {
  const s = run(state(), 'channelQuickCreate', { providerId: value.providerId,
    values: { ...value, authMode: 'group', models: rows } });
  const endpointId = s.audits[0].objectId, provider = s.providers.find(row => row.id === value.providerId);
  const association = supplierChannelAssociations(s, provider, endpointId)[0];
  const f = { s, providerId: provider.id, endpointId, associationId: association.id, modelId: association.modelId };
  const get = state => state.endpoints.find(row => row.id === f.endpointId);
  get(f.s).status = '运行中';
  get(f.s).directoryAutoStop = { enabled: true, threshold: 2, updatedAt: '2026-01-01T00:00:00.000Z' };
  get(f.s).connectionTest = { result: '通过', fingerprint: connectionFingerprint(get(f.s)), testedAt: '2026-01-02T00:00:00.000Z' };
  const baseline = Date.now();
  const attempt = (s, status, code, seconds) => {
    const job = ordinaryJob(s, f);
    const batch = ordinaryBatch(job, status, new Date(baseline + seconds * 1000).toISOString());
    batch.items[0].upstreamStatus = code;
    const pending = run(s, 'channelTestEvidenceJob', { ...job, batchId: batch.id });
    get(pending).serverTestJobs.find(row => row.batchId === batch.id).createdAt = new Date(Date.parse(batch.endedAt) - 500).toISOString();
    return ordinaryReceive(pending, f, batch);
  };
  let current = attempt(f.s, 'failed', 401, 1);
  assert.equal(get(current).status, '运行中');
  current = attempt(current, 'failed', 403, 2);
  assert.equal(get(current).activationSource, 'automatic');
  assert.equal(get(current).status, '停用');
  current = attempt(current, 'passed', 200, 3);
  assert.equal(get(current).status, '运行中');
  assert.equal(get(current).activationSource, null);
});

test('round-robin simulation counts matching jobs and isolates the opted-in failing key', () => {
  const initial = run(state(), 'channelQuickCreate', { providerId: value.providerId, values: { ...value, models: rows } });
  const endpointId = initial.audits[0].objectId, owner = initial.providers.find(row => row.id === value.providerId);
  const association = supplierChannelAssociations(initial, owner, endpointId)[0];
  const f = { s: initial, providerId: owner.id, endpointId, associationId: association.id, modelId: association.modelId };
  const endpoint = s => s.endpoints.find(row => row.id === f.endpointId);
  const provider = s => s.providers.find(row => row.id === f.providerId);
  endpoint(f.s).apiKeys = ['private-one', 'private-two'].map(id => ({ id, scope: 'channel', fingerprint: id, status: 'enabled' }));
  endpoint(f.s).keyPool = endpoint(f.s).apiKeys.map((key, index) => ({ keyId: key.id, enabled: true, priority: index + 1 }));
  Object.assign(endpoint(f.s), { authMode: 'pool', keyStrategy: 'roundRobin', status: '运行中',
    directoryAutoStop: { enabled: true, threshold: 2, updatedAt: '2026-01-01T00:00:00Z' } });
  f.s.cloudMockState = { ...f.s.cloudMockState, credentials: ['one', 'two'].map(n => ({ id: 'sim-' + n, localKeyId: 'private-' + n })) };
  const baseline = Date.now();
  const check = (s, n, status, offset) => {
    const job = ordinaryJob(s, f);
    const batch = { ...ordinaryBatch(job, status, new Date(baseline + offset * 1000).toISOString()), credentialId: 'sim-' + n };
    batch.items[0].upstreamStatus = status === 'failed' ? 401 : 200;
    return ordinaryReceive(run(s, 'channelTestEvidenceJob', { ...job, batchId: batch.id }), f, batch);
  };
  assert.equal(connectionTestKey(endpoint(f.s), provider(f.s)), 'private-one');
  assert.equal(connectionTestKey({ ...endpoint(f.s), keyStrategy: 'random' }, provider(f.s), () => 0.9), 'private-two');
  let next = check(f.s, 'one', 'failed', 1);
  assert.equal(connectionTestKey(endpoint(next), provider(next)), 'private-two');
  next = check(next, 'two', 'passed', 2);
  assert.equal(connectionTestKey(endpoint(next), provider(next)), 'private-one');
  next = check(next, 'one', 'failed', 3);
  assert.deepEqual(endpoint(next).keyPool.map(row => row.enabled), [false, true]);
  assert.equal(endpoint(next).status, '需关注');
  assert.match(endpoint(next).directoryKeyStops['private-one'].reason, /连续 2 次/);
  assert.equal(connectionTestKey(endpoint(next), provider(next)), 'private-two');
});

test('a pending job retains its original model signature across capability changes and later batch recovery', () => {
  const f = ordinaryFixture(), job = ordinaryJob(f.s, f), batch = ordinaryBatch(job);
  let pending = run(f.s, 'channelTestEvidenceJob', job), master = pending.models.find(row => row.id === job.request.models[0].id);
  master.capabilities.output += 1;
  const before = structuredClone(ordinaryRow(pending, f).health), signature = pending.endpoints.find(row => row.id === f.endpointId).serverTestJobs[0].associationSignatures[f.associationId];
  pending = run(pending, 'channelTestEvidenceJob', { ...job, batchId: batch.id });
  assert.equal(pending.endpoints.find(row => row.id === f.endpointId).serverTestJobs[0].associationSignatures[f.associationId], signature);
  const next = ordinaryReceive(pending, f, batch), row = ordinaryRow(next, f);
  assert.equal(row.testHistory.at(-1).current, false); assert.deepEqual(row.health, before);
});

test('a late older ordinary success cannot replace a more recent failed health record', t => {
  const base = Date.now(); t.mock.timers.enable({ apis: ['Date'], now: base });
  const f = ordinaryFixture(), first = ordinaryJob(f.s, f), second = ordinaryJob(f.s, f), old = ordinaryBatch(first, 'passed', new Date(base + 1000).toISOString()), recent = ordinaryBatch(second, 'failed', new Date(base + 2000).toISOString());
  let pending = run(run(f.s, 'channelTestEvidenceJob', { ...first, batchId: old.id }), 'channelTestEvidenceJob', { ...second, batchId: recent.id });
  t.mock.timers.tick(3000); pending = ordinaryReceive(pending, f, recent); const next = ordinaryReceive(pending, f, old), row = ordinaryRow(next, f);
  assert.equal(row.health.result, '失败'); assert.equal(row.health.id, recent.items[0].id);
  assert.ok(row.testHistory.some(item => item.id === old.items[0].id));
  assert.equal(channelBlockReason(next.providers.find(item => item.id === f.providerId), row, { runtime: true }), '');
});

test('receipts reject foreign or incomplete results and record a valid batch only once', () => {
  const f = ordinaryFixture(), job = ordinaryJob(f.s, f), batch = ordinaryBatch(job), pending = run(f.s, 'channelTestEvidenceJob', { ...job, batchId: batch.id }), original = structuredClone(pending);
  for (const patch of [{ source: 'upstream' }, { channelId: 'foreign' }, { providerId: 'foreign' }, { items: [] }]) assert.throws(() => ordinaryReceive(pending, f, { ...batch, ...patch }), /内置|已知|集合/);
  const changed = structuredClone(job); changed.request.models[0].upstreamModelId = 'different';
  assert.throws(() => run(pending, 'channelTestEvidenceJob', { ...changed, batchId: batch.id }), /同一提交/);
  assert.deepEqual(pending, original);
  const saved = ordinaryReceive(pending, f, batch);
  const replay = ordinaryReceive(saved, f, batch);
  assert.equal(ordinaryRow(saved, f).testHistory.at(-1).id, batch.items[0].id);
  assert.deepEqual(ordinaryRow(replay, f).testHistory, ordinaryRow(saved, f).testHistory);
});

test('receipt diagnostics retain actual execution metadata and only controlled redacted summaries', () => {
  const f = ordinaryFixture(), job = ordinaryJob(f.s, f), batch = ordinaryBatch(job, 'failed');
  const startedAt = new Date(Date.parse(batch.endedAt) - 250).toISOString();
  batch.configVersion = 6; batch.credentialId = 'mock-credential-reference'; batch.credentialVersion = 8;
  Object.assign(batch.items[0], { startedAt, durationMs: 250, upstreamStatus: 429, stage: 'request', code: 'upstream_rate_limited', templateVersion: 3, upstreamRequestId: 'mock-upstream-request', traceId: 'mock-platform-trace', retryAfter: 30, message: 'Bearer do-not-store-literal', suggestion: '核对 https://user:raw-password@example.invalid/api?api_key=raw-query-value', usage: { input_tokens: 12, output_tokens: 3, total_tokens: 15, requestBody: 'raw-production-prompt' }, cost: { amount: 1000000, currency: 'CNY', unit: '百万 Token', versionId: 'mock-cost-version', secret: 'raw-cost-secret' }, responseBody: 'raw-response-payload', operator: 'untrusted-receipt-actor' });
  let pending = run(f.s, 'channelTestEvidenceJob', job);
  pending.currentRole = '运营人员';
  pending.endpoints.find(row => row.id === f.endpointId).configurationRevision = 22;
  pending = run(pending, 'channelTestEvidenceJob', { ...job, batchId: batch.id });
  const next = ordinaryReceive(pending, f, batch), record = ordinaryRow(next, f).testHistory.at(-1);
  assert.equal(record.operator, '平台管理员'); assert.equal(record.configurationRevision, 0);
  assert.equal(record.configVersion, 6); assert.equal(record.credentialId, batch.credentialId); assert.deepEqual(record.credentialIds, [batch.credentialId]); assert.equal(record.credentialVersion, 8); assert.equal(record.templateVersion, 3);
  assert.equal(record.providerId, f.providerId); assert.equal(record.endpointId, f.endpointId); assert.equal(record.associationId, f.associationId);
  assert.equal(record.startedAt, startedAt); assert.equal(record.endedAt, batch.endedAt); assert.equal(record.durationMs, 250); assert.equal(record.status, 429); assert.equal(record.stage, 'request');
  assert.equal(record.upstreamRequestId, 'mock-upstream-request'); assert.equal(record.traceId, 'mock-platform-trace'); assert.equal(record.retryAfter, 30);
  assert.deepEqual(record.usage, { input_tokens: 12, output_tokens: 3, total_tokens: 15 });
  assert.deepEqual(record.cost, { amount: 1000000, currency: 'CNY', unit: '百万 Token', versionId: 'mock-cost-version' });
  const stored = JSON.stringify(next);
  for (const forbidden of ['do-not-store-literal', 'raw-password', 'raw-query-value', 'raw-production-prompt', 'raw-cost-secret', 'raw-response-payload', 'untrusted-receipt-actor']) assert.ok(!stored.includes(forbidden), forbidden);
  assert.match(record.message, /已隐藏/); assert.match(decodeURI(record.suggestion), /已隐藏/);
});

test('a late test receipt records health without reversing a manual stop', () => {
  const f = ordinaryFixture(true);
  const job = ordinaryJob(f.s, f);
  const batch = ordinaryBatch(job);
  const endpoint = state => state.endpoints.find(row => row.id === f.endpointId);
  const pending = run(run(f.s, 'channelTestEvidenceJob', job), 'channelTestEvidenceJob', { ...job, batchId: batch.id });
  const stopped = structuredClone(pending);
  Object.assign(endpoint(stopped), { status: '停用', activationSource: 'manual',
    activationChangedAt: new Date(Date.parse(endpoint(pending).serverTestJobs.find(row => row.batchId === batch.id).createdAt) + 1).toISOString() });
  const target = { providerId: f.providerId, endpointId: f.endpointId, expectedUpdatedAt: endpoint(stopped).updatedAt };
  for (const action of ['enable', 'disable']) {
    assert.throws(() => run(stopped, 'channelDirectoryOperate', { action, confirmed: true, targets: [target] }), /不支持此连接操作/);
  }
  for (const [status, health] of [['passed', '通过'], ['failed', '失败']]) {
    const receipt = { ...batch, items: batch.items.map(item => ({ ...item, status, message: status })) };
    const received = ordinaryReceive(stopped, f, receipt);
    assert.ok(endpoint(received).serverTestJobs.find(row => row.batchId === batch.id).receivedAt, status);
    assert.equal(ordinaryRow(received, f).health.result, health, status);
    assert.equal(endpoint(received).status, '停用', status);
    assert.equal(endpoint(received).activationSource, 'manual', status);
    assert.equal(endpoint(received).activationChangedAt, endpoint(stopped).activationChangedAt, status);
  }
});

test('diagnostic JSON removes nested credentials, inline bearer values and all URL access parameters without modifying records', () => {
  const input = { keyId: 'key-id', authorization: 'Bearer abcdefghijk', response: { api_key: 'private-key', message: 'invalid Bearer hidden-value and sk-secretvalue123', url: 'https://user:password@example.com/path?token=access-value&signed=other-value#access-fragment' }, credentialIds: ['key-id'] };
  const before = structuredClone(input), result = redactDiagnostic(input), serialized = JSON.stringify(result);
  for (const secret of ['abcdefghijk', 'private-key', 'hidden-value', 'sk-secretvalue123', 'password', 'access-value', 'other-value', 'access-fragment']) assert.equal(serialized.includes(secret), false, secret);
  assert.equal(result.keyId, 'key-id'); assert.deepEqual(result.credentialIds, ['key-id']);
  assert.deepEqual(input, before);
});

const setup = () => {
 const state=legacySupplierState(), provider=state.providers.find(row=>row.id==='provider-moma');
 const association=supplierChannelAssociations(state,provider).find(row=>connectionKeys(row.endpoint,provider).length && row.endpoint.protocol==='OpenAI');
 return {state,provider,association,key:connectionKeys(association.endpoint,provider)[0]};
};
const action = (provider,association,key,extra={}) => ({type:'modelOperations',operation:'channelHealthTest',data:{providerId:provider.id,endpointId:association.endpointId,associationId:association.id,keyId:key.id,expectedFingerprint:healthFingerprint(provider,association,key),confirmed:true,...extra}});
const current = (state,provider,association) => supplierChannelAssociations(state,state.providers.find(row=>row.id===provider.id),association.endpointId).find(row=>row.id===association.id);

test('a shared pool records each credential separately and rejects changed or disabled keys', () => {
  const { state, provider, association, key } = setup();
  const second = provider.apiKeys.find(row => row.id !== key.id);
  const endpoint = state.endpoints.find(row => row.id === association.endpointId);
  endpoint.authMode = 'pool';
  endpoint.keyPool = [key, second].map((item, i) => ({ keyId: item.id, enabled: true, priority: i + 1 }));
  const row = current(state, provider, association);
  const checked = commitAdminState(state, action(provider, row, key));
  const latest = current(checked, provider, association);
  assert.deepEqual(latest.endpoint.keyConnectivityTests.map(item => item.keyId), [key.id]);
  const failed = commitAdminState(checked, action(provider, latest, second, { scenario: 'unauthorized' }));
  assert.deepEqual(current(failed, provider, association).endpoint.keyConnectivityTests.map(item => [item.keyId, item.status]), [[key.id, 200], [second.id, 401]]);
  const request = { providerId: provider.id, endpointId: association.endpointId, modelId: association.modelId, upstreamId: association.upstreamModelId, keyId: key.id, prompt: '只回复 OK', scenario: 'success' };
  const command = action(provider, row, key);
  for (const patch of [{ fingerprint: 'bad' }, { status: 'disabled' }, { revokedAt: new Date().toISOString() }]) {
    const changed = structuredClone(state);
    const saved = changed.providers.find(item => item.id === provider.id).apiKeys.find(item => item.id === key.id);
    Object.assign(saved, patch);
    assert.throws(() => providerModelConnectivityTest(changed, request), /密钥/, Object.keys(patch)[0]);
    assert.throws(() => commitAdminState(changed, command), /密钥|重新核对/, Object.keys(patch)[0]);
  }
});

test('foreign, revoked, stale, unconfirmed, unauthorized and failed-storage tests cannot mutate data',()=>{
 const {state,provider,association,key}=setup(),before=JSON.stringify(state),cmd=action(provider,association,key);
 for(const patch of [{keyId:'foreign'},{associationId:'foreign'},{expectedFingerprint:'stale'},{confirmed:false}])assert.throws(()=>commitAdminState(state,{...cmd,data:{...cmd.data,...patch}}));
 assert.throws(()=>commitAdminState({...state,currentRole:'运维人员'},cmd),/无权/);
 assert.throws(()=>persistModelAction(state,cmd,{getItem:()=>before,setItem(){throw Error('quota');}}),/quota/);
 assert.equal(JSON.stringify(state),before);
});

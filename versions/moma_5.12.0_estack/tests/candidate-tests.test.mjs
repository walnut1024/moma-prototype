import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAdminState, commitAdminState } from '../src/admin-v2/store.js';
import { prepareAuthorizedCandidateProbe } from '../src/admin-v2/candidate-probe-start.js';
import { candidateTestPlan, channelCandidateStatus, keyGroupCandidateStatus } from '../src/admin-v2/channel-change-management.js';
import { prepareCandidateTest, submitCandidateTest, recoverCandidateTest, cancelCandidateTest, candidateTestReceipt } from '../src/admin-v2/candidate-tests.js';
import { prepareServerChannel, onboardingApi } from '../src/admin-v2/onboarding-client.js';
import { channelTestModels, channelTestRequest } from '../src/admin-v2/channel-test-jobs.js';
import { supplierChannelAssociations } from '../src/admin-v2/supplier-resources.js';

const providerId = 'provider-moma', groupId = 'candidate-group';
const owner = state => state.providers.find(row => row.id === providerId);
const endpoints = state => state.endpoints.filter(row => row.name.startsWith('候选异步测试'));
const run = (state, operation, data) => commitAdminState(state, { type: 'modelOperations', operation, data });
const context = (state, endpoint = endpoints(state)[0], group = false) => ({ providerId, endpointId: endpoint.id, candidateId: group ? owner(state).keyGroupCandidates?.find(row => row.groupId === groupId)?.id : endpoint.candidateConfiguration?.id, ...(group ? { groupId, expectedGroupVersion: owner(state).keyGroupRevisions?.[groupId] || 0 } : { expectedRevision: endpoint.configurationRevision || 0 }) });
function fixture(count = 1) {
  let state = parseAdminState(null);
  const provider = owner(state), keyIds = provider.apiKeys.slice(0, 2).map(row => row.id);
  provider.apiKeyGroups = [...(provider.apiKeyGroups || []).filter(row => row.id !== groupId), { id: groupId, name: '候选测试组', keyIds }];
  for (let index = 0; index < count; index++) {
    state = run(state, 'provider', { operation: 'supplierChannelCreate', objectId: providerId, values: { name: `候选异步测试 ${index}`, interfaceType: 'openai', baseUrl: `https://active${index}.example.invalid/v1`, authMode: 'group', keyGroupId: groupId, models: [{ libraryId: 'model-2', upstreamModelId: 'vendor/chat', scenarios: [] }] } });
    const endpoint = endpoints(state).at(-1), ids = supplierChannelAssociations(state, owner(state), endpoint.id).map(row => row.id);
    state = run(state, 'provider', { operation: 'supplierModelsTest', objectId: providerId, values: { endpointId: endpoint.id, associationIds: ids } });
    state = run(state, 'provider', { operation: 'supplierModelsEnable', objectId: providerId, values: { endpointId: endpoint.id, associationIds: ids } });
  }
  return state;
}
const save = state => run(state, 'channelCandidateSave', { ...context(state), config: { baseUrl: 'https://candidate.example.invalid/v1' } });
function job(state, { group = false, endpoint = endpoints(state)[0], check = '' } = {}) {
  const args = context(state, endpoint, group), plan = candidateTestPlan(state, args), operationId = crypto.randomUUID();
  const models = channelTestModels(plan.records, { check }), request = channelTestRequest(`mock-channel-${endpoint.id}`, models, { operationId, check });
  return { operation: group ? 'keyGroupCandidateTestJob' : 'channelCandidateTestJob', data: { ...args, operationId, batchId: crypto.randomUUID(), signature: plan.signature, serverSignature: `mock-signature-${operationId}`, serverChannelId: request.channelId, request } };
}
const track = (state, item) => run(state, item.operation, item.data);
function batch(item, status = 'passed') {
  const at = new Date().toISOString();
  return { id: item.data.batchId, source: 'mock', providerId, channelId: item.data.serverChannelId, signature: item.data.serverSignature, status: 'completed', createdAt: at, endedAt: at, items: item.data.request.models.map(model => ({ id: crypto.randomUUID(), model: { ...model, probe: model.probe || model.type }, status, evidenceSource: 'mock', current: true, startedAt: at, endedAt: at, usage: null, cost: null, message: status })) };
}
const receive = (state, item, result = batch(item)) => { const action = candidateTestReceipt(item.data, result); return run(state, action.operation, action.data); };

test('pending candidate task binds the exact request and mock receipt never claims real evidence', () => {
  const active = fixture(), draft = save(active), item = job(draft), pending = track(draft, item);
  assert.match(channelCandidateStatus(pending, providerId, endpoints(pending)[0].id).checks[0].reason, /尚未完成/);
  assert.deepEqual(owner(pending).catalogConnections, owner(active).catalogConnections);
  const completed = receive(pending, item), endpoint = endpoints(completed)[0];
  assert.equal(endpoint.candidateConfiguration.tests[0].source, 'mock');
  assert.equal(endpoint.candidateConfiguration.tests[0].simulated, true);
  assert.equal(channelCandidateStatus(completed, providerId, endpoint.id).ready, true);
  assert.equal(channelCandidateStatus(completed, providerId, endpoint.id, { requireReal: true }).ready, false);
  assert.deepEqual(endpoint.connectionTest, endpoints(active)[0].connectionTest);
  assert.deepEqual(owner(completed).catalogConnections, owner(active).catalogConnections);
  const applied = run(completed, 'channelCandidateApply', { ...context(completed), confirmed: true, requireReal: false });
  assert.equal(endpoints(applied)[0].connectionQualification.source, 'mock');
  assert.equal(endpoints(applied)[0].connectionQualification.simulated, true);
});

test('new running, failed, cancelled and unknown candidate checks cannot reuse earlier passing evidence', () => {
  let state = save(fixture()), item = job(state); state = receive(track(state, item), item);
  for (const status of ['failed', 'cancelled', 'unknown']) {
    item = job(state); state = track(state, item);
    assert.equal(channelCandidateStatus(state, providerId, endpoints(state)[0].id).ready, false);
    const original = endpoints(state)[0].baseUrl;
    state = receive(state, item, batch(item, status));
    assert.equal(channelCandidateStatus(state, providerId, endpoints(state)[0].id).ready, false);
    assert.throws(() => run(state, 'channelCandidateApply', { ...context(state), confirmed: true }), new RegExp(status));
    assert.equal(endpoints(state)[0].baseUrl, original);
  }
});

test('receipts reject unknown batches, changed signatures and mismatched model identities atomically', () => {
  const draft = save(fixture()), item = job(draft), state = track(draft, item), original = structuredClone(state);
  for (const patch of [{ id: 'unknown' }, { signature: 'other' }, { channelId: 'foreign' }, { items: [] }]) assert.throws(() => receive(state, item, { ...batch(item), ...patch }), /已知|集合/);
  const wrong = batch(item); wrong.items[0].model.upstreamModelId = 'foreign';
  assert.throws(() => receive(state, item, wrong), /身份/);
  const forged = batch(item); forged.items[0].evidenceSource = 'real';
  assert.throws(() => receive(state, item, forged), /对应测试任务/);
  assert.deepEqual(state, original);
});

test('late task recovery after discarding a candidate preserves history and cannot qualify a replacement', () => {
  let state = save(fixture()), item = job(state); item.data.batchId = '';
  state = track(state, item);
  state = run(state, 'channelCandidateDiscard', context(state));
  state = save(state); const replacementId = context(state).candidateId;
  item.data.batchId = crypto.randomUUID(); state = track(state, item); state = receive(state, item);
  assert.equal(context(state).candidateId, replacementId);
  assert.equal(endpoints(state)[0].candidateConfiguration.tests.length, 0);
  assert.equal(endpoints(state)[0].configurationTests.at(-1).current, false);
  assert.equal(endpoints(state)[0].configurationTests.at(-1).candidateId, item.data.candidateId);
});

test('shared group requires every referenced candidate channel before one atomic mock application', () => {
  let state = fixture(2); const active = structuredClone(state), provider = owner(state);
  state = run(state, 'keyGroupCandidateSave', { ...context(state, endpoints(state)[0], true), keyId: provider.apiKeyGroups.find(row => row.id === groupId).keyIds[1] });
  const first = job(state, { group: true }); state = receive(track(state, first), first);
  assert.equal(keyGroupCandidateStatus(state, providerId, groupId).ready, false);
  assert.throws(() => run(state, 'keyGroupCandidateApply', { ...context(state, endpoints(state)[0], true), confirmed: true }), /全部测试通过/);
  assert.deepEqual(state.endpoints, active.endpoints);
  const second = job(state, { group: true, endpoint: endpoints(state)[1] }); state = receive(track(state, second), second);
  assert.equal(keyGroupCandidateStatus(state, providerId, groupId).ready, true);
  assert.equal(keyGroupCandidateStatus(state, providerId, groupId, { requireReal: true }).ready, false);
  const applied = run(state, 'keyGroupCandidateApply', { ...context(state, endpoints(state)[0], true), confirmed: true, requireReal: false });
  assert.ok(endpoints(applied).every(row => row.configurationRevision === 1 && row.connectionQualification.source === 'mock'));
  assert.deepEqual(applied.serviceRoutes, active.serviceRoutes);
});

test('candidate helper runs asynchronous mock tasks, restores the same submission and cancels without network calls', async t => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('browser mock must never send a network request'));
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const active = fixture(), source = await prepareServerChannel(owner(active), endpoints(active)[0]);
  let state = save(active), prepared = await prepareCandidateTest(state, context(state));
  assert.notEqual(prepared.data.serverChannelId, source.id);
  state = run(state, prepared.operation, prepared.data);
  await assert.rejects(() => recoverCandidateTest(prepared.data), error => error.code === 'submission_not_found');
  const submitted = await submitCandidateTest(prepared.data);
  assert.equal(submitted.batch.source, 'mock'); assert.equal(submitted.batch.status, 'queued');
  state = run(state, prepared.operation, { ...prepared.data, batchId: submitted.batchId });
  t.mock.timers.tick(1000);
  const result = await recoverCandidateTest(prepared.data);
  assert.equal(result.id, submitted.batchId); assert.equal(result.status, 'completed');
  assert.ok(result.items.every(row => row.status === 'passed' && row.evidenceSource === 'mock'));
  const receipt = candidateTestReceipt(submitted, result); state = run(state, receipt.operation, receipt.data);
  assert.equal(channelCandidateStatus(state, providerId, endpoints(state)[0].id).ready, true);
  const channels = await onboardingApi('/channels');
  assert.equal(channels.channels.find(row => row.id === source.id).baseUrl, endpoints(active)[0].baseUrl);
  assert.equal((await submitCandidateTest(prepared.data)).batchId, submitted.batchId);
  prepared = await prepareCandidateTest(state, context(state)); state = run(state, prepared.operation, prepared.data);
  const cancellation = await submitCandidateTest(prepared.data);
  state = run(state, prepared.operation, { ...prepared.data, batchId: cancellation.batchId });
  await cancelCandidateTest(cancellation); t.mock.timers.tick(1000);
  const cancelled = await recoverCandidateTest(cancellation);
  assert.equal(cancelled.status, 'cancelled');
  const cancellationReceipt = candidateTestReceipt(cancellation, cancelled); state = run(state, cancellationReceipt.operation, cancellationReceipt.data);
  assert.equal(channelCandidateStatus(state, providerId, endpoints(state)[0].id).ready, false);
  assert.equal(endpoints(state)[0].baseUrl, endpoints(active)[0].baseUrl);
});

test('candidate readiness becomes stale as soon as affected model or service references change', () => {
  const draft = save(fixture()), item = job(draft), state = receive(track(draft, item), item), endpoint = endpoints(state)[0];
  const mapping = supplierChannelAssociations(state, owner(state), endpoint.id)[0];
  state.serviceRoutes.push({ id: 'new-reference', serviceId: 'standard:model-2', activeVersion: 1, versions: [{ version: 1, config: { channels: [{ supplyId: mapping.id, enabled: true }] } }] });
  const status = channelCandidateStatus(state, providerId, endpoint.id);
  assert.equal(status.ready, false); assert.match(status.reason, /引用已变化/);
  assert.ok(status.checks.every(row => !row.passed));
});

test('candidate preparation cannot expand the approved model selection', async () => {
  const state = fixture(), endpoint = endpoints(state)[0];
  const [mapping] = supplierChannelAssociations(state, owner(state), endpoint.id);
  const records = [{ associationId: mapping.id, modelId: 'model-2', upstreamModelId: mapping.upstreamModelId, type: 'text' }];
  const beforeTest = () => {
    const changed = run(state, 'provider', {
      operation: 'supplierModelsAdd', objectId: providerId, values: {
        endpointId: endpoint.id, models: [{ libraryId: 'model-6', upstreamModelId: 'vendor/embed' }],
      },
    });
    const staged = save(changed);
    return { state: staged, context: context(staged) };
  };
  await assert.rejects(prepareAuthorizedCandidateProbe(state, context(state), {}, {
    records, beforeTest, explicitBasicClick: true,
  }), /模型范围已变化/);
  assert.equal(endpoint.candidateTestJobs, undefined);
});

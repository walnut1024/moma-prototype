import { withAdminSession } from './admin-session-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  commitAdminState, parseAdminState as baseParseAdminState, persistModelAction,
  serializeAdminState, STORAGE_KEY,
} from '../src/admin-v2/store.js';
import { prepareServerChannel, onboardingApi as api } from '../src/admin-v2/onboarding-client.js';
import { prepareCandidateTest, submitCandidateTest, candidateTestReceipt } from '../src/admin-v2/candidate-tests.js';
import { setMockRuntimeState, setMockScenario } from '../src/admin-v2/mock-onboarding-service.js';
import { credentialRotationChannels } from '../src/admin-v2/credential-rotation-scope.js';
import { providerApiKeysDraft } from '../src/admin-v2/provider-management.js';

async function fixture(t) {
  let clock = Date.now(); const records = new Map(); let failMain = false, failMock = false, concurrentMain = null;
  t.mock.method(Date, 'now', () => clock);
  t.mock.method(globalThis, 'fetch', () => { assert.fail('Mock synchronization cannot send requests'); });
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => { if (failMain && key === STORAGE_KEY) throw new Error('main storage failed'); if (failMock && key !== STORAGE_KEY) { if (concurrentMain) records.set(STORAGE_KEY, concurrentMain); throw new Error('mock storage failed'); } records.set(key, value); }, removeItem: key => records.delete(key) };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage }); setMockRuntimeState(null);
  t.after(() => { setMockRuntimeState(null); if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor); else delete globalThis.localStorage; });
  let state = parseAdminState(null);
  const run = (operation, data) => { state = commitAdminState(state, { type: 'modelOperations', operation, data }); };
  run('provider', { operation: 'supplierChannelCreate', objectId: 'provider-moma', values: { name: 'Mock同步连接', interfaceType: 'openai', baseUrl: 'https://old-sync.example.invalid/v1', protocol: 'OpenAI', authMode: 'group', keyGroupId: 'default', models: [{ libraryId: 'model-2', upstreamModelId: 'vendor/chat', scenarios: [] }] } });
  const endpoint = () => state.endpoints.find(row => row.name === 'Mock同步连接'), provider = () => state.providers.find(row => row.id === 'provider-moma');
  const mapping = () => provider().catalogConnections.find(row => row.endpointId === endpoint().id);
  const args = () => ({ providerId: provider().id, endpointId: endpoint().id, expectedRevision: endpoint().configurationRevision || 0, candidateId: endpoint().candidateConfiguration?.id });
  run('provider', { operation: 'supplierModelsTest', objectId: provider().id, values: { endpointId: endpoint().id, associationIds: [mapping().id] } });
  run('provider', { operation: 'supplierModelsEnable', objectId: provider().id, values: { endpointId: endpoint().id, associationIds: [mapping().id] } });
  const source = await prepareServerChannel(provider(), endpoint()), model = { id: 'model-2', associationId: mapping().id, upstreamModelId: mapping().upstreamModelId, type: 'text' };
  const prove = async channelId => { const batch = await api('/tests', { method: 'POST', body: { operationId: crypto.randomUUID(), channelId, models: [model] } }); clock += 1200; return api(`/tests/${batch.id}`); };
  await prove(source.id);
  const price = id => ({ id, amount: 1000000, unit: 'request', currency: 'CNY', effectiveAt: new Date(clock - 60000).toISOString() });
  const service = await api('/services', { method: 'POST', body: { operationId: crypto.randomUUID(), publicModelId: 'moma/sync-chat', mode: 'standard', tenantIds: ['tenant-sync'], bindings: [{ id: 'binding-fixed', channelId: source.id, model, procurementPrices: [price('cost')] }], salePrices: [price('sale')], route: { version: 1, strategy:'weighted', channels: [{ bindingId: 'binding-fixed', priority: 1, weight: 1 }], autoFailover: false } } });
  const identity = await api(`/services/${service.id}/test-identities`, { method: 'POST', body: { operationId: crypto.randomUUID(), expectedRevision: service.revision } });
  await api(`/services/${service.id}/trial`, { method: 'POST', body: { operationId: crypto.randomUUID(), trialToken: identity.token } });
  const published = await api(`/services/${service.id}/publish`, { method: 'POST', body: { operationId: crypto.randomUUID(), expectedRevision: service.revision } });
  run('channelCandidateSave', { ...args(), config: { baseUrl: 'https://new-sync.example.invalid/v1' } });
  const prepared = await prepareCandidateTest(state, args()), candidate = prepared.data;
  run(prepared.operation, candidate);
  const submitted = await submitCandidateTest(candidate); run(prepared.operation, submitted);
  clock += 1200; const batch = await api(`/tests/${submitted.batchId}`), receipt = candidateTestReceipt(submitted, batch); run(receipt.operation, receipt.data);
  storage.setItem(STORAGE_KEY, serializeAdminState(state)); setMockRuntimeState(state);
  return { state, storage, records, published, source, targetId: candidate.serverChannelId, action: { type: 'modelOperations', operation: 'channelCandidateApply', data: { ...args(), confirmed: true } }, failMain: () => { failMain = true; }, failMock: value => { failMock = true; concurrentMain = value || null; } };
}

test('one key replacement validates the published snapshot and keeps both stores on the old key if validation fails', async t => {
  const env = await fixture(t);
  const state = persistModelAction(env.state, { ...env.action, operation: 'channelCandidateDiscard' }, env.storage);
  const provider = state.providers.find(row => row.id === env.action.data.providerId);
  const key = provider.apiKeys.find(row => row.id === provider.defaultApiKeyId);
  const secret = 'mock-sync-new-credential-for-test';
  const { apiKeys: [newApiKey] } = await providerApiKeysDraft([secret]);
  const action = { type: 'modelOperations', operation: 'credentialReplace', data: {
    providerId: provider.id, keyId: key.id, expectedFingerprint: key.fingerprint,
    expectedEndpointIds: credentialRotationChannels(state, provider, key.id).map(row => row.id), newApiKey,
  } };
  setMockScenario('auth');
  const before = new Map(env.records);
  assert.throws(() => persistModelAction(state, action, env.storage), issue => issue.code === 'upstream_unauthorized');
  assert.deepEqual(env.records, before);
  setMockScenario('success');
  const next = persistModelAction(state, action, env.storage);
  assert.deepEqual(next.providers.find(row => row.id === provider.id).apiKeys.find(row => row.id === key.id), { ...key, maskedKey: newApiKey.maskedKey, fingerprint: newApiKey.fingerprint });
  assert.deepEqual(next.serviceRoutes, state.serviceRoutes);
  const current = (await api('/services')).services.find(row => row.id === env.published.id);
  const binding = current.published.config.bindings[0];
  assert.notEqual(binding.channelId, env.source.id);
  assert.equal(binding.id, 'binding-fixed');
  assert.equal(binding.needsValidation, false);
  const channels = (await api('/channels')).channels;
  assert.equal(channels.find(row => row.id === binding.channelId).clientChannelId, env.action.data.endpointId);
  assert(!JSON.stringify([...env.records]).includes(secret));
});

test('a failed main write leaves both current stores intact', async t => {
  const env = await fixture(t), before = new Map(env.records); env.failMain();
  assert.throws(() => persistModelAction(env.state, env.action, env.storage), /main storage failed/);
  assert.deepEqual(env.records, before);
});

test('a failed mock commit restores only this main key and reports failure', async t => {
  const env = await fixture(t), before = new Map(env.records); env.records.set('unrelated-user-data', 'keep'); env.failMock();
  assert.throws(() => persistModelAction(env.state, env.action, env.storage), /mock storage failed/);
  for (const [key, value] of before) assert.equal(env.records.get(key), value);
  assert.equal(env.records.get('unrelated-user-data'), 'keep');
});

test('rollback refuses to overwrite a concurrent main-store change', async t => {
  const env = await fixture(t), concurrent = JSON.stringify({ revision: env.state.revision + 100, concurrent: true }); env.failMock(concurrent);
  assert.throws(() => persistModelAction(env.state, env.action, env.storage), /未覆盖其他修改/);
  assert.equal(env.records.get(STORAGE_KEY), concurrent);
});

function parseAdminState(...args) { return withAdminSession(baseParseAdminState(...args)); }

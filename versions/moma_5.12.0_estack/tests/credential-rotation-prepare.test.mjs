import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAdminState, commitAdminState } from '../src/admin-v2/store.js';
import { withAdminSession } from './admin-session-fixture.mjs';
import { connectionKeys, connectionFingerprint, normalizeChannelKeyPool } from '../src/admin-v2/connection-state.js';
import { channelCandidateStatus, candidateTestPlan } from '../src/admin-v2/channel-change-management.js';
import { supplierChannelAssociations } from '../src/admin-v2/supplier-resources.js';
import { prepareCandidateTest, submitCandidateTest, recoverCandidateTest, candidateTestReceipt } from '../src/admin-v2/candidate-tests.js';
import { prepareServerChannel } from '../src/admin-v2/onboarding-client.js';
import { getMockChannelSnapshots } from '../src/admin-v2/mock-onboarding-service.js';
import { planMockOnboardingSync } from '../src/admin-v2/mock-onboarding-sync.js';
import { credentialRotationChannels } from '../src/admin-v2/credential-rotation-scope.js';

const owner = state => state.providers.find(row => row.id === 'provider-moma');
const action = (operation, values, providerId = 'provider-moma') => ({ type: 'modelOperations', operation: 'provider', data: { operation, objectId: providerId, values } });
const initial = () => withAdminSession(parseAdminState(null));

function poolFixture() {
  const state = initial();
  return commitAdminState(state, action('supplierChannelCreate', { name: '密钥池验证', interfaceType: 'openai', protocol: 'OpenAI', baseUrl: 'https://pool.example.invalid/v1', authMode: 'group', keyGroupId: 'default', models: [{ libraryId: 'model-2', upstreamModelId: 'pool/chat', scenarios: [] }] }));
}
const endpoint = state => state.endpoints.find(row => row.name === '密钥池验证');
const args = state => ({ providerId: owner(state).id, endpointId: endpoint(state).id, expectedRevision: endpoint(state).configurationRevision || 0, candidateId: endpoint(state).candidateConfiguration?.id });
const change = (state, operation, data = {}) => commitAdminState(state, { type: 'modelOperations', operation, data: { ...args(state), ...data } });
const bindings = state => owner(state).apiKeys.slice(0, 2).map((key, index) => ({ keyId: key.id, priority: 2 - index, enabled: true }));

test('pool priorities are channel-local and every enabled key needs evidence before an atomic application', () => {
  const before = poolFixture(), keys = bindings(before);
  let state = change(before, 'channelCandidateSave', { config: { authMode: 'pool', keyPool: keys } });
  assert.equal(connectionFingerprint(endpoint(state)), connectionFingerprint(endpoint(before)));
  assert.throws(() => candidateTestPlan(state, args(state)), /选择.*密钥/);
  state = change(state, 'channelCandidateTest', { keyId: keys[0].keyId });
  assert.equal(channelCandidateStatus(state, owner(state).id, endpoint(state).id).ready, false);
  assert.throws(() => change(state, 'channelCandidateApply', { confirmed: true }), /全部启用密钥/);
  state = change(state, 'channelCandidateTest', { keyId: keys[1].keyId });
  assert.equal(channelCandidateStatus(state, owner(state).id, endpoint(state).id).ready, true);
  const next = change(state, 'channelCandidateApply', { confirmed: true });
  assert.deepEqual(connectionKeys(endpoint(next), owner(next)).map(row => row.id), [keys[1].keyId, keys[0].keyId]);
  assert.deepEqual(owner(next).apiKeys, owner(before).apiKeys);
  assert.equal(owner(next).defaultApiKeyId, owner(before).defaultApiKeyId);
  assert.deepEqual(supplierChannelAssociations(next, owner(next), endpoint(next).id).map(row => [row.id, row.pricing]), supplierChannelAssociations(before, owner(before), endpoint(before).id).map(row => [row.id, row.pricing]));
  assert.deepEqual(next.serviceRoutes, before.serviceRoutes);
  assert.deepEqual(endpoint(parseAdminState(JSON.stringify(next))).keyPool, keys);
});

test('pool rejects duplicate, foreign, revoked and disabled keys; new failure or edited priority invalidates old evidence', () => {
  const before = poolFixture(), keys = bindings(before), provider = owner(before);
  for (const invalid of [[keys[0], keys[0]], [{ ...keys[0], keyId: 'foreign' }], [{ ...keys[0], priority: 0 }], [{ ...keys[0], enabled: false }]]) assert.throws(() => normalizeChannelKeyPool(invalid, provider));
  assert.throws(() => normalizeChannelKeyPool(keys, { ...provider, apiKeys: provider.apiKeys.map(key => ({ ...key, status: 'disabled' })) }), /启用/);
  let state = change(before, 'channelCandidateSave', { config: { authMode: 'pool', keyPool: keys } });
  for (const key of keys) state = change(state, 'channelCandidateTest', { keyId: key.keyId });
  const mapping = supplierChannelAssociations(state, owner(state), endpoint(state).id)[0];
  state = change(state, 'channelCandidateTest', { keyId: keys[1].keyId, scenarios: { [mapping.id]: 'unauthorized' } });
  assert.equal(channelCandidateStatus(state, owner(state).id, endpoint(state).id).ready, false);
  state = change(state, 'channelCandidateSave', { config: { authMode: 'pool', keyPool: keys.map(row => ({ ...row, priority: row.priority + 1 })) } });
  assert.equal(channelCandidateStatus(state, owner(state).id, endpoint(state).id).ready, false);
});

test('asynchronous pool probes bind each selected key and reject a receipt from another key', async t => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('prototype checks must not call an upstream'));
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  let state = poolFixture(); const keys = bindings(state), channels = new Set();
  const before = state;
  await prepareServerChannel(owner(before), endpoint(before));
  state = change(state, 'channelCandidateSave', { config: { authMode: 'pool', keyPool: keys } });
  for (const key of keys) {
    const prepared = await prepareCandidateTest(state, { ...args(state), keyId: key.keyId });
    state = change(state, prepared.operation, prepared.data);
    const submitted = await submitCandidateTest(prepared.data); channels.add(submitted.serverChannelId);
    state = change(state, prepared.operation, submitted);
    t.mock.timers.tick(1000);
    const batch = await recoverCandidateTest(submitted);
    assert.equal(batch.credentialId, prepared.data.serverCredentialId);
    const receipt = candidateTestReceipt(submitted, batch);
    assert.throws(() => change(state, receipt.operation, { ...receipt.data, batch: { ...batch, credentialId: 'foreign' } }), /回执密钥/);
    state = change(state, receipt.operation, receipt.data);
  }
  assert.equal(channels.size, 2);
  assert.equal(channelCandidateStatus(state, owner(state).id, endpoint(state).id).ready, true);
  assert.equal(channelCandidateStatus(state, owner(state).id, endpoint(state).id, { requireReal: true }).ready, false);
  const applied = change(state, 'channelCandidateApply', { confirmed: true });
  const plan = planMockOnboardingSync(state, applied, getMockChannelSnapshots());
  assert.equal(plan.replacements.length, 1);
  const primary = endpoint(state).candidateTestJobs.find(job => job.keyId === keys[1].keyId);
  assert.equal(plan.replacements[0].candidateChannelId, primary.serverChannelId);
});

const fixture = () => ({ provider: { id: 'supplier', defaultApiKeyId: 'old-major', apiKeys: [{ id: 'old-major' }, { id: 'new-secondary' }], apiKeyGroups: [{ id: 'default', name: '默认组', keyIds: ['old-major', 'new-secondary'] }] }, state: { endpoints: [{ id: 'shared-group', providerId: 'supplier', authMode: 'group', keyGroupId: 'default' }, { id: 'shared-inherit', providerId: 'supplier', authMode: 'inherit' }, { id: 'specific-new', providerId: 'supplier', authMode: 'specific', apiKeyId: 'new-secondary' }, { id: 'deleted', providerId: 'supplier', authMode: 'specific', apiKeyId: 'new-secondary', deletedAt: '2026-10-31' }, { id: 'foreign', providerId: 'other', authMode: 'specific', apiKeyId: 'new-secondary' }] } });

test('rotation separates the old group major from a secondary key used only by one specific channel', () => {
  const { provider, state } = fixture(), original = structuredClone({ provider, state });
  assert.deepEqual(credentialRotationChannels(state, provider, 'old-major').map(row => row.id), ['shared-group', 'shared-inherit']);
  assert.deepEqual(credentialRotationChannels(state, provider, 'new-secondary').map(row => row.id), ['specific-new']);
  assert.deepEqual({ provider, state }, original);
});

test('legacy aliases join rotation by fingerprint while distinct saved IDs keep their own bindings', () => {
  const { provider, state } = fixture(), [major, secondary] = provider.apiKeys;
  major.fingerprint = secondary.fingerprint = 'a'.repeat(64);
  state.endpoints.push(
    { id: 'same-value-other-key', providerId: provider.id, apiKeys: [secondary] },
    { id: 'legacy-alias', providerId: provider.id, apiKeys: [{ ...major, id: 'legacy-key' }] },
  );
  assert.deepEqual(credentialRotationChannels(state, provider, major.id).map(row => row.id), ['shared-group', 'shared-inherit', 'legacy-alias']);
});

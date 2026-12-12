import { withAdminSession } from './admin-session-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAdminState, commitAdminState, persistModelAction } from '../src/admin-v2/store.js';
import { supplierChannelAssociations } from '../src/admin-v2/supplier-resources.js';
import { connectionFingerprint } from '../src/admin-v2/connection-state.js';
import { channelChangeImpact, channelCandidateStatus, channelEvidenceSignature, assertDirectChannelMutation, CHANNEL_EVIDENCE_MAX_AGE_MS } from '../src/admin-v2/channel-change-management.js';

const providerId = 'provider-moma';
const owner = state => state.providers.find(row => row.id === providerId);
const endpoint = state => state.endpoints.find(row => row.name === '候选配置测试');
const mappings = state => supplierChannelAssociations(state, owner(state), endpoint(state).id);
const action = (operation, data) => ({ type: 'modelOperations', operation, data });
const run = (state, operation, data) => commitAdminState(state, action(operation, data));
const args = state => ({ providerId, endpointId: endpoint(state).id, expectedRevision: endpoint(state).configurationRevision || 0, candidateId: endpoint(state).candidateConfiguration?.id });
const price = amount => [{ name: '输入 Token', unit: '百万 Token', currency: 'CNY', listPrice: String(amount) }];

function fixture() {
  let state = withAdminSession(parseAdminState(null));
  const provider = (operation, values) => { state = commitAdminState(state, { type: 'modelOperations', operation: 'provider', data: { operation, objectId: providerId, values } }); };
  provider('supplierChannelCreate', { name: '候选配置测试', interfaceType: 'openai', protocol: 'OpenAI', baseUrl: 'https://active.example.invalid/v1', authMode: 'group', keyGroupId: 'default', models: [{ libraryId: 'model-2', upstreamModelId: 'vendor/chat', scenarios: price(1) }, { libraryId: 'model-6', upstreamModelId: 'vendor/embedding', scenarios: price(1) }] });
  provider('supplierModelsTest', { endpointId: endpoint(state).id, associationIds: mappings(state).map(row => row.id) });
  provider('supplierModelsEnable', { endpointId: endpoint(state).id, associationIds: mappings(state).map(row => row.id) });
  state.serviceRoutes.push({ id: 'candidate-service-route', serviceId: 'standard:model-2', activeVersion: 1, versions: [{ version: 1, config: { channels: mappings(state).map(row => ({ supplyId: row.id, enabled: true })) } }] });
  return state;
}
const createCandidate = (state, config = { baseUrl: 'https://candidate.example.invalid/v1' }) => run(state, 'channelCandidateSave', { ...args(state), config });
const testCandidate = (state, patch = {}) => run(state, 'channelCandidateTest', { ...args(state), ...patch });
const applyCandidate = state => run(state, 'channelCandidateApply', { ...args(state), confirmed: true });
const stableBusiness = (before, after) => { for (const field of ['models', 'modelSalePrices', 'supplyPrices', 'serviceRoutes']) assert.deepEqual(after[field], before[field], field); };

test('a shared connection change checks even disabled model mappings and preserves each model channel name', () => {
  const state = fixture(), [first, second] = mappings(state);
  const disabled = owner(state).catalogConnections.find(row => row.id === second.id);
  Object.assign(disabled, { enabled: false, sourceName: '保留上游模型名' });
  const prepared = run(state, 'channelCandidateSave', { ...args(state), allAssociations: true, config: { baseUrl: 'https://candidate.example.invalid/v1' } });
  const staged = testCandidate(prepared, { associationIds: [first.id] });
  const applyConnection = current => run(current, 'supplierChannelEdit', {
    ...args(current), confirmed: true, allAssociations: true, connectionNameOnly: true, name: '共享连接新名称',
    expectedUpdatedAt: endpoint(current).updatedAt, expectedProviderUpdatedAt: owner(current).updatedAt,
  });
  assert.throws(() => applyConnection(staged), /尚未测试/);
  assert.throws(() => applyCandidate(staged), /尚未测试/);
  assert.throws(() => run(staged, 'channelCandidateApply', { ...args(staged), confirmed: true, unlinked: true }), /已有模型/);
  assert.equal(endpoint(staged).baseUrl, endpoint(state).baseUrl);
  const next = applyConnection(testCandidate(staged, { associationIds: [second.id] }));
  const current = next.endpoints.find(row => row.id === endpoint(state).id);
  const model = supplierChannelAssociations(next, owner(next), current.id).find(row => row.id === second.id);
  assert.equal(current.name, '共享连接新名称');
  assert.equal(current.baseUrl, 'https://candidate.example.invalid/v1');
  assert.equal(model.sourceName, disabled.sourceName);
  assert.equal(model.enabled, false);
  assert.deepEqual(model.pricing, second.pricing);
});

test('an empty connection can save a new configuration without fabricating evidence or enabling supply', () => {
  const state = fixture(), current = endpoint(state);
  owner(state).catalogConnections = owner(state).catalogConnections.filter(row => row.endpointId !== current.id);
  const staged = createCandidate(state);
  assert.throws(() => applyCandidate(staged), /尚未完成验证/);
  const next = run(staged, 'channelCandidateApply', { ...args(staged), confirmed: true, unlinked: true });
  const saved = endpoint(next);
  assert.equal(saved.status, '停用');
  assert.equal(saved.baseUrl, 'https://candidate.example.invalid/v1');
  assert.equal(saved.connectionTest, null);
  assert.equal(saved.connectionQualification, null);
  assert.deepEqual(saved.configurationVersions.at(-1).evidenceIds, []);
  stableBusiness(state, next);
});

test('saving, testing and discarding a candidate preserves live configuration and keeps test history', () => {
  const state = fixture(), original = structuredClone(state), candidate = createCandidate(state), tested = testCandidate(candidate);
  assert.equal(endpoint(tested).baseUrl, endpoint(state).baseUrl);
  assert.equal(connectionFingerprint(endpoint(tested)), connectionFingerprint(endpoint(state)));
  assert.deepEqual(endpoint(tested).connectionTest, endpoint(state).connectionTest);
  assert.deepEqual(owner(tested).catalogConnections, owner(state).catalogConnections);
  assert.ok(endpoint(tested).candidateConfiguration.tests.every(row => row.source === 'prototype' && row.simulated));
  assert.equal(channelCandidateStatus(tested, providerId, endpoint(tested).id).ready, true);
  assert.equal(channelCandidateStatus(tested, providerId, endpoint(tested).id, { requireReal: true }).ready, false);
  assert.deepEqual(state, original); stableBusiness(state, tested);
  const next = run(tested, 'channelCandidateDiscard', args(tested));
  assert.equal(endpoint(next).candidateConfiguration, null);
  assert.deepEqual(endpoint(next).configurationTests, endpoint(tested).configurationTests);
  assert.equal(endpoint(next).baseUrl, endpoint(state).baseUrl); stableBusiness(state, next);
});

test('impact preview precisely tracks shared online mappings and rejects bypassing direct writes', () => {
  const state = fixture(), impact = channelChangeImpact(state, providerId, endpoint(state).id);
  assert.equal(impact.activeAssociationIds.length, 2); assert.equal(impact.services[0].id, 'standard:model-2');
  assert.throws(() => assertDirectChannelMutation(state, 'supplierChannelSave', providerId, { endpointId: endpoint(state).id, mode: 'address', baseUrl: 'https://changed.example.invalid/v1' }), /候选配置/);
  assert.doesNotThrow(() => assertDirectChannelMutation(state, 'supplierChannelSave', providerId, { endpointId: endpoint(state).id, mode: 'info', name: '新名字' }));
});

test('candidate evidence expires and is bound to the actual key, upstream identity and enabled mapping', () => {
  const state = testCandidate(createCandidate(fixture())), ep = endpoint(state), mapping = mappings(state)[0];
  const expired = channelCandidateStatus(state, providerId, ep.id, { at: Date.now() + CHANNEL_EVIDENCE_MAX_AGE_MS + 1000 });
  assert.equal(expired.ready, false);
  assert.ok(expired.checks.some(check => check.testResult === '已过期'));
  const signature = channelEvidenceSignature(state, providerId, mapping, { ...ep, ...ep.candidateConfiguration.config });
  const changed = structuredClone(state); owner(changed).apiKeys.find(row => row.id === owner(changed).defaultApiKeyId).fingerprint = 'a'.repeat(64);
  assert.notEqual(channelEvidenceSignature(changed, providerId, mappings(changed)[0], { ...endpoint(changed), ...endpoint(changed).candidateConfiguration.config }), signature);
  assert.throws(() => applyCandidate(changed), /凭证已变化/);
  const disabled = structuredClone(state);
  owner(disabled).catalogConnections.find(item => item.endpointId === ep.id).enabled = false;
  assert.throws(() => applyCandidate(disabled), /引用已变化/);
  const upstream = { ...mapping, upstreamModelId: 'different' };
  assert.notEqual(channelEvidenceSignature(state, providerId, upstream, { ...ep, ...ep.candidateConfiguration.config }), signature);
});

test('a previously revoked credential fingerprint cannot be added to a connection key pool', () => {
  const state = fixture(), key = owner(state).apiKeys.find(row => row.id === owner(state).defaultApiKeyId);
  key.revokedAt = '2026-01-01T00:00:00.000Z';
  const { maskedKey, fingerprint } = key;
  assert.throws(() => run(state, 'channelCandidatePoolSave', {
    ...args(state), expectedImpactRevision: channelChangeImpact(state, providerId, endpoint(state).id).revision,
    mode: 'replace', keyStrategy: 'priority', keyPool: [], newKeys: [{ maskedKey, fingerprint }],
  }), /该密钥已撤销/);
});

test('revoked credentials cannot qualify for candidate application or revive through rollback', () => {
  const initial = fixture(), previousKeyId = owner(initial).defaultApiKeyId;
  const replacementKeyId = owner(initial).apiKeys.find(row => row.id !== previousKeyId).id;
  const active = applyCandidate(testCandidate(createCandidate(initial, { authMode: 'specific', apiKeyId: replacementKeyId })));
  const rollback = testCandidate(run(active, 'channelCandidateRollback', { ...args(active), targetVersion: 0 }));
  const revoked = owner(rollback).apiKeys.find(row => row.id === previousKeyId);
  revoked.revokedAt = '2026-01-01T00:00:00.000Z';
  assert.throws(() => applyCandidate(rollback), /凭证|密钥|验证/);
  const retry = run(rollback, 'channelCandidateRollback', { ...args(rollback), targetVersion: 0 });
  assert.equal(channelCandidateStatus(retry, providerId, endpoint(retry).id).ready, false);
  assert.equal(endpoint(retry).apiKeyId, replacementKeyId);
});

test('candidate writes respect supplier ownership, revision, roles and failed persistence', () => {
  const state = fixture(), data = { ...args(state), config: { baseUrl: 'https://candidate.example.invalid/v1' } }, before = structuredClone(state);
  assert.throws(() => run(state, 'channelCandidateSave', { ...data, providerId: 'provider-zhipu-direct' }), /不属于/);
  assert.throws(() => run(state, 'channelCandidateSave', { ...data, expectedRevision: 99 }), /修订/);
  assert.throws(() => run({ ...state, currentRole: '运维人员' }, 'channelCandidateSave', data), /无权/);
  assert.throws(() => persistModelAction(state, action('channelCandidateSave', data), { getItem: () => JSON.stringify(state), setItem: () => { throw Error('disk full'); } }), /disk full/);
  assert.deepEqual(state, before);
});

const quoteArgs = state => ({ ...args(state), associationId: mappings(state)[0].id, expectedPriceRevision: mappings(state)[0].procurementRevision || 0 });

test('procurement publishing rejects incomplete amounts, invalid periods, foreign associations and stale revisions', () => {
  const state = fixture();
  assert.throws(() => run(state, 'channelProcurementPublish', { confirmed: true, ...quoteArgs(state), scenarios: price(-1) }), /非负数/);
  assert.throws(() => run(state, 'channelProcurementPublish', { confirmed: true, ...quoteArgs(state), scenarios: price(2), effectiveAt: 'bad' }), /时间/);
  assert.throws(() => run(state, 'channelProcurementPublish', { confirmed: true, ...quoteArgs(state), associationId: 'foreign', scenarios: price(2) }), /不属于/);
  assert.throws(() => run(state, 'channelProcurementPublish', { ...quoteArgs(state), scenarios: [{ ...price(1)[0], listPrice: '' }], confirmed: true }), /补齐/);
  assert.throws(() => run(state, 'channelProcurementPublish', { ...quoteArgs(state), expectedPriceRevision: 99, scenarios: price(1), confirmed: true }), /修订/);
});

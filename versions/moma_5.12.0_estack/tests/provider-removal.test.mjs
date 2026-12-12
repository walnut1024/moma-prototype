import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAdminState, commitAdminState, persistModelAction } from '../src/admin-v2/store.js';
import { withAdminSession } from './admin-session-fixture.mjs';
import { modelCatalogue } from '../src/admin-v2/model-library.js';
import { providerRemovalPlan } from '../src/admin-v2/provider-removal.js';
import { catalogueChannels, supplierDeletionBlock } from '../src/admin-v2/provider-channels.js';

const op = (state, operation, data) => commitAdminState(state, { type: 'modelOperations', operation, data });
function removal(state, target, operation = 'providerRemovalCommit') {
  return op(state, operation, { target, expectedSignature: providerRemovalPlan(state, target).signature, confirmed: true });
}
const profile = { name: '删除测试服务商', code: 'provider-removal-fixture', sourceType: 'thirdParty' };
function fixture(modelCount = 1) {
  const base = withAdminSession(parseAdminState(null));
  const created = op(base, 'provider', { operation: 'create', values: profile });
  const providerId = created.providers.find(row => row.code === profile.code).id;
  const owner = state => state.providers.find(row => row.id === providerId);
  const models = modelCatalogue(base).filter(row => row.type === 'text').slice(0, modelCount)
    .map((row, index) => ({ libraryId: row.id, upstreamModelId: 'fixture-model-' + index }));
  const connected = op(created, 'provider', { operation: 'supplierChannelCreate', objectId: providerId, values: {
    name: '删除测试连接', baseUrl: 'https://api.example.com/v1', protocol: 'OpenAI', interfaceType: 'openai',
    authMode: 'inherit', models,
  } });
  const { id: associationId, endpointId } = owner(connected).catalogConnections[0];
  const channel = { providerId, endpointId, associationId };
  const priced = op(connected, 'channelProcurementPublish', { ...channel, expectedPriceRevision: 0, confirmed: true,
    scenarios: [{ name: '输入 Token', listPrice: '0', unit: '百万 Token', currency: 'CNY' }],
  });
  const state = op(priced, 'channelCapacitySave', { ...channel, expectedCapacityRevision: 0, limits: { tpm: 10000000 } });
  return { state, provider: owner(state), target: { providerId } };
}

test('the built-in MoMA provider cannot be removed as a whole', () => {
  const { state } = fixture();
  const target = { providerId: 'provider-moma' };
  const before = structuredClone(state);
  assert.throws(() => providerRemovalPlan(state, target), /内置服务商不可删除/);
  for (const operation of ['providerRemovalPrepare', 'providerRemovalCommit']) {
    assert.throws(() => op(state, operation, { target, confirmed: true }), /内置服务商不可删除/);
  }
  assert.deepEqual(state, before);
});

test('two-step removal stops and withdraws the selected offer, not sibling channels; stale commits fail', () => {
  const { state, provider, target } = fixture(), model = state.models[0], channel = provider.catalogConnections[0];
  Object.assign(model, { serviceMode: 'provider', callsEnabled: true, listingStatus: '已上架', releaseStage: 'formal',
    serviceProviders: [{ providerId: provider.id, channelId: channel.id, channelName: '目标连接', callId: 'target-call', status: '已关联', callsEnabled: true, listingStage: 'gray' },
      { providerId: 'other-provider', channelId: 'other-channel', callId: 'sibling-call', status: '已关联', callsEnabled: true, listingStage: 'formal' }] });
  const sibling = structuredClone(model.serviceProviders[1]), master = structuredClone(state.modelTemplates);
  assert.equal(providerRemovalPlan(state, target).ready, false);
  assert.throws(() => removal(state, target), /先停服/);
  const prepared = removal(state, target, 'providerRemovalPrepare'), plan = providerRemovalPlan(prepared, target);
  assert.equal(plan.ready, true);
  assert.equal(prepared.models[0].serviceProviders[0].callsEnabled, false);
  assert.equal(prepared.models[0].serviceProviders[0].listingStage, 'withdrawn');
  assert.equal(prepared.models[0].callsEnabled, true);
  assert.deepEqual(prepared.models[0].serviceProviders[1], sibling);
  assert.equal(prepared.models[0].listingStatus, '已上架');
  const concurrent = structuredClone(prepared); concurrent.models[0].serviceProviders[0].callsEnabled = true;
  assert.throws(() => op(concurrent, 'providerRemovalCommit', { target, expectedSignature: plan.signature, confirmed: true }), /变化/);
  const next = removal(prepared, target);
  assert.equal(next.models[0].serviceProviders[0].channelUnavailableReason, '连接未接入');
  assert.deepEqual(next.models[0].serviceProviders[1], sibling);
  assert.deepEqual(next.modelTemplates, master);
  assert.equal(next.models[0].serviceProviders[0].callsEnabled, false);
  assert.equal(next.models[0].serviceProviders[0].listingStage, 'withdrawn');
});

test('removing one shared connection mapping keeps siblings; pending tests block both steps', () => {
  const { state: next, provider } = fixture(2);
  const [channel, sibling] = provider.catalogConnections, endpoint = next.endpoints.find(row => row.id === channel.endpointId);
  const target = { providerId: provider.id, endpointId: endpoint.id, associationId: channel.id };
  endpoint.serverTestJobs = [{ operationId: 'pending', associationIds: [channel.id] }];
  assert.ok(providerRemovalPlan(next, target).blockers.length);
  assert.throws(() => removal(next, target, 'providerRemovalPrepare'), /未完成检测/);
  assert.throws(() => removal(next, target), /未完成检测/);
  endpoint.serverTestJobs = [];
  const removed = removal(next, target);
  assert.equal(removed.endpoints.find(row => row.id === endpoint.id).deletedAt, undefined);
  assert.deepEqual(removed.providers.find(row => row.id === provider.id).catalogConnections.find(row => row.id === sibling.id), sibling);
});

function deletionFixture() {
  const { state, provider } = fixture();
  const channel = catalogueChannels(state, provider, provider.catalogConnections[0].modelId)[0];
  const values = { modelId: channel.modelId, endpointId: channel.endpointId, associationId: channel.id, confirmed: true };
  return { state, providerId: provider.id, modelId: channel.modelId, channel, values };
}

const action = (providerId, operation, values) => ({ type: 'modelOperations', operation: 'provider', data: { operation, objectId: providerId, values } });
const run = (state, providerId, operation, values) => commitAdminState(state, action(providerId, operation, values));

test('current route references including disabled rows and drafts block deletion; retired route history does not', () => {
  const { state, providerId, channel, values } = deletionFixture();
  for (const mode of ['active', 'draft']) {
    const current = structuredClone(state), config = { channels: [{ supplyId: channel.id, enabled: false }] };
    current.serviceRoutes.push({ id: 'delete-route', serviceId: 'standard:model-2', activeVersion: mode === 'active' ? 1 : 0, versions: [{ version: 1, config }], draft: mode === 'draft' ? config : null });
    assert.throws(() => run(current, providerId, 'supplierCatalogueChannelDelete', values), /路由引用/);
  }
  const archived = structuredClone(state);
  archived.modelSupplies.push({ id: 'removed-binding', modelId: 'model-2', providerId, endpointId: channel.endpointId, channelId: channel.id, catalogueModelId: channel.modelId, status: '已移除' });
  archived.serviceRoutes.push({ id: 'old-route', serviceId: 'standard:model-2', activeVersion: 0, versions: [{ version: 1, config: { channels: [{ supplyId: channel.id, enabled: true }] } }], draft: null });
  assert.doesNotThrow(() => run(archived, providerId, 'supplierCatalogueChannelDelete', values));
});

test('pending onboarding, unfinished tests, foreign IDs, missing confirmation, readonly and storage failures cannot partially delete', () => {
  const { state, providerId, modelId, channel, values } = deletionFixture(), provider = state.providers.find(row => row.id === providerId);
  const onboarding = structuredClone(state); onboarding.modelOnboardings.push({ id: 'active-onboarding', status: '配置中', providerId, catalogueModelId: modelId, endpointId: channel.endpointId });
  assert.throws(() => run(onboarding, providerId, 'supplierCatalogueChannelDelete', values), /未完成的接入任务/);
  const testing = structuredClone(state); testing.endpoints.find(row => row.id === channel.endpointId).serverTestJobs = [{ id: 'pending-test', associationIds: [channel.id] }];
  assert.throws(() => run(testing, providerId, 'supplierCatalogueChannelDelete', values), /检测任务未完成/);
  for (const patch of [{ confirmed: false }, { associationId: 'foreign' }, { endpointId: 'foreign' }, { modelId: 'foreign' }]) assert.throws(() => run(state, providerId, 'supplierCatalogueChannelDelete', { ...values, ...patch }));
  assert.equal(supplierDeletionBlock(state, provider, modelId, channel).message, '');
  assert.throws(() => commitAdminState({ ...state, currentRole: '只读审计员' }, action(providerId, 'supplierCatalogueChannelDelete', values)), /无权|权限/);
  const before = JSON.stringify(state), command = action(providerId, 'supplierCatalogueChannelDelete', values);
  assert.throws(() => persistModelAction(state, command, { getItem: () => before, setItem: () => { throw Error('quota'); } }), /quota/);
  assert.throws(() => persistModelAction(state, command, { getItem: () => JSON.stringify({ ...state, revision: state.revision + 1 }), setItem: () => assert.fail() }), /数据已变化/);
  assert.equal(JSON.stringify(state), before);
});

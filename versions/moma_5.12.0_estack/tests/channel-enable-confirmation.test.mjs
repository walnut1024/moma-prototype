import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAdminState, commitAdminState } from '../src/admin-v2/store.js';
import { connectionFingerprint } from '../src/admin-v2/connection-state.js';
import { supplierChannelAssociations } from '../src/admin-v2/supplier-resources.js';
import { channelEnableConfirmationIssue, channelDirectEnableIssue, prepareChannelEnableConfirmation, prepareChannelDirectEnableConfirmation } from '../src/admin-v2/channel-enable-confirmation.js';
import { channelSelectionServiceImpact } from '../src/admin-v2/channel-selection-impact.js';
import { channelFingerprint } from '../src/admin-v2/provider-channels.js';

function fixture(count=2) {
  const providerId = 'provider-moma', name = '启用确认测试';
  const run = (state, operation, values) => commitAdminState(state, { type: 'modelOperations', operation: 'provider', data: { operation, objectId: providerId, values } });
  let state = run(parseAdminState(null), 'supplierChannelCreate', { name, interfaceType: 'openai', baseUrl: 'https://enable.example.invalid/v1', protocol: 'OpenAI', authMode: 'group', keyGroupId: 'default', models: [{ libraryId: 'model-2', upstreamModelId: 'vendor/chat', scenarios: [] }, { libraryId: 'model-6', upstreamModelId: 'vendor/embed', scenarios: [] }].slice(0,count) });
  const endpointId = state.endpoints.find(row => row.name === name).id, provider = current => current.providers.find(row => row.id === providerId), rows = current => supplierChannelAssociations(current, provider(current), endpointId);
  const untested=structuredClone(state),ids = rows(state).map(row => row.id); state = run(state, 'supplierModelsTest', { endpointId, associationIds: ids });
  const prepare = (current = state, selected = ids) => prepareChannelEnableConfirmation(current, providerId, endpointId, selected);
  const enable = (current, confirmation) => commitAdminState(current, { type: 'modelOperations', operation: 'supplierSelection', data: { action: 'enable', selections: confirmation.selections, confirmed: true } });
  return { state, untested, providerId, endpointId, ids, rows, provider, prepare, enable, run };
}

test('one newly created model can explicitly enable after testing without a selection step and testing itself never activates it',()=>{
 const env=fixture(1),before=structuredClone(env.state),args=[env.providerId,env.endpointId,env.ids];
 assert.equal(env.state.endpoints.find(row=>row.id===env.endpointId).onboardingCreated,true);
 assert.equal(channelDirectEnableIssue(env.state,...args),'');
 assert.throws(()=>prepareChannelDirectEnableConfirmation(env.untested,...args),/连接测试/);
 assert.equal(env.state.endpoints.find(row=>row.id===env.endpointId).status,'运行中');
 assert.ok(env.rows(env.state).every(row=>row.enabled===false));
 const confirmation=prepareChannelDirectEnableConfirmation(env.state,...args);
 assert.equal(confirmation.directActivation,true);assert.deepEqual(confirmation.selections.map(row=>row.associationId),env.ids);
 const enabled=env.enable(env.state,confirmation);
 assert.equal(env.rows(enabled)[0].enabled,true);assert.ok(env.rows(enabled)[0].activationChangedAt);assert.deepEqual(enabled.endpoints,env.state.endpoints);
 assert.ok(channelDirectEnableIssue(enabled,...args));assert.deepEqual(env.state,before);
});

test('activation requires fresh confirmation when any selected mapping, health or credential changes', () => {
  const env = fixture(), confirmation = env.prepare(), id = env.ids[1];
  const endpoint = state => state.endpoints.find(row => row.id === env.endpointId);
  const cases = [
    ['changed mapping', state => { env.provider(state).catalogConnections.find(row => row.id === id).upstreamModelId = 'vendor/changed'; }, /已变化/, /已变化/],
    ['removed mapping', state => { env.provider(state).catalogConnections = env.provider(state).catalogConnections.filter(row => row.id !== id); }, /已变化/, /已变化/],
    ['new failed test', state => env.run(state, 'supplierModelsTest', { endpointId: env.endpointId, associationIds: [id], scenarios: { [id]: 'unauthorized' } }), /尚未全部通过/, /健康检测/],
    ['pending test', state => { endpoint(state).serverTestJobs = [{ signature: connectionFingerprint(endpoint(state)), associationIds: [id] }]; }],
    ['inactive supplier', state => { env.provider(state).status = '已停用'; }],
    ['disabled credentials', state => { env.provider(state).apiKeys.forEach(key => { key.status = 'disabled'; }); }],
    ['stopped connection', state => { endpoint(state).status = '停用'; }],
  ];
  const frozen = structuredClone(confirmation);
  for (const [label, change, issue = /.+/, rejection] of cases) {
    const copy = structuredClone(env.state), current = change(copy) ?? copy;
    const before = structuredClone(current);
    assert.match(channelEnableConfirmationIssue(current, confirmation), issue, label);
    if (rejection) assert.throws(() => env.enable(current, confirmation), rejection, label);
    assert.deepEqual(confirmation, frozen, label);
    assert.deepEqual(current, before, label);
    assert.ok(env.rows(current).every(row => !row.enabled), label);
  }
  assert.throws(() => env.prepare(env.state, [...env.ids, env.ids[0]]), /不重复/);
  assert.throws(() => env.prepare(env.state, [env.ids[0], 'missing']), /已变化/);
});

test('retesting a historically stopped connection allows selecting verified models and reviewing only their affected services', () => {
  const env = fixture(), state = structuredClone(env.state);
  Object.assign(state.endpoints.find(row => row.id === env.endpointId), { status: '停用', activationSource: 'manual', activationChangedAt: new Date(Date.now() - 1000).toISOString() });
  for (const [index, libraryId] of ['model-2', 'model-6'].entries()) {
    state.models.find(row => row.id === libraryId).serviceMode = 'standard';
    const association = env.rows(state).find(row => row.id === env.ids[index]), supplyId = 'restore-supply-' + index;
    state.modelSupplies.push({ id: supplyId, providerId: env.providerId, modelId: libraryId, endpointId: env.endpointId, catalogueModelId: association.modelId, upstreamModelId: association.upstreamModelId, status: '已启用', validationStatus: '通过', capabilities: {} });
    state.serviceRoutes.push({ serviceId: 'standard:' + libraryId, activeVersion: 3, versions: [{ version: 3, config: { strategy:'weighted', autoFailover: false, channels: [{ supplyId, enabled: true, priority: 1, weight: 1 }] } }] });
  }
  assert.throws(() => env.prepare(state, [env.ids[0]]), /连接测试/);
  assert.throws(() => env.enable(state, env.prepare(env.state, [env.ids[0]])), /连接测试/);
  const retested = env.run(state, 'supplierChannelTest', { endpointId: env.endpointId });
  assert.equal(retested.endpoints.find(row => row.id === env.endpointId).status, '运行中');
  assert.ok(env.rows(retested).every(row => !row.enabled));
  const confirmation = env.prepare(retested, [env.ids[0]]);
  assert.equal(confirmation.serviceImpact.length, 1);
  assert.equal(confirmation.serviceImpact[0].id, 'standard:model-2');
  assert.equal(confirmation.serviceImpact[0].routeVersion, 3);
  const next = env.enable(retested, confirmation);
  assert.equal(env.rows(next).find(row => row.id === env.ids[0]).enabled, true);
  assert.equal(env.rows(next).find(row => row.id === env.ids[1]).enabled, false);
  assert.deepEqual(next.endpoints, retested.endpoints);
  const changed = structuredClone(retested), route = changed.serviceRoutes.find(row => row.serviceId === 'standard:model-2'); route.activeVersion = 4; route.versions.push({ version: 4, config: structuredClone(route.versions[0].config) });
  assert.match(channelEnableConfirmationIssue(changed, confirmation), /服务引用已变化/);
});

function routedSupplies() {
  const model = { id: 'master', name: 'Chat', modelId: 'moma/chat', type: 'text', serviceMode: 'standard', capabilities: {} };
  const state = { models: [model], modelTemplates: [], modelSalePrices: [], supplyPrices: [], endpoints: [], providers: [], modelSupplies: [], serviceRoutes: [] };
  const selections = [];
  for (let i = 0; i < 3; i++) {
    const provider = { id: `provider-${i}`, name: `Supplier ${i}`, sourceType: 'selfHosted', status: '已启用', catalogModelIds: ['vendor/chat'], catalogModels: [{ modelId: 'vendor/chat', type: 'text', libraryId: model.id }] };
    const endpoint = { id: `channel-${i}`, name: `Channel ${i}`, providerId: provider.id, baseUrl: 'https://example.test/v1/chat/completions', protocol: 'OpenAI', authMode: 'none', status: '运行中' };
    endpoint.connectionTest = { result: '通过', fingerprint: connectionFingerprint(endpoint) };
    const mapping = { id: `mapping-${i}`, endpointId: endpoint.id, modelId: 'vendor/chat', upstreamModelId: 'vendor/chat', enabled: true, pricing: { discountFactor: 1000000, scenarios: [{ name: '输入 Token', unit: '百万 Token', currency: 'CNY', listPrice: 1000000 }] } };
    mapping.health = { result: '通过', fingerprint: channelFingerprint({ ...mapping, endpoint }) }; provider.catalogConnections = [mapping];
    state.providers.push(provider); state.endpoints.push(endpoint); state.modelSupplies.push({ id: `supply-${i}`, modelId: model.id, endpointId: endpoint.id, catalogueModelId: mapping.modelId, upstreamModelId: mapping.upstreamModelId, status: '已启用', validationStatus: '通过', capabilities: {} });
    selections.push({ providerId: provider.id, endpointId: endpoint.id, associationId: mapping.id, modelId: mapping.modelId });
  }
  state.serviceRoutes.push({ serviceId: `standard:${model.id}`, activeVersion: 1, versions: [{ version: 1, config: { strategy: 'priority', autoFailover: true, channels: [{ supplyId: 'supply-0', enabled: true }, { supplyId: 'supply-1', enabled: true }, { supplyId: 'supply-2', enabled: false }] } }] });
  return { state, selections };
}

test('impact lists only previously allowed available alternatives and identifies loss of the last supply', () => {
  const { state, selections } = routedSupplies(), before = structuredClone(state);
  const first = channelSelectionServiceImpact(state, [selections[0]]);
  assert.equal(first.length, 1); assert.equal(first[0].unavailable, false); assert.deepEqual(first[0].remaining.map(row => row.id), ['supply-1']);
  const both = channelSelectionServiceImpact(state, selections.slice(0, 2));
  assert.equal(both[0].unavailable, true); assert.deepEqual(both[0].remaining, []);
  assert.deepEqual(channelSelectionServiceImpact(state, [selections[2]]), []);
  assert.deepEqual(state, before);
});

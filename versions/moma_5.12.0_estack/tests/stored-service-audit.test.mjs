import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminSeed, commitAdminState, persistModelAction, STORAGE_KEY } from '../src/admin-v2/store.js';
import { withAdminSession } from './admin-session-fixture.mjs';
import { modelOperationHistory } from '../src/admin-v2/model-operation-history.js';
import { commercialPriceBase } from '../src/admin-v2/service-workspace.js';
import { modelServiceDisplayId, modelServiceIdentity } from '../src/model-identities.mjs';
import { serviceReferences } from '../src/service-access.mjs';
import { initialModelWorkspace } from '../server/model-repository.js';

const run = (state, operation, modelId, data = {}) => commitAdminState(state, { type: 'modelOperations', operation, modelId, data });

function providerFixture() {
  let state = withAdminSession(createAdminSeed());
  const model = state.models[0], provider = state.providers.find(row => row.status === '已启用');
  model.serviceMode = 'provider'; model.serviceProviders = []; model.listingStatus = '已下架';
  state = run(state, 'associateServiceProvider', model.id, { providerId: provider.id, expectedUpdatedAt: model.updatedAt });
  return { state, modelId: model.id, providerId: provider.id };
}

test('publishing a price cannot carry a call-ID change into a different service', () => {
  let {state,modelId,providerId} = providerFixture();
  let model = state.models.find(row=>row.id===modelId);
  state=run(state,'configureServiceIdentity',modelId,{providerId,callId:'moma/identity-price',expectedUpdatedAt:model.updatedAt});
  model=state.models.find(row=>row.id===modelId);
  const before=structuredClone(state);
  assert.throws(()=>run(state,'commercialPublish',modelId,{kind:'price',providerId,expectedBase:commercialPriceBase(state,model,providerId),value:{callId:'sneaked/identity',items:[{name:'输入 Token',condition:'',unit:'百万 Token',currency:'CNY',amount:'2'}]},confirmed:true}),/模型 ID/);
  assert.deepEqual(state,before);
});

test('shared channel history freezes affected models and retains them after unlinking', () => {
  let state=withAdminSession(createAdminSeed());
  const supply=state.modelSupplies[0], model=state.models.find(row=>row.id===supply.modelId), unrelated=state.models.find(row=>!state.modelSupplies.some(link=>link.modelId===row.id && link.endpointId===supply.endpointId));
  assert.ok(model);assert.ok(unrelated);
  state=commitAdminState(state,{type:'update',collection:'endpoints',id:supply.endpointId,changes:{name:'共享连接重命名'}});
  const event=state.audits[0];assert.ok(event.relatedModelIds.includes(model.id));assert.equal(event.relatedModelIds.includes(unrelated.id),false);
  assert.match(event.objectLabel,/连接/);
  state.modelSupplies=state.modelSupplies.filter(link=>link.modelId!==model.id);
  assert.ok(modelOperationHistory(state,model).some(row=>row.id===event.id));
  state.modelSupplies.push({...supply,id:'later-link',modelId:unrelated.id});
  assert.equal(modelOperationHistory(state,unrelated).some(row=>row.id===event.id),false);
});

test('failure auditing stores a result without storing inputs or changing effective model configuration', () => {
  const state=withAdminSession(createAdminSeed()), model=state.models[0], before=structuredClone(state);
  const next=run(state,'recordFailedOperation',model.id,{operation:'templatePublish',reason:'资料版本已变化',apiKey:'NEVER-STORE-THIS'});
  for (const key of ['models','modelTemplates','modelSalePrices','modelSupplies','serviceRoutes','orders']) assert.deepEqual(next[key],before[key]);
  assert.equal(next.audits[0].result,'失败');assert.equal(next.audits[0].reason,'资料版本已变化');assert.equal(next.audits[0].action,'发布模型资料');assert.equal(JSON.stringify(next.audits[0]).includes('NEVER-STORE-THIS'),false);
  assert.throws(()=>run({...state,currentRole:'运维人员'},'recordFailedOperation',model.id,{operation:'publish',reason:'失败'}),/无权/);
  const raw=JSON.stringify(state),storage={getItem:key=>key===STORAGE_KEY?raw:null,setItem(){throw Error('quota');}};
  assert.throws(()=>persistModelAction(state,{type:'modelOperations',operation:'recordFailedOperation',modelId:model.id,data:{operation:'publish',reason:'失败'}},storage),/quota/);
  assert.deepEqual(state,before);
});

test('stored service keys keep their identity after a call rename and only the display value drops the prefix', () => {
  const model = { id: 'service-config', modelId: 'call-before' };
  const uuid = '56880aeb-c507-4949-9ef2-12420fa683fc';
  for (const prefix of ['model-service-', 'model_service-']) {
    const id = prefix + uuid;
    const state = { modelData: { resourceIds: { 'standard:service-config': id } } };
    assert.equal(modelServiceDisplayId(modelServiceIdentity(state, model)), uuid);
    assert.equal(modelServiceIdentity(state, { ...model, modelId: 'call-after' }), id);
  }
});

test('deleting a stopped service by permanent ID protects sibling services, routes and orders', () => {
  const state = initialModelWorkspace();
  const model = state.models.find(row => row.id === 'model-3');
  const removeService = (source, data) => commitAdminState(source, {
    type: 'modelOperations', operation: 'serviceDelete', modelId: model.id, data,
  }, '平台管理员');
  model.serviceMode = 'provider';
  model.serviceProviders = ['a', 'b'].map(id => ({
    providerId: state.providers[0].id, channelId: 'channel-' + id, channelName: '账号 ' + id,
    callId: 'call-' + id, callsEnabled: false, listingStage: 'unlisted',
  }));
  const [first, second] = serviceReferences(state).filter(row => row.modelId === model.id);
  const before = structuredClone(state);
  const data = { expectedUpdatedAt: model.updatedAt, confirmed: true, model_service_id: first.model_service_id };
  const next = removeService(state, data);
  const updated = next.models.find(row => row.id === model.id);
  assert(!updated.deletedAt);
  assert.equal(updated.serviceProviders.find(row => row.channelId === 'channel-a').status, '已移除');
  assert.deepEqual(updated.serviceProviders.find(row => row.channelId === 'channel-b'), model.serviceProviders[1]);
  assert(serviceReferences(next).some(row => row.model_service_id === second.model_service_id));
  for (const key of ['modelTemplates', 'providers', 'endpoints', 'modelSalePrices', 'supplyPrices', 'orders']) {
    assert.deepEqual(next[key], state[key], key);
  }
  for (const patch of [{ model_service_id: 'missing' }, { confirmed: false }, { expectedUpdatedAt: 'stale' }]) {
    assert.throws(() => removeService(state, { ...data, ...patch }), /ID|归属|确认|修订/);
  }
  for (const [change, message] of [[{ callsEnabled: true }, /停止/], [{ listingStage: 'formal' }, /停售/]]) {
    const copy = structuredClone(state);
    const target = copy.models.find(row => row.id === model.id);
    if (change.callsEnabled) target.callsEnabled = true;
    Object.assign(target.serviceProviders[0], change);
    assert.throws(() => removeService(copy, data), message);
  }
  const routed = { ...state, serviceRoutes: [{ id: 'route-a', serviceId: first.id, draft: {} }] };
  assert.throws(() => removeService(routed, data), /路由/);
  assert.deepEqual(state, before);
});

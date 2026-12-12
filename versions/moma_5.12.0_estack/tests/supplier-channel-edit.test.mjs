import { legacySupplierState } from './legacy-supplier-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { commitAdminState } from '../src/admin-v2/store.js';
import { withAdminSession } from './admin-session-fixture.mjs';
import { supplierChannelAssociations } from '../src/admin-v2/supplier-resources.js';

const initial = () => withAdminSession(legacySupplierState());
const context = state => {
  const provider = state.providers.find(row => row.id === 'provider-moma');
  const association = supplierChannelAssociations(state, provider)[0], endpoint = association.endpoint;
  return { provider, association, endpoint };
};
const costs = price => [{ name: '输入 Token', listPrice: String(price), unit: '百万 Token', currency: 'CNY' }];
const values = state => {
  const {provider, association, endpoint} = context(state);
  return {providerId:provider.id, endpointId:endpoint.id, associationId:association.id, modelId:association.modelId, name:endpoint.name, upstreamModelId:association.upstreamModelId, baseUrl:endpoint.baseUrl, expectedUpdatedAt:endpoint.updatedAt, expectedProviderUpdatedAt:provider.updatedAt, expectedPriceRevision:association.procurementRevision || 0};
};
const run = (state, patch) => commitAdminState(state, {type:'modelOperations',operation:'supplierChannelEdit',data:{...values(state),...patch}});

test('invalid costs, URLs, identities and revisions reject the entire editor update', () => {
  const state=initial(), before=structuredClone(state);
  for(const patch of [{baseUrl:''},{baseUrl:'not-a-url',name:'不得部分改名'},{associationId:'foreign'},{modelId:'foreign'},{expectedUpdatedAt:'stale'},{expectedProviderUpdatedAt:'stale'},{expectedPriceRevision:99,scenarios:costs(1)},{scenarios:[]},{scenarios:[{...costs(1)[0],listPrice:''}]},{scenarios:[{...costs(1)[0],unit:''}]}]) {
    assert.throws(()=>run(state,patch));assert.deepEqual(state,before);
  }
});

test('channel-owned independent credentials remain valid for editing their own address and never leak to a sibling', async () => {
  const {providerApiKeysDraft}=await import('../src/admin-v2/provider-management.js');
  const state=initial(), {provider,association}=context(state), secret='local-owned-editor-key-2026';
  const apiKey=(await providerApiKeysDraft([secret])).apiKeys[0];
  const created=commitAdminState(state,{type:'modelOperations',operation:'supplierChannelRegister',data:{providerId:provider.id,modelId:association.modelId,name:'独立密钥编辑',upstreamModelId:'private/edit-key',baseUrl:'https://owned.example.invalid/v1/chat/completions',authMode:'independent',apiKey,scenarios:costs(1)}});
  const endpoint=created.endpoints.find(row=>!state.endpoints.some(old=>old.id===row.id)), owner=created.providers.find(row=>row.id===provider.id), mapping=supplierChannelAssociations(created,owner,endpoint.id)[0];
  const next=commitAdminState(created,{type:'modelOperations',operation:'supplierChannelEdit',data:{providerId:provider.id,endpointId:endpoint.id,associationId:mapping.id,modelId:mapping.modelId,name:endpoint.name,upstreamModelId:mapping.upstreamModelId,baseUrl:'https://owned-new.example.invalid/v1/chat/completions',expectedUpdatedAt:endpoint.updatedAt,expectedProviderUpdatedAt:owner.updatedAt}});
  const candidate=next.endpoints.find(row=>row.id===endpoint.id).candidateConfiguration;
  assert.equal(candidate.config.apiKeyId,endpoint.apiKeyId);assert.deepEqual(candidate.config.apiKeys,endpoint.apiKeys);
  assert.deepEqual(next.providers.find(row=>row.id===provider.id).apiKeys,owner.apiKeys);assert.equal(JSON.stringify(next).includes(secret),false);
  const sibling=context(state).endpoint;
  assert.throws(()=>commitAdminState(created,{type:'modelOperations',operation:'channelCandidateSave',data:{providerId:provider.id,endpointId:sibling.id,expectedRevision:sibling.configurationRevision || 0,config:{authMode:'specific',apiKeyId:endpoint.apiKeyId}}}),/不属于/);
});

test('a channel name edited with a candidate address is deferred until the tested configuration is saved', () => {
  const state=initial(), {provider,association,endpoint}=context(state);
  const staged=run(state,{sourceName:'候选连接名',baseUrl:'https://candidate-name.example.invalid/v1/chat/completions',prepareConnection:true});
  assert.deepEqual(context(staged).provider.catalogConnections,provider.catalogConnections);
  const candidate=context(staged).endpoint.candidateConfiguration;
  const config={providerId:provider.id,endpointId:endpoint.id,candidateId:candidate.id,expectedRevision:endpoint.configurationRevision || 0};
  const tested=commitAdminState(staged,{type:'modelOperations',operation:'channelCandidateTest',data:config});
  const {baseUrl:_baseUrl,...info}=values(tested);
  const next=commitAdminState(tested,{type:'modelOperations',operation:'supplierChannelEdit',data:{...info,...config,sourceName:'候选连接名',confirmed:true}});
  const saved=context(next).provider.catalogConnections.find(row=>row.id===association.id);
  assert.equal(saved.sourceName,'候选连接名');
  assert.equal(context(next).endpoint.name,endpoint.name);
  assert.equal(context(next).endpoint.baseUrl,'https://candidate-name.example.invalid/v1/chat/completions');
  assert.deepEqual(context(next).provider.catalogConnections.filter(row=>row.id!==association.id).map(row=>row.sourceName),provider.catalogConnections.filter(row=>row.id!==association.id).map(row=>row.sourceName));
});

test('advanced settings and rollback save through the model-channel editor without changing services or losing history', () => {
  const before=initial();
  const candidateAction=(state,operation,extra={})=>{
    const {provider,endpoint}=context(state);
    return commitAdminState(state,{type:'modelOperations',operation,data:{providerId:provider.id,endpointId:endpoint.id,expectedRevision:endpoint.configurationRevision||0,candidateId:endpoint.candidateConfiguration?.id,...extra}});
  };
  const save=state=>{
    const {provider,endpoint}=context(state);
    return candidateAction(state,'supplierChannelEdit',{confirmed:true,expectedUpdatedAt:endpoint.updatedAt,expectedProviderUpdatedAt:provider.updatedAt});
  };
  let state=candidateAction(before,'channelCandidateSave',{config:{timeoutSeconds:83}});
  assert.throws(()=>save(state),/测试|验证|通过/);
  state=candidateAction(state,'channelCandidateTest');
  state=save(state);
  assert.equal(context(state).endpoint.timeoutSeconds,83);
  const versions=structuredClone(context(state).endpoint.configurationVersions);
  assert(versions.length>=2);
  const historical=versions[0];
  state=candidateAction(state,'channelCandidateRollback',{targetVersion:historical.version});
  assert.equal(context(state).endpoint.timeoutSeconds,83,'rollback must remain a candidate until validated and saved');
  assert.throws(()=>save(state),/测试|验证|通过/);
  state=candidateAction(state,'channelCandidateTest');
  state=save(state);
  assert.equal(context(state).endpoint.timeoutSeconds,historical.config.timeoutSeconds);
  assert.deepEqual(context(state).endpoint.configurationVersions.slice(0,versions.length),versions);
  assert.equal(context(state).endpoint.configurationVersions.at(-1).rollbackOf,historical.version);
  assert.equal(context(state).endpoint.id,context(before).endpoint.id);
  for(const key of ['modelSalePrices','supplyPrices','modelSupplies','serviceRoutes','callLogs','modelTemplates']) assert.deepEqual(state[key],before[key],key);
  assert.deepEqual(context(state).provider.catalogConnections.map(row=>[row.id,row.endpointId,row.modelId,row.enabled]).sort((a,b)=>a[0].localeCompare(b[0])),context(before).provider.catalogConnections.map(row=>[row.id,row.endpointId,row.modelId,row.enabled]).sort((a,b)=>a[0].localeCompare(b[0])));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { userAffiliations } from '../src/admin-v2/access-control.mjs';
import { shouldShowTenantAuthorizationDemo } from '../src/admin-v2/tenant-model-authorization-demo.mjs';
import { tenantServiceTransaction } from '../src/admin-v2/tenant-service-settings.mjs';

test('user project affiliations stay inside explicit tenant membership', () => {
  const state = { tenants:[{ id:'a', type:'企业' }, { id:'b', type:'企业' }, { id:'p', type:'个人', ownerId:'u1' }],
    memberships:[{ id:'ma', userId:'u1', tenantId:'a', role:'普通成员', status:'正常' }],
    projects:[{ id:'pa', tenantId:'a', memberRoles:{ ma:'项目成员' } }, { id:'pb', tenantId:'b', memberRoles:{ ma:'项目管理员' } }, { id:'pp', tenantId:'p' }] };
  const rows = userAffiliations(state, 'u1');
  assert.deepEqual(rows.map(row => row.tenant.id), ['a', 'p']);
  assert.deepEqual(rows.flatMap(row => row.projects.map(item => item.project.id)), ['pa', 'pp']);
  assert.deepEqual(userAffiliations(state, 'missing'), []);
});

test('opening, limiting and removing a model preserve other models already granted to the tenant', () => {
  const existing = {modelId:'alpha',rpm:80,tpm:4000};
  const tenant = {id:'a',status:'正常',modelRules:[existing]};
  const model = (id, salesScope)=>({id,modelId:id,serviceMode:'standard',listingStatus:'已上架',
    visibility:'公开',callsEnabled:true,type:'text',salesScope});
  const state = {tenants:[tenant],grants:[],models:[model('alpha'),model('beta'),
    model('restricted',{openScope:'selected',tenantIds:['b']})]};
  const apply = (operation,data) => tenantServiceTransaction(state,{tenantId:'a',operation,data}).changes[0].changes.modelRules;
  assert.throws(()=>apply('open-models',{modelIds:['beta','restricted']}),/无法授权的模型服务/);
  assert.deepEqual(tenant.modelRules,[existing]);
  tenant.modelRules = apply('open-models',{modelIds:['beta']});
  assert.deepEqual(tenant.modelRules,[{modelId:'beta',rpm:null,tpm:null},existing]);
  tenant.modelRules = apply('model-limits',{modelId:'beta',rpm:30,tpm:1000});
  assert.deepEqual(tenant.modelRules,[{modelId:'beta',rpm:30,tpm:1000},existing]);
  assert.deepEqual(apply('remove-model',{modelId:'beta'}),[existing]);
});

test('internal bulk authorization requires running independently callable services', () => {
  const tenant = {id:'company',type:'企业',status:'正常'};
  const state = {tenants:[tenant],models:[],grants:[],spacePolicy:{internalTenantId:tenant.id},marketModelServices:[
    {id:'running',callId:'running',listed:true,independentService:true},
    {id:'stopped',callId:'stopped',listed:false,independentService:true},
    {id:'legacy-wrapper',callId:'legacy',listed:true,independentService:false},
  ]};
  const authorize = modelIds => tenantServiceTransaction(state,{
    tenantId:tenant.id,operation:'open-models',data:{modelIds},
  }).changes[0].changes.modelRules;
  assert.throws(()=>authorize(['running','stopped']),/无法授权的模型服务/);
  assert.throws(()=>authorize(['legacy-wrapper']),/无法授权的模型服务/);
  assert.deepEqual(authorize(['running']),[{modelId:'running',rpm:null,tpm:null}]);
});

test('built-in authorization examples yield to stored rules, grants and actual services', () => {
  const tenant = {id:'zqzh',type:'企业',source:'内置演示',status:'正常'};
  const published = {id:'catalog-demo-qwen',modelId:'sample-call',serviceReviewCase:'qwen',serviceMode:'standard',
    visibility:'公开',listingStatus:'已上架',callsEnabled:true};
  const state = {tenants:[tenant],grants:[],models:[published]};
  assert.equal(shouldShowTenantAuthorizationDemo(state,tenant),true);
  assert.equal(shouldShowTenantAuthorizationDemo(state,{...tenant,modelRules:[]}),false);
  assert.equal(shouldShowTenantAuthorizationDemo({...state,grants:[{subjectType:'tenant',subjectId:tenant.id,modelIds:['saved']}]},tenant),false);
  assert.equal(shouldShowTenantAuthorizationDemo({...state,models:[{...published,id:'available',serviceReviewCase:undefined}]},tenant),false);
  assert.equal(shouldShowTenantAuthorizationDemo(state,{...tenant,source:'后台创建'}),false);
});

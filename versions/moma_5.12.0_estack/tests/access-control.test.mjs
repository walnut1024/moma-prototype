import { modelServiceDisplayId } from '../src/model-identities.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { adminProjectListHref, defaultTenantHref, tenantHref, userAffiliations } from '../src/admin-v2/access-control.mjs';
import { sections, canAccessPage } from '../src/admin-v2/navigation.mjs';
import { createTenantModelAuthorizationDemo, shouldShowTenantAuthorizationDemo } from '../src/admin-v2/tenant-model-authorization-demo.mjs';
import { tenantModelCatalogue, tenantModelRules, tenantServiceTransaction } from '../src/admin-v2/tenant-service-settings.mjs';

test('tenant detail links preserve list filters and distinguish accounts from tenants', () => {
  const href = tenantHref({ id:'personal-space', ownerId:'u1', type:'个人' }, { tab:'models' }, new URLSearchParams('q=Alice&type=个人&enterprise=old&create=personal'));
  const params = new URLSearchParams(href.split('?')[1]);
  assert.equal(params.get('personal'), 'u1');
  assert.equal(params.get('q'), 'Alice');
  assert.equal(params.has('enterprise'), false);
  assert.equal(params.has('create'), false);
  assert.equal(params.get('tab'), 'models');
});

test('organization management opens the first scoped unit only from the default entry', () => {
  const route = '#/admin-2/tenants';
  const unit = { id:'unit-2', type:'企业' };
  const personal = { id:'personal', ownerId:'user-1', type:'个人' };
  assert.equal(defaultTenantHref(route, unit), route + '?enterprise=unit-2');
  assert.equal(defaultTenantHref(route, personal), route + '?personal=user-1');
  assert.equal(defaultTenantHref(route), null);
  for (const query of ['?view=list', '?q=unit&page=2&size=50', '?enterprise=unit-1&tab=models', '?personal=user-1', '?tab=projects', '?create=enterprise']) {
    assert.equal(defaultTenantHref(route + query, unit), null);
  }
  assert.equal(defaultTenantHref('#/admin-2/projects?tenant=unit-2', unit), null);
});

test('user project affiliations stay inside explicit tenant membership', () => {
  const state = { tenants:[{ id:'a', type:'企业' }, { id:'b', type:'企业' }, { id:'p', type:'个人', ownerId:'u1' }],
    memberships:[{ id:'ma', userId:'u1', tenantId:'a', role:'普通成员', status:'正常' }],
    projects:[{ id:'pa', tenantId:'a', memberRoles:{ ma:'项目成员' } }, { id:'pb', tenantId:'b', memberRoles:{ ma:'项目管理员' } }, { id:'pp', tenantId:'p' }] };
  const rows = userAffiliations(state, 'u1');
  assert.deepEqual(rows.map(row => row.tenant.id), ['a', 'p']);
  assert.deepEqual(rows.flatMap(row => row.projects.map(item => item.project.id)), ['pa', 'pp']);
  assert.deepEqual(userAffiliations(state, 'missing'), []);
});

test('access control lists organization management and keeps operations project reads tenant-scoped', () => {
  const group = sections.find(row => row.title === '企业运营');
  assert.deepEqual(group.items.map(row => row.children[0]), [['tenants', '组织管理'], ['enterprise-model-prices', '模型价格']]);
  assert(!sections.find(row => row.id === 'commerce').items.some(row=>row.id==='enterprise'));
  assert.equal(canAccessPage('运营人员', 'tenants'), true);
  assert.equal(canAccessPage('运维人员', 'tenants'), false);
  assert.equal(canAccessPage('运营人员', 'organization-members'), false);
  assert.equal(canAccessPage('平台管理员', 'organization-members'), true);
  assert.equal(canAccessPage('平台管理员', 'projects'), true);
  assert.equal(canAccessPage('运营人员', 'projects'), false);
  assert.equal(canAccessPage('运营人员', 'projects', undefined, new URLSearchParams('tenant=a')), true);
});

test('project list links open the organization project tab with its own filters', () => {
  const organization = { id:'a', type:'企业' };
  assert.equal(
    adminProjectListHref(new URLSearchParams('tenant=a&project=p1&tab=members&projectQuery=help&projectPage=2'), organization),
    '#/admin-2/tenants?enterprise=a&tab=projects&projectQuery=help&projectPage=2',
  );
  assert.equal(adminProjectListHref(new URLSearchParams('tenant=p1'), { id:'p1', type:'个人', ownerId:'u1' }), '#/admin-2/tenants?personal=u1');
  assert.equal(adminProjectListHref(new URLSearchParams()), '#/admin-2/tenants?view=list');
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

test('tenant authorization demo covers grants, eligible services and stopped services without changing saved data', () => {
  const tenant = {id:'zqzh',type:'企业',status:'正常',modelRules:[{modelId:'saved-model',rpm:60,tpm:null}]};
  for (const spacePolicy of [{internalTenantId:''}, {internalTenantId:tenant.id}]) {
    const demo = createTenantModelAuthorizationDemo(tenant,spacePolicy);
    const demoTenant = demo.tenants[0];
    const catalogue = tenantModelCatalogue(demo,tenant.id);
    const rules = tenantModelRules(demo,demoTenant,catalogue);
    const granted = new Set(rules.map(rule=>rule.modelId));
    const candidates = [...catalogue].filter(([id,row])=>row.availability && !granted.has(id)).map(([id])=>id);
    const stopped = rules.find(({modelId})=>!catalogue.get(modelId)?.availability);
    assert.equal(rules.length,5);
    assert.equal(candidates.length,3);
    assert.ok(stopped);
    assert.equal(catalogue.get(granted.values().next().value).calls.values().next().value,'kb-chat-v1');
    const serviceUuid = modelServiceDisplayId(catalogue.get(granted.values().next().value).serviceIds.values().next().value);
    assert.equal(serviceUuid, '7792bfc0-c887-4291-9ecd-d1b76f9f13f7');
    assert.equal(new Set(demo.models.map(model => model.modelId)).size,demo.models.length);
    assert.equal(catalogue.get(candidates[2]).availability,spacePolicy.internalTenantId ? '服务中' : '灰度上架');
    const apply = (operation,data) => tenantServiceTransaction(demo,{tenantId:tenant.id,operation,data}).changes[0].changes.modelRules;
    demoTenant.modelRules = apply('open-models',{modelIds:candidates.slice(0,2)});
    assert.equal(demoTenant.modelRules.length,7);
    demoTenant.modelRules = apply('remove-model',{modelId:stopped.modelId});
    assert.equal(demoTenant.modelRules.length,6);
    assert.throws(()=>apply('open-models',{modelIds:[stopped.modelId]}),/无法授权的模型服务/);
  }
  assert.deepEqual(tenant.modelRules,[{modelId:'saved-model',rpm:60,tpm:null}]);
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

import assert from 'node:assert/strict';
import { createHash,randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';
import { resourceId } from '../src/resource-id.mjs';

const origin = 'https://approval.test';
const reviewer = 'approval-reviewer';
const tenant = 'zqzh';
const tenantReviewer = 'approval-tenant-reviewer';

async function setup(t, options) {
  const accessCode = randomUUID();
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const local = await startLocalBackend({demo:true,presets:true,
    loginHashes:Object.fromEntries(['admin-001',reviewer,tenant,tenantReviewer,'grzh'].map(id=>[id,hash])),...options});
  t.after(()=>local.runtime.dispose());
  const {db}=local;
  await db.prepare('INSERT INTO admin_accounts(id,name,role,login_name) VALUES(?,?,?,?)')
    .bind(reviewer,'审批平台账号','平台管理员',reviewer).run();
  const state = JSON.parse(await db.prepare('SELECT reference_json FROM model_workspace WHERE id=1').first('reference_json'));
  const status = {status:'正常',createdAt:new Date().toISOString()};
  state.users.push({id:tenantReviewer,name:'企业审批人',login:tenantReviewer,...status});
  state.memberships.push({id:'member-'+tenantReviewer,userId:tenantReviewer,tenantId:tenant,role:'企业管理员',...status});
  await db.prepare('UPDATE model_workspace SET reference_json=? WHERE id=1').bind(JSON.stringify(state)).run();
  async function request(path,cookie,body,site=origin) {
    const response=await local.runtime.dispatchFetch(origin+'/api/v1'+path,{
      method:body?'POST':'GET',headers:{...(cookie&&{cookie}),...(body&&{origin:site,'content-type':'application/json','x-moma-request':'1'}),
        ...(body?.operationId&&{'idempotency-key':body.operationId})},...(body&&{body:JSON.stringify(body)})});
    return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
  }
  const admin = id=>request('/auth/login',undefined,{accountId:id,accessCode});
  const user = id=>request('/auth/sign-in',undefined,{identifier:id,accessCode});
  return {db,request,admin,user};
}

const rule=(ruleId,approverIds,extra)=>({action:'saveRule',ruleId,approverIds,enabled:true,...extra});
const ok=response=>assert.equal(response.status,200,JSON.stringify(response.data));

test('platform approval is optional, freezes the requested mutation, checks authority, and executes once', async t=>{
  const {db,request,admin}=await setup(t);
  const applicant=(await admin('admin-001')).cookie;
  const approver=(await admin(reviewer)).cookie;
  const path='/approvals';
  const settings=await request(path,applicant);
  ok(settings);
  assert(settings.data.rules.every(row=>!row.enabled));
  assert.equal((await request(path)).status,401);
  assert.equal((await request(path,applicant,rule('model-operations',[reviewer]),'https://another.test')).status,403);
  assert.equal((await request(path,applicant,rule('model-operations',[]))).status,422);
  const row=await db.prepare('SELECT id,revision,market_visible FROM services WHERE deleted_at IS NULL LIMIT 1').first();
  const endpoint='/services/'+row.id+'/visibility';
  const change=()=>({operationId:resourceId('operation'),expectedRevision:row.revision,visible:!row.market_visible});
  ok(await request(path,applicant,rule('model-operations',[reviewer])));
  const body=change();
  const required=await request(endpoint,applicant,body);
  assert.equal(required.status,428,JSON.stringify(required.data));
  assert.equal(required.data.error.code,'APPROVAL_REQUIRED');
  assert.deepEqual(required.data.error.details.approverNames,['审批平台账号']);
  const submit={...body,approvalReason:'测试改变广场可见范围'};
  const queued=await request(endpoint,applicant,submit);
  assert.equal(queued.status,202,JSON.stringify(queued.data));
  const {id}=queued.data.approval;
  assert.equal((await request(endpoint,applicant,submit)).data.approval.id,id);
  assert.equal((await db.prepare('SELECT revision FROM services WHERE id=?').bind(row.id).first()).revision,row.revision);
  assert.equal((await request(path,applicant,{action:'approve',id})).status,403);
  assert.equal((await request(path,approver)).data.pendingCount,1);
  const voted=await Promise.all([request(path,approver,{action:'approve',id}),request(path,approver,{action:'reject',id,comment:'拒绝变更'})]);
  assert.equal(voted.filter(item=>item.status===200).length,1);
  let approved=(await request(path,applicant)).data.records.find(record=>record.id===id);
  if (approved.approvalStatus==='rejected') {
    const next=await request(endpoint,applicant,{...change(),approvalReason:'修订变更范围'});
    assert.equal(next.status,202);
    ok(await request(path,approver,{action:'approve',id:next.data.approval.id}));
    approved={id:next.data.approval.id};
  }
  ok(await request(path,applicant,rule('model-operations',[reviewer],{enabled:false,expectedRevision:1})));
  assert.equal((await request(endpoint,applicant,{...change(),approvalReason:'旧页面提交'})).data.error.code,'APPROVAL_SETTINGS_CHANGED');
  const applied=await Promise.all([request(path,applicant,{action:'apply',id:approved.id}),request(path,applicant,{action:'apply',id:approved.id})]);
  assert.equal(applied.filter(item=>item.status===200).length,1,JSON.stringify(applied));
  assert.equal(applied.find(item=>item.status===200).data.approval.executionStatus,'applied');
  const changed=await db.prepare('SELECT revision,market_visible FROM services WHERE id=?').bind(row.id).first();
  assert.deepEqual(changed,{revision:row.revision+1,market_visible:Number(!row.market_visible)});
});

test('model service endpoint edits show the before and after paths and keep routing approvals separate', async t => {
  const { request, admin } = await setup(t);
  const applicant = (await admin('admin-001')).cookie;
  const approver = (await admin(reviewer)).cookie;
  const endpoint = '/model-services-new';
  const id = resourceId('model-service');
  const save = (row, revision, approvalReason) => request(endpoint, applicant, {
    action: 'save', id, row, revision, operationId: resourceId('operation'), approvalReason,
  });
  const stored = async () => (await request(endpoint, applicant)).data.rows.find(row => row.id === id);
  const created = await save({ id, name: '端点审批模型', callId: 'approval-endpoint-model', type: 'text', listed: false,
    channels: [], protocols: ['openai'] }, 0);
  ok(created);
  for (const ruleId of ['model-operations', 'platform-routing']) ok(await request('/approvals', applicant, rule(ruleId, [reviewer])));

  const initial = created.data.row;
  const queued = await save({ ...initial, protocols: ['openai', 'openai-responses'] }, initial.revision, '增加 Responses 端点');
  assert.equal(queued.status, 202, JSON.stringify(queued.data));
  const { approval } = queued.data;
  assert.deepEqual(approval.nodes.map(node => node.ruleId), ['model-operations']);
  assert.deepEqual(approval.before.接口端点, ['/v1/chat/completions']);
  assert.deepEqual(approval.after.接口端点, ['/v1/chat/completions', '/v1/responses']);
  assert.deepEqual(await stored(), initial);
  ok(await request('/approvals', approver, { action: 'approve', id: approval.id }));
  const applied = await request('/approvals', applicant, { action: 'apply', id: approval.id });
  ok(applied);
  assert.equal(applied.data.approval.executionStatus, 'applied', JSON.stringify(applied.data));
  const updated = await stored();
  assert.deepEqual(updated.protocols, ['openai', 'openai-responses']);

  const combined = await save({ ...updated, protocols: ['openai-responses'], routingCustom: true,
    routingStrategy: 'latency-based-routing' }, updated.revision, '取消 Chat 端点并调整路由');
  assert.equal(combined.status, 202, JSON.stringify(combined.data));
  assert.deepEqual(combined.data.approval.nodes.map(node => node.ruleId).sort(), ['model-operations', 'platform-routing']);
  assert.deepEqual(combined.data.approval.before.接口端点, ['/v1/chat/completions', '/v1/responses']);
  assert.deepEqual(combined.data.approval.after.接口端点, ['/v1/responses']);
  assert.deepEqual(await stored(), updated);
});

test('service deletion approval identifies the sale and rejects price changes before execution', async t => {
  const { request, admin } = await setup(t);
  const applicant = (await admin('admin-001')).cookie;
  const approver = (await admin(reviewer)).cookie;
  const path = '/model-services-new';
  const id = resourceId('model-service');
  const row = { id, name:'归档审批验收', callId:'approval-archive', type:'text', listed:false, channels:[], protocols:['openai'] };
  const created = await request(path, applicant, { action:'save', id, row, revision:0, operationId:resourceId('operation') });
  ok(created);
  const price = (revision, amount) => request('/model-service-sales', applicant, {
    action:'price', serviceId:id, revision, operationId:resourceId('operation'),
    items:['输入 Token','输出 Token'].map(name => ({ name, condition:'', unit:'百万 Token', currency:'CNY', amount })),
  });
  ok(await price(0, '1'));
  ok(await request('/approvals', applicant, rule('model-operations', [reviewer])));
  async function approveDeletion() {
    const queued = await request(path, applicant, { action:'delete', id, revision:created.data.row.revision,
      operationId:resourceId('operation'), approvalReason:'清理已停服的模型服务' });
    assert.equal(queued.status, 202, JSON.stringify(queued.data));
    const { approval } = queued.data;
    assert.equal(approval.before.模型售卖, '未开售');
    assert.equal(approval.after.模型售卖, '随服务归档');
    ok(await request('/approvals', approver, { action:'approve', id:approval.id }));
    return approval.id;
  }
  const execute = async id => (await request('/approvals', applicant, { action:'apply', id })).data.approval.executionStatus;
  const first = await approveDeletion();
  ok(await price(1, '2'));
  assert.equal(await execute(first), 'conflict');
  assert.equal((await request(path + '?inspect=' + id, applicant)).data.archiveSale.revision, 2);
  assert.equal(await execute(await approveDeletion()), 'applied');
  assert.equal((await request(path + '?inspect=' + id, applicant)).status, 404);
});

test('only assigned enterprise reviewers can approve, and project budget stays unchanged until apply', async t=>{
  const {request,user}=await setup(t);
  const applicant=(await user(tenant)).cookie;
  const approver=(await user(tenantReviewer)).cookie;
  const outsider=(await user('grzh')).cookie;
  const path='/tenant/approvals';
  const workspace=()=>request('/market/workspace',applicant);
  async function write(action,data,approvalReason) {
    const {data:current}=await workspace();
    return request('/market/commands',applicant,{operationId:randomUUID(),expectedRevision:current.revision,tenantId:tenant,action,data,approvalReason});
  }
  const project=await write('projectCreate',{name:'预算审批项目'});
  ok(project);
  const projectId='project-'+project.data.operationId;
  const change=(limit,reason)=>write('projectUpdate',{projectId,type:'tokenBudget',input:{limit,period:'month'}},reason);
  ok(await change('1'));
  ok(await request(path,applicant,rule('project-budget',[tenantReviewer],{projectId})));
  assert.equal((await change('2')).status,428);
  const submitted=await change('2','新增客服项目，预计额度上升');
  assert.equal(submitted.status,202,JSON.stringify(submitted.data));
  const {id}=submitted.data.approval;
  assert.equal((await workspace()).data.projects.find(p=>p.id===projectId).tokenBudget.limit,1_000_000);
  assert.equal((await request(path,outsider)).data.records.length,0);
  assert.equal((await request(path,outsider,{action:'approve',id})).status,404);
  assert.equal((await request(path,applicant,{action:'approve',id})).status,403);
  const approved=await request(path,approver,{action:'approve',id});
  ok(approved);
  assert.equal(approved.data.approval.executionStatus,'ready');
  const executed=await request(path,applicant,{action:'apply',id});
  ok(executed);
  assert.equal(executed.data.approval.executionStatus,'applied');
  assert.equal((await workspace()).data.projects.find(p=>p.id===projectId).tokenBudget.limit,2_000_000);
});

test('a tenant authorization keeps one ticket across both consoles and applies only to its organization', async t=>{
  const {db,request,admin,user}=await setup(t,{licenseEdition:'internal'});
  const applicantAdmin=(await admin('admin-001')).cookie;
  const platformReviewer=(await admin(reviewer)).cookie;
  const currentMeta=await db.prepare('SELECT meta_json FROM model_workspace WHERE id=1').first('meta_json');
  const meta=JSON.parse(currentMeta);
  const serviceId=resourceId('model-service'), cardId='approval-demo-card';
  const model={id:serviceId,name:'测试模型授权',callId:'approval-contract-model',listed:true,type:'text',channels:[]};
  meta.modelData.marketCards ??= {};
  meta.modelData.marketCards[cardId]={id:cardId,status:'listed',linked:[serviceId],shown:[serviceId],scope:{type:'all'},content:{name:model.name}};
  await db.batch([
    db.prepare("INSERT INTO simulation_records(kind,id,payload_json) VALUES ('project-space-policy','published',?) ON CONFLICT(kind,id) DO UPDATE SET payload_json=excluded.payload_json")
      .bind(JSON.stringify({operatingMode:'internal',internalTenantId:tenant,revision:1})),
    db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(meta)),
    db.prepare('INSERT INTO new_model_services(id,call_id,revision,record_json,created_at,imported) VALUES(?,?,1,?,?,0)')
      .bind(serviceId,model.callId,JSON.stringify(model),Date.now()),
  ]);
  const applicant=(await user(tenant)).cookie;
  const approver=(await user(tenantReviewer)).cookie;
  assert.ok(applicant && approver);
  const platform='/approvals', enterprise='/tenant/approvals';
  assert.equal((await request(enterprise,applicant)).data.canRequestModel,false);
  ok(await request(platform,applicantAdmin,rule('cross-model',[reviewer],{executorId:'admin-001'})));
  ok(await request(enterprise,applicant,rule('cross-model',[tenantReviewer])));
  const modelList=(await request(enterprise,applicant)).data.requestableModels;
  assert(modelList.some(row=>row.id===serviceId && row.cardId===cardId),JSON.stringify(modelList));
  const intake={action:'requestModel',serviceId,reason:'企业知识库问答'};
  const file=await request(enterprise,applicant,intake);
  ok(file);
  const {id}=file.data.approval;
  assert.equal(file.data.approval.stage,'tenant');
  assert.equal((await request(enterprise,applicant,intake)).data.error.code,'APPROVAL_ALREADY_PENDING');
  assert(!(await request(platform,platformReviewer)).data.records.some(row=>row.id===id));
  ok(await request(enterprise,approver,{action:'approve',id,comment:'企业内部意见'}));
  const inPlatform=(await request(platform,platformReviewer)).data.records.find(row=>row.id===id);
  assert(inPlatform?.canApprove);
  assert.equal(inPlatform.ruleTitle,'受理租户模型授权申请');
  const source = new URL(inPlatform.businessRoute,'https://approval.test/');
  assert.equal(source.pathname,'/tenants');
  assert.equal(source.searchParams.get('enterprise'),tenant);
  assert.equal(source.searchParams.get('tab'),'models');
  assert(inPlatform.history.every(entry=>entry.comment!=='企业内部意见'));
  ok(await request(platform,platformReviewer,{action:'approve',id,comment:'给租户的意见',internalComment:'平台内部备注'}));
  const own=(await request(enterprise,applicant)).data.records.find(row=>row.id===id);
  assert.equal(own.executionStatus,'ready');
  assert(own.history.some(entry=>entry.comment==='给租户的意见'));
  assert(!JSON.stringify(own).includes('平台内部备注'));
  const applied=await request(platform,applicantAdmin,{action:'apply',id});
  ok(applied);
  assert.equal(applied.data.approval.executionStatus,'applied',JSON.stringify(applied.data));
  const { tenants,projects } = JSON.parse(await db.prepare('SELECT reference_json FROM model_workspace WHERE id=1').first('reference_json'));
  assert(tenants.find(row=>row.id===tenant).modelRules.some(item=>item.modelId===serviceId));
  assert(projects.filter(row=>row.tenantId===tenant).every(row=>!row.modelPermissions?.some(item=>item.modelId===serviceId)));
});

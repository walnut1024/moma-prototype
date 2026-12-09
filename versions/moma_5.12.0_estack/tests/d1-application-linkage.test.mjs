import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { supplierDirectory } from '../src/admin-v2/moma-provider.js';
import { accountDataSourceLabel } from '../src/admin-v2/account-data-source.js';
import { encodeAuthPassword } from '../src/auth-state.mjs';
import { managedEnterpriseTenants, privateEnterprise } from '../src/admin-v2/enterprise.js';
import { filterIndividualAccounts } from '../src/admin-v2/individual-users.js';
import { supplierModelChannelGroups } from '../src/admin-v2/supplier-model-channel-table.js';
import { trafficAccounts } from '../src/admin-v2/traffic-limits.js';
import { migrateEmptyDatabase, startLocalBackend } from '../database/local-runtime.js';
import { issueCustomerChallenge, registerCustomer } from '../server/customer-identity.js';

test('admin account selection adds all requested tenant administrators in one revision', async t => {
  const accessCode = randomUUID();
  const local = await startLocalBackend({
    presets: true,
    loginHashes: { yyg: createHash('sha256').update(accessCode).digest('hex') },
  });
  t.after(() => local.runtime.dispose());
  const login = await fetch(new URL('api/v1/auth/sign-in', local.url), {
    method: 'POST', headers: { origin: local.url.origin, 'x-moma-request': '1', 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: 'yyg', accessCode }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const read = async () => {
    const response = await fetch(new URL('api/v1/application', local.url), { headers: { cookie } });
    assert.equal(response.status, 200);
    return response.json();
  };
  const initial = await read();
  const tenantId = 'zqzh';
  const users = ['grzh', 'zhang'].map(login => initial.users.find(user => user.login === login));
  assert(users.every(Boolean), 'expected existing test logins');
  const accounts = users.map(user => ({ userId: user.id, memberId: 'member-' + randomUUID() }));
  const send = (selections, operationId = randomUUID()) => fetch(new URL('api/v1/application/commands', local.url), {
    method: 'POST',
    headers: { cookie, origin: local.url.origin, 'x-moma-request': '1', 'content-type': 'application/json', 'idempotency-key': operationId },
    body: JSON.stringify({ operationId, expectedRevision: initial.revision,
      action: { type: 'enterprise', operation: 'add-admins', tenantId, data: { accounts: selections } } }),
  });
  const invalid = await send([accounts[0], { ...accounts[1], userId: 'does-not-exist' }]);
  assert.equal(invalid.status, 422);
  assert.equal((await send([accounts[0], accounts[0]])).status, 422);
  assert.equal((await read()).revision, initial.revision);

  const operationId = randomUUID();
  const saved = await send(accounts, operationId);
  assert.equal(saved.status, 200);
  const replay = await send(accounts, operationId);
  assert.equal(replay.status, 200);
  assert.deepEqual(await replay.json(), await saved.json());
  const final = await read();
  assert.equal(final.revision, initial.revision + 1);
  for (const account of accounts) {
    const membership = final.memberships.find(member => member.id === account.memberId);
    assert.equal(membership?.tenantId, tenantId);
    assert.equal(membership?.userId, account.userId);
    assert.equal(membership?.role, '租户管理员');
  }
  for (const user of users) assert.deepEqual(final.users.find(row => row.id === user.id), user);
});

test('the preset administrator and customers share D1 while their workspaces stay isolated after a restart', { timeout:30_000 }, async () => {
  const persistPath=await mkdtemp(join(tmpdir(),'moma5120-linkage-'));
  const passwords=Object.fromEntries(['yyg','zqzh','grzh','admin-002','linked-member'].map(id=>[id,randomUUID()]));
  const loginHashes=Object.fromEntries(Object.entries(passwords).map(([id,password])=>[id,createHash('sha256').update(password).digest('hex')]));
  let local;
  try {
    local=await startLocalBackend({ persistPath, loginHashes, presets:true });
    const request=async (path,{ cookie, body }={})=>{
      const headers={ ...(cookie?{ Cookie:cookie }:{}), ...(body?{ 'X-MoMA-Request':'1', Origin:local.url.origin,'Content-Type':'application/json' }:{}) };
      if (path==='application/commands') headers['Idempotency-Key']=body.operationId;
      const response=await fetch(new URL('api/v1/'+path,local.url),{ headers, ...(body?{method:'POST',body:JSON.stringify(body)}:{}) });
      return { status:response.status, data:await response.json(), cookie:response.headers.get('set-cookie')?.split(';')[0] };
    };
    const customerLogin=(username,accountType,accessCode)=>request('market/login',{body:{username,accountType,accessCode}});
    const login=(id,admin=false)=>admin ? request('auth/login',{body:{accountId:id,accessCode:passwords[id]}})
      : customerLogin(id,id==='grzh'?'personal':'enterprise',passwords[id]);
    assert.equal((await request('market/workspace')).status,401);
    const signIn=(identifier,accessCode=passwords[identifier])=>request('auth/sign-in',{body:{identifier,accessCode}});
    const invalid=await signIn('yyg',randomUUID());
    assert.equal(invalid.status,401);
    assert.equal(invalid.cookie,undefined);
    assert.equal(invalid.data.error.code,'INVALID_LOGIN');
    const admin=await signIn('yyg');
    assert.equal(admin.status,200);
    assert.match(admin.cookie,/^moma5120_v2_session=/);
    const beforeLogin=(await request('application',{cookie:admin.cookie})).data;
    assert.deepEqual(beforeLogin.globalRoutingParameters, { strategy: 'simple-shuffle' });
    assert.ok(beforeLogin.adminLoginIds.includes(admin.data.account.id));
    assert.equal(beforeLogin.users.find(row=>row.id==='user-personal-demo-002').lastLoginAt,undefined);
    assert.equal(accountDataSourceLabel(beforeLogin.tenants.find(row=>row.id==='personal-demo-002')),'导入样例');
    assert.equal(accountDataSourceLabel(beforeLogin.tenants.find(row=>row.id==='tenant-gov')),'导入样例');
    const demoUnits = [
      ['zqzh','中信银行'],
      ['zqzh-citic-jiantou','中信建投'],
      ['zqzh-citic-securities','中信证券'],
      ['zqzh-citic-group','中信集团'],
    ];
    const managedUnits = managedEnterpriseTenants(beforeLogin);
    assert.deepEqual(managedUnits.map(row=>[row.id,row.name]),demoUnits);
    for (const [id,name] of demoUnits) {
      assert.equal(accountDataSourceLabel(managedUnits.find(row=>row.id===id)), '内置演示');
      assert.equal(beforeLogin.organizations.find(row=>row.tenantId===id && row.parentId===null)?.name, name);
    }
    for (const [id] of demoUnits.slice(1)) {
      assert.equal(managedUnits.find(row=>row.id===id).ownerId,undefined);
      assert(!beforeLogin.memberships.some(row=>row.tenantId===id));
      assert(!beforeLogin.projects.some(row=>row.tenantId===id));
      assert(!beforeLogin.grants.some(row=>row.subjectId===id));
    }
    assert.equal(privateEnterprise(beforeLogin).id,'zqzh');
    assert.deepEqual(filterIndividualAccounts(beforeLogin).map(row=>row.tenant.id),['grzh']);
    assert.deepEqual(filterIndividualAccounts(beforeLogin,{source:'builtin'}).map(row=>row.tenant.id),['grzh']);
    assert.deepEqual(filterIndividualAccounts(beforeLogin,{source:'registration'}),[]);
    assert.ok(beforeLogin.memberships.some(row=>row.tenantId==='tenant-gov'));
    for(const id of ['tenant-gov','personal-demo-002']) assert.ok(trafficAccounts(beforeLogin).some(user=>user.id !== id && user.tenants.some(tenant=>tenant.id===id)));
    const [business,personal]=await Promise.all([signIn('zqzh'),signIn('grzh')]);
    assert.equal(business.status,200);
    assert.equal(personal.status,200);
    assert.match(business.cookie,/^moma5120_v2_market=/);
    assert.equal(admin.data.account.role,'平台管理员');
    assert.equal(business.data.tenant.type,'企业');
    assert.equal(business.data.tenant.name,'中信银行');
    assert.equal(personal.data.tenant.type,'个人');
    assert.equal((await customerLogin('grzh','enterprise',passwords.grzh)).status,401);
    assert.equal((await customerLogin('yyg','enterprise',passwords.yyg)).status,401);
    assert.equal((await request('auth/login',{body:{accountId:'grzh',accessCode:passwords.grzh}})).status,401);
    assert.equal((await request('auth/me',{cookie:business.cookie})).status,401);
    assert.equal((await request('market/workspace',{cookie:admin.cookie})).status,401);
    const personalId=beforeLogin.tenants.find(row=>row.id==='grzh').ownerId;
    const afterLogin=(await request('application',{cookie:admin.cookie})).data;
    const loginAt=await local.db.prepare('SELECT created_at FROM tenant_login_events WHERE user_id=?').bind(personalId).first('created_at');
    assert.equal(afterLogin.users.find(row=>row.id===personalId).lastLoginAt,new Date(loginAt).toISOString());
    const oldLoginAt=Date.now()-8*86400000;
    const referenceQuery=local.db.prepare('SELECT reference_json FROM model_workspace WHERE id=1');
    const referenceBefore=await referenceQuery.first('reference_json');
    await local.db.batch([
      local.db.prepare('UPDATE tenant_login_events SET created_at=? WHERE user_id=?').bind(oldLoginAt,personalId),
      local.db.prepare('DROP TABLE customer_last_login'),
      local.db.prepare('UPDATE db_state SET schema_version=16'),
    ]);
    await migrateEmptyDatabase(local.db);
    assert.equal(await referenceQuery.first('reference_json'),referenceBefore);
    const phone='13900908070', password='qa1'+randomUUID();
    assert.equal((await request('market/signup-code',{body:{phone}})).status,404);
    const challenge=await issueCustomerChallenge(local.db,phone,'signup');
    const signup={phone,challengeId:challenge.id,code:challenge.code,password,consent:true};
    assert.equal((await request('market/signup',{body:signup})).status,404);
    await registerCustomer(local.db,signup);
    const registered=await signIn(phone,password);
    assert.equal(registered.status,200,JSON.stringify(registered.data.error));
    assert.equal(registered.data.tenant.type,'个人');
    const signedIn=(await request('market/workspace',{cookie:registered.cookie})).data;
    assert.equal(signedIn.profile.account,phone);
    assert.equal(signedIn.projects.length,1);
    assert.notEqual(signedIn.identity.userId,signedIn.identity.tenantId);
    assert(!JSON.stringify(signedIn).includes(password));

    const state=(await request('application',{cookie:admin.cookie})).data;
    assert.equal(await local.db.prepare('SELECT id FROM tenant_login_events WHERE user_id=?').bind(personalId).first('id'),null);
    assert.equal(state.users.find(row=>row.id===personalId).lastLoginAt,new Date(oldLoginAt).toISOString());
    assert.deepEqual(filterIndividualAccounts(state,{source:'registration'}).map(row=>row.tenant.id),[signedIn.identity.tenantId]);
    assert.ok(state.tenants.some(row=>row.id==='zqzh'));
    assert.ok(state.tenants.some(row=>row.id==='grzh'));
    const rows=state.providers.flatMap(provider=>provider.catalogConnections.map(channel=>[provider.name,channel.sourceName]));
    assert.deepEqual(rows, [
      ['移动云','移动云 - 文本对话 - 自营'],['移动云','移动云 - 文本对话 - 转售'],
      ['阿里云','阿里云 - 文本对话 - 直连'],['阿里云','阿里云 - 视频生成 - 转售'],
      ['深度求索','深度求索 - 文本对话 - 直连'],['智谱','智谱 - 文本对话 - 直连'],
    ]);
    const visible=supplierDirectory(state);
    assert.deepEqual(new Set(visible.filter(row=>row.catalogConnections?.length).map(row=>row.name)),new Set(['移动云','阿里云','深度求索','智谱']));
    assert.ok(visible.every(row=>row.catalogConnections?.length || row.builtinCatalogue));
    assert.equal(visible.flatMap(provider=>supplierModelChannelGroups(state,provider)).filter(group=>group.modelId).flatMap(group=>group.channels).length,6);
    for(const id of ['glm-5.3','deepseek-flash','deepseek-v4-pro','seedance-2.5']) assert.ok(state.modelTemplates.some(row=>row.modelId===id),id);
    assert.equal((await local.db.prepare('PRAGMA foreign_key_check').all()).results.length,0);
    const workspace=await request('market/workspace',{cookie:business.cookie});
    assert.equal(workspace.data.identity.tenantId,'zqzh');
    assert.equal(workspace.data.organization.members[0].role,'企业管理员');
    const operation={ operationId:randomUUID(), tenantId:'zqzh', expectedRevision:workspace.data.revision, action:'keys',
      data:{ projectId:workspace.data.projects[0].id,billing:'按量付费',rows:[{id:'linkage-test-key',name:'原型验收 Key',enabled:true,models:null,secretPreview:'sk-demo*****abcd'}] } };
    assert.equal((await request('market/commands',{cookie:personal.cookie,body:operation})).status,409);
    assert.equal((await request('market/commands',{cookie:business.cookie,body:operation})).status,200);
    assert.equal((await request('market/commands',{cookie:business.cookie,body:operation})).status,200);
    assert.equal((await request('market/commands',{cookie:business.cookie,body:{...operation,operationId:randomUUID()}})).status,409);
    const app=(await request('application',{cookie:admin.cookie})).data;
    assert.equal(app.apiKeys.find(row=>row.id==='linkage-test-key').tenantId,'zqzh');
    assert.ok(!(await request('market/workspace',{cookie:personal.cookie})).data.keys.some(row=>row.id==='linkage-test-key'));

    const maintenance=await login('admin-002',true);
    assert.equal(maintenance.data.account.role,'运维人员');
    const restricted=await request('application/open',{cookie:maintenance.cookie,body:{}});
    assert.equal(restricted.status,200,JSON.stringify(restricted.data.error));
    for(const field of ['users','memberships','apiKeys','grants','orders','bills','ledger','identityEvents','modelSalePrices','supplyPrices']){
      assert(!Object.hasOwn(restricted.data,field),field);
    }
    assert.deepEqual(restricted.data.gatewayKeyOptions.find(row=>row.id==='linkage-test-key'),
      {id:'linkage-test-key',keyId:'linkage-test-key',status:'有效',tenantId:'zqzh',projectId:workspace.data.projects[0].id});
    assert(restricted.data.projects.some(row=>row.id===workspace.data.projects[0].id && row.tenantId==='zqzh'));
    assert(restricted.data.projects.every(row=>!Object.hasOwn(row,'ownerId') && !Object.hasOwn(row,'memberRoles')));
    assert(restricted.data.tenants.every(row=>!Object.hasOwn(row,'ownerId')));
    assert.equal(restricted.data.clusters.length,app.clusters.length);

    const tenantCommand=async (login,tenantId,action,data)=>{
      const expectedRevision=(await request('market/workspace',{cookie:login.cookie})).data.revision;
      return request('market/commands',{cookie:login.cookie,body:{operationId:randomUUID(),tenantId,expectedRevision,action,data}});
    };
    const [keep]=operation.data.rows;
    const retired={...keep,id:'linkage-retired-key',quotaLimit:987654,quotaType:'日'};
    const unlimited={...keep,id:'linkage-retired-unlimited-key'};
    const writeKeys=(login,tenantId,rows)=>tenantCommand(login,tenantId,'keys',{projectId:'project-'+tenantId,billing:'按量付费',rows});
    assert.equal((await writeKeys(business,'zqzh',[keep,retired,unlimited])).status,200);
    assert.equal((await writeKeys(business,'zqzh',[keep])).status,200);
    const afterDelete=(await request('application',{cookie:admin.cookie})).data;
    assert.equal(afterDelete.grants.find(row=>row.subjectId===retired.id).status,'已停用');
    assert.equal((await writeKeys(personal,'grzh',[retired])).status,422);
    assert.equal((await writeKeys(personal,'grzh',[unlimited])).status,422);

    const org=(await request('market/workspace',{cookie:business.cookie})).data.organization;
    const account=org.platformAccounts.find(row=>!org.members.some(member=>member.account===row.account));
    assert(account);
    const invited={id:'linkage-member',name:account.name,phone:account.phone,account:account.account,
      role:'普通成员',status:'待加入',departmentId:'root'};
    const writeOrg=data=>tenantCommand(business,'zqzh','organization',data);
    const invitation=await writeOrg({...org,members:[...org.members,invited]});
    assert.equal(invitation.status,200,JSON.stringify(invitation.data.error));
    const activeOrg=(await request('market/workspace',{cookie:business.cookie})).data.organization;
    const renamed={...activeOrg.members.find(row=>row.id===invited.id),name:'企业内部显示名',phone:'13900009999'};
    assert.equal(renamed.userId,account.sourceUserId);
    const edit=await writeOrg({...activeOrg,members:activeOrg.members.map(row=>row.id===renamed.id?renamed:row)});
    assert.equal(edit.status,200,JSON.stringify(edit.data.error));
    const edited=(await request('market/workspace',{cookie:business.cookie})).data.organization;
    assert.equal(edited.members.find(row=>row.id===renamed.id).name,renamed.name);
    assert.equal(edited.members.find(row=>row.id===renamed.id).phone,renamed.phone);
    assert.deepEqual(edited.platformAccounts.find(row=>row.sourceUserId===account.sourceUserId),account);
    const globalUser=(await request('application',{cookie:admin.cookie})).data.users.find(row=>row.id===account.sourceUserId);
    assert.equal(globalUser.name,account.name);
    assert.equal(globalUser.phone,account.phone);
    const invitations=(action,body,cookie)=>request('market/invitations'+(action?'/'+action:''),{body,cookie});
    assert.equal((await invitations('',{membershipId:renamed.id},personal.cookie)).status,403);
    const existingInvite=await invitations('',{membershipId:renamed.id},business.cookie);
    assert.equal(existingInvite.status,201);
    assert.equal((await invitations('accept',{token:existingInvite.data.token,password,consent:true})).status,401);
    assert.equal((await invitations('accept',{token:existingInvite.data.token},personal.cookie)).status,403);
    const confirmWithoutRecipient={...edited,members:edited.members.map(row=>row.id===renamed.id?{...row,status:'已加入'}:row)};
    assert.equal((await writeOrg(confirmWithoutRecipient)).status,422);

    const invitee={id:'invite-contract',name:'新成员',account:'invite-contract@example.invalid',phone:'13900009990',
      role:'普通成员',status:'待加入',departmentId:'root',source:'邀请加入'};
    assert.equal((await writeOrg({...edited,members:[...edited.members,invitee]})).status,200);
    const first=await invitations('',{membershipId:invitee.id},business.cookie);
    const replacement=await invitations('',{membershipId:invitee.id},business.cookie);
    assert.equal(first.status,201);assert.equal(replacement.status,201);
    assert.equal((await invitations('inspect',{token:first.data.token})).status,404);
    const details=await invitations('inspect',{token:replacement.data.token});
    assert.equal(details.data.username,invitee.account);
    assert.equal(details.data.needsPassword,true);
    const accepted=await invitations('accept',{token:replacement.data.token,password,consent:true});
    assert.equal(accepted.status,200,JSON.stringify(accepted.data.error));
    assert.equal((await invitations('inspect',{token:replacement.data.token})).status,404);
    const joined=(await request('market/workspace',{cookie:accepted.cookie})).data;
    assert.equal(joined.identity.tenantId,'zqzh');
    assert.equal(joined.canManage,false);
    assert.equal(joined.organization.members.find(row=>row.id===invitee.id).status,'已加入');
    assert.deepEqual(joined.projects,[]);
    assert.equal((await writeKeys(accepted,'zqzh',[{id:'unauthorized-project-key',name:'未授权项目 Key',enabled:true,models:null}])).status,422);
    assert.equal((await customerLogin(invitee.account,'enterprise',password)).status,200);
    assert.equal((await customerLogin(invitee.account,'personal',password)).status,401);

    const member={id:'linked-member',login:'qa-member',phone:'13900139000',name:'双空间成员',status:'正常'};
    await local.db.prepare(`UPDATE model_workspace SET reference_json=json_insert(reference_json,
      '$.users[#]',json(?),'$.tenants[#]',json(?),'$.memberships[#]',json(?),'$.projects[#]',json(?)) WHERE id=1`)
      .bind(JSON.stringify(member),JSON.stringify({id:'member-private-space',type:'个人',status:'正常',ownerId:member.id,name:'个人空间'}),
        JSON.stringify({id:'linked-member-business',userId:member.id,tenantId:'zqzh',role:'普通成员',status:'正常'}),
        JSON.stringify({id:'member-default-project',tenantId:'member-private-space',ownerId:member.id,name:'默认项目',status:'正常'})).run();
    const memberSession=await customerLogin(member.login,'enterprise',passwords[member.id]);
    assert.equal(memberSession.status,200);
    const memberWorkspace=(await request('market/workspace',{cookie:memberSession.cookie})).data;
    assert.equal(memberWorkspace.identity.userId,member.id);
    assert.equal(memberWorkspace.identity.tenantId,'zqzh');
    assert.equal(memberWorkspace.canManage,false);
    assert(!memberWorkspace.keys.some(row=>row.id===keep.id));
    assert.equal((await request('market/switch',{cookie:memberSession.cookie,body:{tenantId:'grzh'}})).status,403);
    assert.equal((await request('market/switch',{cookie:memberSession.cookie,body:{tenantId:'member-private-space'}})).status,200);
    const switched=(await request('market/workspace',{cookie:memberSession.cookie})).data;
    assert.equal(switched.identity.userId,member.id);
    assert.equal(switched.identity.tenantId,'member-private-space');
    const idNumber='11010519491231002X';
    assert.equal((await tenantCommand(memberSession,'member-private-space','certifyPersonal',{name:'演示成员',idNumber,consent:true})).status,200);
    const company={subjectType:'enterprise',companyName:'验收测试有限公司',taxId:'REG20261006',province:'江苏省',city:'南京市',
      industry:'I',contactName:'演示成员',authorized:true,authorizationRole:'legal-representative',contactIdentity:'13800138000'};
    assert.equal((await tenantCommand(memberSession,'member-private-space','certifyEnterprise',company)).status,200);
    const certified=(await request('market/workspace',{cookie:memberSession.cookie})).data;
    assert.equal(certified.profile.realNameCertification.status,'审核中');
    assert(!JSON.stringify(certified).includes(idNumber));
    assert.equal(certified.applications[0].applicantUserId,member.id);
    assert.equal(certified.applications[0].contactIdentity,member.phone);
    assert.equal(certified.applications[0].status,'待处理');
    assert.deepEqual((await request('market/workspace',{cookie:personal.cookie})).data.applications,[]);
    assert.equal((await writeKeys(memberSession,'zqzh',[])).status,409);
    assert.equal((await request('market/switch',{cookie:memberSession.cookie,body:{tenantId:'zqzh'}})).status,200);
    await local.db.prepare("UPDATE model_workspace SET reference_json=json_set(reference_json,'$.memberships[#-1].status','停用') WHERE id=1").run();
    assert.equal((await request('market/workspace',{cookie:memberSession.cookie})).status,401);

    const adminCommand=async action=>{
      const revision=(await request('application',{cookie:admin.cookie})).data.revision;
      return request('application/commands',{cookie:admin.cookie,body:{operationId:randomUUID(),expectedRevision:revision,action}});
    };
    const readGlobal = async () => (await request('application', { cookie: admin.cookie })).data.globalRoutingParameters;
    const saveGlobal = values => adminCommand({ type: 'saveGlobalRoutingParameters', values });
    const values = {
      strategy: 'least-busy', timeout: 60, cooldownTime: 30, retryAfter: 3, numRetries: 4, allowedFails: 5, max_fallbacks: 2,
      retry_policy: { ServiceUnavailableErrorRetries: 3, DefaultRetries: 0 }, retryConditions: ['429'], failoverEnabled: false,
    };
    await local.db.prepare("UPDATE model_workspace SET reference_json=json_set(reference_json,'$.globalRetryAfter',7) WHERE id=1").run();
    assert.deepEqual(await readGlobal(), { strategy: 'simple-shuffle', retryAfter: 7 });
    assert.equal((await saveGlobal(values)).status, 200);
    assert.deepEqual(await readGlobal(), values);
    for (const invalid of [{retry_policy:{TimeoutErrorRetries:-1}},{retry_policy:{Other:2}},{max_fallbacks:0.5},{strategy:"unknown"},{strategy:'cost-based-routing'},{retryConditions:["404"]},{failoverEnabled:1},{retryAfter:-1},{numRetries:1.5},{timeout:-1},{timeout:'0'},{allowedFails:1.5},{cooldownTime:-1},{extra:3}]) {
      assert.equal((await saveGlobal({ ...values, ...invalid })).status, 400);
    }
    assert.deepEqual(await readGlobal(), values);
    const zeros = { timeout: 0, cooldownTime: 0, retryAfter: 0, numRetries: 0, allowedFails: 0, max_fallbacks: 0 };
    assert.equal((await saveGlobal(zeros)).status, 200);
    assert.deepEqual(await readGlobal(), { strategy: values.strategy, ...zeros });
    const cleared = {
      ...Object.fromEntries(Object.keys(zeros).map(key => [key, null])),
      retry_policy: { TimeoutErrorRetries: null, DefaultRetries: 0 },
    };
    assert.equal((await saveGlobal(cleared)).status, 200);
    assert.deepEqual(await readGlobal(), { strategy: values.strategy, retry_policy: { DefaultRetries: 0 } });
    assert.equal((await saveGlobal({ retry_policy: {} })).status, 200);
    assert.deepEqual(await readGlobal(), { strategy: values.strategy, retry_policy: {} });
    assert.equal((await saveGlobal({ retry_policy: null })).status, 200);
    assert.deepEqual(await readGlobal(), { strategy: values.strategy });
    await local.db.prepare("UPDATE model_workspace SET reference_json=json_set(reference_json,'$.globalRoutingParameters.strategy','cost-based-routing') WHERE id=1").run();
    assert.equal((await request('application',{ cookie: admin.cookie })).data.globalRoutingParameters.strategy, 'simple-shuffle');
    assert.equal((await request('model-services-new',{ cookie: admin.cookie })).data.defaults.strategy, 'simple-shuffle');
    const { strategy: _strategy, ...failover } = values;
    failover.timeout = 61.5;
    assert.equal((await adminCommand({ type: 'saveGlobalRoutingParameters', values: failover })).status, 200);
    assert.deepEqual((await request('application',{ cookie: admin.cookie })).data.globalRoutingParameters, { ...failover, strategy: 'simple-shuffle' });
    assert.equal((await adminCommand({ type: 'saveGlobalRoutingParameters', values: { ...failover, strategy: 'cost-based-routing' } })).status, 400);
    assert.equal((await adminCommand({ type: 'saveGlobalRoutingParameters', values })).status, 200);
    const enterpriseData={companyName:'验收开通企业',type:'企业',taxId:'DEMO2026',
      countryRegion:'中国',province:'江苏省',contactName:'演示管理员',contactPhone:phone,phone};
    const newEnterprise={type:'enterprise',operation:'create',
      ids:{tenant:'tenant:linkage-opened',user:'user:linkage-opened',member:'member:linkage-opened',organization:'org:linkage-opened'},
      data:{...enterpriseData,accountMode:'new',login:'linkage-opened',adminName:'演示管理员'}};
    assert.equal((await adminCommand(newEnterprise)).status,200);
    const opened=(await request('application',{cookie:admin.cookie})).data;
    const openedTenant=managedEnterpriseTenants(opened).find(row=>row.id===newEnterprise.ids.tenant);
    assert.equal(accountDataSourceLabel(openedTenant),'后台开通');
    assert.equal(opened.users.find(row=>row.id===openedTenant.ownerId).initialized,false);
    const openingPassword='Accept-Test-' + randomUUID();
    const ids=Object.fromEntries(['tenant','user','member','organization'].map(key=>[key,key+':second-tenant']));
    const loginProof=await encodeAuthPassword(openingPassword);
    const openedSecond=await adminCommand({...newEnterprise,ids,loginProof,deploymentMode:'私有化',
      data:{...newEnterprise.data,login:'workspace-test-company',phone:'19900001997',companyName:'第二家私有化企业'}});
    assert.equal(openedSecond.status,200,JSON.stringify(openedSecond.data));
    const second=await request('auth/sign-in',{body:{identifier:'workspace-test-company',accessCode:openingPassword}});
    assert.equal(second.status,200);
    assert.equal(second.data.tenant.id,ids.tenant);
    const personalOpen={type:'individual',operation:'create',ids:{tenant:'customer-test-personal',project:'project-test-personal'},
      data:{accountMode:'existing',userId:ids.user}};
    const openResult=await adminCommand(personalOpen);
    assert.equal(openResult.status,200,JSON.stringify(openResult.data));
    assert.equal((await adminCommand(personalOpen)).status,422);
    const dual=await request('auth/sign-in',{body:{identifier:'workspace-test-company',accessCode:openingPassword}});
    assert.deepEqual(dual.data.spaces.map(row=>row.id).sort(),[personalOpen.ids.tenant,ids.tenant].sort());
    const personalWork=(await request('market/workspace',{cookie:dual.cookie})).data;
    assert.deepEqual(personalWork.projects.map(row=>[row.id,row.name]),[[personalOpen.ids.project,'默认项目']]);
    const afterPersonalOpen=(await request('application',{cookie:admin.cookie})).data;
    assert.equal(afterPersonalOpen.projects.find(row=>row.id===personalOpen.ids.project).createdBy,admin.data.account.name);
    assert.deepEqual(personalWork.organization.departments,[]);
    assert.equal((await request('market/switch',{cookie:dual.cookie,body:{tenantId:ids.tenant}})).status,200);
    assert.equal((await request('market/workspace',{cookie:dual.cookie})).data.projects.length,0);
    const newPerson={type:'individual',operation:'create',ids:{tenant:'workspace-new-personal',user:'workspace-new-user',project:'workspace-new-project'},
      data:{accountMode:'new',name:'演示个人客户',phone:'19900001998'},loginProof:await encodeAuthPassword(openingPassword)};
    assert.equal((await adminCommand({...newPerson,loginProof:undefined})).status,400);
    const personalResult=await adminCommand(newPerson);
    assert.equal(personalResult.status,200,JSON.stringify(personalResult.data));
    const openedPersonal=await request('auth/sign-in',{body:{identifier:newPerson.data.phone,accessCode:openingPassword}});
    assert.equal(openedPersonal.status,200);
    assert.equal(openedPersonal.data.tenant.id,newPerson.ids.tenant);
    assert.equal((await adminCommand({type:'individual',operation:'edit',tenantId:'grzh',data:{nickname:'个人演示改名'}})).status,200);
    assert.equal((await request('market/workspace',{cookie:personal.cookie})).data.profile.name,'个人演示改名');
    const demoGroupId = 'zqzh-citic-group';
    const savedDemoName = '中信集团演示改名';
    assert.equal((await adminCommand({type:'enterprise',operation:'edit',tenantId:demoGroupId,data:{name:savedDemoName}})).status,200);

    const runtime=app.artifacts.find(row=>row.type==='运行时镜像' && row.validation==='通过' && row.status==='可运行');
    const cluster=app.clusters.find(row=>row.status==='运行中' && row.totalGpu>row.allocatedGpu);
    assert(runtime && cluster);
    const deployment={deploymentId:'linkage-test',name:'演示部署',modelId:'model-1',runtimeId:runtime.id,weightPath:'/models/demo',
      clusterId:cluster.id,namespace:'demo',replicas:1,gpuPerReplica:1,tensorParallel:1,pipelineParallel:1,gpuMemoryUtilization:0.9,startupTimeout:30};
    const created=await adminCommand({type:'deploymentOperation',operation:'create',data:deployment});
    assert.equal(created.status,200,JSON.stringify(created.data));
    const saved=(await request('application',{cookie:admin.cookie})).data.deployments.find(row=>row.deploymentId===deployment.deploymentId);
    const checked=await adminCommand({type:'deploymentOperation',operation:'check',deploymentId:saved.id});
    assert.equal(checked.status,200,JSON.stringify(checked.data));
    const ready=(await request('application',{cookie:admin.cookie})).data;
    assert.equal(ready.deployments.find(row=>row.id===saved.id).status,'运行中');
    assert.ok(ready.endpoints.some(row=>row.id===ready.deployments.find(item=>item.id===saved.id).endpointId));
    assert.equal(ready.models.length,0,'模拟部署不得自动发布服务');

    const complexity = { ...beforeLogin.complexityRouting, classifier: { type:'heuristic_v2', successThreshold:0.8 } };
    assert.equal((await adminCommand({ type:'saveComplexityRouting', values:complexity })).status,200);
    const temporaryPassword=randomUUID(),loginDigest=createHash('sha256').update(temporaryPassword).digest('hex');
    const createdAdmin=await adminCommand({type:'adminAccount',operation:'create',id:'admin-validation',
      loginDigest,values:{account:'qa@example.invalid',accountType:'email',name:'验收运营',role:'运营人员'}});
    assert.equal(createdAdmin.status,200,JSON.stringify(createdAdmin.data));
    const operator=await request('auth/login',{body:{accountId:'qa@example.invalid',accessCode:temporaryPassword}});
    assert.equal(operator.data.account.role,'运营人员');
    const operationsView=(await request('application',{cookie:operator.cookie})).data;
    assert(!JSON.stringify(operationsView).includes(loginDigest));
    assert(operationsView.tenants.length>0);
    assert(!Object.hasOwn(operationsView,'routes'));
    assert(operationsView.admins.every(row=>!Object.hasOwn(row,'account')));
    assert.equal(operationsView.globalRoutingParameters,undefined);
    assert.deepEqual(operationsView.complexityRouting, complexity);
    assert.equal((await request('application/commands',{cookie:operator.cookie,body:{operationId:randomUUID(),
      expectedRevision:operationsView.revision,action:{type:'saveComplexityRouting',values:operationsView.complexityRouting}}})).status,403);
    assert.equal((await request('model-services-new',{cookie:operator.cookie})).data.defaults.strategy,values.strategy);
    assert.equal((await request('application/commands',{cookie:operator.cookie,body:{operationId:randomUUID(),
      expectedRevision:operationsView.revision,action:{type:'saveGlobalRoutingParameters',values}}})).status,403);
    assert.equal((await request('application/commands',{cookie:operator.cookie,body:{operationId:randomUUID(),
      expectedRevision:createdAdmin.data.revision,action:{type:'adminAccount',operation:'toggle',id:'yyg'}}})).status,403);

    await local.runtime.dispose();
    local=null;
    local=await startLocalBackend({ persistPath, loginHashes, presets:true });
    assert.deepEqual(await readGlobal(), values);
    const restored = (await request('application',{cookie:admin.cookie})).data;
    assert.equal(restored.tenants.find(row=>row.id===demoGroupId)?.name,savedDemoName);
    assert.equal(restored.organizations.find(row=>row.tenantId===demoGroupId && row.parentId===null)?.name,savedDemoName);
    const registeredAgain=await customerLogin(phone,'personal',password);
    assert.equal(registeredAgain.status,200);
    assert.equal(registeredAgain.data.tenant.id,registered.data.tenant.id);
    const newPassword='updated1'+randomUUID(), recoveredPassword='recover1'+randomUUID();
    assert.equal((await request('market/password',{cookie:registeredAgain.cookie,body:{currentPassword:newPassword,password:newPassword}})).status,403);
    assert.equal((await request('market/password',{cookie:registeredAgain.cookie,body:{currentPassword:password,password:newPassword}})).status,200);
    assert.equal((await request('market/workspace',{cookie:registeredAgain.cookie})).status,401);
    assert.equal((await request('market/workspace',{cookie:registered.cookie})).status,401);
    assert.equal((await customerLogin(phone,'personal',password)).status,401);
    const changed=await customerLogin(phone,'personal',newPassword);
    assert.equal(changed.status,200);
    const resetCode=await request('market/password-code',{body:{phone}});
    assert.equal(resetCode.status,200);
    const recovery={phone,challengeId:resetCode.data.id,code:resetCode.data.code,password:recoveredPassword};
    assert.equal((await request('market/password-reset',{body:recovery})).status,200);
    assert.equal((await request('market/password-reset',{body:recovery})).status,422);
    assert.equal((await request('market/workspace',{cookie:changed.cookie})).status,401);
    assert.equal((await customerLogin(phone,'personal',recoveredPassword)).status,200);
    const persisted=(await request('market/workspace',{cookie:business.cookie})).data;
    assert.equal(persisted.keys.find(row=>row.id==='linkage-test-key').secretPreview,'sk-demo*****abcd');
    assert.equal(persisted.organization.members.find(row=>row.id===renamed.id).name,renamed.name);
    assert.equal((await writeKeys(business,'zqzh',[keep,retired])).status,422);
    assert.deepEqual(new Set((await request('application',{cookie:admin.cookie})).data.providers.map(row=>row.id)),new Set(beforeLogin.providers.map(row=>row.id)));
    const batch=Array.from({length:500},(_,index)=>({
      id:'bulk-member-'+index,name:'批量成员 '+index,phone:'139080'+String(index).padStart(5,'0'),
      account:'bulk-'+index+'@example.invalid',role:'普通成员',status:'待加入',departmentId:'root',
    }));
    const imported=await writeOrg({...persisted.organization,members:[...persisted.organization.members,...batch]});
    assert.equal(imported.status,200,JSON.stringify(imported.data.error));
    const members=(await request('market/workspace',{cookie:business.cookie})).data.organization.members;
    assert.equal(members.filter(row=>row.id.startsWith('bulk-member-') && row.status==='待加入').length,500);
  } finally {
    await local?.runtime.dispose();
    await rm(persistPath,{recursive:true,force:true});
  }
});

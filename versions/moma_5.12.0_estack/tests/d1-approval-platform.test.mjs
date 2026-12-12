import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';

const origin = 'https://platform-approval.test';
const reviewer = 'fixture-platform-reviewer';

test('management approvals preserve current public configuration, account permissions and financial records pending execution', async t => {
  const privateSite = process.env.VITE_MOMA_PRIVATE_SITE;
  process.env.VITE_MOMA_PRIVATE_SITE = '1';
  t.after(() => {
    if (privateSite === undefined) delete process.env.VITE_MOMA_PRIVATE_SITE;
    else process.env.VITE_MOMA_PRIVATE_SITE = privateSite;
  });
  const accessCode = randomUUID();
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const { runtime, db } = await startLocalBackend({ demo:true, presets:true,
    loginHashes:{ 'admin-001':hash, 'admin-002':hash, [reviewer]:hash } });
  t.after(() => runtime.dispose());
  const reference = JSON.parse(await db.prepare('SELECT reference_json FROM model_workspace WHERE id=1').first('reference_json'));
  reference.bills.push({ id:'approval-bill', billNo:'BILL-QA', tenantId:'zqzh', status:'待出账', amount:500, period:'2026-12' });
  reference.adjustments.push({ id:'approval-adjustment', adjustmentNo:'ADJ-QA', billId:'approval-bill', status:'待审批', amount:20, reason:'测试差额' });
  reference.settlements.push({ id:'approval-settlement', settlementNo:'SETTLE-QA', platformAmount:10, providerAmount:10, difference:0, status:'待确认' });
  await db.batch([
    db.prepare('INSERT INTO admin_accounts(id,name,role) VALUES(?,?,?)').bind(reviewer,'平台审批测试人','平台管理员'),
    db.prepare('UPDATE model_workspace SET reference_json=? WHERE id=1').bind(JSON.stringify(reference)),
  ]);
  const read = async (path, cookie, body, key = body?.operationId) => {
    const response = await runtime.dispatchFetch(origin + '/api/v1' + path, {
      method:body ? 'POST' : 'GET', headers:{ ...(cookie && {cookie}),
        ...(body && {origin,'content-type':'application/json','x-moma-request':'1'}),
        ...(key && {'idempotency-key':key}) }, ...(body && {body:JSON.stringify(body)}),
    });
    return { status:response.status, data:await response.json(), cookie:response.headers.get('set-cookie')?.split(';')[0] };
  };
  const expect = async (status, request) => {
    const response = await request;
    assert.equal(response.status,status,JSON.stringify(response.data));
    return response;
  };
  const login = async id => (await expect(200,read('/auth/login',null,{accountId:id,accessCode}))).cookie;
  const applicant = await login('admin-001'), approver = await login(reviewer), operator = await login('admin-002');
  const setRule = (ruleId, approverIds, enabled = true) => read('/approvals',applicant,{action:'saveRule',ruleId,approverIds,enabled});
  const records = async cookie => (await expect(200,read('/approvals',cookie))).data.records;
  const action = (id, action, cookie, comment) => read('/approvals',cookie,{id,action,comment});
  const command = async action => ({ operationId:randomUUID(), expectedRevision:(await read('/application',applicant)).data.revision, action });
  const queue = async (path, body, ruleId) => {
    const key = body.operationId ?? randomUUID();
    await expect(428,read(path,applicant,body,key));
    const submit = {...body,approvalReason:'核对拟生效的管理变更'};
    const { data:{approval} } = await expect(202,read(path,applicant,submit,key));
    assert.equal((await expect(202,read(path,applicant,submit,key))).data.approval.id,approval.id);
    assert.equal(approval.ruleId,ruleId);
    return { ...approval, key };
  };
  const finish = async item => {
    await expect(403,action(item.id,'approve',applicant));
    const value = (await expect(200,action(item.id,'approve',approver))).data.approval;
    assert.equal(value.executionStatus,'ready');
    assert.equal(value.canApply,false);
    assert.equal((await expect(200,action(item.id,'apply',applicant))).data.approval.executionStatus,'applied');
  };

  const commercial = (await read('/approvals',applicant)).data.rules;
  assert(commercial.some(row=>row.id==='package-management'));
  assert.equal(commercial.find(row=>row.id==='site-agreements').title,'协议管理');
  assert.match(commercial.find(row=>row.id==='site-settings').description,/保存基础配置、保存门户配置/);
  assert.doesNotMatch(commercial.find(row=>row.id==='site-settings').description,/空间政策/);
  assert(!commercial.some(row=>row.id==='organization-permissions'));
  await expect(422,setRule('admin-accounts',['admin-002']));
  for (const id of ['site-settings','announcements','admin-accounts','finance-adjustment']) await expect(200,setRule(id,[reviewer]));

  const brandPath = '/site-brand';
  const logo = 'data:image/png;base64,' + Buffer.alloc(450_000,1).toString('base64');
  const branding = { expectedRevision:0, brand:{ title:'审批后的站点', logo, loginImage:logo } };
  const brand = await queue(brandPath,branding,'site-settings');
  assert.equal(brand.before.浏览器标题,'');
  assert(!JSON.stringify(brand).includes(logo));
  assert.match(brand.after['平台 Logo'],/内嵌图片/);
  assert.equal((await read(brandPath)).data.revision,0);
  const rejected = await expect(200,action(brand.id,'reject',approver,'品牌名称需核对'));
  assert.equal(rejected.data.approval.approvalStatus,'rejected');
  assert.equal((await read(brandPath)).data.revision,0);
  const appliedBrand = await queue(brandPath,branding,'site-settings');
  await expect(404,action(appliedBrand.id,'approve',operator));
  await finish(appliedBrand);
  assert.equal((await read(brandPath)).data.brand.logo,logo);
  assert.equal((await read(brandPath)).data.brand.title,'审批后的站点');

  const portalPath = '/site-portal';
  const portalBody = { expectedRevision:0, url:'https://new-portal.example.test', template:'', config:{} };
  const portal = await queue(portalPath,portalBody,'site-settings');
  assert.equal(portal.before.门户首页,'默认首页');
  assert.equal(portal.after.门户首页,'外链门户');
  assert.equal(portal.businessRoute,'site-configuration?tab=portal');
  assert.equal(portal.after.门户首页地址,'https://new-portal.example.test/');
  assert.equal((await read(portalPath)).data.url,'');
  await finish(portal);
  assert.equal((await read(portalPath)).data.url,'https://new-portal.example.test/');
  assert.equal((await read(portalPath)).data.revision,1);

  const announcementPath = '/announcements';
  const announcement = { title:'测试公告', body:'公开正文', startsAt:null, endsAt:new Date(Date.now()+3600_000).toISOString() };
  const draft = (await expect(200,read(announcementPath,applicant,{...announcement,action:'draft'}))).data.announcement;
  const announcementStatus = async () => (await read(announcementPath,applicant)).data.announcements.find(row=>row.id===draft.id).status;
  const notice = await queue(announcementPath,{...announcement,action:'publish',id:draft.id,revision:draft.revision},'announcements');
  assert.equal(notice.businessRoute,'announcements');
  assert.equal(notice.after.发布范围,'全部用户');
  assert.equal(notice.after.生效时间,'立即生效');
  assert.equal(notice.after.状态,'生效中');
  assert.equal(await announcementStatus(),'draft');
  await finish(notice);
  assert.equal(await announcementStatus(),'active');
  const retract = await queue(announcementPath,{action:'withdraw',id:draft.id,revision:draft.revision+1},'announcements');
  await expect(200,action(retract.id,'withdraw',applicant));
  assert.equal(await announcementStatus(),'active');
  await finish(await queue(announcementPath,{action:'withdraw',id:draft.id,revision:draft.revision+1},'announcements'));
  assert.equal(await announcementStatus(),'withdrawn');

  const commands = '/application/commands';
  const accountId = 'admin-002';
  const account = await queue(commands,await command({type:'adminAccount',operation:'edit',id:accountId,values:{name:'验收运维账号',role:'运营人员'}}),'admin-accounts');
  assert.equal(account.before.角色,'运维管理员');
  assert.equal(account.after.角色,'运营管理员');
  assert.equal((await db.prepare('SELECT role FROM admin_accounts WHERE id=?').bind(accountId).first()).role,'运维人员');
  await finish(account);
  assert.equal((await db.prepare('SELECT role FROM admin_accounts WHERE id=?').bind(accountId).first()).role,'运营人员');
  const toggle = await queue(commands,await command({type:'adminAccount',operation:'toggle',id:accountId}),'admin-accounts');
  assert.equal(toggle.after.账号状态,'已停用');
  await finish(toggle);
  assert.equal((await db.prepare('SELECT enabled FROM admin_accounts WHERE id=?').bind(accountId).first()).enabled,0);

  const state = async () => (await read('/application',applicant)).data;
  const bill = await queue(commands,await command({type:'update',collection:'bills',id:'approval-bill',changes:{status:'已出账'}}),'finance-adjustment');
  assert.equal(bill.businessRoute,'bills');
  assert.equal((await state()).bills.find(row=>row.id==='approval-bill').status,'待出账');
  await finish(bill);
  const adjustment = await queue(commands,await command({type:'adjustment',id:'approval-adjustment',approved:true,reason:'对账核准'}),'finance-adjustment');
  assert(!(await state()).ledger.some(row=>row.sourceId==='adjustment:approval-adjustment'));
  await finish(adjustment);
  assert.equal((await state()).ledger.filter(row=>row.sourceId==='adjustment:approval-adjustment').length,1);
  const settlement = await queue(commands,await command({type:'update',collection:'settlements',id:'approval-settlement',changes:{status:'已确认'}}),'finance-adjustment');
  assert.equal((await state()).settlements.find(row=>row.id==='approval-settlement').status,'待确认');
  await finish(settlement);
  assert.equal((await state()).settlements.find(row=>row.id==='approval-settlement').status,'已确认');

  const policyPath = '/project-space-policy';
  const policy = (await read(policyPath,applicant)).data;
  const policyWrite = { expectedRevision:policy.revision, internalTenantId:'zqzh', personalEnabled:false, operatingMode:'internal' };
  const scope = await queue(policyPath,policyWrite,'site-settings');
  assert.equal(scope.businessRoute,null);
  assert.equal((await read(policyPath,applicant)).data.revision,policy.revision);
  await finish(scope);
  assert.equal((await read(policyPath,applicant)).data.operatingMode,'internal');
  const internal = (await read('/approvals',applicant)).data.rules;
  assert(internal.some(row=>row.id==='organization-permissions'));
  assert(!internal.some(row=>['package-management','site-agreements','finance-adjustment'].includes(row.id)));
  assert((await records(approver)).some(row=>row.id===settlement.id && row.executionStatus==='applied'));
  assert.deepEqual((await read(policyPath,applicant,policyWrite,scope.key)).data,(await read(policyPath,applicant)).data);
});

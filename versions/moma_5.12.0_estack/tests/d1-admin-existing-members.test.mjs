import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';
import { changeOrganization, departmentParentChoices } from '../src/organization-data.mjs';

test('admin links existing accounts as ordinary members in a single organization command', { timeout:30_000 }, async t => {
  const passwords = { yyg:randomUUID(), zqzh:randomUUID() };
  const loginHashes = Object.fromEntries(Object.entries(passwords)
    .map(([id, password]) => [id, createHash('sha256').update(password).digest('hex')]));
  const local = await startLocalBackend({ presets:true, licenseEdition:'commercial', loginHashes });
  t.after(() => local.runtime.dispose());

  const request = async (path, cookie, body) => {
    const response = await fetch(new URL('api/v1/' + path, local.url), {
      method:body ? 'POST' : 'GET',
      headers:{
        ...(cookie && { cookie }),
        ...(body && { origin:local.url.origin, 'x-moma-request':'1', 'content-type':'application/json' }),
      },
      ...(body && { body:JSON.stringify(body) }),
    });
    return { status:response.status, data:await response.json(), cookie:response.headers.get('set-cookie')?.split(';')[0] };
  };
  const login = async identifier => {
    const result = await request('auth/sign-in', undefined, { identifier, accessCode:passwords[identifier] });
    assert.equal(result.status, 200, JSON.stringify(result.data.error));
    return result.cookie;
  };
  const [admin, customer] = await Promise.all([login('yyg'), login('zqzh')]);
  const tenantId = 'zqzh';
  const path = 'tenants/' + tenantId;
  const load = async () => {
    const result = await request(path + '/workspace', admin);
    assert.equal(result.status, 200, JSON.stringify(result.data.error));
    return result.data;
  };
  const application = async () => {
    const result = await request('application', admin);
    assert.equal(result.status, 200);
    return result.data;
  };
  const before = await load();
  const beforeProfiles = await application();
  const accounts = before.organization.existingAccounts;
  const noPhone = accounts.find(row => row.login === 'grzh');
  const withPhone = accounts.find(row => row.login === 'linyu@example.com');
  assert.ok(noPhone && withPhone);
  assert.ok(!beforeProfiles.users.find(user => user.id === noPhone.id)?.phone);
  assert.ok(beforeProfiles.users.find(user => user.id === withPhone.id)?.phone);
  assert.ok(accounts.every(row => Object.keys(row).sort().join(',') === 'id,login,name'));
  assert.ok(accounts.every(row => !before.organization.members.some(member => member.userId === row.id)));
  const customerWorkspace = await request('market/workspace', customer);
  assert.equal(customerWorkspace.status, 200);
  assert.equal(Object.hasOwn(customerWorkspace.data.organization, 'existingAccounts'), false);

  const input = {
    operationId:randomUUID(), tenantId, action:'organization', expectedRevision:before.revision,
    data:{ type:'addExistingMembers', userIds:[noPhone.id, withPhone.id], departmentId:'root' },
  };
  const save = (body = input) => request(path + '/commands', admin, body);
  const denied = await request('market/commands', customer, input);
  assert.equal(denied.status, 403);
  const deniedAdminRole = await request('market/commands', customer, {
    ...input, operationId:randomUUID(), data:{...input.data, role:'企业管理员'},
  });
  assert.equal(deniedAdminRole.status, 403);
  const invalid = await save({ ...input, operationId:randomUUID(), data:{...input.data, userIds:[noPhone.id, 'unknown-account']} });
  assert.equal(invalid.status, 422);
  const unassigned = await save({ ...input, operationId:randomUUID(), data:{...input.data, departmentId:'unassigned'} });
  assert.equal(unassigned.status, 422);
  assert.equal(unassigned.data.error.code, 'BUSINESS_BLOCKED');
  assert.equal(unassigned.data.error.message, '部门不存在，请重新选择');
  const invalidAdminRole = await save({
    ...input, operationId:randomUUID(), data:{...input.data, role:'部门管理员'},
  });
  assert.equal(invalidAdminRole.status, 422);
  assert.equal(invalidAdminRole.data.error.message, '所选部门不支持该管理角色');
  const unchanged = await load();
  assert.equal(unchanged.revision, before.revision);
  assert.deepEqual(unchanged.organization.members, before.organization.members);
  assert.deepEqual(unchanged.organization.audit, before.organization.audit);

  const saved = await save();
  assert.equal(saved.status, 200, JSON.stringify(saved.data.error));
  const replay = await save();
  assert.equal(replay.status, 200);
  assert.deepEqual(replay.data, saved.data);
  const added = await load();
  assert.equal(added.revision, before.revision + 1);
  for (const candidate of [noPhone, withPhone]) {
    assert.equal(added.organization.existingAccounts.some(row => row.id === candidate.id), false);
    const member = added.organization.members.find(row => row.userId === candidate.id);
    assert.equal(member?.role, '普通成员');
    assert.equal(member?.status, '已加入');
    assert.equal(member?.departmentId, 'root');
  }
  assert.equal(added.organization.audit[0].description, '批量添加成员');
  const member = added.organization.members.find(row => row.userId === noPhone.id);
  assert.equal(member.phone, '');
  const edit = {
    type:'member.save', logId:'local-audit', allowUnchangedMissingPhone:true,
    member:{...member, name:'企业内显示名'},
  };
  assert.throws(() => changeOrganization(added.organization, { ...edit, allowUnchangedMissingPhone:false }), /请填写手机号/);
  const edited = changeOrganization(added.organization, edit);
  const saveEdit = await save({ ...input, operationId:randomUUID(), expectedRevision:added.revision, data:edited });
  assert.equal(saveEdit.status, 200, JSON.stringify(saveEdit.data.error));
  assert.equal((await load()).organization.members.find(row => row.id === member.id).name, edit.member.name);
  const afterProfiles = await application();
  for (const candidate of [noPhone, withPhone]) {
    assert.deepEqual(afterProfiles.users.find(row => row.id === candidate.id), beforeProfiles.users.find(row => row.id === candidate.id));
  }

  const current = await load();
  const departmentId = 'organization-qa-' + randomUUID();
  const departmentAdded = changeOrganization(current.organization, { type:'department.save', logId:randomUUID(),
    department:{id:departmentId, name:'测试部门', parentId:'root', ownerId:null, description:''} });
  const candidates = new Set([noPhone.id, withPhone.id]);
  const released = changeOrganization(departmentAdded, { type:'member.remove', logId:randomUUID(),
    ids:departmentAdded.members.filter(m => candidates.has(m.userId)).map(m => m.id) });
  const prepareRoles = await save({ ...input, operationId:randomUUID(), expectedRevision:current.revision, data:released });
  assert.equal(prepareRoles.status, 200, JSON.stringify(prepareRoles.data.error));
  const saveRole = async (userId, targetDepartment, role, expectedStatus) => {
    const workspace = await load();
    const result = await save({ ...input, operationId:randomUUID(), expectedRevision:workspace.revision,
      data:{ ...input.data, userIds:[userId], departmentId:targetDepartment, role } });
    assert.equal(result.status, expectedStatus, JSON.stringify(result.data.error));
  };
  await saveRole(noPhone.id, departmentId, '企业管理员', 422);
  await saveRole(noPhone.id, 'root', '企业管理员', 200);
  await saveRole(withPhone.id, departmentId, '部门管理员', 200);
  const namedRoles = (await load()).organization.members.filter(row => candidates.has(row.userId));
  const unitAdmin = namedRoles.find(row => row.userId === noPhone.id);
  const departmentAdmin = namedRoles.find(row => row.userId === withPhone.id);
  assert.equal(unitAdmin.role, '企业管理员');
  assert.equal(unitAdmin.departmentId, 'root');
  assert.equal(unitAdmin.scopeId, null);
  assert.equal(departmentAdmin.role, '部门管理员');
  assert.equal(departmentAdmin.departmentId, departmentId);
  assert.equal(departmentAdmin.scopeId, departmentId);
  assert.equal(departmentAdmin.includeChildren, false);

  const available = (await load()).organization.existingAccounts[0];
  assert.ok(available);
  await saveRole(available.id, departmentId, '普通成员', 200);
  const beforeAdmins = await load();
  const second = beforeAdmins.organization.members.find(row => row.userId === available.id);
  const department = beforeAdmins.organization.departments.find(row => row.id === departmentId);
  const adminIds = [departmentAdmin.id, second.id].sort();
  const assignAdmin = changeOrganization(beforeAdmins.organization, { type:'department.save', department,
    administratorIds:adminIds, logId:randomUUID() });
  const savedAdmins = await save({ ...input, operationId:randomUUID(), expectedRevision:beforeAdmins.revision, data:assignAdmin });
  assert.equal(savedAdmins.status, 200, JSON.stringify(savedAdmins.data.error));
  assert.deepEqual((await load()).organization.members.filter(row => row.role === '部门管理员' && row.scopeId === departmentId)
    .map(row => row.id).sort(), adminIds);
});

test('department editor saves multiple administrators of the same department and preserves unrelated scopes', () => {
  const member = (id, departmentId, role = '普通成员', scopeId = null) => ({id, departmentId, role, status:'已加入', scopeId});
  const root = {id:'root', name:'单位', parentId:null};
  const first = {id:'first', name:'研发', parentId:'root', description:'', ownerId:null};
  const second = {id:'second', name:'交付', parentId:'root', description:'', ownerId:null};
  const organization = {departments:[root,first,second], audit:[], members:[
    member('unit-admin','root','企业管理员'),
    member('first-admin','first'),
    member('other-candidate','second'),
    member('other-admin','second','部门管理员','second'),
    member('root-candidate','root'),
  ]};
  const assign = (state, administratorIds) => changeOrganization(state, {
    type:'department.save', department:first, administratorIds, logId:'local-audit',
  });
  assert.throws(() => assign(organization,['root-candidate']), /二级及以下部门/);
  assert.throws(() => assign(organization,['other-admin']), /已管理其他部门/);
  const withTwo = assign(organization,['first-admin','other-candidate']);
  assert.deepEqual(withTwo.members.filter(row => row.scopeId === first.id).map(row => row.id), ['first-admin','other-candidate']);
  const after = assign(withTwo,['first-admin']);
  assert.deepEqual(after.members.filter(row => row.scopeId === first.id).map(row => row.id), ['first-admin']);
  assert.equal(after.members.find(row => row.id === 'other-candidate').role, '普通成员');
  assert.equal(after.members.find(row => row.id === 'other-admin').scopeId, second.id);
});

test('department parent options stop at five levels and reserve room for moved descendants', () => {
  const departments = [
    {id:'root',parentId:null}, {id:'first',parentId:'root'}, {id:'second',parentId:'first'},
    {id:'third',parentId:'second'}, {id:'fourth',parentId:'third'},
    {id:'branch',parentId:'root'}, {id:'branch-child',parentId:'branch'},
  ];
  const parents = id => departmentParentChoices(departments,id).map(row => row.id);
  assert.deepEqual(parents(null), ['root','first','second','third','branch','branch-child']);
  assert.deepEqual(parents('branch'), ['root','first','second']);
});

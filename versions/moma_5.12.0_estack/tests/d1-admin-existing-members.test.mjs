import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';
import { changeOrganization } from '../src/organization-data.mjs';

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
  const invalid = await save({ ...input, operationId:randomUUID(), data:{...input.data, userIds:[noPhone.id, 'unknown-account']} });
  assert.equal(invalid.status, 422);
  const unassigned = await save({ ...input, operationId:randomUUID(), data:{...input.data, departmentId:'unassigned'} });
  assert.equal(unassigned.status, 422);
  assert.equal(unassigned.data.error.code, 'BUSINESS_BLOCKED');
  assert.equal(unassigned.data.error.message, '部门不存在，请重新选择');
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
});

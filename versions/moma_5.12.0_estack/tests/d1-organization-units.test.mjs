import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { API_PREFIX } from '../api-path.js';
import { startLocalBackend } from '../database/local-runtime.js';
import { customerIdentity, issueCustomerChallenge, registerCustomer } from '../server/customer-identity.js';
import { saveProjectSpacePolicy } from '../server/project-space-policy.js';
import { managedEnterpriseTenants } from '../src/admin-v2/enterprise.js';
import { managedIndividualAccounts } from '../src/admin-v2/individual-users.js';
import { resourceId } from '../src/resource-id.mjs';

test('organization unit commands share authorization, idempotency and archive protections', async t => {
  const accessCode = randomUUID();
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const { db, runtime } = await startLocalBackend({ demo: true, presets: true,
    loginHashes: { 'admin-001': hash, 'admin-002': hash } });
  t.after(() => runtime.dispose());
  const origin = 'https://example.test';
  const request = async (path, { body, cookie } = {}) => {
    const response = await runtime.dispatchFetch(origin + API_PREFIX + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(cookie && { cookie }), ...(body && {
        origin, 'x-moma-request': '1', 'content-type': 'application/json',
        ...(body.operationId && { 'idempotency-key': body.operationId }),
      }) },
      ...(body && { body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  const login = async accountId => {
    const response = await request('/auth/login', { body: { accountId, accessCode } });
    assert.equal(response.status, 200);
    return response.cookie;
  };
  const admin = await login('admin-001');
  const maintenance = await login('admin-002');
  const read = async () => {
    const response = await request('/application', { cookie: admin });
    assert.equal(response.status, 200);
    return response.data;
  };
  const send = async (operation, fields, {
    revision, operationId = randomUUID(), cookie = admin, status = 200,
  } = {}) => {
    const response = await request('/application/commands', { cookie, body: {
      operationId, expectedRevision: revision ?? (await read()).revision, action: { type: 'enterprise', operation, ...fields },
    } });
    assert.equal(response.status, status, JSON.stringify(response.data.error));
    return response.data;
  };
  const initial = await read();
  const users = ['zqzh', 'grzh'].map(login => initial.users.find(user => user.login === login));
  assert(users.every(Boolean));
  const accounts = users.map(user => ({ userId: user.id, memberId: resourceId('member') }));
  const newUnitIds = () => ({ tenant: resourceId('tenant'), organization: resourceId('organization') });
  const ids = newUnitIds();
  const input = { ids, data: { name: '  组织管理验收  ', accounts } };
  await send('create-unit', input, { cookie: maintenance, status: 403 });
  await send('create-unit', { ...input, data: { ...input.data, accounts: [accounts[0], accounts[0]] } }, {status: 422});
  await send('create-unit', { ...input, data: { ...input.data, accounts: [{ ...accounts[0], userId: 'missing' }] } }, { status: 422 });
  assert.equal((await read()).revision, initial.revision);

  const requestIdentity = { revision: initial.revision, operationId: randomUUID() };
  const created = await send('create-unit', input, requestIdentity);
  assert.deepEqual(await send('create-unit', input, requestIdentity), created);
  const attached = await read();
  const unit = attached.tenants.find(row => row.id === ids.tenant);
  assert.equal(unit.name, '组织管理验收');
  assert.equal(unit.ownerId, users[0].id);
  assert.deepEqual(unit.modelRules, []);
  assert.equal(unit.companyName, undefined);
  const department = attached.organizations.find(row => row.id === ids.organization);
  assert.equal(department.name, '组织管理验收');
  assert.equal(department.parentId, null);
  assert.equal(department.tenantId, ids.tenant);
  for (const account of accounts) {
    const membership = attached.memberships.find(row => row.id === account.memberId);
    assert.equal(membership.role, '租户管理员');
    assert.equal(membership.organizationId, ids.organization);
    assert.equal(membership.userId, account.userId);
  }
  for (const user of users) assert.deepEqual(attached.users.find(row => row.id === user.id), user);
  assert.equal(attached.audits[0].action, '新建组织');

  const emptyIds = newUnitIds();
  await send('create-unit', { ids: emptyIds, data: { name: '无需预选管理员' } });
  assert(!(await read()).memberships.some(row => row.tenantId === emptyIds.tenant));
  await send('remove-admin', { tenantId: emptyIds.tenant, memberId: accounts[0].memberId }, { status: 422 });
  const newAdmin = { userId: users[0].id, memberId: resourceId('member') };
  await send('add-admins', { tenantId: emptyIds.tenant, data: { accounts: [newAdmin] } });
  const withAdmin = await read();
  assert.equal(withAdmin.memberships.find(row => row.id === newAdmin.memberId).organizationId, emptyIds.organization);
  assert.equal(withAdmin.tenants.find(row => row.id === emptyIds.tenant).ownerId, newAdmin.userId);
  await send('remove-admin', { tenantId: ids.tenant, memberId: accounts[0].memberId });
  let current = await read();
  assert.equal(current.memberships.find(row => row.id === accounts[0].memberId).role, '普通成员');
  assert.equal(current.tenants.find(row => row.id === ids.tenant).ownerId, users[1].id);
  const lastAdmin = await send('remove-admin', { tenantId: ids.tenant, memberId: accounts[1].memberId }, { status: 422 });
  assert.match(lastAdmin.error.message, /保留一位有效企业管理员/);

  const personal = current.tenants.find(row => row.id === 'grzh');
  const personalAccount = current.users.find(row => row.id === personal.ownerId);
  await send('edit-unit', { tenantId: personal.id, data: { name: '个人组织显示名', notes: '仅更新显示资料' } });
  current = await read();
  assert.equal(current.tenants.find(row => row.id === personal.id).name, '个人组织显示名');
  assert.deepEqual(current.users.find(row => row.id === personalAccount.id), personalAccount);

  const phone = '18801020304';
  const challenge = await issueCustomerChallenge(db, phone, 'signup');
  const registered = await registerCustomer(db, { phone, challengeId: challenge.id, code: challenge.code,
    password: 'Contract-Test-2026', consent: true });
  const registeredTenant = registered.tenant.id;
  const beforeArchive = await read();
  const accountBeforeArchive = beforeArchive.users.find(row => row.id === registered.userId);
  const projectBeforeArchive = beforeArchive.projects.find(row => row.tenantId === registeredTenant);
  const credential = () => db.prepare('SELECT salt,digest FROM customer_credentials WHERE user_id=?').bind(registered.userId).first();
  const savedCredential = await credential();
  assert(savedCredential);
  assert((await customerIdentity(db,registered.userId)).spaces.some(row => row.id === registeredTenant));
  await send('delete-unit', { tenantId: registeredTenant });
  current = await read();
  assert(!managedIndividualAccounts(current).some(row => row.tenant.id === registeredTenant));
  assert.equal(current.tenants.find(row => row.id === registeredTenant).ownerId, registered.userId);
  assert.equal(current.tenants.find(row => row.id === registeredTenant).status, '停用');
  assert.deepEqual(current.users.find(row => row.id === registered.userId), accountBeforeArchive);
  assert.deepEqual(current.projects.find(row => row.tenantId === registeredTenant), projectBeforeArchive);
  const preservedCredential = await credential();
  assert(preservedCredential?.salt === savedCredential.salt && preservedCredential?.digest === savedCredential.digest);
  assert(!(await customerIdentity(db,registered.userId)).spaces.some(row => row.id === registeredTenant));
  assert.equal(current.audits[0].action, '归档组织');
  await send('set-status', { type:'individual', tenantId:registeredTenant, data:{status:'正常',reason:'尝试恢复归档组织'} }, { status: 422 });

  const workspace = JSON.parse(await db.prepare('SELECT reference_json FROM model_workspace WHERE id=1').first('reference_json'));
  const pending = workspace.tenants.find(row => row.id === ids.tenant);
  pending.modelRules = [{ modelId: 'retained-test-service', rpm: null, tpm: null }];
  await db.prepare('UPDATE model_workspace SET reference_json=? WHERE id=1').bind(JSON.stringify(workspace)).run();
  const granted = await send('delete-unit', { tenantId: ids.tenant }, { status: 422 });
  assert.match(granted.error.message, /先移除该组织的 1 项模型授权/);
  pending.modelRules = [];
  await db.prepare('UPDATE model_workspace SET reference_json=? WHERE id=1').bind(JSON.stringify(workspace)).run();
  await db.prepare('INSERT INTO market_monthly_charges(period,tenant_id,amount_micros) VALUES(?,?,?)').bind('2026-06', ids.tenant, 1000000).run();
  const unsettled = await send('delete-unit', { tenantId: ids.tenant }, { status: 422 });
  assert.match(unsettled.error.message, /结清该组织的账单/);
  await db.prepare('DELETE FROM market_monthly_charges WHERE tenant_id=?').bind(ids.tenant).run();

  await send('delete-unit', { tenantId: ids.tenant });
  current = await read();
  assert.match(current.tenants.find(row => row.id === ids.tenant).archivedAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(current.tenants.find(row => row.id === ids.tenant).status, '停用');
  assert(!managedEnterpriseTenants(current).some(row => row.id === ids.tenant));
  assert.deepEqual(current.organizations.find(row => row.id === ids.organization), department);
  assert(current.memberships.some(row => row.id === accounts[1].memberId));
  assert.equal(current.audits[0].action, '归档组织');
  await send('edit-unit', { tenantId: ids.tenant, data: { name: '不可修改的归档组织' } }, { status: 422 });
  const alreadyArchived = await send('delete-unit', { tenantId: ids.tenant }, { status: 422 });
  assert.match(alreadyArchived.error.message, /不可删除/);

  const actor = { id: 'admin-001', name: '系统管理员', role: '平台管理员' };
  await saveProjectSpacePolicy(db, 0, { operatingMode: 'factory', personalEnabled: true, internalTenantId: emptyIds.tenant }, actor);
  const protectedUnit = await send('delete-unit', { tenantId: emptyIds.tenant }, { status: 422 });
  assert.match(protectedUnit.error.message, /默认组织不可删除/);
  await saveProjectSpacePolicy(db, 1, { operatingMode: 'factory', personalEnabled: false, internalTenantId: emptyIds.tenant }, actor);
  await send('delete-unit', { tenantId:personal.id }, { status:403 });
  await saveProjectSpacePolicy(db, 2, { operatingMode: 'internal', personalEnabled: false, internalTenantId: emptyIds.tenant }, actor);
  const internalCreate = await send('create-unit', {
    ids: newUnitIds(), tenantId: emptyIds.tenant, data: { name: '不可越权创建单位' },
  }, { status: 403 });
  assert.equal(internalCreate.error.code, 'INTERNAL_SPACE');
});

import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { API_PREFIX } from '../api-path.js';
import { startLocalBackend } from '../database/local-runtime.js';

const origin = 'https://approval.test';
const tenantId = 'zqzh';
const reviewerId = 'organization-reviewer';
const existingAccountId = 'organization-existing-account';
const expect = (response, status) => {
  assert.equal(response.status, status, JSON.stringify(response.data));
  return response.data;
};

async function setup(t, licenseEdition) {
  const accessCode = randomUUID();
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const loginHashes = Object.fromEntries(['admin-001', 'admin-002', reviewerId, tenantId].map(id => [id, hash]));
  const local = await startLocalBackend({ demo: true, presets: true, licenseEdition, loginHashes });
  t.after(() => local.runtime.dispose());
  await local.db.prepare('INSERT INTO admin_accounts(id,name,role,login_name) VALUES(?,?,?,?)')
    .bind(reviewerId, '组织审批人', '平台管理员', reviewerId).run();
  if (licenseEdition === 'internal') {
    await local.db.prepare("INSERT INTO simulation_records(kind,id,payload_json) VALUES ('project-space-policy','published',?)")
      .bind(JSON.stringify({ revision: 1, operatingMode: 'internal', internalTenantId: tenantId })).run();
    const reference = JSON.parse(await local.db.prepare('SELECT reference_json FROM model_workspace WHERE id=1').first('reference_json'));
    reference.users.push({ id: existingAccountId, name: '企业成员候选人', login: existingAccountId, phone: '13912345678', status: '正常' });
    await local.db.prepare('UPDATE model_workspace SET reference_json=? WHERE id=1').bind(JSON.stringify(reference)).run();
  }
  async function request(path, cookie, body) {
    const response = await local.runtime.dispatchFetch(origin + API_PREFIX + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(cookie && { cookie }),
        ...(body && { origin, 'x-moma-request': '1', 'content-type': 'application/json' }),
        ...(body?.operationId && { 'idempotency-key': body.operationId }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const login = async accountId => {
    const result = await request('/auth/login', null, { accountId, accessCode });
    expect(result, 200);
    return result.cookie;
  };
  return { request, login, accessCode };
}

test('admin deployment and cluster approval delays manual changes while permitting runtime reconciliation', async t => {
  const { request, login } = await setup(t);
  const applicant = await login('admin-001');
  const approver = await login('admin-002');
  const read = async () => expect(await request('/application', applicant), 200);
  const submit = (body, reason) => request('/application/commands', applicant, reason ? { ...body, approvalReason: reason } : body);
  const command = (state, action) => ({ operationId: randomUUID(), expectedRevision: state.revision, action });
  const initial = await read();
  const cluster = initial.clusters.find(row => row.status === '运行中');
  const model = initial.modelTemplates.find(row => row.type === 'text' && !row.deletedAt);
  const runtime = initial.artifacts.find(row => row.type === '运行时镜像' && row.status === '可运行');
  const create = {
    type: 'deploymentOperation', operation: 'create',
    data: {
      modelId: model.id, clusterId: cluster.id, runtimeId: runtime.id, weightPath: '/models/approval',
      name: '审批测试部署', deploymentId: 'approval-deployment', namespace: 'inference',
      replicas: 1, gpuPerReplica: 1, tensorParallel: 1, pipelineParallel: 1, gpuMemoryUtilization: .9, startupTimeout: 600,
    },
  };
  expect(await submit(command(initial, create)), 200);
  const created = await read();
  const deployment = created.deployments.find(row => row.deploymentId === create.data.deploymentId);
  expect(await request('/approvals', applicant, { action: 'saveRule', ruleId: 'deployments', enabled: true, approverIds: ['admin-002'] }), 200);

  const check = { type: 'deploymentOperation', operation: 'check', deploymentId: deployment.id };
  expect(await submit(command(created, check)), 200);
  const ready = await read();
  const stop = command(ready, { type: 'deploymentOperation', operation: 'stop', deploymentId: deployment.id });
  const prompt = expect(await submit(stop), 428).error.details;
  assert.deepEqual(prompt.before.部署.map(row => row.部署编码), [create.data.deploymentId]);
  assert.deepEqual(prompt.after.部署.map(row => row.状态), ['停止']);
  const queued = expect(await submit(stop, '审批停用测试部署'), 202).approval;
  assert.equal((await read()).deployments.find(row => row.id === deployment.id).status, '运行中');
  expect(await request('/approvals', approver, { action: 'approve', id: queued.id }), 200);
  const executed = expect(await request('/approvals', applicant, { action: 'apply', id: queued.id }), 200);
  assert.equal(executed.approval.executionStatus, 'applied', JSON.stringify(executed));
  const stopped = await read();
  assert.equal(stopped.deployments.find(row => row.id === deployment.id).status, '停止');

  const clusterUpdate = command(stopped, { type: 'update', collection: 'clusters', id: cluster.id, changes: { name: '待审批集群' } });
  const clusterPrompt = expect(await submit(clusterUpdate), 428).error.details;
  assert.equal(clusterPrompt.before.集群[0].集群名称, cluster.name);
  assert.equal(clusterPrompt.after.集群[0].集群名称, '待审批集群');
  const clusterApproval = expect(await submit(clusterUpdate, '重命名推理集群以对应新区域'), 202).approval;
  assert.equal((await read()).clusters.find(row => row.id === cluster.id).name, cluster.name);
  expect(await request('/approvals', approver, { action: 'reject', id: clusterApproval.id, comment: '保留现有名称' }), 200);
  assert.equal((await read()).clusters.find(row => row.id === cluster.id).name, cluster.name);

  const withCredential = command(stopped, { type: 'update', collection: 'clusters', id: cluster.id,
    changes: { workerConfigYaml: 'access_token: example-secret-value' } });
  assert.equal(expect(await submit(withCredential, '申请修改集群配置'), 422).error.code, 'APPROVAL_UNSUPPORTED_PAYLOAD');
});

test('enterprise admin organization approval preserves tenant scope, reviewer roles and project restrictions', async t => {
  const { request, login, accessCode } = await setup(t, 'internal');
  const applicant = await login('admin-001');
  const approver = await login(reviewerId);
  const maintenance = await login('admin-002');
  const organization = '/tenants/' + tenantId;
  const read = async () => expect(await request(organization + '/workspace', applicant), 200);
  const saveRule = approverIds => request('/approvals', applicant,
    { action: 'saveRule', ruleId: 'organization-permissions', enabled: true, approverIds });
  expect(await saveRule(['admin-002']), 422);
  expect(await saveRule([reviewerId]), 200);

  const old = await read();
  const department = { id: randomUUID(), name: '待审批部门', parentId: 'root' };
  const data = { ...old.organization, departments: [...old.organization.departments, department] };
  const body = { operationId: randomUUID(), tenantId, expectedRevision: old.revision, action: 'organization', data };
  const submit = (input = body, cookie = applicant) => request(organization + '/commands', cookie, input);
  expect(await submit(body, maintenance), 403);
  expect(await submit({ ...body, tenantId: 'grzh' }), 409);
  expect(await submit({ ...body, action: 'projectCreate', data: { name: '越权新建项目' } }), 403);
  const prompt = expect(await submit(), 428).error.details;
  assert.deepEqual(prompt.after.部门.map(row => row.名称), [department.name]);
  assert(prompt.after.有效单位管理员 > 0);
  const queued = expect(await submit({ ...body, approvalReason: '调整单位组织架构' }), 202).approval;
  const source = new URL(queued.businessRoute, 'https://approval.test/');
  assert.equal(source.pathname, '/tenants');
  assert.equal(source.searchParams.get('enterprise'), tenantId);
  assert.equal(source.searchParams.get('tab'), 'organization');
  assert(!(await read()).organization.departments.some(row => row.id === department.id));
  expect(await request('/approvals', approver, { action: 'approve', id: queued.id }), 200);
  const result = expect(await request('/approvals', applicant, { action: 'apply', id: queued.id }), 200);
  assert.equal(result.approval.executionStatus, 'applied', JSON.stringify(result));
  assert((await read()).organization.departments.some(row => row.id === department.id));
  expect(await submit(), 200);

  const withDepartment = await read();
  const lastAdminRemoval = { ...withDepartment.organization, members: withDepartment.organization.members.map(row =>
    row.role === '企业管理员' ? { ...row, role: '普通成员' } : row) };
  expect(await submit({ ...body, operationId: randomUUID(), expectedRevision: withDepartment.revision, data: lastAdminRemoval }), 422);
  const addAdmins = {
    ...body, operationId: randomUUID(), expectedRevision: withDepartment.revision,
    data: { type: 'addExistingMembers', userIds: [existingAccountId], departmentId: 'root', role: '企业管理员' },
  };
  const adminChange = expect(await submit(addAdmins), 428).error.details;
  assert.equal(adminChange.after.成员[0].角色, '单位管理员');
  assert.equal(adminChange.after.有效单位管理员, adminChange.before.有效单位管理员 + 1);
  assert(!JSON.stringify(adminChange).includes('13912345678'));
  const adminApproval = expect(await submit({ ...addAdmins, approvalReason: '增加单位管理员' }), 202).approval;
  expect(await request('/approvals', approver, { action: 'approve', id: adminApproval.id }), 200);
  const added = expect(await request('/approvals', applicant, { action: 'apply', id: adminApproval.id }), 200);
  assert.equal(added.approval.executionStatus, 'applied', JSON.stringify(added));
  assert((await read()).organization.members.some(row => row.userId === existingAccountId && row.role === '企业管理员'));

  const signedIn = await request('/auth/sign-in', null, { identifier: tenantId, accessCode });
  expect(signedIn, 200);
  const userWorkspace = expect(await request('/market/workspace', signedIn.cookie), 200);
  const tenantDepartment = { id: randomUUID(), name: '租户自己维护的部门', parentId: 'root' };
  expect(await request('/market/commands', signedIn.cookie, {
    operationId: randomUUID(), tenantId, action: 'organization', expectedRevision: userWorkspace.revision,
    data: { ...userWorkspace.organization, departments: [...userWorkspace.organization.departments, tenantDepartment] },
  }), 200);
  assert((await read()).organization.departments.some(row => row.id === tenantDepartment.id));
});

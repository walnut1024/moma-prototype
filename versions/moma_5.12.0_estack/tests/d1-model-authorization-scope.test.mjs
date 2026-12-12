import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';
import { API_PREFIX } from '../api-path.js';
import { startLocalBackend } from '../database/local-runtime.js';
import { resourceId } from '../src/resource-id.mjs';

test('model authorization replaces only the allowed organization scope and retains the approval gate', async t => {
  const origin = 'https://model-authorization.test';
  const accessCode = randomUUID();
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const operatorId = 'scope-operator', reviewerId = 'scope-reviewer';
  const { db, runtime } = await startLocalBackend({
    demo: true, presets: true, licenseEdition: 'internal',
    loginHashes: Object.fromEntries(['admin-001', operatorId, reviewerId].map(id => [id, hash])),
  });
  t.after(() => runtime.dispose());
  for (const [id, role] of [[operatorId, '运营人员'], [reviewerId, '平台管理员']]) {
    await db.prepare('INSERT INTO admin_accounts(id,name,role,login_name,enabled) VALUES(?,?,?,?,1)').bind(id, id, role, id).run();
  }
  const request = async (path, { body, cookie, status = 200 } = {}) => {
    const response = await runtime.dispatchFetch(origin + API_PREFIX + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(cookie && { cookie }), ...(body?.operationId && { 'idempotency-key': body.operationId }),
        ...(body && { origin, 'x-moma-request': '1', 'content-type': 'application/json' }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
    const data = await response.json();
    assert.equal(response.status, status, path + ': ' + JSON.stringify(data.error || data));
    return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  const login = async accountId => (await request('/auth/login', { body: { accountId, accessCode } })).cookie;
  const admin = await login('admin-001'), operator = await login(operatorId), reviewer = await login(reviewerId);
  const tenantId = 'zqzh', outsideId = 'scope-outside-org';
  const state = async () => (await request('/application', { cookie: admin })).data;
  const tenant = application => application.tenants.find(row => row.id === tenantId);
  await db.prepare(`INSERT OR REPLACE INTO simulation_records(kind,id,payload_json)
    VALUES('project-space-policy','published',?)`).bind(JSON.stringify({
    revision: 1, operatingMode: 'internal', internalTenantId: tenantId, personalEnabled: false,
  })).run();
  const serviceId = resourceId('model-service');
  const source = { id: serviceId, callId: 'model-authorization-contract', name: '组织授权验收模型', type: 'text', protocols: ['openai'], listed: false, channels: [] };
  await request('/model-services-new', { cookie: admin, body: {
    action: 'save', id: serviceId, revision: 0, row: source, operationId: resourceId('operation'),
  } });
  const unrelated = { modelId: 'prior-model', rpm: 42, tpm: 840 };
  const reference = JSON.parse(await db.prepare('SELECT reference_json FROM model_workspace WHERE id=1').first('reference_json'));
  tenant(reference).modelRules = [unrelated];
  reference.tenants.push({
    ...tenant(reference), id: outsideId, name: '其他组织', modelRules: [{ modelId: serviceId, rpm: 17, tpm: null }],
  });
  await db.prepare('UPDATE model_workspace SET reference_json=? WHERE id=1').bind(JSON.stringify(reference)).run();
  const listed = async value => db.prepare("UPDATE new_model_services SET record_json=json_set(record_json,'$.listed',json(?)) WHERE id=?")
    .bind(value ? 'true' : 'false', serviceId).run();
  const write = async (organizationIds, expectedRevision, options = {}) => (await request('/application/commands', {
    cookie: options.cookie || admin, status: options.status,
    body: { operationId: options.operationId || resourceId('operation'), expectedRevision,
      action: { type: 'setModelAuthorizationScope', serviceId, organizationIds },
      ...(options.reason && { approvalReason: options.reason }) },
  })).data;
  const initial = await state();
  assert.deepEqual(tenant(initial).modelRules, [unrelated]);
  assert.equal((await write([tenantId], initial.revision, { cookie: operator, status: 403 })).error.code, 'FORBIDDEN');
  assert.match((await write([tenantId], initial.revision, { status: 422 })).error.message, /启动后才可新增/);
  await listed(true);
  for (const selection of [[tenantId, tenantId], [tenantId, outsideId]]) {
    assert.equal((await write(selection, initial.revision, { status: 422 })).error.code, 'BUSINESS_BLOCKED');
  }
  assert.deepEqual(tenant(await state()).modelRules, [unrelated]);

  const operationId = resourceId('operation');
  const saved = await write([tenantId], initial.revision, { operationId });
  assert.deepEqual(await write([tenantId], initial.revision, { operationId }), saved);
  const granted = await state();
  assert.equal(saved.revision, initial.revision + 1);
  assert.deepEqual(tenant(granted).modelRules, [{ modelId: serviceId, rpm: null, tpm: null }, unrelated]);
  assert.ok(tenant(granted).modelAuthorizationAudit[serviceId].grantedBy);
  assert.deepEqual(granted.projects, initial.projects);
  assert.equal((await write([], initial.revision, { status: 409 })).error.code, 'REVISION_CONFLICT');

  await listed(false);
  assert.deepEqual(tenant(await state()).modelRules, tenant(granted).modelRules);
  const setTenantStatus = async status => {
    const value = JSON.parse(await db.prepare('SELECT reference_json FROM model_workspace WHERE id=1').first('reference_json'));
    tenant(value).status = status;
    await db.prepare('UPDATE model_workspace SET reference_json=? WHERE id=1').bind(JSON.stringify(value)).run();
  };
  await setTenantStatus('已冻结');
  assert.equal((await write([tenantId], granted.revision, { status: 422 })).error.code, 'BUSINESS_BLOCKED');
  assert.equal((await write([], granted.revision)).revision, granted.revision);
  assert.deepEqual(tenant(await state()).modelRules, tenant(granted).modelRules);
  await setTenantStatus('正常');
  await request('/approvals', { cookie: admin, body: {
    action: 'saveRule', ruleId: 'organization-grant', approverIds: [reviewerId], enabled: true,
  } });
  const removalId = resourceId('operation');
  assert.equal((await write([], granted.revision, { operationId: removalId, status: 428 })).error.code, 'APPROVAL_REQUIRED');
  const queued = await write([], granted.revision, { operationId: removalId, status: 202, reason: '撤销测试模型的组织授权' });
  assert.deepEqual(tenant(await state()).modelRules, tenant(granted).modelRules);
  await request('/approvals', { cookie: reviewer, body: { action: 'approve', id: queued.approval.id } });
  const applied = (await request('/approvals', { cookie: admin, body: { action: 'apply', id: queued.approval.id } })).data;
  assert.equal(applied.approval.executionStatus, 'applied');
  const final = await state();
  assert.deepEqual(tenant(final).modelRules, [unrelated]);
  assert.equal(tenant(final).modelAuthorizationAudit[serviceId], undefined);
  assert.deepEqual(final.tenants.find(row => row.id === outsideId).modelRules, [{ modelId: serviceId, rpm: 17, tpm: null }]);
  assert.deepEqual(final.projects, initial.projects);
});

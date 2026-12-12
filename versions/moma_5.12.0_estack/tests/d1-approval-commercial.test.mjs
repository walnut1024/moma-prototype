import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';
import { EMPTY_PACKAGE } from '../src/admin-v2/token-packages.js';

test('commercial approvals keep packages, factor rules and public agreements unchanged until execution', async t => {
  const oldPrivate = process.env.VITE_MOMA_PRIVATE_SITE;
  process.env.VITE_MOMA_PRIVATE_SITE = '1';
  t.after(() => {
    if (oldPrivate === undefined) delete process.env.VITE_MOMA_PRIVATE_SITE;
    else process.env.VITE_MOMA_PRIVATE_SITE = oldPrivate;
  });
  const accessCode = randomUUID();
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const reviewerId = 'commercial-reviewer';
  const { runtime, db } = await startLocalBackend({ demo: true, licenseEdition: 'commercial',
    loginHashes: { 'admin-001': hash, [reviewerId]: hash } });
  t.after(() => runtime.dispose());
  await db.prepare('INSERT INTO admin_accounts(id,name,role,login_name) VALUES(?,?,?,?)')
    .bind(reviewerId, '商业审批员', '平台管理员', reviewerId).run();
  const origin = 'https://commercial-approval.test';
  async function request(path, cookie, body, key = body?.operationId) {
    const response = await runtime.dispatchFetch(origin + '/api/v1' + path, {
      method: body ? 'POST' : 'GET', headers: { ...(cookie && { cookie }), ...(body && {
        origin, 'x-moma-request': '1', 'content-type': 'application/json', ...(key && { 'idempotency-key': key }),
      }) }, ...(body && { body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const expectOK = result => { assert.equal(result.status, 200, JSON.stringify(result.data)); return result.data; };
  const login = async accountId => {
    const result = await request('/auth/login', undefined, { accountId, accessCode });
    expectOK(result);
    return result.cookie;
  };
  const applicant = await login('admin-001'), reviewer = await login(reviewerId);
  await t.test('package draft saves directly and each publishing action uses the original business rules', async () => {
    expectOK(await request('/approvals', applicant, { action: 'saveRule', ruleId: 'package-management', enabled: true, approverIds: [reviewerId] }));
    const path = '/package-management/commands';
    const workspace = async () => expectOK(await request('/package-management', applicant));
    const command = (operation, values, item) => ({ operationId: randomUUID(), expectedRevision: current.revision,
      action: { type: 'tokenPackage', operation, values, id: item?.id, revision: item?.revision } });
    let current = await workspace();
    const model = current.packageModels.find(model => model.billingItemIds.length);
    assert.ok(model);
    const draft = command('saveFactorDraft', { modelId: model.id, enabled: true,
      rules: [{ billingItemId: model.billingItemIds[0], factor: '1.25', tiered: false, lower: '', upper: '' }] });
    expectOK(await request(path, applicant, draft));
    current = await workspace();

    async function approveCommand(body, verifyBefore) {
      const prompted = await request(path, applicant, body);
      assert.equal(prompted.status, 428, JSON.stringify(prompted.data));
      assert.deepEqual(prompted.data.error.details.approverNames, ['商业审批员']);
      const result = await request(path, applicant, { ...body, approvalReason: '正式发布验证' });
      assert.equal(result.status, 202, JSON.stringify(result.data));
      const { id, businessRoute } = result.data.approval;
      assert.equal(businessRoute, body.action.operation === 'publishFactorRules' ? 'package-production?tab=factors' : 'package-production');
      assert.equal((await workspace()).revision, current.revision);
      await verifyBefore?.();
      expectOK(await request('/approvals', reviewer, { action: 'approve', id }));
      assert.equal((await workspace()).revision, current.revision);
      const applied = expectOK(await request('/approvals', applicant, { action: 'apply', id }));
      assert.equal(applied.approval.executionStatus, 'applied');
      const next = await workspace();
      assert.equal(next.revision, current.revision + 1);
      current = next;
    }

    await approveCommand(command('publishFactorRules', { modelId: model.id }), async () => {
      assert.equal((await workspace()).tokenPackageFactors.find(row => row.id === model.id).enabled, false);
    });
    assert.equal(current.tokenPackageFactors.find(row => row.id === model.id).enabled, true);

    const values = { ...EMPTY_PACKAGE, name: '审批测试套餐', price: '19', quota: '1500', modelIds: [model.id] };
    const saved = expectOK(await request(path, applicant, command('save', values)));
    current = await workspace();
    const packageRow = () => current.tokenPackages.find(row => row.id === saved.objectId);
    await approveCommand(command('publishPackage', values, packageRow()));
    assert.equal(packageRow().status, 'ready');
    await approveCommand(command('list', undefined, packageRow()));
    assert.equal(packageRow().status, 'listed');
    await approveCommand(command('unlist', undefined, packageRow()));
    assert.equal(packageRow().status, 'unlisted');
    const removable = expectOK(await request(path, applicant, command('save', { ...values, name: '待删草稿' })));
    current = await workspace();
    await approveCommand(command('deletePackage', undefined, current.tokenPackages.find(row => row.id === removable.objectId)));
    assert.equal(current.tokenPackages.some(row => row.id === removable.objectId), false);
  });

  await t.test('agreement publication uses the same approval record for both documents and survives replay', async () => {
    const path = '/site-agreements';
    expectOK(await request('/approvals', applicant, { action: 'saveRule', ruleId: 'site-agreements', enabled: true, approverIds: [reviewerId] }));
    const body = { expectedRevision: 0, agreements: { terms: { text: '新服务协议', url: '' },
      privacy: { text: '', url: 'https://example.test/privacy' } } };
    const key = randomUUID();
    const read = async () => expectOK(await request(path));
    const prompted = await request(path, applicant, body, key);
    assert.equal(prompted.status, 428, JSON.stringify(prompted.data));
    assert.equal(Object.keys(prompted.data.error.details.after).length, 2);
    const submit = { ...body, approvalReason: '更新服务协议与隐私政策' };
    const queued = await request(path, applicant, submit, key);
    assert.equal(queued.status, 202, JSON.stringify(queued.data));
    const { id } = queued.data.approval;
    assert.equal((await request(path, applicant, submit, key)).data.approval.id, id);
    assert.deepEqual(await read(), { revision: 0, agreements: {} });
    expectOK(await request('/approvals', reviewer, { action: 'approve', id }));
    assert.deepEqual(await read(), { revision: 0, agreements: {} });
    const applied = expectOK(await request('/approvals', applicant, { action: 'apply', id }));
    assert.equal(applied.approval.executionStatus, 'applied');
    const published = { revision: 1, agreements: body.agreements };
    assert.deepEqual(await read(), published);
    assert.deepEqual(expectOK(await request(path, applicant, body, key)), published);
    assert.deepEqual(await read(), published);
  });
});

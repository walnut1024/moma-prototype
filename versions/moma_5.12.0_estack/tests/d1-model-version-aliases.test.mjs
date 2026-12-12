import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';
import { loadModelWorkspace } from '../server/model-repository.js';
import { readProjectFact } from '../server/project-facts.js';
import { channelFingerprint } from '../src/admin-v2/provider-channels.js';
import { registeredServiceUpstreams } from '../src/admin-v2/service-model-mappings.js';
import { resourceId } from '../src/resource-id.mjs';

const adminId = 'admin-001';
const tenantId = 'zqzh';
const endpoint = '/model-version-aliases';
const digest = value => createHash('sha256').update(value).digest('hex');

function ok(result) {
  assert.equal(result.status, 200, JSON.stringify(result.data));
  return result.data;
}

function rejected(result, status, code) {
  assert.equal(result.status, status, JSON.stringify(result.data));
  if (code) assert.equal(result.data.error.code, code);
}

test('version aliases point to callable fixed services and keep their authorization after changes', { timeout: 90_000 }, async t => {
  const previousPrivateSite = process.env.VITE_MOMA_PRIVATE_SITE;
  process.env.VITE_MOMA_PRIVATE_SITE = '1';
  t.after(() => {
    if (previousPrivateSite === undefined) delete process.env.VITE_MOMA_PRIVATE_SITE;
    else process.env.VITE_MOMA_PRIVATE_SITE = previousPrivateSite;
  });
  const origin = 'https://example.test';
  const accessCode = randomBytes(18).toString('hex');
  const { db, runtime } = await startLocalBackend({ demo: true, presets: true, licenseEdition: 'internal',
    loginHashes: Object.fromEntries([adminId, 'admin-002', tenantId].map(id => [id, digest(accessCode)])) });
  t.after(() => runtime.dispose());

  async function request(path, { cookie, body, secret, requestId } = {}) {
    const response = await runtime.dispatchFetch(origin + '/api/v1' + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(cookie && { cookie }), ...(body && { 'content-type': 'application/json' }),
        ...(body && !secret && { origin, 'x-moma-request': '1' }),
        ...(body?.operationId && { 'idempotency-key': body.operationId }),
        ...(secret && { authorization: 'Bearer ' + secret, 'x-request-id': requestId }) },
      ...(body && { body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }

  const login = accountId => request('/auth/login', { body: { accountId, accessCode } });
  const adminLogin = await login(adminId);
  const observer = await login('admin-002');
  ok(adminLogin);
  ok(observer);
  const admin = (path, body) => request(path, { cookie: adminLogin.cookie, body });
  const command = (action, id, revision, row) => ({ action, id, revision, row, operationId: resourceId('operation') });
  const saveService = (row, revision = 0) => admin('/model-services-new', command('save', row.id, revision, row));
  const workspace = await loadModelWorkspace(db, { id: adminId, role: '平台管理员' }, { command: true, simulation: false });
  const upstreams = registeredServiceUpstreams(workspace).filter(row => !row.reason && row.type === 'text');
  const [firstUpstream, secondUpstream] = upstreams.filter(row => row.modelId === 'glm-5.3');
  const differentFamily = upstreams.find(row => row.modelId === 'deepseek-v4-pro');
  assert.ok(firstUpstream && secondUpstream && differentFamily, 'fixture includes registered text upstreams from two model families');
  const association = source => ({ id: resourceId('service-channel'), channelId: source.id, name: source.name,
    fingerprint: channelFingerprint(source), upstreamId: source.upstreamModelId, provider: source.provider.name,
    enabled: true, priority: 0, weight: 100 });
  async function makeService(callId, source) {
    const created = ok(await saveService({ id: resourceId('model-service'), name: callId, callId,
      type: 'text', protocols: ['openai'], listed: false, channels: [] })).row;
    return source ? ok(await saveService({ ...created, listed: true, channels: [association(source)] }, created.revision)).row : created;
  }

  const a = await makeService('alias-fixed-a', firstUpstream);
  const b = await makeService('alias-fixed-b', secondUpstream);
  const c = await makeService('alias-fixed-cross-family', differentFamily);
  const stopped = await makeService('alias-existing-latest');
  const id = resourceId('model-version-alias');
  const alias = 'alias-fixture-latest';
  const row = { id, alias, targetServiceId: a.id };
  const save = (row, revision = 0) => command('save', row.id, revision, row);
  const read = async () => ok(await admin(endpoint));
  const create = save(row);

  rejected(await request(endpoint), 401);
  rejected(await request(endpoint, { cookie: observer.cookie, body: create }), 403);
  const empty = await read();
  assert.deepEqual(empty.rows, []);
  assert.ok(empty.targets.some(target => target.id === a.id));
  assert.ok(!empty.targets.some(target => target.id === stopped.id));
  rejected(await admin(endpoint, save({ ...row, alias: 'alias-fixture' })), 400, 'INVALID_INPUT');
  rejected(await admin(endpoint, save({ ...row, alias: stopped.callId })), 409, 'DUPLICATE_CALL_ID');
  rejected(await admin(endpoint, save({ ...row, targetServiceId: stopped.id })), 409, 'ALIAS_TARGET_UNAVAILABLE');
  const created = ok(await admin(endpoint, create));
  assert.equal(created.id, id);
  assert.equal(created.row.targetCallId, a.callId);
  assert.equal(created.row.targetAvailable, true);
  assert.deepEqual(ok(await admin(endpoint, create)), created);
  assert.deepEqual((await read()).rows, [created.row]);
  rejected(await admin(endpoint, save({ ...row, id: resourceId('model-version-alias') })), 409, 'DUPLICATE_ALIAS');
  rejected(await admin(endpoint, save({ ...row, alias: 'alias-renamed-latest' }, created.row.revision)), 400, 'INVALID_INPUT');
  rejected(await admin(endpoint, save({ ...row, targetServiceId: c.id }, created.row.revision)), 409, 'ALIAS_FAMILY_MISMATCH');
  rejected(await saveService({ id: resourceId('model-service'), name: '冲突模型', callId: alias,
    type: 'text', protocols: ['openai'], listed: false, channels: [] }), 409, 'DUPLICATE_CALL_ID');

  const policy = ok(await admin('/project-space-policy'));
  ok(await admin('/project-space-policy', { expectedRevision: policy.revision, operatingMode: 'factory',
    internalTenantId: tenantId, personalEnabled: true }));
  const tenantLogin = await request('/market/login', { body: { username: tenantId, accountType: 'enterprise', accessCode } });
  assert.equal(ok(tenantLogin).tenant.internal, true);
  const tenant = (path, body) => request(path, { cookie: tenantLogin.cookie, body });
  const app = ok(await admin('/application'));
  ok(await admin('/application/commands', { operationId: resourceId('operation'), expectedRevision: app.revision,
    action: { type: 'tenantServiceSettings', tenantId, operation: 'open-models', data: { modelIds: [a.id, b.id] } } }));
  const departmentId = app.organizations.find(row => row.tenantId === tenantId && !row.parentId).id;
  async function tenantCommand(action, data) {
    const { revision } = ok(await tenant('/market/workspace'));
    return ok(await tenant('/market/commands', { operationId: resourceId('operation'), tenantId,
      expectedRevision: revision, action, data }));
  }
  const projectId = 'project-' + (await tenantCommand('projectCreate', { name: '版本别名验收', departmentId })).operationId;
  const allow = modelIds => tenantCommand('projectUpdate', { projectId, type: 'models',
    input: modelIds.map(modelId => ({ modelId, rpm: null, tpm: null })) });
  async function createKey(models) {
    const secret = 'sk-' + randomBytes(16).toString('hex');
    await tenantCommand('keys', { projectId, billing: '按量付费', rows: [{ id: resourceId('api-key'), name: '版本别名验收',
      enabled: true, models, secretPreview: secret.slice(0, 8) + '*****' + secret.slice(-4), credentialDigest: digest(secret) }] });
    return secret;
  }
  await allow([a.id]);
  const keyA = await createKey([a.id]);
  const messages = [{ role: 'user', content: '验证推荐版本' }];
  const invoke = (key, model, requestId = resourceId('request')) => request('/chat/completions', { secret: key, requestId,
    body: { model, messages } });
  const firstRequestId = resourceId('request');
  const firstCall = ok(await invoke(keyA, alias, firstRequestId));
  assert.equal(firstCall.model, a.callId);
  assert.equal(firstCall.source, 'mock');

  const switchCommands = Array.from({ length: 2 }, () => save({ ...row, targetServiceId: b.id }, created.row.revision));
  const writes = await Promise.all(switchCommands.map(body => admin(endpoint, body)));
  const successIndex = writes.findIndex(result => result.status === 200);
  assert.ok(successIndex >= 0, JSON.stringify(writes));
  rejected(writes[1 - successIndex], 409, 'REVISION_CONFLICT');
  const switched = ok(writes[successIndex]);
  assert.equal(switched.row.alias, alias);
  assert.equal(switched.row.targetCallId, b.callId);
  assert.equal(switched.row.revision, created.row.revision + 1);
  assert.deepEqual(ok(await admin(endpoint, switchCommands[successIndex])), switched);
  assert.deepEqual((await read()).rows, [switched.row]);

  rejected(await invoke(keyA, alias), 403, 'project_model_not_enabled');
  await allow([a.id, b.id]);
  rejected(await invoke(keyA, alias), 403, 'model_not_authorized');
  assert.deepEqual(ok(await invoke(keyA, alias, firstRequestId)), firstCall);
  assert.equal(ok(await invoke(keyA, a.callId)).model, a.callId);
  const keyBoth = await createKey([a.id, b.id]);
  const secondRequestId = resourceId('request');
  assert.equal(ok(await invoke(keyBoth, alias, secondRequestId)).model, b.callId);
  for (const [requestId, fixed, revision] of [[firstRequestId, a, created.row.revision], [secondRequestId, b, switched.row.revision]]) {
    const fact = await readProjectFact(db, tenantId, requestId);
    assert.equal(fact.modelId, fixed.id);
    assert.equal(fact.settlement, 'internal');
    assert.equal(fact.requestedModel, alias);
    assert.equal(fact.modelVersionAliasId, id);
    assert.equal(fact.modelVersionAliasRevision, revision);
  }

  const drifted = ok(await saveService({ ...b, channels: [association(differentFamily)] }, b.revision)).row;
  assert.equal((await read()).rows[0].targetAvailable, false);
  rejected(await invoke(keyBoth, alias), 409, 'ALIAS_TARGET_UNAVAILABLE');
  const restored = ok(await saveService(b, drifted.revision)).row;
  assert.equal((await read()).rows[0].targetAvailable, true);
  const closed = ok(await saveService({ ...restored, listed: false }, restored.revision)).row;
  assert.equal((await read()).rows[0].targetAvailable, false);
  rejected(await invoke(keyBoth, alias), 409, 'MODEL_UNAVAILABLE');
  rejected(await admin('/model-services-new', command('delete', b.id, closed.revision)), 409, 'MODEL_ALIAS_REFERENCED');
  const remove = command('delete', id, switched.row.revision);
  assert.equal(ok(await admin(endpoint, remove)).row, null);
  assert.deepEqual((await read()).rows, []);
  assert.equal(ok(await invoke(keyBoth, a.callId)).model, a.callId);
  const audit = await db.prepare(`SELECT e.action,e.record_json FROM audit_events e JOIN operations o ON e.operation_id=o.id
    WHERE e.entity_type='model-version-alias' AND e.entity_id=? ORDER BY o.expected_commit_seq`).bind(id).all();
  assert.deepEqual(audit.results.map(event => event.action), ['创建模型别名', '切换模型别名目标', '删除模型别名']);
  const switchEvent = JSON.parse(audit.results[1].record_json);
  assert.equal(switchEvent.before.targetServiceId, a.id);
  assert.equal(switchEvent.after.targetServiceId, b.id);
});

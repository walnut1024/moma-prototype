import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';
import { loadModelWorkspace } from '../server/model-repository.js';
import { versionAliasKind } from '../server/model-version-aliases.js';
import { channelFingerprint } from '../src/admin-v2/provider-channels.js';
import { registeredServiceUpstreams } from '../src/admin-v2/service-model-mappings.js';
import { MAX_BATCH_MODEL_SERVICES } from '../src/admin-v2/model-services-new.js';
import { resourceId } from '../src/resource-id.mjs';
import { modelCategory } from '../src/model-types.mjs';

test('batch model service creation saves one stopped service per verified upstream atomically', async t => {
  const origin = 'https://example.test';
  const endpoint = '/model-services-new';
  const accessCode = randomBytes(18).toString('hex');
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const { db, runtime } = await startLocalBackend({ demo: true, loginHashes: { 'admin-001': hash, 'admin-002': hash } });
  t.after(() => runtime.dispose());

  async function request(path, cookie, body, operationId = body?.operationId) {
    const response = await runtime.dispatchFetch(origin + '/api/v1' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(cookie && { cookie }), ...(operationId && { 'idempotency-key': operationId }),
        ...(body && { origin, 'x-moma-request': '1', 'content-type': 'application/json' }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  async function login(accountId) {
    const response = await request('/auth/login', null, { accountId, accessCode });
    assert.equal(response.status, 200);
    return response.cookie;
  }
  const admin = await login('admin-001');
  const observer = await login('admin-002');
  const upstreams = registeredServiceUpstreams(await loadModelWorkspace(db, { id: 'admin-001', role: '平台管理员' }, { simulation: false }));
  const available = upstreams.filter(source => !source.reason);
  const pair = Map.groupBy(available, source => source.endpointId).get('showcase-channel-moma-self');
  assert.ok(pair?.length >= 2, 'demo should provide two usable models on the same connection');
  const other = available.find(source => source.endpointId !== pair[0].endpointId && source.type === 'text');
  assert.ok(other);
  const row = (source, callId, name = '批量创建模型服务') => ({
    id: resourceId('model-service'), name, callId, sourceId: source.id, fingerprint: channelFingerprint(source), protocols: ['openai'],
  });
  const command = rows => ({ action: 'batchCreate', operationId: resourceId('operation'), rows });
  const run = (body, cookie = admin) => request(endpoint, cookie, body);
  const list = async () => {
    const response = await request(endpoint, admin);
    assert.equal(response.status, 200);
    return response.data.rows;
  };
  async function assertNotCommitted(result, body, status, code) {
    assert.equal(result.status, status, JSON.stringify(result.data));
    assert.equal(result.data.error.code, code);
    assert.equal(await db.prepare('SELECT count(*) AS n FROM operations WHERE id=?').bind(body.operationId).first('n'), 0);
  }

  const draft = command([
    row(pair[0], 'batch-service-first', '  原始名称  '),
    { ...row(pair[1], 'batch-service-second'), type: modelCategory(pair[1].type), note: '  批量备注  ', description: '\n批量描述\n' },
  ]);
  assert.equal((await run(draft, null)).status, 401);
  assert.equal((await run(draft, observer)).status, 403);
  assert.equal((await request(endpoint, admin, draft, resourceId('operation'))).status, 400);
  assert.equal((await run({ ...draft, unexpected: true })).status, 400);
  for (const invalidFields of [{ type: 'invalid-model-type' }, { type: null }, { note: 123 },
    { note: '备'.repeat(241) }, { description: '述'.repeat(301) }, { protocols: undefined }, { protocols: [] },
    { protocols: ['openai-embeddings'], type: 'embedding' }, { type: 'multimodal' }]) {
    const invalid = command([draft.rows[0], { ...draft.rows[1], ...invalidFields }]);
    await assertNotCommitted(await run(invalid), invalid, 400, 'INVALID_INPUT');
  }
  const overLimit = command(Array.from({ length: MAX_BATCH_MODEL_SERVICES + 1 }, (_, index) => row(pair[0], 'batch-over-' + index)));
  await assertNotCommitted(await run(overLimit), overLimit, 400, 'INVALID_INPUT');

  const mixed = command([draft.rows[0], row(other, 'batch-service-other')]);
  await assertNotCommitted(await run(mixed), mixed, 400, 'INVALID_INPUT');
  const mismatched = command(draft.rows.map(item => ({ ...item, protocols: ['openai', 'anthropic'] })));
  const mismatchResult = await run(mismatched);
  await assertNotCommitted(mismatchResult, mismatched, 400, 'INVALID_INPUT');
  assert.match(mismatchResult.data.error.message, /与服务协议不匹配/);
  assert.equal(await db.prepare('SELECT count(*) AS n FROM audit_events WHERE operation_id=?').bind(mismatched.operationId).first('n'), 0);
  const stale = command([draft.rows[0], { ...draft.rows[1], fingerprint: 'old-configuration' }]);
  await assertNotCommitted(await run(stale), stale, 409, 'REVISION_CONFLICT');
  const duplicateSource = command([draft.rows[0], row(pair[0], 'batch-service-same-source')]);
  await assertNotCommitted(await run(duplicateSource), duplicateSource, 400, 'INVALID_INPUT');
  const duplicateCallId = command([draft.rows[0], { ...draft.rows[1], callId: draft.rows[0].callId }]);
  const duplicateResult = await run(duplicateCallId);
  await assertNotCommitted(duplicateResult, duplicateCallId, 409, 'DUPLICATE_CALL_ID');
  assert.match(duplicateResult.data.error.message, /batch-service-first/);
  assert.deepEqual(await list(), []);

  const created = await run(draft);
  assert.equal(created.status, 200, JSON.stringify(created.data));
  assert.equal(created.data.rows.length, 2);
  assert.equal(created.data.rows[0].type, modelCategory(pair[0].type));
  assert.equal(created.data.rows[0].note, '');
  assert.equal(created.data.rows[0].description, '');
  assert.equal(created.data.rows[1].type, modelCategory(pair[1].type));
  assert.equal(created.data.rows[1].note, '批量备注');
  assert.equal(created.data.rows[1].description, '批量描述');
  for (const [index, record] of created.data.rows.entries()) {
    assert.equal(record.id, draft.rows[index].id);
    assert.equal(record.name, draft.rows[index].name);
    assert.equal(record.callId, draft.rows[index].callId);
    assert.deepEqual(record.protocols, ['openai']);
    assert.equal(record.revision, 1);
    assert.equal(record.listed, false);
    assert.equal(record.routingCustom, false);
    assert.equal(record.failoverCustom, false);
    assert.deepEqual(record.priorityGroups, [0]);
    assert.equal(record.channels.length, 1);
    const [channel] = record.channels;
    assert.equal(channel.channelId, pair[index].id);
    assert.equal(channel.upstreamId, pair[index].upstreamModelId);
    assert.equal(channel.fingerprint, draft.rows[index].fingerprint);
    assert.equal(channel.enabled, true);
    assert.equal(channel.weight, 100);
    assert.equal(channel.priority, 0);
  }
  const persisted = await list();
  assert.equal(persisted.length, 2);
  for (const record of created.data.rows) assert.deepEqual(persisted.find(row => row.id === record.id), record);
  const audits = (await db.prepare('SELECT diff_json FROM audit_events WHERE operation_id=?').bind(draft.operationId).all()).results;
  assert.deepEqual(audits.map(({ diff_json }) => JSON.parse(diff_json).protocols), [['openai'], ['openai']]);
  assert.deepEqual((await run(draft)).data, created.data);
  assert.deepEqual((await request('/operations/' + draft.operationId, admin)).data, created.data);
  const changed = { ...draft, rows: [draft.rows[0], { ...draft.rows[1], note: '修改已提交的备注' }] };
  assert.equal((await run(changed)).data.error.code, 'IDEMPOTENCY_CONFLICT');

  // The second insert fails in D1 after the operation and service writes start.
  const rollback = command([row(pair[0], 'batch-would-be-partial'),
    { ...draft.rows[1], callId: 'batch-conflicting-record-id' }]);
  await assertNotCommitted(await run(rollback), rollback, 409, 'REVISION_CONFLICT');
  assert.equal(await db.prepare('SELECT count(*) AS n FROM audit_events WHERE operation_id=?').bind(rollback.operationId).first('n'), 0);
  assert.deepEqual(new Set((await list()).map(record => record.id)), new Set(draft.rows.map(record => record.id)));

  const first = created.data.rows[0];
  const removed = await run({ action: 'delete', id: first.id, revision: first.revision, operationId: resourceId('operation') });
  assert.equal(removed.status, 200, JSON.stringify(removed.data));
  const reserved = command([row(pair[0], first.callId)]);
  const reservedResult = await run(reserved);
  await assertNotCommitted(reservedResult, reserved, 409, 'DUPLICATE_CALL_ID');
  assert.match(reservedResult.data.error.message, /batch-service-first/);

  const alias = { id: resourceId(versionAliasKind), alias: 'batch-model-latest', targetServiceId: created.data.rows[1].id };
  await db.prepare('INSERT INTO simulation_records(kind,id,payload_json) VALUES(?,?,?)')
    .bind(versionAliasKind, alias.id, JSON.stringify(alias)).run();
  const aliasConflict = command([row(pair[0], alias.alias)]);
  const aliasResult = await run(aliasConflict);
  await assertNotCommitted(aliasResult, aliasConflict, 409, 'DUPLICATE_CALL_ID');
  assert.match(aliasResult.data.error.message, /batch-model-latest/);
  assert.equal((await list()).length, 1);
  const blank = await run(command([{ ...row(pair[0], 'batch-empty-type'), type: '', note: '  ' }]));
  assert.equal(blank.status, 200, JSON.stringify(blank.data));
  assert.equal(blank.data.rows[0].type, '');
  assert.equal(blank.data.rows[0].note, '');
  assert.equal(blank.data.rows[0].description, '');
});

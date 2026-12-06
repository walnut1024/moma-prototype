import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';
import { initializeModelServicesDemo } from '../database/model-services-demo.js';
import { domainModelWorkspace } from '../src/mock/model-fields.js';
import { channelFingerprint } from '../src/admin-v2/provider-channels.js';
import { registeredServiceUpstreams } from '../src/admin-v2/service-model-mappings.js';
import { isResourceId, resourceId } from '../src/resource-id.mjs';

test('local preview services use the normal UUID, upstream and lifecycle contracts', async t => {
  const accessCode = randomBytes(18).toString('hex');
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const { db, runtime, url } = await startLocalBackend({ demo:true, presets:true, loginHashes:{ 'admin-001':hash } });
  t.after(() => runtime.dispose());
  let cookie;
  const request = async (path, body) => {
    const response = await runtime.dispatchFetch(new URL('/api/v1' + path, url), {
      method:body ? 'POST' : 'GET',
      headers:{ ...(cookie && { cookie }), ...(body && { origin:url.origin, 'x-moma-request':'1', 'content-type':'application/json' }),
        ...(body?.operationId && { 'idempotency-key':body.operationId }) },
      ...(body && { body:JSON.stringify(body) }),
    });
    const data = await response.json();
    assert.equal(response.status, 200, JSON.stringify(data.error));
    cookie ||= response.headers.get('set-cookie')?.split(';')[0];
    return data;
  };
  await request('/auth/login', { accountId:'admin-001', accessCode });
  const path = '/model-services-new';
  const save = (row, changes) => request(path, { action:'save', id:row.id, revision:row.revision ?? 0,
    row:{ ...row, ...changes }, operationId:resourceId('operation') });
  const custom = await save({ id:resourceId('model-service'), name:'运营已保存的模型服务', callId:'moma/qwen3-vl-plus',
    type:'multimodal', listed:false, channels:[] });

  await initializeModelServicesDemo(db);
  const { rows } = await request(path);
  const models = rows.filter(row => row.callId.startsWith('moma/') && row.id !== custom.id);
  assert.equal(models.length, 11);
  assert.equal(models.filter(row => row.listed).length, 10);
  assert.deepEqual(rows.find(row => row.id === custom.id), custom.row);
  const sources = new Map(registeredServiceUpstreams(domainModelWorkspace(await request('/model-operations'))).map(source => [source.id, source]));
  for (const row of models) {
    assert.equal(isResourceId(row.id, 'model-service'), true);
    assert.equal(row.channels.length, 1);
    const source = sources.get(row.channels[0].channelId);
    assert.equal(source.reason, '');
    assert.equal(source.health.source, 'local-preview');
    assert.equal(channelFingerprint(source), row.channels[0].fingerprint);
    assert.equal(new URL(source.endpoint.baseUrl).hostname, 'model-gateway.preview.invalid');
  }

  const first = models.find(row => row.name === 'DeepSeek V4 Pro');
  const { revision } = await request(path + '?inspect=' + first.id);
  assert.equal(revision, first.revision);
  const aliasPath = '/model-version-aliases';
  const { rows:aliases } = await request(aliasPath);
  assert.deepEqual(aliases.map(row => [row.alias, row.targetServiceName]), [
    ['moma/deepseek-v4-pro-latest', 'DeepSeek V4 Pro'],
    ['moma/glm-5-latest', 'GLM 5.3'],
    ['moma/qwen-plus-latest', 'Qwen3.5 Plus'],
  ]);
  assert.ok(aliases.every(alias => isResourceId(alias.id, 'model-version-alias') && alias.familyKey && alias.targetAvailable));
  const { row:stopped } = await save(first, { listed:false, note:'运营调整过的备注' });
  assert.equal(stopped.listed, false);
  assert.equal((await request(aliasPath)).rows[0].targetAvailable, false);
  const { row:started } = await save(stopped, { listed:true });
  assert.equal(started.listed, true);
  assert.equal((await request(aliasPath)).rows[0].targetAvailable, true);
  await request(aliasPath, { action:'delete', id:aliases[2].id, revision:aliases[2].revision, operationId:resourceId('operation') });
  await initializeModelServicesDemo(db);
  assert.deepEqual((await request(path)).rows.find(row => row.id === first.id), started);
  assert.deepEqual((await request(aliasPath)).rows, aliases.slice(0, 2));
});

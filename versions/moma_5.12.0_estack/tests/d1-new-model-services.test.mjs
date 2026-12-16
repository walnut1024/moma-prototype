import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';
import { initializeApplication } from '../server/application.js';
import { resourceId } from '../src/resource-id.mjs';
import { domainModelWorkspace } from '../src/mock/model-fields.js';
import { mappingCandidates } from '../src/admin-v2/service-model-mappings.js';
import { channelFingerprint } from '../src/admin-v2/provider-channels.js';
import { initialRoutingParameters } from '../src/admin-v2/global-routing-parameters.mjs';

test('new model services share D1, protect imported records, and inherit the persisted global route strategy', async t => {
  const origin = 'https://example.test';
  const endpoint = '/model-services-new';
  const accessCode = randomBytes(18).toString('hex');
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const { db, runtime } = await startLocalBackend({ demo: true, gatewayBaseUrl: '', loginHashes: { 'admin-001': hash, 'admin-002': hash } });
  t.after(() => runtime.dispose());

  async function request(path, { cookie, body, site = origin, operationId = body?.operationId } = {}) {
    const response = await runtime.dispatchFetch(origin + '/api/v1' + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(cookie && { cookie }), ...(operationId && { 'idempotency-key': operationId }),
        ...(body && { origin: site, 'x-moma-request': '1', 'content-type': 'application/json' }) },
      ...(body && { body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const login = async accountId => {
    const result = await request('/auth/login', { body: { accountId, accessCode } });
    assert.equal(result.status, 200);
    return result.cookie;
  };
  const chrome = await login('admin-001');
  const inApp = await login('admin-001');
  const observer = await login('admin-002');
  const model = { id: resourceId('model-service'), name: 'service example', callId: 'example-local-model',
    type: 'text', note: 'original note', description: '', listed: false,
    channels: [{ id: resourceId('service-channel'), channelId: 'mock-service-channel:original:1',
      fingerprint: 'mock-service-channel:original:1', name: 'original channel', provider: '模拟连接',
      upstreamId: 'mock/original', enabled: true, simulated: true, priority: 0, weight: 37, context: 32000 }],
    createdBy: 'original creator', createdAt: '2026-11-20T11:37:24.000Z', tags: '' };
  const command = (action, row, revision = 0, id = row?.id) => ({ action, id, row, revision, operationId: resourceId('operation') });
  const historicalMaterial = { modelId: 'old-record', modelName: 'Original material name', modelDetails: { code: 'legacy-source' } };
  const imported = command('import', { ...model, ...historicalMaterial });
  const run = (body, cookie = inApp) => request(endpoint, { cookie, body });

  assert.equal((await request(endpoint)).status, 401);
  assert.equal((await request(endpoint, { cookie: observer })).status, 403);
  assert.equal((await run(imported, observer)).status, 403);
  assert.equal((await request(endpoint, { cookie: inApp, body: imported, site: 'https://other.test' })).status, 403);
  assert.equal((await run({ ...imported, row: { ...model, callId: 'invalid call id ' } })).status, 400);
  const empty = (await request(endpoint, { cookie: chrome })).data;
  assert.deepEqual(empty, { baseUrl: '', defaults: { strategy: 'simple-shuffle' }, rows: [], deletedIds: [] });
  assert.deepEqual(initialRoutingParameters, {
    numRetries: 2, retryAfter: 0, timeout: 6000, allowedFails: 3, cooldownTime: 5, max_fallbacks: 5,
  }, 'unconfigured failover values are display defaults only');

  assert.equal((await run(command('import', { ...model, priorityGroups: [0.5] }))).status, 400);
  assert.equal((await run(command('import', { ...model, priorityGroups: [2, 2] }))).status, 400);
  const first = await run(imported);
  assert.equal(first.status, 200);
  assert.deepEqual(first.data.row, { ...model, routingCustom:false, failoverCustom:false, revision: 1 });
  const history = JSON.parse(await db.prepare('SELECT record_json FROM new_model_services WHERE id=?').bind(model.id).first('record_json'));
  assert.equal(history.modelId, historicalMaterial.modelId);
  assert.deepEqual(history.modelDetails, historicalMaterial.modelDetails);
  assert.deepEqual((await request(endpoint, { cookie: chrome })).data.rows, [first.data.row]);
  assert.deepEqual((await run(imported)).data, first.data);
  assert.deepEqual((await request('/operations/' + imported.operationId, { cookie: inApp })).data, first.data);
  assert.equal((await run(command('save', { ...model, protocols: ['openai'], channels: [], id: resourceId('model-service') }))).data.error.code, 'DUPLICATE_CALL_ID');
  assert.equal((await run(command('save', { ...model, protocols: ['openai'] }, 1))).status, 400);
  const invalidListing = await run(command('save', { ...model, listed: true }, 1));
  assert.equal(invalidListing.status, 400);

  const edits = await Promise.all([
    run(command('save', { ...model, priorityGroups: [0, 2], note: 'first edit' }, 1)),
    run(command('save', { ...model, priorityGroups: [0, 2], note: 'second edit' }, 1), chrome),
  ]);
  assert.deepEqual(edits.map(result => result.status).sort(), [200, 409]);
  const [saved] = (await request(endpoint, { cookie: chrome })).data.rows;
  assert.equal(saved.revision, 2);
  assert.equal(Object.hasOwn(saved, 'protocols'), false);
  assert.deepEqual(saved.priorityGroups, [0, 2]);
  assert.ok(saved.channels.every(channel => channel.priority !== 2));
  assert.equal(saved.createdAt, model.createdAt);
  assert.equal(saved.createdBy, model.createdBy);
  assert.deepEqual((await run(command('import', model))).data.row, saved);
  const failover = {retry_policy:{TimeoutErrorRetries:0,RateLimitErrorRetries:3},max_fallbacks:1,timeout:60,numRetries:4,allowedFails:3,cooldownTime:30,retryConditions:['429'],failoverEnabled:true};
  assert.equal((await run(command('save',{...saved,failoverCustom:true,failover:{...failover,retryConditions:['404']}},2))).status,400);
  const strategy = command('save', { ...saved, routingCustom:true, failoverCustom:true, failover, routingStrategy: 'latency-based-routing' }, 2);
  assert.equal((await run({ ...strategy, row: { ...saved, routingStrategy: ['least-busy'] } })).status, 400);
  assert.equal((await run({ ...strategy, row: { ...saved, routingStrategy: 'round-robin' } })).status, 400);
  assert.equal((await run({ ...strategy, row: { ...saved, routingStrategy: 'cost-based-routing' } })).status, 400);
  const changed = await run(strategy);
  assert.equal(changed.status, 200);
  assert.deepEqual(changed.data.row, { ...saved, routingCustom:true, failoverCustom:true, failover, routingStrategy: 'latency-based-routing', revision: 3 });
  assert.deepEqual((await run(strategy)).data, changed.data);
  assert.deepEqual((await request(endpoint, { cookie: chrome })).data.rows, [changed.data.row]);
  const reset = await run(command('save', { ...changed.data.row,
    routingCustom: false, routingStrategy: 'simple-shuffle', failoverCustom: false, failover: undefined,
  }, 3));
  assert.equal(reset.status, 200);
  assert.equal(reset.data.row.routingCustom,false);
  assert.equal(reset.data.row.failoverCustom, false);
  assert.deepEqual(reset.data.row.failover,failover);
  assert.deepEqual(reset.data.row.channels, model.channels);
  assert.equal(reset.data.row.routingStrategy, 'simple-shuffle');
  assert.equal((await run(command('delete', undefined, 1, model.id))).status, 409);
  assert.equal((await run(command('delete', undefined, 4, model.id))).status, 200);
  const deleted = await db.prepare('SELECT deleted_at,revision FROM new_model_services WHERE id=?').bind(model.id).first();
  assert.ok(deleted.deleted_at);
  const editDeleted = await run(command('save', reset.data.row, deleted.revision));
  assert.equal(editDeleted.status, 409);
  assert.equal(editDeleted.data.error.code, 'REVISION_CONFLICT');
  assert.deepEqual((await run(command('import', model))).data, { id: model.id, row: null });
  assert.deepEqual(await db.prepare('SELECT deleted_at,revision FROM new_model_services WHERE id=?').bind(model.id).first(), deleted);
  assert.deepEqual((await request(endpoint, { cookie: chrome })).data, {
    baseUrl: '', defaults: { strategy: 'simple-shuffle' }, rows: [], deletedIds: [model.id],
  });
  assert.equal(await db.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE entity_type='new-model-service'").first('n'), 5);
  assert.equal((await request('/health')).data.schemaVersion, 21);

  const materialId = 'template-glm-5.3';
  const workspace = await request('/model-operations', { cookie: chrome });
  assert.equal(workspace.status, 200);
  const candidates = mappingCandidates(domainModelWorkspace(workspace.data), { modelId: materialId })
    .filter(candidate => !candidate.reason);
  assert.ok(candidates.length >= 2);
  const service = { id: resourceId('model-service'), name: 'GLM 新模型服务', callId: 'glm-test-new-service',
    type: 'text', protocols: ['openai'], listed: false, channels: [] };
  for (const [protocols, message] of [
    [undefined, /至少一种对外协议/], [[], /至少一种对外协议/], ['openai', /匹配的对外协议/],
    [['openai', 'openai'], /匹配的对外协议/], [['custom-protocol'], /匹配的对外协议/], [['openai-embeddings'], /匹配的对外协议/],
  ]) {
    const invalid = command('save', { ...service, protocols });
    const rejected = await run(invalid);
    assert.equal(rejected.status, 400, JSON.stringify(rejected.data));
    assert.match(rejected.data.error.message, message);
    assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM operations WHERE id=?').bind(invalid.operationId).first('n'), 0);
  }
  const create = command('save', service);
  const created = await run(create);
  assert.equal(created.status, 200, JSON.stringify(created.data));
  assert.deepEqual(created.data.row.channels, []);
  assert.deepEqual(created.data.row.protocols, service.protocols);
  assert.equal(created.data.row.routingCustom, false);
  const audit = await db.prepare('SELECT diff_json FROM audit_events WHERE operation_id=?').bind(create.operationId).first('diff_json');
  assert.deepEqual(JSON.parse(audit).protocols, service.protocols);

  const channels = candidates.slice(0, 2).map((candidate, index) => ({
    id: resourceId('service-channel'), channelId: candidate.id, fingerprint: channelFingerprint(candidate),
    name: candidate.name, upstreamId: candidate.upstreamModelId, provider: candidate.provider.name,
    enabled: true, priority: 2, weight: index ? 30 : 70,
  }));
  const update = { ...created.data.row, channels, priorityGroups: [0, 2] };
  assert.equal((await run(command('save', { ...update, channels: [channels[0], channels[0]] }, 1))).status, 400);
  assert.equal((await run(command('save', { ...update, channels: [{ ...channels[0], fingerprint: 'stale' }] }, 1))).status, 400);
  const linked = await run(command('save', { ...update, protocols: undefined }, 1));
  assert.equal(linked.status, 200, JSON.stringify(linked.data));
  assert.deepEqual(linked.data.row.channels, channels);
  assert.deepEqual(linked.data.row.priorityGroups, [0, 2]);
  assert.equal(Object.hasOwn(linked.data.row, 'modelId'), false);
  const reloaded = (await request(endpoint, { cookie: inApp })).data.rows.find(row => row.id === service.id);
  assert.deepEqual(reloaded.channels, channels);
  assert.deepEqual(reloaded.protocols, service.protocols);
  const started = await run(command('save', { ...reloaded, listed: true }, reloaded.revision));
  assert.equal(started.status, 200, JSON.stringify(started.data));
  assert.equal(Object.hasOwn(started.data.row, 'modelId'), false);
  assert.equal(started.data.row.listed, true);
  const incompatibleTypeEdit = await run(command('save', { ...started.data.row, type: 'multimodal' }, started.data.row.revision));
  assert.equal(incompatibleTypeEdit.status, 400, JSON.stringify(incompatibleTypeEdit.data));
  assert.match(incompatibleTypeEdit.data.error.message, /与服务协议不匹配/);
  const referenced = await run(command('save', { ...started.data.row, modelId: materialId }, started.data.row.revision));
  assert.equal(referenced.status, 400, JSON.stringify(referenced.data));
  assert.match(referenced.data.error.message, /只关联上游模型/);

  await t.test('available upstreams must match the selected protocols and cover each one before starting', async () => {
    const chatAndMessages = channels.find(channel => channel.channelId === 'showcase-association-moma-self-glm-5.3');
    const chatOnly = channels.find(channel => channel.channelId === 'showcase-association-moma-resale-glm-5.3');
    assert.ok(chatAndMessages && chatOnly);
    const draft = (callId, protocols, type = 'text') => (
      { ...service, id: resourceId('model-service'), callId, protocols, type }
    );
    const configure = (row, patch) => run(command('save', { ...row, ...patch }, row.revision));
    const anthropic = await run(command('save', draft('requires-anthropic', ['anthropic'])));
    assert.equal(anthropic.status, 200, JSON.stringify(anthropic.data));
    const wrongProtocol = await configure(anthropic.data.row, { channels: [chatOnly] });
    assert.equal(wrongProtocol.status, 400, JSON.stringify(wrongProtocol.data));
    assert.match(wrongProtocol.data.error.message, /与服务协议不匹配/);
    const multimodal = await run(command('save', draft('requires-multimodal', ['openai'], 'multimodal')));
    assert.equal(multimodal.status, 200, JSON.stringify(multimodal.data));
    const wrongType = await configure(multimodal.data.row, { channels: [channels[0]] });
    assert.equal(wrongType.status, 400, JSON.stringify(wrongType.data));
    assert.match(wrongType.data.error.message, /与服务协议不匹配/);
    const multiple = await run(command('save', draft('requires-both-protocols', ['openai', 'anthropic'])));
    assert.equal(multiple.status, 200, JSON.stringify(multiple.data));
    const partial = await configure(multiple.data.row, { channels: [chatOnly] });
    assert.equal(partial.status, 200, JSON.stringify(partial.data));
    const blocked = await configure(partial.data.row, { listed: true });
    assert.equal(blocked.status, 400, JSON.stringify(blocked.data));
    assert.match(blocked.data.error.message, /每种服务协议/);
    assert.equal((await request(endpoint, { cookie: chrome })).data.rows.find(row => row.id === multiple.data.row.id).listed, false);
    const activated = await configure(partial.data.row, { channels: [chatOnly, chatAndMessages], listed: true });
    assert.equal(activated.status, 200, JSON.stringify(activated.data));
    const disabled = await configure(activated.data.row, { channels: [chatOnly, { ...chatAndMessages, enabled: false }] });
    assert.equal(disabled.status, 400, JSON.stringify(disabled.data));
    assert.match(disabled.data.error.message, /每种服务协议/);
    assert.deepEqual((await request(endpoint, { cookie: chrome })).data.rows.find(row => row.id === multiple.data.row.id), activated.data.row);
  });

  await t.test('endpoint edits keep service identity and validate the existing upstreams before saving', async () => {
    const chatOnly = channels.find(channel => channel.channelId === 'showcase-association-moma-resale-glm-5.3');
    const chatAndMessages = channels.find(channel => channel.channelId === 'showcase-association-moma-self-glm-5.3');
    assert.ok(chatOnly && chatAndMessages);
    const upstreams = [chatOnly, { ...chatAndMessages, enabled: false }];
    const legacy = { ...model, id: resourceId('model-service'), callId: 'legacy-service-endpoint-edit',
      listed: true, channels: upstreams };
    const importedService = await run(command('import', legacy));
    assert.equal(importedService.status, 200, JSON.stringify(importedService.data));
    const row = importedService.data.row;
    assert.equal(Object.hasOwn(row, 'protocols'), false);
    const configured = await run(command('save', { ...row, protocols: ['openai'] }, row.revision));
    assert.equal(configured.status, 200, JSON.stringify(configured.data));
    const savedService = configured.data.row;
    assert.deepEqual(savedService, { ...row, protocols: ['openai'], revision: row.revision + 1 });

    for (const [protocols, reason] of [
      [[], /至少一种对外协议/],
      [['openai', 'openai'], /匹配的对外协议/],
      [['anthropic'], /上游模型与服务协议不匹配/],
      [['openai', 'anthropic'], /每种服务协议/],
    ]) {
      const invalid = await run(command('save', { ...savedService, protocols }, savedService.revision));
      assert.equal(invalid.status, 400, JSON.stringify(invalid.data));
      assert.match(invalid.data.error.message, reason);
    }
    const read = async () => (await request(endpoint, { cookie: chrome })).data.rows.find(record => record.id === row.id);
    assert.deepEqual(await read(), savedService);

    const enabled = await run(command('save', { ...savedService, channels: [chatOnly, chatAndMessages] }, savedService.revision));
    assert.equal(enabled.status, 200, JSON.stringify(enabled.data));
    const enabledService = enabled.data.row;
    const endpoints = ['openai', 'anthropic'];
    const change = command('save', { ...enabledService, protocols: endpoints }, enabledService.revision);
    const updated = await run(change);
    assert.equal(updated.status, 200, JSON.stringify(updated.data));
    assert.deepEqual(await read(), { ...enabledService, protocols: endpoints, revision: enabledService.revision + 1 });
    assert.deepEqual((await run(change)).data, updated.data);
    const audit = JSON.parse(await db.prepare('SELECT diff_json FROM audit_events WHERE operation_id=?')
      .bind(change.operationId).first('diff_json'));
    assert.deepEqual(audit.previousProtocols, ['openai']);
    assert.deepEqual(audit.protocols, endpoints);
  });

  await initializeApplication(db);
  const saveGlobal = async values => {
    const app = await request('/application', { cookie: chrome });
    assert.equal(app.status, 200);
    const result = await request('/application/commands', { cookie: chrome, body: {
      operationId: resourceId('operation'), expectedRevision: app.data.revision,
      action: { type: 'saveGlobalRoutingParameters', values },
    } });
    assert.equal(result.status, 200, JSON.stringify(result.data));
  };
  const inherited = { timeout: 120, numRetries: 6, cooldownTime: 15 };
  await saveGlobal({ ...inherited, strategy: 'least-busy', retryAfter: 9 });
  const refreshed = (await request(endpoint, { cookie: inApp })).data;
  assert.deepEqual(refreshed.defaults, { strategy: 'least-busy', ...inherited });
  assert.deepEqual(refreshed.rows.find(row => row.id === service.id), started.data.row);

  const custom = {
    ...inherited, timeout: 0, cooldownTime: 0, allowedFails: null,
    retry_policy: { TimeoutErrorRetries: 0, RateLimitErrorRetries: null },
  };
  const customSave = await run(command('save', { ...started.data.row, failoverCustom: true, failover: custom }, started.data.row.revision));
  assert.equal(customSave.status, 200, JSON.stringify(customSave.data));
  const storedCustom = { timeout: 0, cooldownTime: 0, numRetries: 6, retry_policy: { TimeoutErrorRetries: 0 } };
  assert.deepEqual(customSave.data.row.failover, storedCustom);
  await saveGlobal({ timeout: 900, retryAfter: 0 });
  const reloadCustom = (await request(endpoint, { cookie: chrome })).data;
  assert.deepEqual(reloadCustom.defaults, { strategy: 'least-busy', timeout: 900 });
  assert.deepEqual(reloadCustom.rows.find(row => row.id === service.id), customSave.data.row);
  const switched = await run(command('save', {
    ...customSave.data.row, failoverCustom: false, failover: undefined,
  }, customSave.data.row.revision));
  assert.equal(switched.status, 200, JSON.stringify(switched.data));
  assert.equal(switched.data.row.failoverCustom, false);
  assert.deepEqual(switched.data.row.failover, storedCustom);
  const reverted = await run(command('save', { ...switched.data.row, failoverCustom: true }, switched.data.row.revision));
  assert.equal(reverted.status, 200, JSON.stringify(reverted.data));
  assert.equal(reverted.data.row.failoverCustom, true);
  assert.deepEqual(reverted.data.row.failover, storedCustom);

  const retainedChannels = [channels[0], { ...channels[1], enabled: false, priority: 3 }];
  const groupSetup = await run(command('save', { ...reverted.data.row, channels: retainedChannels }, reverted.data.row.revision));
  assert.equal(groupSetup.status, 200, JSON.stringify(groupSetup.data));
  assert.deepEqual(groupSetup.data.row.priorityGroups, [0, 2, 3]);
  const removeEmptyGroup = command('save', { ...groupSetup.data.row, priorityGroups: [2] }, groupSetup.data.row.revision);
  const removedGroup = await run(removeEmptyGroup);
  assert.equal(removedGroup.status, 200, JSON.stringify(removedGroup.data));
  const afterRemoval = (await request(endpoint, { cookie: chrome })).data.rows.find(row => row.id === service.id);
  assert.deepEqual(afterRemoval.priorityGroups, [2, 3]);
  assert.deepEqual(afterRemoval.channels, retainedChannels);
  assert.equal(afterRemoval.listed, true);

  const withSameName = { ...service, id: resourceId('model-service'), callId: 'same-name-unique-model' };
  const duplicateName = await run(command('save', withSameName));
  assert.equal(duplicateName.status, 200, JSON.stringify(duplicateName.data));
  assert.equal(duplicateName.data.row.name, service.name);
  assert.equal((await run(command('save', { ...withSameName, id: resourceId('model-service') }))).data.error.code, 'DUPLICATE_CALL_ID');

  const limits = { ...model, id: resourceId('model-service'), callId: 'capacity-example',
    priorityGroups: [0, 2, 4, 6, 8], channels: Array.from({ length: 11 }, (_, index) => ({
      ...model.channels[0], id: resourceId('service-channel'),
      channelId: 'capacity-channel-' + index, enabled: index % 2 === 0, priority: index === 10 ? 2 : 0,
    })) };
  const full = await run(command('import', limits));
  assert.equal(full.status, 200, JSON.stringify(full.data));
  assert.deepEqual(full.data.row.priorityGroups, limits.priorityGroups);
  assert.deepEqual(full.data.row.channels, limits.channels);
  const { row: stored } = full.data;
  const changeAtCapacity = patch => run(command('save', { ...stored, ...patch }, stored.revision));
  for (const [patch, message] of [
    [{ priorityGroups: [0, 2, 4, 6, 8, 10] }, /最多配置 5 个优先级组/],
    [{ channels: stored.channels.map(channel => channel.priority === 2 ? { ...channel, priority: 10 } : channel) }, /最多配置 5 个优先级组/],
    [{ channels: stored.channels.map(channel => ({ ...channel, priority: 0 })) }, /最多关联 10 个上游模型/],
    [{ callId: 'different-capacity-id' }, /模型 ID 创建后不可修改/],
  ]) {
    const rejected = await changeAtCapacity(patch);
    assert.equal(rejected.status, 400, JSON.stringify(rejected.data));
    assert.match(rejected.data.error.message, message);
  }
  const changedNote = await changeAtCapacity({ note: '可在达到上限时编辑备注' });
  assert.equal(changedNote.status, 200, JSON.stringify(changedNote.data));
  assert.equal(changedNote.data.row.callId, stored.callId);
  assert.deepEqual(changedNote.data.row.channels, stored.channels);
  assert.equal(await db.prepare('SELECT call_id FROM new_model_services WHERE id=?').bind(stored.id).first('call_id'), stored.callId);

  const legacy = { ...changedNote.data.row, priorityGroups: [0, 2, 4, 6, 8, 10, 12],
    channels: [...stored.channels.map(channel => ({ ...channel, priority: 0 })), {
      ...stored.channels[0], id: resourceId('service-channel'), channelId: 'older-channel', enabled: false,
    }] };
  await db.prepare('UPDATE new_model_services SET record_json=? WHERE id=?').bind(JSON.stringify(legacy), legacy.id).run();
  const reduced = await run(command('save', { ...legacy,
    priorityGroups: legacy.priorityGroups.slice(0, -1), channels: legacy.channels.slice(0, -1) }, legacy.revision));
  assert.equal(reduced.status, 200, JSON.stringify(reduced.data));
  assert.equal(reduced.data.row.priorityGroups.length, 6);
  assert.equal(reduced.data.row.channels.length, 11);

  await t.test('complexity routing updates all four tiers and protects saved service references', async () => {
    const readApp = async () => (await request('/application', { cookie: chrome })).data;
    const { complexityRouting: empty, planningComplexityRoutingSettings, revision } = await readApp();
    assert.deepEqual(empty, {
      tiers: { SIMPLE: [], MEDIUM: [], COMPLEX: [], REASONING: [] }, classifier: { type: 'heuristic' },
    });
    const emptyPlanningSettings = { customTechnicalKeywords: [], keywordTierRules: [] };
    assert.deepEqual(planningComplexityRoutingSettings, emptyPlanningSettings);
    const save = async (values, expectedRevision, operationId = resourceId('operation')) =>
      request('/application/commands', { cookie: chrome, body: { operationId, expectedRevision,
        action: { type: 'saveComplexityRouting', values } } });
    const values = {
      tiers: { ...empty.tiers, SIMPLE: [service.id], REASONING: [service.id] },
      classifier: {
        type: 'heuristic_v2',
        successThreshold: 0.75,
        dimensionWeights: { codePresence: 0.34 },
        tierBoundaries: { simpleMedium: -0.1, mediumComplex: 0.4 },
        tokenThresholds: { simple: 24 },
      },
    };
    for (const patch of [
      { classifier: { type: 'custom' } },
      { classifier: { ...values.classifier, successThreshold: 1.1 } },
      { classifier: { type: 'heuristic', dimensionWeights: { codePresence: '0.3' } } },
      { classifier: { type: 'heuristic', dimensionWeights: { userDefined: 0.1 } } },
      { classifier: { ...values.classifier, dimensionWeights: { tokenCount: -0.1 } } },
      { classifier: { type: 'heuristic', tierBoundaries: { simpleMedium: -1.1 } } },
      { classifier: { type: 'heuristic', tierBoundaries: { simpleMedium: 0.5 } } },
      { classifier: { type: 'heuristic', tokenThresholds: { complex: 400.5 } } },
      { classifier: { type: 'heuristic', tokenThresholds: { complex: 15 } } },
      { tiers: { ...empty.tiers, SIMPLE: [service.id, service.id] } },
    ]) assert.equal((await save({ ...values, ...patch }, revision)).status, 400);
    for (const classifier of [
      { type: 'oss_classifier', provider: 'jev', model: 'jev-latest' },
    ]) {
      const unavailable = await save({ ...values, classifier }, revision);
      assert.equal(unavailable.status, 422);
      assert.equal(unavailable.data.error.message, '该分类方式暂未开放');
    }
    for (const unavailable of [model.id, withSameName.id]) {
      assert.equal((await save({ ...values, tiers: { ...empty.tiers, MEDIUM: [unavailable] } }, revision)).status, 422);
    }
    assert.equal((await readApp()).revision, revision);

    const operationId = resourceId('operation');
    const updated = await save(values, revision, operationId);
    assert.equal(updated.status, 200, JSON.stringify(updated.data));
    assert.deepEqual((await save(values, revision, operationId)).data, updated.data);
    assert.equal((await save(empty, revision)).status, 409);
    assert.deepEqual((await readApp()).complexityRouting, values);
    const scoring = { ...values, classifier: { ...values.classifier, type: 'heuristic' } };
    assert.equal((await save(scoring, (await readApp()).revision)).status, 200);
    assert.deepEqual((await readApp()).complexityRouting, scoring);

    const planningSettings = {
      customTechnicalKeywords: ['Kafka'], keywordTierRules: [{ keywords: ['Kafka outage'], tier: 'REASONING' }],
    };
    const planRevision = (await readApp()).revision;
    const incompletePlanningSave = await save({ ...scoring, classifier: {
      ...scoring.classifier, customTechnicalKeywords: ['Kafka'],
    } }, planRevision);
    assert.equal(incompletePlanningSave.status, 400);
    assert.equal((await save({ ...scoring, classifier: { ...scoring.classifier, ...planningSettings } }, planRevision)).status, 200);
    const savedPlan = await readApp();
    assert.deepEqual(savedPlan.complexityRouting, scoring);
    assert.deepEqual(savedPlan.planningComplexityRoutingSettings, planningSettings);

    const legacyDemo = { ...savedPlan.complexityRouting, tiers: { ...savedPlan.complexityRouting.tiers, REASONING: [] } };
    assert.equal((await save(legacyDemo, savedPlan.revision)).status, 200);
    const savedDemo = await readApp();
    assert.deepEqual(savedDemo.complexityRouting, legacyDemo);
    assert.deepEqual(savedDemo.planningComplexityRoutingSettings, planningSettings);

    const orphanedRule = await save({ ...legacyDemo, classifier: { ...legacyDemo.classifier, ...planningSettings } }, savedDemo.revision);
    assert.equal(orphanedRule.status, 400);
    assert.equal(orphanedRule.data.error.message, '关键词直达规则的目标档位须至少配置一个模型服务');
    assert.equal((await save({ ...legacyDemo, classifier: { ...legacyDemo.classifier, ...emptyPlanningSettings } }, savedDemo.revision)).status, 200);
    const clearedPlan = await readApp();
    assert.deepEqual(clearedPlan.complexityRouting, legacyDemo);
    assert.deepEqual(clearedPlan.planningComplexityRoutingSettings, emptyPlanningSettings);

    const llm = { type: 'llm', modelServiceId: service.id, timeoutMs: 3000, fallback: 'default_model', defaultServiceId: service.id };
    // Reject a stale picker selection when the model service changes before the classifier is saved.
    const updateProtocol = protocols => db.prepare("UPDATE new_model_services SET record_json=json_set(record_json,'$.protocols',json(?)) WHERE id=?")
      .bind(JSON.stringify(protocols), service.id).run();
    await updateProtocol(['openai-responses']);
    const incompatible = await save({ ...values, classifier: llm }, clearedPlan.revision);
    assert.equal(incompatible.status, 422);
    assert.match(incompatible.data.error.message, /Chat Completions/);
    await updateProtocol(afterRemoval.protocols);
    for (const patch of [{ modelServiceId: model.id }, { defaultServiceId: model.id }]) {
      assert.equal((await save({ ...values, classifier: { ...llm, ...patch } }, clearedPlan.revision)).status, 422);
    }
    const llmPlan = await save({ ...values, classifier: { ...llm, ...planningSettings } }, clearedPlan.revision);
    assert.equal(llmPlan.status, 200, JSON.stringify(llmPlan.data));
    const readLlm = await readApp();
    assert.deepEqual(readLlm.complexityRouting, { ...values, classifier: llm });
    assert.deepEqual(readLlm.planningComplexityRoutingSettings, planningSettings);
    // Services can expose Chat Completions through enabled, verified mappings alone.
    const updateMappings = links => db.prepare(`UPDATE new_model_services SET record_json=
      json_set(json_remove(record_json,'$.protocols'),'$.channels',json(?)) WHERE id=?`)
      .bind(JSON.stringify(links), service.id).run();
    const active = afterRemoval.channels.find(link => link.enabled);
    for (const patch of [{ enabled: false }, { simulated: true }, { fingerprint: 'stale' }]) {
      await updateMappings([{ ...active, ...patch }]);
      assert.equal((await save({ ...values, classifier: llm }, readLlm.revision)).status, 422);
    }
    await updateMappings(afterRemoval.channels);
    const derived = await save({ ...values, classifier: { ...llm, timeoutMs: 4000 } }, readLlm.revision);
    assert.equal(derived.status, 200, JSON.stringify(derived.data));
    const unchanged = (await request(endpoint, { cookie: chrome })).data.rows.find(row => row.id === service.id);
    assert.equal(Object.hasOwn(unchanged, 'protocols'), false);
    await updateProtocol(afterRemoval.protocols);
    assert.equal((await save({ ...legacyDemo, classifier: { ...legacyDemo.classifier, ...emptyPlanningSettings } }, (await readApp()).revision)).status, 200);

    const stopped = await run(command('save', { ...afterRemoval, listed: false }, afterRemoval.revision));
    assert.equal(stopped.status, 200, JSON.stringify(stopped.data));
    const remove = () => run(command('delete', undefined, stopped.data.row.revision, service.id));
    const referenced = await remove();
    assert.equal(referenced.status, 409);
    assert.equal(referenced.data.error.code, 'COMPLEXITY_ROUTING_REFERENCED');
    const afterStop = (await readApp()).revision;
    assert.equal((await save({ ...values, classifier: llm }, afterStop)).status, 422);
    assert.equal((await save({ ...values, tiers: { ...values.tiers, COMPLEX: [service.id] } }, afterStop)).status, 422);
    assert.equal((await save({ ...values, tiers: empty.tiers }, afterStop)).status, 200);

    // Preserve a model reference saved before the classifier availability restriction.
    const savedClassifier = { ...empty, classifier: { type: 'llm', modelServiceId: service.id } };
    await db.batch([
      db.prepare(`UPDATE model_workspace SET reference_json=json_set(reference_json,'$.complexityRouting',json(?)),
        application_revision=application_revision+1 WHERE id=1`).bind(JSON.stringify(savedClassifier)),
      db.prepare('UPDATE db_state SET commit_seq=commit_seq+1 WHERE id=1'),
    ]);
    assert.deepEqual((await readApp()).complexityRouting, savedClassifier);
    assert.equal((await remove()).data.error.code, 'COMPLEXITY_ROUTING_REFERENCED');
    assert.equal((await save(empty, (await readApp()).revision)).status, 200);
    assert.equal((await remove()).status, 200);
    assert.deepEqual((await readApp()).complexityRouting, empty);
  });

  await t.test('provider routes cannot be created as public endpoints and saved formats change only on request', async () => {
    const video = { ...service, id: resourceId('model-service'), callId: 'video-test', name: '视频服务', type: 'video', protocols: ['ark-video'] };
    assert.equal((await run(command('save', video))).status, 400);
    const created = await run(command('save', { ...video, protocols: ['openai-video'] }));
    assert.equal(created.status, 200, JSON.stringify(created.data));
    await db.prepare("UPDATE new_model_services SET record_json=json_set(record_json,'$.protocols',json(?)) WHERE id=?")
      .bind(JSON.stringify(video.protocols), video.id).run();
    const edited = await run(command('save', { ...video, note: '更新备注' }, created.data.row.revision));
    assert.equal(edited.status, 200, JSON.stringify(edited.data));
    assert.deepEqual(edited.data.row.protocols, ['ark-video']);
    const replaced = await run(command('save', { ...edited.data.row, protocols: ['openai-video'] }, edited.data.row.revision));
    assert.equal(replaced.status, 200, JSON.stringify(replaced.data));
    assert.deepEqual(replaced.data.row.protocols, ['openai-video']);
  });
});

import assert from 'node:assert/strict';
import {domainModelWorkspace} from '../src/mock/model-fields.js';
import { before, after, test } from 'node:test';
import { randomBytes, createHash } from 'node:crypto';
import { startLocalBackend } from '../database/local-runtime.js';
import { resourceId } from '../src/resource-id.mjs';
import { modelCatalogue } from '../src/admin-v2/model-library.js';

const adminCode = 'Test@' + randomBytes(8).toString('hex'), opsCode = 'Test@' + randomBytes(8).toString('hex');
const sha = value => createHash('sha256').update(value).digest('hex');
let local, token, readonlyToken;
const serviceId = 'model-glm53';
async function request(path, { method = 'GET', body, session = token, key, headers = {} } = {}) {
  const response = await local.runtime.dispatchFetch(`https://example.test/api/v1${path}`, { method,
    headers: { ...(session ? { cookie: session } : {}), ...(method === 'POST' ? { origin: 'https://example.test', 'x-moma-request': '1', 'content-type': 'application/json' } : {}),
      ...(key ? { 'idempotency-key': key } : {}), ...headers }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  const raw = await response.json(),data=path==='/model-operations' && response.ok?domainModelWorkspace(raw):raw;
  return { status: response.status, data, headers: response.headers };
}
async function login(id, code) {
  const result = await request('/auth/login', { method: 'POST', session: null, body: { accountId: id, accessCode: code } });
  assert.equal(result.status, 200);
  return result.headers.get('set-cookie').split(';')[0];
}
before(async () => {
  local = await startLocalBackend({ demo: true, loginHashes: { 'admin-001': sha(adminCode), 'admin-002': sha(opsCode) } });
  token = await login('admin-001', adminCode); readonlyToken = await login('admin-002', opsCode);
}, { timeout: 30000 });
after(async () => { await local?.runtime.dispose(); });

test('requires current server identity and follows existing navigation roles', async () => {
  assert.equal((await request('/services', { session: null })).status, 401);
  assert.equal((await request('/services', { session: readonlyToken })).status, 403);
  const me = await request('/auth/me', { session: readonlyToken });
  assert.equal(me.data.account.role, '运维人员');
  assert.equal((await request(`/services/${serviceId}/visibility`, { method: 'POST', session: readonlyToken, body: {} })).status, 403);
  const forged = await request('/auth/login', { method: 'POST', session: null, body: { accountId: 'admin-001', accessCode: adminCode, role: '平台管理员' } });
  assert.equal(forged.status, 400);
});
test('login uses a secure cookie and never returns an access code or token in JSON', async () => {
  const result = await request('/auth/login', { method: 'POST', session: null, body: { accountId: 'admin-001', accessCode: adminCode } });
  assert.match(result.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax; Path=\/api\/v1(?:;|$)/);
  assert.equal((await local.runtime.dispatchFetch('https://example.test/api/5120/health')).status,404);
  assert(!JSON.stringify(result.data).includes(adminCode));
  assert.equal(result.data.token, undefined);
  assert.equal((await request('/auth/login', { method: 'POST', session: null, body: { accountId: 'admin-001', accessCode: '0'.repeat(64) } })).status, 401);
});

test('password login rejects invalid lengths and values without creating a session', async () => {
  const before = (await local.db.prepare('SELECT count(*) AS n FROM admin_sessions').first()).n;
  for (const accessCode of ['', 'a'.repeat(7), 'a'.repeat(129), null, ['invalid']]) {
    const result = await request('/auth/login', { method: 'POST', session: null, body: { accountId: 'admin-001', accessCode } });
    assert.equal(result.status, 401);
    assert.equal(result.headers.get('set-cookie'), null);
  }
  assert.equal((await local.db.prepare('SELECT count(*) AS n FROM admin_sessions').first()).n, before);
});

test('bounds pagination, escapes wildcard searches and preserves current material fields', async () => {
  const first = await request('/materials?limit=1');
  assert.equal(first.data.items.length, 1); assert(first.data.nextCursor);
  const next = await request('/materials?limit=1&after=' + encodeURIComponent(first.data.nextCursor));
  assert.notEqual(first.data.items[0].record_id, next.data.items[0].record_id);
  assert.equal((await request('/materials?limit=101')).status, 400);
  assert.equal((await request('/materials?q=' + encodeURIComponent('中'.repeat(30)))).status, 400);
  assert.equal((await request('/materials?q=%25')).data.items.length, 0);
  const detail = await request('/materials/template-glm-5.3');
  assert.equal(detail.data.material.type, 'text');
  assert.equal(detail.data.material.canonical_slug, 'glm-5.3');
  assert(detail.data.material.profile.author);
  assert.equal((await request('/materials/missing')).status, 404);
});

test('visibility changes once across sessions and replays without duplicating audit', async () => {
  const before = (await request(`/services/${serviceId}/workspace`)).data;
  const update = body => request('/services/' + serviceId + '/visibility', { method: 'POST', key: body.operationId, body });
  const change = { operationId: 'visibility-1', expectedRevision: before.service.revision, visible: false };
  const result = await update(change);
  assert.equal(result.status, 200);
  const sessionB = await login('admin-001', adminCode);
  const current = (await request(`/services/${serviceId}/workspace`, { session: sessionB })).data;
  assert.equal(current.service.marketVisible, false);
  assert.equal(current.service.revision, before.service.revision + 1);
  assert.equal(current.service.callsEnabled, before.service.callsEnabled);
  assert.equal(current.service.listingStatus, before.service.listingStatus);
  assert.deepEqual(current.offers, before.offers);
  const history = await request(`/services/${serviceId}/history`);
  assert.equal(history.data.items[0].action, '用户不可见');
  assert.equal(history.data.items[0].operation_id, 'visibility-1');

  assert.deepEqual((await request('/operations/visibility-1')).data, result.data);
  const replay = await update(change);
  assert.equal(replay.status, 200);
  assert.deepEqual(replay.data, result.data);
  assert.equal((await update({ ...change, visible: true })).status, 409);
  assert.equal((await local.db.prepare('SELECT count(*) AS n FROM operations').first()).n, 1);
  assert.equal((await local.db.prepare('SELECT count(*) AS n FROM audit_events').first()).n, 1);
});

test('two concurrent edits of the same revision cannot both commit', async () => {
  const before = (await request(`/services/${serviceId}/workspace`)).data.service;
  const results = await Promise.all(['race-a','race-b'].map(key => request(`/services/${serviceId}/visibility`, { method: 'POST', key, body: { operationId: key, expectedRevision: before.revision, visible: true } })));
  assert.deepEqual(results.map(row => row.status).sort(), [200,409]);
  assert.equal((await request(`/services/${serviceId}/workspace`)).data.service.revision, before.revision + 1);
});

test('identical concurrent submissions return the same committed operation', async () => {
  const before = (await request(`/services/${serviceId}/workspace`)).data.service;
  const args = { method: 'POST', key: 'same-race', body: { operationId: 'same-race', expectedRevision: before.revision, visible: false } };
  const results = await Promise.all([request(`/services/${serviceId}/visibility`, args), request(`/services/${serviceId}/visibility`, args)]);
  assert.deepEqual(results.map(row => row.status), [200,200]);
  assert.deepEqual(results[0].data, results[1].data);
  assert.equal((await local.db.prepare("SELECT count(*) AS n FROM audit_events WHERE operation_id='same-race'").first()).n, 1);
});

test('failure after updating a business row rolls back the row, sequence, receipt and audit', async () => {
  await local.db.prepare("CREATE TRIGGER reject_audit BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT,'test_failure'); END").run();
  try {
    const before = (await request(`/services/${serviceId}/workspace`)).data.service;
    const state = await local.db.prepare('SELECT commit_seq FROM db_state').first();
    const result = await request(`/services/${serviceId}/visibility`, { method: 'POST', key: 'failure-1', body: { operationId: 'failure-1', expectedRevision: before.revision, visible: false } });
    assert.equal(result.status, 503);
    assert.deepEqual((await request(`/services/${serviceId}/workspace`)).data.service, before);
    assert.deepEqual(await local.db.prepare('SELECT commit_seq FROM db_state').first(), state);
    assert.equal((await request('/operations/failure-1')).status, 404);
  } finally { await local.db.prepare('DROP TRIGGER reject_audit').run(); }
});

test('rejects untrusted input, cross-origin requests and oversized bodies without writing', async () => {
  const before = (await local.db.prepare('SELECT count(*) AS n FROM operations').first()).n;
  const body = { operationId: 'bad-1', expectedRevision: 1, visible: false };
  assert.equal((await request(`/services/${serviceId}/visibility`, { method: 'POST', key: 'bad-1', body, headers: { origin: 'https://attacker.invalid' } })).status, 403);
  assert.equal((await request(`/services/${serviceId}/visibility`, { method: 'POST', key: 'bad-1', body: { ...body, actor: 'admin-001' } })).status, 400);
  assert.equal((await request(`/services/${serviceId}/visibility`, { method: 'POST', key: 'bad-1', body: { ...body, visible: 'false' } })).status, 400);
  assert.equal((await request(`/services/${serviceId}/visibility`, { method: 'POST', key: 'bad-1', body: { data: 'x'.repeat(256 * 1024) } })).status, 413);
  assert.equal((await local.db.prepare('SELECT count(*) AS n FROM operations').first()).n, before);
});

test('real D1 enforces supplier and price ownership constraints', async () => {
  await assert.rejects(local.db.prepare(`INSERT INTO channel_keys(channel_id,supplier_id,credential_id,priority,position) VALUES(?,?,?,?,?)`)
    .bind('showcase-channel-moma-self','provider-moma','showcase-key-zhipu-official',1,0).run(), /FOREIGN KEY/);
  const rows = (await local.db.prepare("SELECT id,offer_id FROM price_versions WHERE kind='sale' ORDER BY id").all()).results;
  await assert.rejects(local.db.prepare('UPDATE offers SET active_sale_price_id=? WHERE record_id=?').bind(rows[0].id, rows[1].offer_id).run(), /FOREIGN KEY/);
});

test('expired or revoked sessions cannot read data or replay a success', async () => {
  const session = await login('admin-001', adminCode);
  const logout = await request('/auth/logout', { method: 'POST', session, body: {} });
  assert.equal(logout.status, 200);
  assert.equal((await request('/services', { session })).status, 401);
  assert.equal((await request('/operations/visibility-1', { session })).status, 401);
  assert.equal((await request('/does-not-exist', { session: null })).status, 404);
});

test('reference edits persist through HTTP without requiring hidden tasks or discarding technical data',async()=>{
 const { modelMaterial }=await import('../src/admin-v2/model-library.js');
 const {metadata,materialBase}=await import('../src/admin-v2/model-operations.js');
 let state=(await request('/model-operations')).data;
 const model=state.models.find(row=>row.id==='model-2'),code='card-contract-'+randomBytes(6).toString('hex');
 const createId=crypto.randomUUID(),create=await request('/model-operations/commands',{method:'POST',key:createId,body:{operationId:createId,expectedRevision:state.revision,action:{type:'modelOperations',operation:'templateSave',data:{...metadata(model),modelId:code,name:'卡片合同测试',profile:{...model.profile,license:'MIT',architecture:'Dense',supportedParameters:['temperature']}}}}});
 assert.equal(create.status,200,JSON.stringify(create.data));
 state=(await request('/model-operations')).data;
 const record=state.modelTemplates.find(row=>row.modelId===code),before=structuredClone(record),id=crypto.randomUUID();
 const body={operationId:id,expectedRevision:state.revision,action:{type:'modelOperations',operation:'templatePublish',data:{id:record.id,expectedBase:materialBase(state,record),confirmed:true,value:{...metadata(record),name:'卡片修改已保存',profile:{...record.profile,tasks:[],releaseDate:'2026-11-03'}}}}};
 const saved=await request('/model-operations/commands',{method:'POST',key:id,body});assert.equal(saved.status,200,JSON.stringify(saved.data));
 const next=(await request('/model-operations')).data,current=modelMaterial(next,record.id);
 assert.equal(current.name,'卡片修改已保存');assert.equal(current.profile.releaseDate,'2026-11-03');assert.equal(current.profile.tasks?.length || 0,0);
 for(const key of ['license','architecture','supportedParameters'])assert.deepEqual(current.profile[key],before.profile[key]);
 assert.deepEqual(current.capabilities,before.capabilities);assert.deepEqual(next.providers,state.providers);
 assert.equal((await request('/model-operations/commands',{method:'POST',session:readonlyToken,key:crypto.randomUUID(),body:{...body,operationId:crypto.randomUUID(),expectedRevision:next.revision}})).status,403);
});

test('model material commands accept 5000 Chinese summary characters and reject 5001', async () => {
  const { materialBase, metadata } = await import('../src/admin-v2/model-operations.js');
  const summary = '模'.repeat(5000);
  const initial = { modelId: 'qa-cn-summary-' + randomBytes(4).toString('hex'), name: '模型简介测试',
    type: 'text', description: summary, profile: { descriptionEn: 'Test summary' } };
  let state = (await request('/model-operations')).data;
  const commit = (operation, data) => {
    const operationId = crypto.randomUUID();
    return request('/model-operations/commands', { method: 'POST', key: operationId, body: {
      operationId, expectedRevision: state.revision, action: { type: 'modelOperations', operation, data },
    } });
  };
  const create = await commit('templateSave', initial);
  assert.equal(create.status, 200, create.data.error?.message);
  state = (await request('/model-operations')).data;
  const record = state.modelTemplates.find(row => row.modelId === initial.modelId);
  assert.equal(record?.description, summary);

  const tooLong = summary + '型';
  const edit = await commit('templatePublish', {
    id: record.id, confirmed: true, expectedBase: materialBase(state, record),
    value: { ...metadata(record), description: tooLong },
  });
  const imported = await commit('templateImport', { models: [{
    ...initial, modelId: initial.modelId + '-import', description: tooLong, profile: {},
  }] });
  for (const rejected of [edit, imported]) {
    assert.equal(rejected.status, 422);
    assert.equal(rejected.data.error.message, '模型中文简介最多 5000 字');
  }
  const next = (await request('/model-operations')).data;
  assert.equal(next.revision, state.revision);
  assert.equal(next.modelTemplates.find(row => row.id === record.id)?.description, summary);
  assert(!next.modelTemplates.some(row => row.modelId === initial.modelId + '-import'));
});

test('model material import persists summaries, tags and context for a visual model', async () => {
  const state = (await request('/model-operations')).data;
  const modelId = 'qa-import-visual-' + randomBytes(4).toString('hex');
  const material = { modelId, name: '视觉资料导入', type: 'image', description: '中文简介',
    profile: { descriptionEn: 'Image model summary', tags: ['图像', '创作'] } };
  const commit = context => {
    const operationId = crypto.randomUUID();
    return request('/model-operations/commands', { method: 'POST', key: operationId, body: {
      operationId, expectedRevision: state.revision, action: { type: 'modelOperations', operation: 'templateImport',
        data: { models: [{ ...material, capabilities: { context } }] } },
    } });
  };
  const invalid = await commit(0);
  assert.equal(invalid.status, 422);
  assert.equal(invalid.data.error.message, '上下文上限必须为正整数');
  const imported = await commit(1024);
  assert.equal(imported.status, 200, imported.data.error?.message);
  const record = (await request('/model-operations')).data.modelTemplates.find(row => row.modelId === modelId);
  assert.equal(record.description, material.description);
  assert.equal(record.profile.descriptionEn, material.profile.descriptionEn);
  assert.deepEqual(record.profile.tags, material.profile.tags);
  assert.equal(record.capabilities.context, 1024);
});

test('provider material commands preserve stable identities, validate display fields and register a model without a channel', async () => {
  let state = (await request('/model-operations')).data;
  const code = 'qa-material-' + randomBytes(4).toString('hex');
  const values = { name: '服务商资料 ' + code, code, sourceType: 'thirdParty', introduction: '对外简介', website: 'https://example.test' };
  const commit = async (operation, data) => {
    const operationId = crypto.randomUUID();
    return request('/model-operations/commands', {
      method: 'POST', key: operationId, body: { operationId, expectedRevision: state.revision, action: { type: 'modelOperations', operation, data } },
    });
  };
  const bad = await commit('supplierProfilesImport', { profiles: [values, { ...values, name: values.name + ' bad', code: code + '-bad', website: 'javascript:alert(1)' }] });
  assert.equal(bad.status, 422);
  assert.match(bad.data.error.message, /官网/);
  assert.equal((await request('/model-operations')).data.providers.some(row => row.code === code), false);
  assert.equal((await commit('supplierProfilesImport', { profiles: [values] })).status, 200);
  state = (await request('/model-operations')).data;
  const provider = state.providers.find(row => row.code === code);
  assert.equal(provider.introduction, values.introduction);
  assert.equal(provider.website, values.website);
  const { modelCatalogue } = await import('../src/admin-v2/model-library.js');
  const model = modelCatalogue(state).find(row => row.id === 'template-glm-5.3');
  assert.ok(model);
  const registered = await commit('supplierModelsRegister', { providerId: provider.id, libraryIds: [model.id] });
  assert.equal(registered.status, 200, JSON.stringify(registered.data.error));
  state = (await request('/model-operations')).data;
  const current = state.providers.find(row => row.id === provider.id);
  assert.equal((await commit('provider', { operation: 'profile', objectId: provider.id, values: {
    ...values, code: 'replacement-code', documentation: 'https://example.test/docs', expectedUpdatedAt: current.updatedAt,
  } })).status, 422);
  assert.equal((await commit('provider', { operation: 'profile', objectId: provider.id, values: {
    ...values, documentation: 'https://example.test/docs', expectedUpdatedAt: current.updatedAt,
  } })).status, 200);
  state = (await request('/model-operations')).data;
  const edited = state.providers.find(row => row.id === provider.id);
  assert.equal(edited.code, code);
  assert.equal(edited.documentation, 'https://example.test/docs');
  assert.equal(edited.catalogModels[0].libraryId, model.id);
  assert.equal(await local.db.prepare('SELECT COUNT(*) AS count FROM supplier_models WHERE supplier_id=? AND material_id=? AND removed_at IS NULL').bind(provider.id, model.id).first('count'), 1);
  assert.equal(await local.db.prepare('SELECT COUNT(*) AS count FROM channel_models WHERE supplier_id=?').bind(provider.id).first('count'), 0);
  assert.equal((await commit('provider', { operation: 'profile', objectId: provider.id, values: { ...values, expectedUpdatedAt: 'stale' } })).status, 422);
  const summary = { name: '总表编辑 ' + code, code, logo: 'https://example.test/icon.png', expectedUpdatedAt: edited.updatedAt };
  const duplicate = state.providers.find(row => row.id !== provider.id && row.code && /^[a-z][a-z0-9-]{1,31}$/.test(row.code));
  const editSummary = values => commit('provider', { operation: 'summary', objectId: provider.id, values });
  assert.equal((await editSummary({ ...summary, code: duplicate.code })).status, 422);
  assert.equal((await editSummary({ ...summary, expectedUpdatedAt: 'stale' })).status, 422);
  assert.equal((await editSummary({ ...summary, contact: '无关资料' })).status, 200);
  state = (await request('/model-operations')).data;
  const updated = state.providers.find(row => row.id === provider.id);
  for (const key of ['name', 'code', 'logo']) assert.equal(updated[key], summary[key]);
  for (const key of ['sourceType', 'contact', 'documentation', 'catalogModels', 'apiKeys']) assert.deepEqual(updated[key], edited[key]);
  assert.equal(await local.db.prepare('SELECT code FROM suppliers WHERE id=?').bind(provider.id).first('code'), summary.code);

  assert.equal((await commit('provider', { operation: 'connection', values: { providerId: provider.id, name: '待配置连接', protocol: 'OpenAI', baseUrl: 'https://initial.example.test/v1', timeoutSeconds: 60 } })).status, 200);
  state = (await request('/model-operations')).data;
  const endpoint = state.endpoints.find(row => row.providerId === provider.id);
  const changeAddress = values => commit('supplierChannelEdit', { providerId: provider.id, endpointId: endpoint.id, unlinkedAddress: true, expectedUpdatedAt: endpoint.updatedAt, ...values });
  assert.equal((await changeAddress({ baseUrl: 'https://new.example.test/v1?token=secret' })).status, 422);
  assert.equal((await changeAddress({ baseUrl: 'https://new.example.test/v1', expectedUpdatedAt: 'stale' })).status, 422);
  assert.equal((await changeAddress({ baseUrl: 'https://new.example.test/v1' })).status, 200);
  const savedEndpoint = (await request('/model-operations')).data.endpoints.find(row => row.id === endpoint.id);
  assert.equal(savedEndpoint.baseUrl, 'https://new.example.test/v1');
  assert.equal(savedEndpoint.status, '停用');
  assert.deepEqual(savedEndpoint.apiKeys, endpoint.apiKeys);

  state = (await request('/model-operations')).data;
  const removeProfile = (objectId, expectedUpdatedAt, confirmed = true) =>
    commit('provider', { operation: 'profileRemove', objectId, values: { expectedUpdatedAt, confirmed } });
  assert.equal((await removeProfile('provider-moma', null)).status, 422);
  assert.equal((await removeProfile(provider.id, 'stale')).status, 422);
  assert.equal((await removeProfile(provider.id, updated.updatedAt, false)).status, 422);
  assert.equal((await removeProfile(provider.id, updated.updatedAt)).status, 200);
  state = (await request('/model-operations')).data;
  const retained = state.providers.find(row => row.id === provider.id);
  assert.ok(retained.profileRemovedAt);
  assert.equal(retained.status, updated.status);
  assert.deepEqual(retained.catalogModels, updated.catalogModels);
  assert.deepEqual(state.endpoints.find(row => row.id === endpoint.id), savedEndpoint);
  assert.equal((await commit('channelDirectoryCreate', { providerId: provider.id })).status, 422);
  assert.equal((await changeAddress({ baseUrl: 'https://after-removal.example.test/v1', expectedUpdatedAt: savedEndpoint.updatedAt })).status, 200);
});

test('D1 rejects retired supplier JSON and atomically saves offer metadata without making a connection', async () => {
  const before = (await request('/model-operations')).data;
  const provider = before.providers.find(row => row.id === 'provider-deepseek-official');
  const existing = modelCatalogue(before).find(row => row.type === 'text');
  const suffix = randomBytes(4).toString('hex');
  const newCode = `qa-offer-${suffix}`;
  const url = `https://${suffix}.import.example.invalid/v1/chat/completions`;
  const offers = [
    { name: '复用资料的供应名称', code: existing.modelId, type: 'text', bindings: [{ upstream: 'vendor/existing', protocol: 'OpenAI Chat Completions', url }] },
    { name: '新供应模型', code: newCode, type: 'text', bindings: [{ upstream: 'vendor/new', protocol: 'OpenAI Chat Completions', url }] },
  ];
  const commit = (operation, data, { session = token, expectedRevision = before.revision, operationId = crypto.randomUUID() } = {}) =>
    request('/model-operations/commands', { method: 'POST', session, key: operationId,
      body: { operationId, expectedRevision, action: { type: 'modelOperations', operation, data } } });
  const form = { providerId: provider.id, offers };
  assert.equal((await commit('supplierOffersSave', form, { session: readonlyToken })).status, 403);
  assert.equal((await commit('supplierOffersSave', form, { expectedRevision: before.revision - 1 })).status, 409);
  const retired = await commit('supplierJsonImport', {
    providerId: provider.id, expectedProviderCode: provider.code,
    rows: [{ model: { canonical_slug: newCode, model_name: '新供应模型', model_type: 'text' }, connections: [] }],
  });
  assert.equal(retired.status, 422);
  assert.equal(retired.data.error.code, 'BUSINESS_BLOCKED');
  const invalid = { ...offers[1], bindings: [{ ...offers[1].bindings[0], url: 'https://invalid.example.test/v1/embeddings' }] };
  const rejected = await commit('supplierOffersSave', { ...form, offers: [offers[0], invalid] });
  assert.equal(rejected.status, 422);
  assert.match(rejected.data.error.message, /接口格式/);
  assert.deepEqual((await request('/model-operations')).data, before);

  const operationId = crypto.randomUUID();
  const result = await commit('supplierOffersSave', form, { operationId });
  assert.equal(result.status, 200, JSON.stringify(result.data.error));
  const after = (await request('/model-operations')).data;
  const saved = after.providers.find(row => row.id === provider.id);
  const added = after.modelTemplates.find(row => row.modelId === newCode);
  assert.ok(added);
  assert.deepEqual(modelCatalogue(after).find(row => row.id === existing.id), existing);
  for (const [offer, materialId] of [[offers[0], existing.id], [offers[1], added.id]]) {
    const entry = saved.catalogModels.find(row => row.modelId === offer.code);
    assert.equal(entry.libraryId, materialId);
    assert.deepEqual(entry.offerFields, offer);
    assert.equal(await local.db.prepare('SELECT COUNT(*) AS n FROM supplier_models WHERE supplier_id=? AND material_id=? AND removed_at IS NULL')
      .bind(provider.id, materialId).first('n'), 1);
  }
  assert.deepEqual(saved.apiKeys, provider.apiKeys);
  assert.deepEqual(saved.catalogConnections, provider.catalogConnections);
  assert.deepEqual(after.endpoints, before.endpoints);
  assert.deepEqual(after.models, before.models);
  assert.deepEqual((await commit('supplierOffersSave', form, { operationId })).data, result.data);
  assert.deepEqual((await request('/model-operations')).data, after);
});

test('channel name and upstream identifier save together through HTTP and D1 without changing procurement history',async()=>{
 const suffix=randomBytes(6).toString('hex'),providerId='provider-moma';
 async function command(state,values,operation='supplierChannelSave',session=token){const id=crypto.randomUUID();return request('/model-operations/commands',{method:'POST',session,key:id,body:{operationId:id,expectedRevision:state.revision,action:{type:'modelOperations',operation:'provider',data:{operation,objectId:providerId,values}}}});}
 let state=(await request('/model-operations')).data;
 const created=await command(state,{name:'HTTP连接-'+suffix,protocol:'OpenAI',baseUrl:'https://contract.example.invalid/v1/chat/completions',keyGroupId:'default',models:[{libraryId:'template-glm-5.3',upstreamModelId:'contract-'+suffix,scenarios:[{name:'输入 Token',listPrice:'1.2',unit:'百万 Token',currency:'CNY'}]}]},'supplierChannelCreate');
 assert.equal(created.status,200,JSON.stringify(created.data));
 state=(await request('/model-operations')).data;
 const endpoint=state.endpoints.find(row=>row.name==='HTTP连接-'+suffix),provider=state.providers.find(row=>row.id===providerId),mapping=provider.catalogConnections.find(row=>row.endpointId===endpoint.id),before=structuredClone(mapping);
 const values={mode:'info',endpointId:endpoint.id,name:'HTTP修改连接-'+suffix,modelId:mapping.modelId,associationId:mapping.id,upstreamModelId:'contract-v2-'+suffix,expectedUpdatedAt:endpoint.updatedAt,expectedProviderUpdatedAt:provider.updatedAt};
 const saved=await command(state,values);assert.equal(saved.status,200,JSON.stringify(saved.data));
 const fresh=(await request('/model-operations')).data,owner=fresh.providers.find(row=>row.id===providerId),current=owner.catalogConnections.find(row=>row.id===mapping.id);
 assert.equal(fresh.endpoints.find(row=>row.id===endpoint.id).name,values.name);assert.equal(current.upstreamModelId,values.upstreamModelId);assert.equal(current.enabled,false);
 for(const key of ['pricing','procurementVersions','procurementRevision','listPriceVersions'])assert.deepEqual(current[key],before[key]);
 assert.deepEqual(fresh.modelSupplies,state.modelSupplies);assert.deepEqual(fresh.modelSalePrices,state.modelSalePrices);assert.deepEqual(owner.catalogModels,provider.catalogModels);
 const bad=await command(fresh,{...values,name:'不得部分保存',associationId:'not-owned',expectedUpdatedAt:fresh.endpoints.find(row=>row.id===endpoint.id).updatedAt,expectedProviderUpdatedAt:owner.updatedAt});assert(bad.status>=400);
 const unchanged=(await request('/model-operations')).data;assert.equal(unchanged.endpoints.find(row=>row.id===endpoint.id).name,values.name);assert.deepEqual(unchanged.providers.find(row=>row.id===providerId).catalogConnections,owner.catalogConnections);
 assert.equal((await command(unchanged,values,'supplierChannelSave',readonlyToken)).status,403);
});

test('connection testing uses saved credential identity and persists diagnostics while leaving its display metadata unchanged',async()=>{
 const {supplierChannelAssociations}=await import('../src/admin-v2/supplier-resources.js'),{healthFingerprint}=await import('../src/admin-v2/channel-health.js');
 const state=(await request('/model-operations')).data,provider=state.providers.find(row=>row.id==='provider-moma'),key=provider.apiKeys.find(row=>row.id==='showcase-key-moma-self');
 const association=supplierChannelAssociations(state,provider).find(row=>row.endpoint.apiKeyId===key.id),before=structuredClone(provider.apiKeys),id=crypto.randomUUID();
 assert.equal(key.maskedKey,'mock••••2026');
 const tested=await request('/model-operations/commands',{method:'POST',key:id,body:{operationId:id,expectedRevision:state.revision,action:{type:'modelOperations',operation:'channelHealthTest',data:{providerId:provider.id,endpointId:association.endpointId,associationId:association.id,keyId:key.id,expectedFingerprint:healthFingerprint(provider,association,key),confirmed:true,scenario:'success'}}}});
 assert.equal(tested.status,200,JSON.stringify(tested.data));
 const fresh=(await request('/model-operations')).data,endpoint=fresh.endpoints.find(row=>row.id===association.endpointId),record=endpoint.keyConnectivityTests.at(-1);
 assert.equal(record.result,'通过');assert.equal(record.simulated,true);assert.equal(record.keyId,key.id);
 assert.deepEqual(fresh.providers.find(row=>row.id===provider.id).apiKeys,before);assert.equal(endpoint.status,association.endpoint.status);assert.deepEqual(fresh.modelSupplies,state.modelSupplies);
});

test('split supplier registration commits batch models and channel-owned keys through HTTP, preserves refresh and rejects foreign or stale writes', async () => {
  const { supplierModelRegistration, registeredSupplierModelIds } = await import('../src/admin-v2/supplier-model-registration.js');
  const { connectionKeys } = await import('../src/admin-v2/connection-state.js');
  const { providerApiKeysDraft } = await import('../src/admin-v2/provider-management.js');
  const { providerKeyGroups } = await import('../src/admin-v2/provider-key-groups.js');
  async function command(state, operation, data, session = token) {
    const id = crypto.randomUUID();
    return request('/model-operations/commands', { method: 'POST', session, key: id, body: { operationId: id, expectedRevision: state.revision, action: { type: 'modelOperations', operation, data } } });
  }
  let state = (await request('/model-operations')).data;
  const providerId = 'provider-moma';
  const { modelCatalogue } = await import('../src/admin-v2/model-library.js');
  const existing = registeredSupplierModelIds(state, state.providers.find(row => row.id === providerId));
  const candidates = modelCatalogue(state).filter(row => !existing.includes(row.id));
  const image = candidates.find(row => row.type === 'image');
  const libraryIds = [image.id, ...candidates.filter(row => row.id !== image.id).slice(0, 4).map(row => row.id)];
  const register = { providerId, libraryIds: supplierModelRegistration(state, state.providers.find(row => row.id === providerId), libraryIds).map(row => row.id) };
  const saved = await command(state, 'supplierModelsRegister', register); assert.equal(saved.status, 200, JSON.stringify(saved.data));
  const fresh = (await request('/model-operations')).data;
  const master = modelCatalogue(fresh).find(row => row.id === image.id); assert.equal(master.type, 'image');
  const provider = fresh.providers.find(row => row.id === providerId), model = provider.catalogModels.find(row => row.libraryId === master.id);
  assert.deepEqual(fresh.endpoints, state.endpoints); assert.deepEqual(fresh.models, state.models); assert.deepEqual(fresh.modelTemplates, state.modelTemplates);
  const secret = 'contract-private-key-' + randomBytes(12).toString('hex'), apiKey = (await providerApiKeysDraft([secret])).apiKeys[0];
  const values = { providerId, modelId: model.modelId, name: 'HTTP独立连接', upstreamModelId: 'vendor/image', baseUrl: 'https://contract.example.invalid/v1/images/generations', authMode: 'independent', apiKey, scenarios: [] };
  for (const scenarios of [null, {}, [{ name: '图像生成', listPrice: '', unit: '张', currency: 'CNY' }], [{ name: '图像生成', listPrice: '1', unit: '', currency: 'CNY' }]]) {
    const rejected = await command(fresh, 'supplierChannelRegister', { ...values, scenarios });
    assert.equal(rejected.status, 422, JSON.stringify(rejected.data));
  }
  const unchanged = (await request('/model-operations')).data;
  assert.equal(unchanged.revision, fresh.revision);
  assert.deepEqual(unchanged.endpoints, fresh.endpoints);
  assert.deepEqual(unchanged.providers, fresh.providers);
  const created = await command(fresh, 'supplierChannelRegister', values); assert.equal(created.status, 200, JSON.stringify(created.data));
  state = (await request('/model-operations')).data;
  const endpoint = state.endpoints.find(row => !fresh.endpoints.some(old => old.id === row.id)), current = state.providers.find(row => row.id === providerId);
  assert.equal(connectionKeys(endpoint, current)[0].fingerprint, apiKey.fingerprint); assert.equal(endpoint.apiKeys[0].scope, 'channel');
  assert.deepEqual(current.catalogConnections.find(row=>row.endpointId===endpoint.id).pricing.scenarios,[]);
  assert.deepEqual(current.apiKeys, provider.apiKeys); assert.ok(providerKeyGroups(current).every(group => !group.keyIds.includes(endpoint.apiKeyId)));
  assert.ok(!JSON.stringify(state).includes(secret)); assert.deepEqual(state.modelSalePrices, fresh.modelSalePrices);
  assert.equal((await command(fresh, 'supplierChannelRegister', values)).status, 409);
  assert.equal((await command(state, 'supplierChannelRegister', values, readonlyToken)).status, 403);
  const bad = await command(state, 'supplierChannelRegister', { ...values, modelId: 'not-owned' }); assert.ok(bad.status >= 400);
  assert.deepEqual((await request('/model-operations')).data.endpoints, state.endpoints);
});

test('adding a channel keeps the explicitly selected registered model when historical aliases share its master', async () => {
  const state = (await request('/model-operations')).data, provider = state.providers.find(row => row.id === 'provider-moma');
  assert.ok(provider.catalogModels.some(row => row.modelId === 'GLM-5.3'));
  assert.ok(provider.catalogModels.some(row => row.modelId === 'glm-5.3'));
  const id = crypto.randomUUID(), name = '明确别名连接-' + randomBytes(4).toString('hex');
  const result = await request('/model-operations/commands', { method: 'POST', key: id, body: { operationId: id, expectedRevision: state.revision, action: { type: 'modelOperations', operation: 'supplierChannelRegister', data: { providerId: provider.id, modelId: 'glm-5.3', name, upstreamModelId: 'vendor/explicit', baseUrl: 'https://explicit.example.invalid/v1/chat/completions', authMode: 'group', keyGroupId: 'default', scenarios: [{ name: '输入 Token', listPrice: '0', unit: '百万 Token', currency: 'CNY' }] } } } });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  const fresh = (await request('/model-operations')).data, current = fresh.providers.find(row => row.id === provider.id), endpoint = fresh.endpoints.find(row => row.name === name);
  assert.equal(current.catalogConnections.find(row => row.endpointId === endpoint.id).modelId, 'glm-5.3');
  assert.deepEqual(current.catalogModelIds, provider.catalogModelIds); assert.deepEqual(current.catalogModels, provider.catalogModels);
  assert.deepEqual(fresh.models, state.models); assert.deepEqual(fresh.modelTemplates, state.modelTemplates);
});

test('upstream deletion requires service unbinding and then preserves its connection and supplier registration', async () => {
  async function command(state, operation, data, modelId, session = token) {
    const id = crypto.randomUUID();
    return request('/model-operations/commands', { method: 'POST', session, key: id, body: { operationId: id, expectedRevision: state.revision, action: { type: 'modelOperations', operation, data, ...(modelId ? { modelId } : {}) } } });
  }
  const fresh = async () => (await request('/model-operations')).data;
  let state = await fresh();
  const code = 'delete-http-' + randomBytes(5).toString('hex');
  let result = await command(state, 'provider', { operation: 'create', values: { name: code, code, sourceType: 'thirdParty', catalogModelIds: [] } });
  assert.equal(result.status, 200, JSON.stringify(result.data)); state = await fresh();
  const providerId = state.providers.find(row => row.code === code).id;
  const providerCommand = (state, operation, values, session = token) => command(state, 'provider', { operation, objectId: providerId, values }, undefined, session);
  result = await providerCommand(state, 'supplierChannelCreate', { name: '可删除连接', protocol: 'OpenAI', baseUrl: 'https://delete-http.example.invalid/v1/chat/completions', authMode: 'inherit', models: [{ libraryId: 'template-glm-5.3', upstreamModelId: 'vendor/delete-http', scenarios: [{ name: '输入 Token', listPrice: '0', unit: '百万 Token', currency: 'CNY' }] }] });
  assert.equal(result.status, 200, JSON.stringify(result.data)); state = await fresh();
  const provider = state.providers.find(row => row.id === providerId), mapping = provider.catalogConnections[0], endpointId = mapping.endpointId, values = { modelId: mapping.modelId, associationId: mapping.id, endpointId, confirmed: true };
  result = await command(state, 'associateServiceProvider', { providerId, expectedUpdatedAt: state.models.find(row => row.id === serviceId).updatedAt }, serviceId);
  assert.equal(result.status, 200, JSON.stringify(result.data)); state = await fresh();
  for (const operation of ['serviceProviderListing', 'serviceProviderServing']) {
    result = await command(state, operation, { providerId, enabled: false, expectedUpdatedAt: state.models.find(row => row.id === serviceId).updatedAt }, serviceId);
    assert.equal(result.status, 200, JSON.stringify(result.data)); state = await fresh();
  }
  const before = state;
  result = await providerCommand(state, 'supplierCatalogueChannelDelete', values);
  assert.equal(result.status, 422); assert.match(JSON.stringify(result.data), /下架或停服后仍保留关联/);
  state = await fresh(); assert.deepEqual(state.endpoints, before.endpoints); assert.deepEqual(state.providers, before.providers);
  assert.equal((await providerCommand(state, 'supplierCatalogueChannelDelete', values, readonlyToken)).status, 403);
  result = await command(state, 'removeServiceProvider', { providerId, confirmed: true, expectedUpdatedAt: state.models.find(row => row.id === serviceId).updatedAt }, serviceId);
  assert.equal(result.status, 200, JSON.stringify(result.data)); state = await fresh();
  assert.equal((await providerCommand(before, 'supplierCatalogueChannelDelete', values)).status, 409);
  assert.equal((await providerCommand(state, 'supplierCatalogueChannelDelete', { ...values, confirmed: false })).status, 422);
  result = await providerCommand(state, 'supplierCatalogueChannelDelete', values); assert.equal(result.status, 200, JSON.stringify(result.data));
  state = await fresh(); assert.ok(state.endpoints.some(row => row.id === endpointId));
  const archived = state.providers.find(row => row.id === providerId).catalogConnections.find(row => row.id === mapping.id);
  assert.ok(archived.deletedAt); assert.deepEqual(archived.pricing, mapping.pricing);
  const stored = await local.db.prepare('SELECT deleted_at,record_json FROM channels WHERE id=?').bind(endpointId).first(); assert.equal(stored.deleted_at,null); assert.equal(JSON.parse(stored.record_json).id, endpointId);
  const templates = structuredClone(state.modelTemplates), prices = structuredClone(state.modelSalePrices);
  assert(state.supplyRelations.models.some(row => row.providerId === providerId && row.modelId === mapping.modelId));
  assert(!state.supplyRelations.channels.some(row => row.associationId === mapping.id));
  state = await fresh(); assert.ok(!state.providers.find(row => row.id === providerId).removedCatalogModelIds?.includes(mapping.modelId));
  assert.deepEqual(state.modelTemplates, templates); assert.deepEqual(state.modelSalePrices, prices);
});

test('channel editor HTTP saves costs and candidate address atomically with history, conflicts and readonly protection', async () => {
  const { supplierChannelAssociations } = await import('../src/admin-v2/supplier-resources.js');
  let state = (await request('/model-operations')).data;
  const provider = state.providers.find(row=>row.id==='provider-moma'), mapping = supplierChannelAssociations(state,provider)[0], endpoint=mapping.endpoint;
  const values={providerId:provider.id,endpointId:endpoint.id,associationId:mapping.id,modelId:mapping.modelId,name:'HTTP完整编辑连接',upstreamModelId:mapping.upstreamModelId,baseUrl:'https://edited-http.example.invalid/v1/chat/completions',expectedUpdatedAt:endpoint.updatedAt,expectedProviderUpdatedAt:provider.updatedAt,expectedPriceRevision:mapping.procurementRevision || 0,scenarios:[{name:'输入 Token',listPrice:'0',currency:'CNY',unit:'百万 Token'}]};
  const command=(data, session=token, id=crypto.randomUUID())=>request('/model-operations/commands',{method:'POST',session,key:id,body:{operationId:id,expectedRevision:state.revision,action:{type:'modelOperations',operation:'supplierChannelEdit',data}}});
  const invalid=await command({...values,scenarios:[{...values.scenarios[0],listPrice:''}]});assert.equal(invalid.status,422,JSON.stringify(invalid.data));
  const untouched=(await request('/model-operations')).data;assert.equal(untouched.revision,state.revision);assert.deepEqual(untouched.endpoints,state.endpoints);assert.deepEqual(untouched.providers,state.providers);
  assert.equal((await command(values,readonlyToken)).status,403);
  const id=crypto.randomUUID(),saved=await command(values,token,id);assert.equal(saved.status,200,JSON.stringify(saved.data));
  assert.equal((await command(values,token,id)).status,200);
  assert.equal((await command(values)).status,409);
  const fresh=(await request('/model-operations')).data,updated=fresh.endpoints.find(row=>row.id===endpoint.id),owner=fresh.providers.find(row=>row.id===provider.id),association=owner.catalogConnections.find(row=>row.id===mapping.id);
  assert.equal(updated.name,values.name);assert.equal(updated.baseUrl,endpoint.baseUrl);assert.equal(updated.candidateConfiguration.config.baseUrl,values.baseUrl);
  assert.equal(association.procurementRevision,(mapping.procurementRevision || 0)+1);assert.equal(association.procurementVersions.at(-1).pricing.scenarios[0].listPrice,0);
  assert.deepEqual(owner.apiKeys,provider.apiKeys);assert.deepEqual(fresh.modelSalePrices,state.modelSalePrices);assert.deepEqual(fresh.modelSupplies,state.modelSupplies);
  for(const row of provider.catalogConnections.filter(row=>row.id!==mapping.id))assert.deepEqual(owner.catalogConnections.find(other=>other.id===row.id).pricing,row.pricing);
  state=fresh;
  const stale=await command({...values,baseUrl:updated.baseUrl,expectedUpdatedAt:updated.updatedAt,expectedProviderUpdatedAt:owner.updatedAt,expectedPriceRevision:99});assert.equal(stale.status,422);
  assert.deepEqual((await request('/model-operations')).data.providers,fresh.providers);
});

test('editor HTTP stages shared key selection without switching the active key and rejects unusable groups atomically', async () => {
  const {supplierChannelAssociations}=await import('../src/admin-v2/supplier-resources.js');
  const {connectionKeys}=await import('../src/admin-v2/connection-state.js');
  const state=(await request('/model-operations')).data,provider=state.providers.find(row=>row.id==='provider-moma');
  const mapping=supplierChannelAssociations(state,provider).find(row=>!row.endpoint.candidateConfiguration && row.endpoint.authMode!=='group');
  assert(mapping);
  const endpoint=mapping.endpoint,base={providerId:provider.id,endpointId:endpoint.id,associationId:mapping.id,modelId:mapping.modelId,name:endpoint.name,upstreamModelId:mapping.upstreamModelId,baseUrl:endpoint.baseUrl,expectedUpdatedAt:endpoint.updatedAt,expectedProviderUpdatedAt:provider.updatedAt};
  const command=(data,session=token)=>{const id=crypto.randomUUID();return request('/model-operations/commands',{method:'POST',session,key:id,body:{operationId:id,expectedRevision:state.revision,action:{type:'modelOperations',operation:'supplierChannelEdit',data}}});};
  assert.equal((await command({...base,keyGroupId:'not-owned',name:'不可部分保存'})).status,422);
  assert.equal((await command({...base,keyGroupId:'default'},readonlyToken)).status,403);
  const unchanged=(await request('/model-operations')).data;assert.deepEqual(unchanged.endpoints,state.endpoints);assert.deepEqual(unchanged.providers,state.providers);
  const saved=await command({...base,keyGroupId:'default'});assert.equal(saved.status,200,JSON.stringify(saved.data));
  const fresh=(await request('/model-operations')).data,updated=fresh.endpoints.find(row=>row.id===endpoint.id),owner=fresh.providers.find(row=>row.id===provider.id);
  assert.deepEqual(connectionKeys(updated,owner),connectionKeys(endpoint,provider));
  assert.equal(updated.candidateConfiguration.config.authMode,'group');assert.equal(updated.candidateConfiguration.config.keyGroupId,'default');
  assert.deepEqual(owner.apiKeys,provider.apiKeys);assert.deepEqual(fresh.modelSalePrices,state.modelSalePrices);
  for(const other of state.endpoints.filter(row=>row.id!==endpoint.id))assert.deepEqual(fresh.endpoints.find(row=>row.id===other.id),other);
});

test('unified editor HTTP stages inline independent credentials with address and zero cost, rejecting partial and raw writes', async () => {
  const {supplierChannelAssociations}=await import('../src/admin-v2/supplier-resources.js');
  const {providerApiKeysDraft}=await import('../src/admin-v2/provider-management.js');
  const {connectionKeys}=await import('../src/admin-v2/connection-state.js');
  let state=(await request('/model-operations')).data;
  const provider=state.providers.find(row=>row.id==='provider-moma'), mapping=supplierChannelAssociations(state,provider).find(row=>!row.endpoint.candidateConfiguration), endpoint=mapping.endpoint;
  const secret='local-unified-http-independent-2026', newApiKey=(await providerApiKeysDraft([secret])).apiKeys[0];
  const values={providerId:provider.id,endpointId:endpoint.id,associationId:mapping.id,modelId:mapping.modelId,name:'HTTP统一编辑',upstreamModelId:mapping.upstreamModelId,baseUrl:'https://unified-http.example.invalid/v1',expectedUpdatedAt:endpoint.updatedAt,expectedProviderUpdatedAt:provider.updatedAt,expectedPriceRevision:mapping.procurementRevision || 0,newApiKey,scenarios:[{name:'输入 Token',listPrice:'0',currency:'CNY',unit:'百万 Token'}]};
  const command=(data, session=token, id=crypto.randomUUID())=>request('/model-operations/commands',{method:'POST',session,key:id,body:{operationId:id,expectedRevision:state.revision,action:{type:'modelOperations',operation:'supplierChannelEdit',data}}});
  for(const patch of [{newApiKey:{...newApiKey,rawKey:secret}},{scenarios:[]},{keyGroupId:'default'}])assert.equal((await command({...values,...patch})).status,422);
  assert.equal((await command(values,readonlyToken)).status,403);
  const untouched=(await request('/model-operations')).data;assert.equal(untouched.revision,state.revision);assert.deepEqual(untouched.providers,state.providers);assert.deepEqual(untouched.endpoints,state.endpoints);
  const id=crypto.randomUUID(), result=await command(values,token,id);assert.equal(result.status,200,JSON.stringify(result.data));assert.equal((await command(values,token,id)).status,200);
  const fresh=(await request('/model-operations')).data, updated=fresh.endpoints.find(row=>row.id===endpoint.id), owner=fresh.providers.find(row=>row.id===provider.id);
  assert.deepEqual(connectionKeys(updated,owner),connectionKeys(endpoint,provider));assert.equal(updated.baseUrl,endpoint.baseUrl);
  assert.equal(updated.candidateConfiguration.config.baseUrl,values.baseUrl);assert.equal(updated.candidateConfiguration.config.authMode,'specific');assert.equal(owner.apiKeys.find(row=>row.id===updated.candidateConfiguration.config.apiKeyId).fingerprint,newApiKey.fingerprint);
  assert.equal(owner.catalogConnections.find(row=>row.id===mapping.id).pricing.scenarios[0].listPrice,0);assert.equal(JSON.stringify(fresh).includes(secret),false);assert.deepEqual(fresh.modelSalePrices,state.modelSalePrices);
  for(const row of state.endpoints.filter(row=>row.id!==endpoint.id))assert.deepEqual(fresh.endpoints.find(other=>other.id===row.id),row);
});

test('explicit builtin catalogue upgrade is atomic, idempotent and preserves existing business records over HTTP', async () => {
  const { modelChanges, loadModelWorkspace } = await import('../server/model-repository.js');
  const { BUILTIN_MODEL_CATALOGUE } = await import('../src/mock/builtin-model-catalogue.js');
  const spec = BUILTIN_MODEL_CATALOGUE.models.find(row => row.name === 'Kimi K3.1 Pro');
  const before = await loadModelWorkspace(local.db,{id:'admin-001',role:'平台管理员'});
  const legacy = structuredClone(before);
  legacy.modelTemplates = legacy.modelTemplates.filter(row => row.id !== spec.id);
  legacy.modelData.catalogueIds = legacy.modelData.catalogueIds.filter(id => id !== spec.id);
  // The older schema fixture never contained this catalogue entry.
  await local.db.batch([...modelChanges(local.db,before,legacy),
    local.db.prepare('DELETE FROM model_template_records WHERE id=?').bind(spec.id),
    local.db.prepare('DELETE FROM materials WHERE id=?').bind(spec.id)]);
  const state = (await request('/model-operations')).data, id = crypto.randomUUID();
  const body = {operationId:id,expectedRevision:state.revision,action:{type:'modelOperations',operation:'installModelCatalogue',data:{catalogueIds:[spec.id]}}};
  const saved = await request('/model-operations/commands',{method:'POST',key:id,body});
  assert.equal(saved.status,200,JSON.stringify(saved.data));
  assert.deepEqual((await request('/model-operations/commands',{method:'POST',key:id,body})).data,saved.data);
  const fresh = (await request('/model-operations')).data;
  const installed=fresh.modelTemplates.find(row => row.modelId === spec.modelId);
  assert.equal(installed.name,spec.name);
  assert.ok(fresh.modelData.builtinIds.modelTemplates.includes(installed.id));
  assert.ok(!fresh.modelData.userIds.modelTemplates?.includes(installed.id));
  assert.deepEqual(fresh.modelTemplates.filter(row => row.id !== installed.id),state.modelTemplates);
  for (const key of ['models','providers','endpoints','modelSupplies','modelSalePrices','supplyPrices','serviceRoutes']) assert.deepEqual(fresh[key],state[key]);
  const submit = (data, session = token, expectedRevision = fresh.revision) => { const key = crypto.randomUUID(); return request('/model-operations/commands',{method:'POST',key,session,body:{operationId:key,expectedRevision,action:{type:'modelOperations',operation:'installModelCatalogue',data}}}); };
  assert.equal((await submit({catalogueIds:['foreign']})).status,422);
  assert.equal((await submit({catalogueIds:[spec.id]},readonlyToken)).status,403);
  assert.equal((await submit({catalogueIds:[spec.id]},token,state.revision)).status,409);
  assert.equal((await request('/model-operations')).data.revision,fresh.revision);
});

test('catalogue cleanup HTTP archives directory membership only, persists the exact list and rejects stale registration', async () => {
  const { modelLibrary, modelCatalogue } = await import('../src/admin-v2/model-library.js');
  const { BUILTIN_MODEL_CATALOGUE } = await import('../src/mock/builtin-model-catalogue.js');
  let state=(await request('/model-operations')).data;
  const id=crypto.randomUUID(),body={operationId:id,expectedRevision:state.revision,action:{type:'modelOperations',operation:'cleanModelCatalogue',data:{}}};
  const response=await request('/model-operations/commands',{method:'POST',key:id,body});assert.equal(response.status,200,JSON.stringify(response.data));
  assert.deepEqual((await request('/model-operations/commands',{method:'POST',key:id,body})).data,response.data);
  const fresh=(await request('/model-operations')).data;
  assert.deepEqual(modelCatalogue(fresh).map(row=>row.name),BUILTIN_MODEL_CATALOGUE.models.map(row=>row.name));
  for(const key of ['models','modelTemplates','providers','endpoints','modelSupplies','serviceRoutes','modelSalePrices','supplyPrices','modelOnboardings']) assert.deepEqual(fresh[key],state[key],key);
  const archived=modelLibrary(fresh).find(row=>fresh.modelData.archivedCatalogueIds.includes(row.id));assert.ok(archived);
  const submit=(action,session=token,expectedRevision=fresh.revision)=>{const key=crypto.randomUUID();return request('/model-operations/commands',{method:'POST',key,session,body:{operationId:key,expectedRevision,action}});};
  assert.equal((await submit(body.action,readonlyToken)).status,403);
  assert.equal((await submit(body.action,token,state.revision)).status,409);
  assert.equal((await submit({type:'modelOperations',operation:'supplierModelsRegister',data:{providerId:'provider-moma',libraryIds:[archived.id]}})).status,422);
  assert.equal((await request('/model-operations')).data.revision,fresh.revision);
});

test('supplier model removal over HTTP removes canonical aliases and preserves their live upstream records', async () => {
  const {modelChanges}=await import('../server/model-repository.js');
  let state=(await request('/model-operations')).data;
  const fixture=structuredClone(state),providerId='alignment-contract-provider',libraryId='builtin-pp-ocrv6';
  fixture.providers.push({id:providerId,name:'别名删除合同',code:'alignment-contract',status:'已启用',catalogueScope:'managed',catalogModelIds:['pp-ocrv6','pp-ocr-alias'],catalogModels:[{modelId:'pp-ocrv6',libraryId},{modelId:'pp-ocr-alias',libraryId}],catalogConnections:[{id:'alignment-mapping',modelId:'pp-ocr-alias',endpointId:'alignment-endpoint',enabled:false}],apiKeys:[]});
  fixture.endpoints.push({id:'alignment-endpoint',providerId,name:'别名连接',protocol:'OpenAI',baseUrl:'https://alignment.example.invalid/v1',status:'草稿',apiKeys:[]});
  await local.db.batch(modelChanges(local.db,state,fixture));
  state=(await request('/model-operations')).data;
  async function remove(session=token){const id=crypto.randomUUID();return request('/model-operations/commands',{method:'POST',session,key:id,body:{operationId:id,expectedRevision:state.revision,action:{type:'modelOperations',operation:'provider',data:{operation:'catalogueRemove',objectId:providerId,values:{modelId:'pp-ocrv6',confirmed:true}}}}});}
  assert.equal((await remove(readonlyToken)).status,403);
  const saved=await remove();assert.equal(saved.status,200,JSON.stringify(saved.data));
  const next=(await request('/model-operations')).data,owner=next.providers.find(row=>row.id===providerId);
  assert.deepEqual(owner.removedCatalogModelIds,['pp-ocrv6','pp-ocr-alias']);
  assert(!next.supplyRelations.models.some(row=>row.providerId===providerId));
  assert.deepEqual(next.supplyRelations.channels,state.supplyRelations.channels);
  assert.deepEqual(owner.catalogConnections,state.providers.find(row=>row.id===providerId).catalogConnections);
  assert.deepEqual(owner.catalogModels,state.providers.find(row=>row.id===providerId).catalogModels);
  for(const key of ['models','modelTemplates','endpoints','modelSupplies','modelSalePrices','serviceRoutes'])assert.deepEqual(next[key],state[key]);
});

test('retired model commands cannot change records, offers, orders or audit history', async () => {
  const before = (await request('/model-operations')).data;
  const offers = () => local.db.prepare('SELECT * FROM offers ORDER BY record_id').all().then(result => result.results);
  const orders = () => local.db.prepare('SELECT * FROM market_orders ORDER BY id').all().then(result => result.results);
  const originalOffers = await offers(), originalOrders = await orders();
  const endpoint = before.endpoints.find(row => !row.deletedAt);
  const provider = before.providers.find(row => row.id === 'provider-moma');
  const key = provider.apiKeys.find(row => row.fingerprint && !row.revokedAt);
  const operations = [
    ['credentialEmergencyRevoke', { providerId: provider.id, keyId: key.id, expectedFingerprint: key.fingerprint, confirmed: true }],
    ...['serviceMode', 'createServiceModel', 'createServiceModels', 'guidedServiceConfigure', 'guidedProfileSave']
      .map(operation => [operation, {}, /请在「模型服务」/]),
    ['importModelResources', { file: { schema: 'moma.model-operations/v2', operation: 'update',
      scope: 'prices', target: { level: 'module' }, revision: before.revision, rows: [], references: {} } }],
    ['archiveAcceptanceFixture', { providerId: endpoint.providerId, confirmed: true }],
    ['channelDirectoryArchive', { mode: 'selected', includeAutomatic: false, confirmed: true,
      targets: [{ providerId: endpoint.providerId, endpointId: endpoint.id, signature: '' }] }],
  ];
  for (const [operation, data, message = /未知模型运营操作/] of operations) {
    const operationId = crypto.randomUUID();
    const result = await request('/model-operations/commands', { method: 'POST', key: operationId, body: {
      operationId, expectedRevision: before.revision, action: { type: 'modelOperations', operation, data },
    } });
    assert.equal(result.status, 422, operation);
    assert.match(result.data.error.message, message, operation);
    assert.equal(await local.db.prepare('SELECT id FROM operations WHERE id=?').bind(operationId).first(), null);
    assert.equal(await local.db.prepare('SELECT id FROM audit_events WHERE operation_id=?').bind(operationId).first(), null);
  }
  assert.deepEqual((await request('/model-operations')).data, before);
  assert.deepEqual(await offers(), originalOffers);
  assert.deepEqual(await orders(), originalOrders);
  assert.deepEqual((await local.db.prepare('PRAGMA foreign_key_check').all()).results, []);
});

test('model market reordering persists across bootstrap without changing service records', async () => {
  const { orderedMarketModels } = await import('../src/admin-v2/model-market-order.js');
  const before = (await request('/model-operations')).data;
  const initial = orderedMarketModels(before).map(row => row.id);
  assert(initial.length > 1);
  const modelId = initial.at(-1);
  const submit = async (revision, data, session = token) => {
    const id = crypto.randomUUID();
    return request('/model-operations/commands', { method: 'POST', key: id, session, body: {
      operationId: id, expectedRevision: revision,
      action: { type: 'modelOperations', operation: 'marketReorder', modelId, data },
    } });
  };
  const move = { position: 1, expectedRevision: before.revision };
  assert.equal((await submit(before.revision, move, readonlyToken)).status, 403);
  assert.equal((await submit(before.revision, { ...move, position: initial.length + 1 })).status, 422);
  const saved = await submit(before.revision, move);
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  const after = (await request('/model-operations')).data;
  assert.deepEqual(orderedMarketModels(after).map(row => row.id), [modelId, ...initial.slice(0, -1)]);
  assert.deepEqual(after.models, before.models);
  assert.deepEqual(after.audits[0].changes, [{ object: before.models.find(row => row.id === modelId).name, field: '序号', before: initial.length, after: 1 }]);
  assert.equal((await submit(before.revision, move)).status, 409);
  assert.equal((await submit(after.revision, move)).status, 422);
});

test('under model approval, connectivity drafts and tests run directly while a verified configuration awaits approval', async t => {
  const { supplierChannelAssociations } = await import('../src/admin-v2/supplier-resources.js');
  const { providerApiKeysDraft } = await import('../src/admin-v2/provider-management.js');
  const providerId = 'provider-moma';
  const name = 'HTTP连通性验证连接';
  const savedName = 'HTTP已验证连接';
  const initialAddress = 'https://initial-connectivity.example.invalid/v1';
  const newAddress = 'https://verified-connectivity.example.invalid/v1';
  const read = async () => (await request('/model-operations')).data;
  let state = await read();
  const command = (operation, data, session = token, approvalReason) => {
    const id = crypto.randomUUID();
    return request('/model-operations/commands', { method: 'POST', key: id, session, body: {
      operationId: id, expectedRevision: state.revision, action: { type: 'modelOperations', operation, data }, approvalReason,
    } });
  };
  const apiKey = (await providerApiKeysDraft(['test-only-connectivity-key'])).apiKeys[0];
  const created = await command('supplierChannelRegister', {
    providerId, modelId: 'glm-5.3', name, protocol: 'OpenAI', baseUrl: initialAddress, upstreamModelId: 'vendor/contract-connectivity',
    authMode: 'independent', apiKey, scenarios: [],
  });
  assert.equal(created.status, 200, JSON.stringify(created.data));
  const reviewerId = 'approval-channel-reviewer';
  await local.db.prepare('INSERT INTO admin_accounts(id,name,role,login_name,access_hash) VALUES(?,?,?,?,?)')
    .bind(reviewerId,'模型接入审批人','运营人员',reviewerId,sha(opsCode)).run();
  const reviewer = await login(reviewerId, opsCode);
  const approval = (body, session = token) => request('/approvals',{method:'POST',body,session});
  const setRule = enabled => approval({action:'saveRule',ruleId:'model-operations',enabled,
    approverIds:enabled ? [reviewerId] : []});
  assert.equal((await setRule(true)).status,200);
  t.after(async () => assert.equal((await setRule(false)).status,200));
  state = await read();
  const owner = () => state.providers.find(row => row.id === providerId);
  const channel = () => state.endpoints.find(row => row.id === endpointId);
  const endpointId = state.endpoints.find(row => row.providerId === providerId && row.name === name).id;
  const mapping = supplierChannelAssociations(state, owner(), endpointId)[0];
  const base = { providerId, endpointId, modelId: mapping.modelId, associationId: mapping.id };
  const timestamps = () => ({ expectedUpdatedAt: channel().updatedAt, expectedProviderUpdatedAt: owner().updatedAt });
  const draft = {
    ...base, ...timestamps(), prepareConnection: true, baseUrl: newAddress, name: savedName, upstreamModelId: 'vendor/unsaved',
  };
  assert.equal((await command('supplierChannelEdit', { ...draft, upstreamModelId: 'invalid identifier' })).status, 422);
  const prepare = await command('supplierChannelEdit', draft);
  assert.equal(prepare.status, 200, JSON.stringify(prepare.data));
  state = await read();
  const context = { providerId, endpointId, candidateId: channel().candidateConfiguration.id, expectedRevision: channel().configurationRevision || 0 };
  const save = (patch = {}, session, approvalReason) => command('supplierChannelEdit', {
    ...base, ...context, ...timestamps(), confirmed: true, name: savedName, upstreamModelId: mapping.upstreamModelId, ...patch,
  }, session, approvalReason);
  const assertCurrent = () => {
    assert.equal(channel().baseUrl, initialAddress);
    assert.equal(channel().name, name);
    assert.equal(channel().candidateConfiguration.config.baseUrl, newAddress);
    assert.equal(supplierChannelAssociations(state, owner(), endpointId)[0].upstreamModelId, mapping.upstreamModelId);
  };
  assertCurrent();
  assert.equal((await save()).status, 422);
  const fail = await command('channelCandidateTest', { ...context, scenarios: { [mapping.id]: 'timeout' } });
  assert.equal(fail.status, 200, JSON.stringify(fail.data));
  state = await read();
  assert.equal(channel().candidateConfiguration.tests.at(-1).result, '失败');
  assert.equal((await save()).status, 422);
  assertCurrent();

  const pass = await command('channelCandidateTest', context);
  assert.equal(pass.status, 200, JSON.stringify(pass.data));
  state = await read();
  assert.equal(channel().candidateConfiguration.tests.at(-1).result, '通过');
  assertCurrent();
  assert.equal((await save({}, readonlyToken)).status, 403);
  assert.equal((await save({ expectedProviderUpdatedAt: 'stale' })).status, 422);
  assert.equal((await save({ baseUrl: 'https://untested.example.invalid/v1' })).status, 422);
  assert.equal((await save({ upstreamModelId: 'invalid identifier' })).status, 422);
  state = await read();
  assertCurrent();
  const required = await save();
  assert.equal(required.status, 428, JSON.stringify(required.data));
  assert.equal(required.data.error.code,'APPROVAL_REQUIRED');
  const queued = await save({}, token, '更新已测试的连接地址');
  assert.equal(queued.status, 202, JSON.stringify(queued.data));
  assert.equal(queued.data.approval.ruleId,'model-operations');
  state = await read();
  assertCurrent();
  const {id} = queued.data.approval;
  const reviewed = await approval({action:'approve',id},reviewer);
  assert.equal(reviewed.status,200,JSON.stringify(reviewed.data));
  state = await read();
  assertCurrent();
  const saved = await approval({action:'apply',id});
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  assert.equal(saved.data.approval.executionStatus,'applied');
  state = await read();
  assert.equal(channel().baseUrl, newAddress);
  assert.equal(channel().name, savedName);
  assert.equal(channel().configurationRevision, context.expectedRevision + 1);
  assert.equal(channel().candidateConfiguration, null);
  assert.equal(channel().connectionTest.result, '通过');
  assert.deepEqual(supplierChannelAssociations(state, owner(), endpointId)[0].pricing, mapping.pricing);
});

test('deleting a template invalidates in-flight card updates and a pending approval even if the name is reused', async t => {
  const { marketCardIndex, marketCardExampleIds } = await import('../src/market-cards.mjs');
  const { orderedMarketModels } = await import('../src/admin-v2/model-market-order.js');
  const { modelCommand } = await import('../server/model-commands.js');
  const reviewerId = 'example-reviewer';
  await local.db.prepare('INSERT INTO admin_accounts(id,name,role,login_name,access_hash) VALUES(?,?,?,?,?)')
    .bind(reviewerId, '调用示例审批人', '运营人员', reviewerId, sha(opsCode)).run();
  const reviewer = await login(reviewerId, opsCode);
  const approval = (body, session = token) => request('/approvals', { method: 'POST', body, session });
  const rule = enabled => approval({ action: 'saveRule', ruleId: 'model-operations', enabled, approverIds: enabled ? [reviewerId] : [] });
  assert.equal((await rule(true)).status, 200);
  t.after(async () => assert.equal((await rule(false)).status, 200));
  const read = async () => (await request('/model-operations')).data;
  const state = await read();
  const { cardId } = marketCardIndex(state, orderedMarketModels(state)).find(row => row.legacy);
  const write = body => request('/call-example-templates', { method: 'POST', body });
  const create = async () => {
    const result = await write({ action: 'create', protocol: 'OpenAI Chat', mode: '审批示例' });
    assert.equal(result.status, 201);
    const templateId = result.data.template.id;
    assert.equal((await write({ templateId, language: 'cURL', code: '# {{BASE_URL}} {{MODEL_ID}} MOMA_API_KEY YOUR_API_KEY',
      expectedRevision: 0 })).status, 200);
    return templateId;
  };
  const templateId = await create();
  const action = { type: 'modelOperations', operation: 'marketCardLinkExample',
    data: { card_id: cardId, templateIds: ['openai-chat', templateId], templateLanguages: { 'openai-chat': ['Python'] }, expectedRevision: state.revision } };
  const key = crypto.randomUUID();
  const queued = await request('/model-operations/commands', { method: 'POST', key, body: {
    operationId: key, expectedRevision: state.revision, action, approvalReason: '关联新场景',
  } });
  assert.equal(queued.status, 202, JSON.stringify(queued.data));
  assert.deepEqual(queued.data.approval.after['API 调用示例'][0].语言, ['Python']);
  const { id } = queued.data.approval;
  const actor = await local.db.prepare(`SELECT a.id, a.role, s.id AS session_id FROM admin_accounts a JOIN admin_sessions s
    ON s.actor_id=a.id WHERE a.id=? AND s.revoked_at IS NULL AND s.expires_at>?`).bind(state.adminSession.accountId, Date.now()).first();
  const raceId = crypto.randomUUID();
  await assert.rejects(modelCommand(local.db, actor, { operationId: raceId, expectedRevision: state.revision, action }, raceId, null, {
    beforeCommit: async () => {
      assert.equal((await write({ templateId, language: 'cURL', code: '', expectedRevision: 1 })).status, 200);
    },
  }), { code: 'REVISION_CONFLICT' });
  assert.equal((await write({ templateId, language: 'cURL', code: '# {{BASE_URL}} {{MODEL_ID}} MOMA_API_KEY YOUR_API_KEY',
    expectedRevision: 2 })).status, 200);
  const current = (await request('/call-example-templates')).data.templates.find(row => row.id === templateId);
  assert.equal(current.referenceCount, 0);
  const operationId = crypto.randomUUID();
  await assert.rejects(modelCommand(local.db, actor, { operationId, expectedRevision: state.revision, action }, operationId, null, {
    beforeCommit: async () => {
      const result = await write({ action: 'delete', templateId, confirmed: true,
        expectedRevisions: Object.fromEntries(current.snippets.map(({ language, revision }) => [language, revision])) });
      assert.equal(result.status, 200);
    },
  }), { code: 'REVISION_CONFLICT' });
  assert.notEqual(await create(), templateId);
  assert.equal((await approval({ action: 'approve', id }, reviewer)).status, 200);
  const applied = await approval({ action: 'apply', id });
  assert.equal(applied.data.approval.executionStatus, 'failed');
  const after = await read();
  assert.equal(after.revision, state.revision);
  assert.deepEqual(marketCardExampleIds(after.modelData, cardId), marketCardExampleIds(state.modelData, cardId));
});

test('linking ordered examples preserves the presentation and service settings of a derived market card', async () => {
  const state = (await request('/model-operations')).data;
  const { marketCardIndex } = await import('../src/market-cards.mjs');
  const { orderedMarketModels } = await import('../src/admin-v2/model-market-order.js');
  const row = marketCardIndex(state, orderedMarketModels(state)).find(item => item.legacy);
  assert.ok(row);
  const templateIds = ['openai-chat-stream', 'openai-chat'];
  const operationId = crypto.randomUUID();
  const result = await request('/model-operations/commands', { method: 'POST', key: operationId, body: {
    operationId, expectedRevision: state.revision, action: { type: 'modelOperations', operation: 'marketCardLinkExample',
      data: { card_id: row.cardId, templateIds, expectedRevision: state.revision } },
  } });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  const after = (await request('/model-operations')).data;
  assert.deepEqual(after.modelData.marketCards, state.modelData.marketCards);
  assert.equal(after.modelData.marketCallExampleTemplateIds[row.cardId], templateIds[0]);
  const linked = marketCardIndex(after, orderedMarketModels(after)).find(item => item.cardId === row.cardId);
  const { callExampleTemplateIds, ...linkedRow } = linked;
  assert.deepEqual(callExampleTemplateIds, templateIds);
  assert.deepEqual(linkedRow, row);
  assert.deepEqual(after.audits[0].changes, [{ object: row.name, field: 'API 调用示例', before: [], after: templateIds }]);
});

test('market card icons, call examples and service associations persist independently', async () => {
  const logo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aBTsAAAAASUVORK5CYII=';
  const content = {
    name: '关联验收卡片', description: '独立模型卡片验收', description_en: 'Service associations',
    type: 'text', author: '手填作者', context_length: 32768, family: '验收系列', input_modalities: ['文本'],
    output_modalities: ['文本'], precision: 'BF16', tags: ['验收'], release_date: '2026-11-21',
  };
  let state = (await request('/model-operations')).data;
  const { modelCatalogue } = await import('../src/admin-v2/model-library.js');
  const material = modelCatalogue(state).find(row =>
    !state.models.some(model => model.id === row.id || model.templateId === row.id));
  assert.ok(material);
  const { marketCardLinkableServices, marketCardServices } = await import('../src/market-cards.mjs');
  const legacyOffer = marketCardServices(state).find(row => row.sourceId);
  const unrelatedOffer = marketCardServices(state).find(row => row.sourceId && row.id !== legacyOffer?.id);
  assert.ok(legacyOffer);
  assert.ok(unrelatedOffer);
  const historicalAlias = resourceId('model-service');
  await local.db.prepare('INSERT INTO new_model_services (id,call_id,revision,record_json,created_at,imported) VALUES (?,?,1,?,?,0)')
    .bind(historicalAlias, legacyOffer.callId, JSON.stringify({
      id: historicalAlias, name: legacyOffer.serviceName, callId: legacyOffer.callId, type: 'text',
      listed: legacyOffer.started, channels: [], controlledOfferId: legacyOffer.id,
    }), Date.now()).run();
  const serviceCommand = (action, id, revision, row) => {
    const operationId = resourceId('operation');
    return request('/model-services-new', { method: 'POST', key: operationId,
      body: { action, id, revision, row, operationId } });
  };
  const addService = async callId => {
    const id = resourceId('model-service');
    const result = await serviceCommand('save', id, 0, {
      id, name: callId, callId, type: 'text', protocols: ['openai'], listed: false, channels: [],
    });
    assert.equal(result.status, 200, JSON.stringify(result.data));
    return id;
  };
  const first = await addService('market-link-qa-1');
  const second = await addService('market-link-qa-2');
  const refresh = async () => { state = (await request('/model-operations')).data; };
  await refresh();
  const candidate = state.marketModelServices.find(service => service.id === first);
  assert.deepEqual(candidate, { id: first, name: 'market-link-qa-1', callId: 'market-link-qa-1',
    type: 'text', listed: 0, channelIds: [], saleStage: 'unlisted', controlledOfferId: null });
  const picker = marketCardLinkableServices(marketCardServices(state), []);
  assert.deepEqual(new Set(picker.map(row => row.id)), new Set([first, second, legacyOffer.id]));
  assert.deepEqual(picker.filter(row => row.callId === legacyOffer.callId).map(row => row.id), [legacyOffer.id]);
  const submit = (operation, data, session = token) => {
    const operationId = crypto.randomUUID();
    return request('/model-operations/commands', { method: 'POST', key: operationId, session, body: {
      operationId, expectedRevision: state.revision, action: {
        type: 'modelOperations', operation, data: { expectedRevision: state.revision, ...data },
      },
    } });
  };
  assert.equal((await submit('marketCardCreate', content, readonlyToken)).status, 403);
  assert.equal((await submit('marketCardCreate', { ...content, expectedRevision: state.revision - 1 })).status, 422);
  assert.equal((await submit('marketCardCreate', { ...content, logo: 'data:image/svg+xml;base64,PHN2Zy8+' })).status, 422);
  const result = await submit('marketCardCreate', { ...content, logo });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  await refresh();
  const cardId = state.audits[0].objectId;
  const link = serviceIds => submit('marketCardLink', { card_id: cardId, serviceIds });
  assert.equal((await link([first, resourceId('model-service')])).status, 422);
  assert.equal((await link([unrelatedOffer.id])).status, 422);
  assert.equal((await link([first, first])).status, 422);
  assert.equal((await link([historicalAlias])).status, 422);
  assert.equal((await link([legacyOffer.id])).status, 200);
  await refresh();
  assert.deepEqual(state.modelData.marketCards[cardId].linked, [legacyOffer.id]);
  const storedMeta = JSON.parse(await local.db.prepare('SELECT meta_json FROM model_workspace WHERE id=1').first('meta_json'));
  storedMeta.modelData.marketCards[cardId].linked = [historicalAlias];
  await local.db.prepare('UPDATE model_workspace SET meta_json=? WHERE id=1').bind(JSON.stringify(storedMeta)).run();
  await refresh();
  assert.equal(marketCardServices(state).find(row => row.id === historicalAlias)?.controlledOfferId, legacyOffer.id);
  assert.equal((await link([historicalAlias, legacyOffer.id])).status, 422);
  assert.equal((await link([historicalAlias, first])).status, 200);
  await refresh();
  const linked = await link([first, second]);
  assert.equal(linked.status, 200, JSON.stringify(linked.data));
  await refresh();
  const card = () => state.modelData.marketCards[cardId];
  assert.equal(card().model_id, undefined);
  assert.deepEqual(card().linked, [first, second]);
  assert.equal(card().status, 'draft');
  assert.equal(card().content.profile.logo, logo);
  assert.equal(card().content.profile.author, content.author);
  const beforeExample = card();
  const { marketCardExampleIds } = await import('../src/market-cards.mjs');
  const examples = () => marketCardExampleIds(state.modelData, cardId);
  const linkExample = (templateIds, session) => submit('marketCardLinkExample', { card_id: cardId, templateIds }, session);
  const builtIns = ['openai-chat-stream', 'openai-chat'];
  assert.equal((await linkExample(builtIns, readonlyToken)).status, 403);
  for (const invalid of [undefined, null, 'openai-chat', ['openai-chat', 'unknown-template'], ['openai-chat', 'openai-chat'], [null]]) {
    assert.equal((await linkExample(invalid)).status, 422);
  }
  assert.equal((await submit('marketCardLinkExample', { card_id: cardId, templateId: 'openai-chat' })).status, 422);
  assert.equal((await submit('marketCardLinkExample', { card_id: cardId, templateIds: builtIns,
    expectedRevision: state.revision - 1 })).status, 422);
  await refresh();
  assert.deepEqual(card(), beforeExample);
  assert.deepEqual(examples(), []);
  assert.equal((await linkExample(builtIns)).status, 200);
  await refresh();
  assert.deepEqual(card(), beforeExample);
  assert.deepEqual(examples(), builtIns);
  assert.equal(state.audits[0].objectId, cardId);
  assert.deepEqual(state.audits[0].changes, [{ object: content.name, field: 'API 调用示例', before: [], after: builtIns }]);
  const reordered = [...builtIns].reverse();
  assert.equal((await linkExample(reordered)).status, 200);
  await refresh();
  assert.deepEqual(examples(), reordered);
  assert.deepEqual(state.audits[0].changes, [{ object: content.name, field: 'API 调用示例', before: builtIns, after: reordered }]);
  const createdExample = await request('/call-example-templates', { method: 'POST', body: {
    action: 'create', protocol: 'Test Market Card', mode: 'Custom example',
  } });
  assert.equal(createdExample.status, 201);
  const customExampleId = createdExample.data.template.id;
  const selected = [customExampleId, 'openai-chat-stream'];
  const chooseLanguages = (templateIds, templateLanguages) => submit('marketCardLinkExample', { card_id: cardId, templateIds, templateLanguages });
  const beforeRejected = state.revision;
  assert.equal((await linkExample(selected)).status, 422);
  await refresh();
  assert.equal(state.revision, beforeRejected);
  assert.deepEqual(examples(), reordered);
  const filled = await request('/call-example-templates', { method: 'POST', body: {
    templateId: customExampleId, language: 'Python', code: '# {{BASE_URL}} {{MODEL_ID}} MOMA_API_KEY YOUR_API_KEY', expectedRevision: 0,
  } });
  assert.equal(filled.status, 200);
  for (const invalid of [null, [], 'Python', { missing: ['Python'] }, { [customExampleId]: [] },
    { [customExampleId]: ['cURL'] }, { [customExampleId]: ['Python','Python'] }, { [customExampleId]: ['unknown'] }]) {
    assert.equal((await chooseLanguages(selected, invalid)).status, 422);
  }
  assert.equal((await chooseLanguages(selected, { [customExampleId]: ['Python'] })).status, 200);
  await refresh();
  assert.deepEqual(card(), beforeExample);
  assert.deepEqual(examples(), selected);
  assert.equal(state.modelData.marketCallExampleLanguages?.[cardId], undefined);
  const partial = { 'openai-chat-stream': ['cURL'] };
  assert.equal((await chooseLanguages(selected, partial)).status, 200);
  await refresh();
  const { marketCardIndex } = await import('../src/market-cards.mjs');
  const { orderedMarketModels } = await import('../src/admin-v2/model-market-order.js');
  assert.deepEqual(marketCardIndex(state, orderedMarketModels(state)).find(row => row.cardId === cardId).callExampleLanguages, partial);
  assert.deepEqual(state.audits[0].changes, [{ object: content.name, field: '示例语言', before: {}, after: partial }]);
  const activeTemplate = (await request('/call-example-templates')).data.templates.find(row => row.id === customExampleId);
  assert.equal(activeTemplate.referenceCount, 1);
  const blockedDelete = await request('/call-example-templates', { method: 'POST', body: {
    action: 'delete', templateId: customExampleId, confirmed: true,
    expectedRevisions: Object.fromEntries(activeTemplate.snippets.map(({ language, revision }) => [language, revision])),
  } });
  assert.equal(blockedDelete.status, 409);
  assert.equal(blockedDelete.data.error.code, 'TEMPLATE_IN_USE');
  const edit = { ...content, card_id: cardId, source_model_id: material.id, context_length: 1572864,
    author: '导入后修改的作者', description_en: 'Updated after importing reference data' };
  assert.equal((await submit('marketCardEdit', { ...edit, source_model_id: 'missing-material' })).status, 422);
  assert.equal((await submit('marketCardEdit', edit)).status, 200);
  await refresh();
  assert.equal(card().model_id, undefined);
  assert.equal(card().content.canonical_slug, undefined);
  assert.equal(card().content.profile.author, edit.author);
  assert.deepEqual(card().linked,[first,second]);
  assert.equal(card().content.description_en, edit.description_en);
  assert.equal(card().content.capabilities.context, 1572864);
  assert.equal(card().content.profile.logo, logo);
  assert.deepEqual(examples(), selected);
  const { source_model_id: _sourceModelId, ...editWithoutImport } = edit;
  assert.equal((await submit('marketCardEdit', { ...editWithoutImport, logo: '', author: '', type: 'other' })).status, 200);
  await refresh();
  assert.equal(card().content.profile.logo, undefined);
  assert.equal(card().content.canonical_slug, undefined);
  assert.equal(card().content.profile.author, '');
  assert.equal(card().content.type, 'other');
  assert.deepEqual(card().linked, [first, second]);
  assert.equal((await submit('marketCardSetStatus', { card_id: cardId, listing_stage: 'formal', serviceIds: [first] })).status, 422);
  const inspect = async id => (await request('/model-services-new?inspect=' + id)).data;
  assert.equal((await inspect(first)).marketLinked, true);
  assert.equal((await serviceCommand('delete', first, 1)).status, 400);
  assert.equal((await link([second])).status, 200);
  await refresh();
  assert.deepEqual(card().linked, [second]);
  assert.deepEqual(examples(), selected);
  assert.equal((await inspect(first)).marketLinked, false);
  assert.equal((await inspect(second)).marketLinked, true);
  const beforeClear = card();
  assert.equal((await linkExample([])).status, 200);
  await refresh();
  assert.deepEqual(card(), beforeClear);
  assert.deepEqual(examples(), []);
  assert.equal(state.modelData.marketAdditionalCallExampleTemplateIds[cardId], undefined);
  assert.equal(state.modelData.marketCallExampleLanguages[cardId], undefined);
  assert.deepEqual(state.audits[0].changes, [
    { object: content.name, field: 'API 调用示例', before: selected, after: [] },
    { object: content.name, field: '示例语言', before: partial, after: {} },
  ]);

  const deletion = { card_id: cardId, confirmed: true };
  assert.equal((await submit('marketCardDelete', deletion, readonlyToken)).status, 403);
  assert.equal((await submit('marketCardDelete', { ...deletion, expectedRevision: state.revision - 1 })).status, 422);
  assert.equal((await submit('marketCardDelete', { card_id: cardId })).status, 422);
  assert.equal((await submit('marketCardSetStatus', { card_id: cardId, listing_stage: 'preview' })).status, 200);
  await refresh();
  assert.equal((await submit('marketCardDelete', deletion)).status, 422);
  assert.equal((await submit('marketCardSetStatus', { card_id: cardId, listing_stage: 'withdrawn' })).status, 200);
  await refresh();
  assert.equal((await chooseLanguages(builtIns, partial)).status, 200);
  await refresh();
  const deleted = await submit('marketCardDelete', deletion);
  assert.equal(deleted.status, 200, JSON.stringify(deleted.data));
  await refresh();
  assert.equal(card(), undefined);
  assert.deepEqual(examples(), []);
  assert.equal(state.modelData.marketAdditionalCallExampleTemplateIds[cardId], undefined);
  assert.equal(state.modelData.marketCallExampleLanguages[cardId], undefined);
  assert.equal(state.audits[0].objectId, cardId);
  assert.equal(state.audits[0].action, '删除模型卡片');
  assert.equal((await inspect(second)).marketLinked, false);
  assert.ok(state.marketModelServices.some(service => service.id === second));
  assert.equal((await submit('marketCardDelete', deletion)).status, 422);

  assert.equal((await submit('marketCardCreate', content)).status, 200);
  await refresh();
  const replacement = state.audits[0].objectId;
  assert.notEqual(replacement, cardId);
  assert.equal(state.modelData.marketCards[replacement].model_id, undefined);
  assert.equal((await submit('marketCardDelete', { card_id: replacement, confirmed: true })).status, 200);
  await refresh();
  assert.equal(state.modelData.marketCards[replacement], undefined);

  assert.equal((await submit('marketCardCreate', content)).status, 200);
  await refresh();
  const newCardId = state.audits[0].objectId;
  assert.equal((await submit('marketCardLink', { card_id: newCardId, serviceIds: [second] })).status, 200);
  await refresh();
  assert.deepEqual(state.modelData.marketCards[newCardId].linked, [second]);
  assert.equal((await inspect(second)).marketLinked, true);
  const { registeredServiceUpstreams } = await import('../src/admin-v2/service-model-mappings.js');
  const { channelFingerprint } = await import('../src/admin-v2/provider-channels.js');
  const source = registeredServiceUpstreams(state).find(row => !row.reason);
  assert.ok(source);
  const service = (await request('/model-services-new')).data.rows.find(row => row.id === second);
  const started = await serviceCommand('save', second, service.revision, { ...service, listed: true, channels: [{
    id: resourceId('service-channel'), channelId: source.id, fingerprint: channelFingerprint(source),
    enabled: true, priority: 0, weight: 100,
  }] });
  assert.equal(started.status, 200, JSON.stringify(started.data));
  await refresh();
  assert.deepEqual(state.marketModelServices.find(row => row.id === second)?.channelIds, [source.id]);
  const display = await submit('marketCardSetStatus', { card_id: newCardId, listing_stage: 'formal', serviceIds: [second] });
  assert.equal(display.status, 200, JSON.stringify(display.data));
  assert.equal((await inspect(second)).marketListed, true);
  const stop = await serviceCommand('save', second, started.data.row.revision, { ...started.data.row, listed: false });
  assert.equal(stop.status, 400);
  assert.match(stop.data.error.message, /取消展示/);
});

test('the simulation API rejects credential revocation without changing the mock or business state', async () => {
  const creationId = crypto.randomUUID();
  const created = await request('/simulation/credentials', { method: 'POST', key: creationId, body: {
    operationId: creationId, providerId: 'provider-moma', name: '模拟撤销拒绝验证',
  } });
  assert.equal(created.status, 200);
  const readCredentials = async () => (await request('/simulation/credentials')).data.result.credentials;
  const before = await readCredentials();
  const commitSequence = () => local.db.prepare('SELECT commit_seq FROM db_state WHERE id=1').first('commit_seq');
  const sequenceBefore = await commitSequence();
  const operationId = crypto.randomUUID();
  const { id, version } = created.data.result;
  const result = await request(`/simulation/credentials/${id}/revoke`, { method: 'POST', key: operationId, body: {
    operationId, expectedRevision: version,
  } });
  assert.equal(result.status, 422);
  assert.equal(result.data.error.code, 'not_found');
  assert.deepEqual(await readCredentials(), before);
  assert.equal(await commitSequence(), sequenceBefore);
  assert.equal(await local.db.prepare('SELECT id FROM operations WHERE id=?').bind(operationId).first(), null);
  assert.equal(await local.db.prepare('SELECT id FROM audit_events WHERE operation_id=?').bind(operationId).first(), null);
});

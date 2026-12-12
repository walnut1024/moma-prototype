import { withAdminSession } from './admin-session-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAdminState, commitAdminState, serializeAdminState } from '../src/admin-v2/store.js';
import { channelDrafts, channelDraftIssue, directoryDiscoveryFailureReason, directoryDiscoverySignature } from '../src/admin-v2/channel-onboarding.js';
import { libraryRemovalIssue, libraryRecord, modelMaterial } from '../src/admin-v2/model-library.js';
import { providerApiKeysDraft } from '../src/admin-v2/provider-management.js';
import { channelModelCandidates } from '../src/admin-v2/channel-model-candidates.js';
import { channelHttpProbeAddresses } from '../src/admin-v2/channel-connection-directory.js';
import { channelTestModels, channelTestRequest } from '../src/admin-v2/channel-test-jobs.js';
import { basicChannelUsageButton, channelTestUsageAuthorized } from '../src/admin-v2/channel-test-authorization.js';
import { CAPACITY_METRICS, channelCapacityDraft, parseChannelCapacityDraft } from '../src/admin-v2/channel-capacity.js';

const state = () => withAdminSession(parseAdminState(null));
const value = { providerId: 'provider-moma', name: '持久草稿', interfaceType: 'openai', baseUrl: 'https://example.com/v1', keyGroupId: 'default' };
const rows = [{ id: 'r1', libraryId: 'model-2', upstreamModelId: 'vendor/model-1', scenarios: [] }];
const run = (s, operation, data) => commitAdminState(s, { type: 'modelOperations', operation, data });

test('restoring a draft allows discard or one atomic creation after revision checks', () => {
  const s = state(), next = run(s, 'channelDraftSave', { value, rows, step: 1 }), draft = channelDrafts(next)[0];
  assert.equal(draft.value.name, value.name); assert.equal(draft.draftRevision, 1); assert.deepEqual(next.endpoints, s.endpoints);
  const restored = parseAdminState(serializeAdminState(next)); assert.deepEqual(channelDrafts(restored)[0], draft);
  assert.equal(channelDraftIssue(restored, draft), '');
  assert.throws(() => run(restored, 'channelDraftSave', { id: draft.id, expectedRevision: 0, value, rows }), /已变化/);
  const current = { id: draft.id, expectedRevision: draft.draftRevision };
  const discarded = run(restored, 'channelDraftDiscard', current);
  assert.equal(channelDrafts(discarded).length, 0);
  assert.deepEqual(discarded.endpoints, restored.endpoints);

  const saved = run(restored, 'channelDraftCommit', {
    ...current, values: { ...value, protocol: 'OpenAI', addressMode: 'base', models: rows },
  });
  assert.equal(saved.revision, restored.revision + 1);
  assert.equal(channelDrafts(saved).length, 0);
  assert.ok(saved.endpoints.some(row => row.name === value.name));
  assert.throws(() => run(saved, 'channelDraftCommit', current), /已变化/);
});

test('invalid draft fields are rejected before credentials reach storage or audit', () => {
  const current = state(), before = serializeAdminState(current);
  for (const [label, patch] of [
    ['credential field', { secret: 'sensitive' }],
    ['URL credentials', { baseUrl: 'https://user:secret@unfinished' }],
    ['API key query', { baseUrl: 'https://example.com/v1?api_key=sensitive' }],
    ['key query', { baseUrl: 'https://unfinished?key=secret' }],
    ['task fragment', { taskUrls: { text: 'https://unfinished#secret' } }],
    ['adapter secret', { adapterOptions: { secret: 'raw-key' } }],
  ]) {
    assert.throws(() => run(current, 'channelDraftSave', { value: { ...value, ...patch }, rows }), /密钥|认证|查询|地址|片段/, label);
  }
  assert.throws(() => run(current, 'channelDraftSave', { value, rows: [{ ...rows[0], secret: 'sensitive' }] }), /密钥|认证/);
  assert.equal(serializeAdminState(current), before);
});

test('deleting model reference data preserves draft rows and the stable model identity', () => {
  let s = state();
  s = run(s, 'channelMetadataCreate', { name: 'Minimal', modelId: 'minimal-record', type: 'embedding', profile: { tasks: ['文本向量化'], inputModalities: ['文本'], resultTypes: ['向量'] } });
  const id = s.audits[0].objectId; assert.equal(s.modelTemplates.find(row => row.id === id).description, '');
  s = run(s, 'channelDraftSave', { value, rows: [{ ...rows[0], libraryId: id }] });
  const draft = channelDrafts(s)[0], identity = libraryRecord(s, id);
  assert.equal(libraryRemovalIssue(s, id), '');
  const deleted = run(s, 'templateDelete', { id, confirmed: true });
  assert.equal(modelMaterial(deleted, id), undefined);
  assert.deepEqual(libraryRecord(deleted, id), identity);
  assert.deepEqual(channelDrafts(deleted)[0], draft);
});

async function registeredConnection() {
  const providerId = value.providerId, creationId = crypto.randomUUID();
  const offers = ['chat-a', 'chat-b'].map(code => ({
    code, type: 'text', name: code,
    bindings: [{ upstream: 'vendor/' + code, protocol: 'OpenAI Chat Completions', url: 'https://supplier.example/v1/chat/completions' }],
  }));
  const directory = run(state(), 'supplierOffersSave', { providerId, offers });
  const secret = 'local-onboarding-key-0001';
  const { apiKeys } = await providerApiKeysDraft([secret]);
  const next = run(directory, 'channelDirectoryCreate', {
    providerId, modelProtocol: 'openai', baseUrl: 'https://supplier.example/v1',
    channelSourceType: 'thirdParty', authMode: 'independent', keyStrategy: 'priority',
    rows: [{ creationId, name: '供应模型接入', keys: apiKeys }],
  });
  assert.ok(!serializeAdminState(next).includes(secret));
  const endpoint = next.endpoints.find(row => row.directoryCreationId === creationId);
  const provider = next.providers.find(row => row.id === providerId);
  return { s: next, provider, endpoint };
}

test('manual addition saves the selected upstream IDs together and leaves validation and launch pending', async () => {
  const { s, provider, endpoint } = await registeredConnection();
  const rows = channelModelCandidates(s, { provider, endpoint, models: [] });
  const selected = rows.map(({ id, upstreamModelId }) => ({ libraryId: id, upstreamModelId }));
  assert.deepEqual(selected.map(row => row.upstreamModelId).sort(), ['vendor/chat-a', 'vendor/chat-b']);
  const add = (models, providerId = provider.id) => run(s, 'channelQuickCreate', {
    providerId, values: { endpointId: endpoint.id, models },
  });
  const before = structuredClone(s);
  assert.throws(() => add(selected, 'other'), /不属于/);
  assert.throws(() => add(Array(51).fill(selected[0])), /1–50/);
  assert.throws(() => add([selected[0], { ...selected[1], libraryId: 'missing' }]));
  assert.deepEqual(s, before);
  const saved = add(selected);
  const mappings = saved.providers.find(row => row.id === provider.id).catalogConnections.filter(row => row.endpointId === endpoint.id);
  assert.deepEqual(mappings.map(row => row.upstreamModelId).sort(), ['vendor/chat-a', 'vendor/chat-b']);
  assert.ok(mappings.every(row => !row.enabled && !row.health));
  for (const key of ['modelSupplies', 'modelSalePrices', 'serviceRoutes']) assert.deepEqual(saved[key], before[key], key);
});

test('failed discovery records an actionable reason without changing the associated models', async () => {
  const { s, provider, endpoint } = await registeredConnection();
  const reason = directoryDiscoveryFailureReason('upstream_unauthorized');
  const receipt = { providerId: provider.id, endpointId: endpoint.id, signature: directoryDiscoverySignature(provider, endpoint), reason };
  const next = run(s, 'channelDiscoveryRecord', { taskId: 'failed-discovery', rows: [receipt] });
  assert.match(reason, /鉴权失败/);
  assert.match(directoryDiscoveryFailureReason('request_timeout'), /超时/);
  assert.match(directoryDiscoveryFailureReason('upstream_rate_limited'), /限流/);
  assert.equal(directoryDiscoveryFailureReason('untrusted-response-body'), directoryDiscoveryFailureReason('unknown'));
  assert.equal(next.endpoints.find(row => row.id === endpoint.id).directoryDiscovery.reason, reason);
  assert.equal(next.endpoints.find(row => row.id === endpoint.id).directoryDiscovery.result, null);
  assert.deepEqual(next.providers, s.providers);
  assert.throws(() => run(s, 'channelDiscoveryRecord', { taskId: 'raw-failure', rows: [{ ...receipt, reason: 'untrusted-response-body' }] }), /未获取原因无效/);
});

test('HTTP probe targets come from the connection before model registration and avoid credential URLs', () => {
  const endpoint = { interfaceType: 'openai', baseUrl: 'https://probe.example.test/v1', endpointPath: '/chat/completions' };
  assert.deepEqual(channelHttpProbeAddresses(endpoint), ['https://probe.example.test/v1/chat/completions']);
  assert.deepEqual(channelHttpProbeAddresses({ interfaceType: 'custom', baseUrl: 'http://probe.example.test/api', addressMode: 'task' }), ['http://probe.example.test/api']);
  assert.deepEqual(channelHttpProbeAddresses({ ...endpoint, baseUrl: 'https://user:secret@probe.example.test/v1' }), []);
  assert.deepEqual(channelHttpProbeAddresses({ ...endpoint, adapterDraft: true }), []);
});

const records=['text','multimodal','embedding','rerank','image','video','audio'].map(type=>({associationId:type,modelId:`master-${type}`,upstreamModelId:`vendor/${type}`,type}));

test('the basic usage button authorizes only its fixed low-cost basic plan through an explicit click',()=>{
 const models=channelTestModels(records);
 assert.deepEqual(models.map(row=>row.type),['text','multimodal','embedding','rerank']);assert.equal(basicChannelUsageButton(models),true);
 assert.equal(channelTestUsageAuthorized(models),false);assert.equal(channelTestUsageAuthorized(models,{consent:true}),false);
 assert.equal(channelTestUsageAuthorized(models,{explicitBasicClick:true}),true);
 const request=channelTestRequest('fixed-channel',models,{operationId:'explicit-click'});
 assert.equal(request.operationId,'explicit-click');assert.equal(request.confirmExpensive,false);assert.deepEqual(request.models,models);
 assert.equal(channelTestUsageAuthorized([],{explicitBasicClick:true}),false);
});

test('a basic click does not authorize specialized checks or image, video and explicitly chosen audio tasks',()=>{
 for(const check of ['streaming','tools','structured']){
  const models=channelTestModels(records,{check});assert.equal(basicChannelUsageButton(models,check),false);
  assert.equal(channelTestUsageAuthorized(models,{check,explicitBasicClick:true}),false);assert.equal(channelTestUsageAuthorized(models,{check,consent:true}),true);
 }
 const models=channelTestModels(records,{expensiveIds:['image','video','audio'],audioProbes:{audio:'transcription'}});
 assert.equal(channelTestUsageAuthorized(models,{explicitBasicClick:true}),false);assert.equal(channelTestUsageAuthorized(models,{consent:true}),true);
 assert.equal(channelTestRequest('fixed-channel',models).confirmExpensive,true);
 assert.throws(()=>channelTestModels(records,{expensiveIds:['audio']}),/选择识别或合成/);
});

test('million Token inputs round-trip stored quotas exactly, including fractions and the safe integer boundary', () => {
  const stored = { rpm: 1000, tpm: 2000000, inputTpm: 500000, outputTpm: 1, concurrency: 50 };
  const draft = channelCapacityDraft(stored);
  assert.deepEqual(draft, { rpm: '1000', tpm: '2', inputTpm: '0.5', outputTpm: '0.000001', concurrency: '50' });
  assert.deepEqual(parseChannelCapacityDraft(draft), stored);
  assert.deepEqual(parseChannelCapacityDraft(channelCapacityDraft({ tpm: Number.MAX_SAFE_INTEGER })), { tpm: Number.MAX_SAFE_INTEGER });
  assert.deepEqual(parseChannelCapacityDraft({ rpm: '', tpm: '', inputTpm: null }), {});
  for (const key of ['tpm', 'inputTpm', 'outputTpm']) assert.equal(CAPACITY_METRICS.find(metric => metric.key === key).unit, '百万 Token/分钟');
});

test('million Token input rejects invalid precision, zero and overflow without changing integer metrics', () => {
  for (const raw of ['0', '-1', '0.0000001', '1.1234567', '1e6', '9007199254.740992', true]) assert.throws(() => parseChannelCapacityDraft({ tpm: raw }), /正数/);
  assert.throws(() => parseChannelCapacityDraft({ rpm: '0.5' }), /正整数/);
  assert.throws(() => parseChannelCapacityDraft({ unknown: '1' }), /指标无效/);
});

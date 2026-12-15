import assert from 'node:assert/strict';
import test from 'node:test';
import { channelModelCandidates, matchesChannelModel } from '../src/admin-v2/channel-model-candidates.js';
import { channelDiscoveryPreview, directoryDiscoveryPolicy, ignoredDiscoveryModel } from '../src/admin-v2/channel-discovery-diff.js';

const chat = 'OpenAI Chat Completions';
const address = 'https://same.example/v1/chat/completions';
const binding = (upstream, url = address, protocol = chat) => ({ upstream, url, protocol });
const offer = (modelId, bindings) => ({
  modelId, libraryId: modelId,
  offerFields: { name: '供应 ' + modelId, bindings },
});

test('manual addition reads only saved supplier bindings for the current interface and full request address', () => {
  const catalogModels = [
    offer('match', [binding('vendor/exact'), binding('vendor/exact', address + '/')]),
    offer('other-address', [binding('vendor/remote', 'https://other.example/v1/chat/completions')]),
    offer('other-format', [binding('vendor/responses', address, 'OpenAI Responses')]),
    offer('other-path', [binding('vendor/custom', 'https://same.example/v1/custom/chat')]),
    offer('ambiguous', [binding('vendor/one'), binding('vendor/two')]),
    offer('missing', [binding('')]),
    offer('invalid', [binding('contains space')]),
    offer('added', [binding('vendor/saved')]),
    offer('duplicate', [binding('vendor/connected')]),
    offer('deleted-material', [binding('vendor/deleted')]),
    { modelId: 'legacy-connection', libraryId: 'legacy-connection' },
  ];
  const provider = {
    id: 'provider-deepseek-official', code: 'deepseek',
    catalogModels, catalogModelIds: catalogModels.map(row => row.modelId),
    catalogConnections: [
      { modelId: 'legacy-connection', endpointId: 'same', upstreamModelId: 'vendor/legacy' },
      { modelId: 'added', endpointId: 'target', upstreamModelId: 'vendor/connected' },
    ],
  };
  const endpoint = { id: 'target', providerId: provider.id, interfaceType: 'openai', baseUrl: 'https://same.example/v1/' };
  const foreign = offer('foreign', [binding('vendor/foreign')]);
  const foreignProvider = { id: 'foreign-provider', catalogModelIds: ['foreign'], catalogModels: [foreign] };
  const ids = [...provider.catalogModelIds, 'foreign', 'library-only', 'deepseek-v4-pro'];
  const modelTemplates = ids.map(modelId => ({ id: modelId, modelId, name: modelId, type: 'text',
    ...(modelId === 'deleted-material' && { referenceDeletedAt: '2026-11-25' }),
  }));
  const state = {
    modelTemplates, models: [], modelSupplies: [], providers: [provider, foreignProvider], modelData: {},
    endpoints: [endpoint, { ...endpoint, id: 'same' }],
  };
  const channel = { provider, endpoint, models: [{
    master: modelTemplates.find(model => model.id === 'added'),
    association: provider.catalogConnections[1],
  }] };
  const rows = new Map(channelModelCandidates(state, channel).map(row => [row.id, row]));
  assert.deepEqual([...rows.keys()].sort(), ['added', 'deleted-material', 'duplicate', 'match']);
  assert.equal(rows.get('deleted-material').upstreamModelId, 'vendor/deleted');
  assert.equal(rows.get('match').upstreamModelId, 'vendor/exact');
  assert.equal(rows.get('match').displayName, '供应 match');
  assert.equal(rows.get('added').added, true);
  assert.equal(rows.get('added').upstreamModelId, 'vendor/saved');
  assert.equal(rows.get('duplicate').duplicate, true);
  assert.equal(matchesChannelModel(rows.get('match'), '供应 match'), true);
  assert.equal(matchesChannelModel(rows.get('match'), 'VENDOR/EXACT'), true);
  assert.equal(matchesChannelModel(rows.get('match'), 'vendor/remote'), false);
});

test('manual addition matches both a relative task path and a complete saved API address', () => {
  for (const [type, protocol, url, endpoint] of [
    ['text', chat, address, { interfaceType: 'openai', baseUrl: 'https://same.example', endpointPath: '/v1/chat/completions' }],
    ['embedding', 'OpenAI Embeddings', 'https://same.example/v1/embeddings', { interfaceType: 'custom', baseUrl: 'https://same.example/v1/embeddings' }],
    ['rerank', 'Rerank', 'https://same.example/v1/rerank', { interfaceType: 'custom', baseUrl: 'https://same.example/v1/rerank' }],
  ]) {
    const id = type + '-offer', upstream = 'vendor/' + type;
    const provider = { id: 'provider', catalogModelIds: [id], catalogModels: [offer(id, [binding(upstream, url, protocol)])] };
    const modelTemplates = [{ id, modelId: id, name: '模型库名称', type }];
    const target = { id: 'channel', providerId: provider.id, ...endpoint };
    const state = { modelTemplates, models: [], modelSupplies: [], providers: [provider], endpoints: [target], modelData: {} };
    const candidates = patch => channelModelCandidates(state, { provider, endpoint: { ...target, ...patch }, models: [] });
    assert.deepEqual(candidates().map(row => row.upstreamModelId), [upstream], protocol);
    const field = endpoint.endpointPath ? 'endpointPath' : 'baseUrl';
    assert.deepEqual(candidates({ [field]: endpoint[field].replace('/v1/', '/v2/') }), [], protocol);
    modelTemplates[0].type = type === 'embedding' ? 'rerank' : 'embedding';
    assert.deepEqual(candidates(), [], protocol);
  }
});

const fixture = () => {
  const master = { id: 'master-a', modelId: 'vendor/chat', name: 'Maintained name', type: 'text', capabilities: { context: 32000, tools: true, streaming: null } };
  const provider = { id: 'supplier', catalogModels: [{ modelId: 'catalog-a', libraryId: master.id }], catalogConnections: [{ id: 'mapping-a', endpointId: 'channel-a', modelId: 'catalog-a', upstreamModelId: 'vendor/chat', pricing: { scenarios: [{ listPrice: 0 }] } }, { id: 'mapping-missing', endpointId: 'channel-a', modelId: 'catalog-old', upstreamModelId: 'vendor/old' }] };
  return { master, provider, state: { models: [master], modelTemplates: [], providers: [provider] } };
};

test('discovery diffs distinguish explicit upstream changes from absent or unknown attributes without writing', () => {
  const { provider, state } = fixture(), before = structuredClone(state);
  const preview = channelDiscoveryPreview(state, provider, 'channel-a', { complete: true, source: 'upstream', models: [{ id: 'vendor/chat', name: 'Upstream name', context_length: 64000, capabilities: { tools: false, streaming: false } }, { id: 'vendor/new', type: 'text' }] });
  const existing = preview.rows.find(row => row.upstreamModelId === 'vendor/chat');
  assert.equal(existing.status, '属性差异'); assert.equal(existing.existingAssociationId, 'mapping-a');
  assert.deepEqual(existing.attributes.filter(item => item.different).map(item => item.field), ['name', 'context_length', 'tools']);
  assert.equal(existing.attributes.find(item => item.field === 'streaming').current, null);
  assert.equal(preview.rows.find(row => row.upstreamModelId === 'vendor/new').existingAssociationId, null);
  assert.deepEqual(preview.missing, [{ id: 'mapping-missing', upstreamModelId: 'vendor/old', modelId: 'catalog-old' }]);
  assert.deepEqual(state, before);
});

test('an ID-only or partial discovery never claims attributes match or a model was removed', () => {
  const { provider, state } = fixture();
  const preview = channelDiscoveryPreview(state, provider, 'channel-a', { complete: false, partialReason: 'upstream_forbidden', models: [{ id: 'vendor/chat' }] });
  assert.equal(preview.rows[0].status, '已存在'); assert.equal(preview.rows[0].attributes.length, 0); assert.deepEqual(preview.missing, []);
  assert.equal(preview.partialReason, 'upstream_forbidden');
});

test('ignore rules preserve exact and prefix matches and validate bounded anchored regexes', () => {
  const input = { enabled: true, intervalMinutes: 5, ignored: ['exact', 'preview-*', 're:^test-[0-9]+$'], whitelist: ['glm-5.3'] };
  const policy = directoryDiscoveryPolicy(input);
  assert.deepEqual(['exact', 'preview-next', 'test-123', 'x-test-123', 'test-abc', 'glm-5.3'].map(id => ignoredDiscoveryModel(policy, id)),
    [true, true, true, false, false, false]);
  for (const pattern of ['re:test', 're:^(a+)+$', 're:^x[9-0]+$']) {
    assert.throws(() => directoryDiscoveryPolicy({ ...input, ignored: [pattern] }), /限定正则/);
  }
});

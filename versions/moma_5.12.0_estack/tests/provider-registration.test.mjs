import test from 'node:test';
import assert from 'node:assert/strict';
import { initialModelWorkspace } from '../server/model-repository.js';
import { commitAdminState } from '../src/admin-v2/state-transaction.js';
import { providerApiKeysDraft, providerApiKeyRows } from '../src/admin-v2/provider-management.js';
import { supplierChannelResources } from '../src/admin-v2/supplier-resources.js';
import { providerMaterialModels } from '../src/admin-v2/provider-materials.js';
import { channelListPaths, channelListType, connectionDirectoryRows } from '../src/admin-v2/channel-connection-directory.js';
import { channelModelCandidates } from '../src/admin-v2/channel-model-candidates.js';
import { offerFields, supplierProtocolOptions, validateOffer } from '../src/admin-v2/supplier-offer-fields.js';
import { API_FORMATS, formatForId } from '../src/admin-v2/api-formats.js';
import { referenceWorkspace } from '../src/mock/reference-workspace.js';

const profile = { name: '多地址密钥服务商', code: 'multi-address-keys', sourceType: 'thirdParty',
  website: 'https://example.invalid', description: '描'.repeat(300), logo: 'https://example.invalid/logo.png' };
const owner = state => state.providers.find(row => row.code === profile.code);
const run = (state, operation, values, role = '平台管理员') => commitAdminState(state, {
  type: 'modelOperations', operation: 'provider', data: { operation, objectId: owner(state)?.id, values },
}, role);

test('provider and connection commands save two URLs, masked keys and profile fields without creating services', async () => {
  const state = initialModelWorkspace(), before = structuredClone(state);
  const secrets = ['fixture-first-secret-123456', 'fixture-second-secret-654321'];
  const { apiKeys } = await providerApiKeysDraft(secrets);
  let next = run(state, 'create', profile);
  next = run(next, 'addApiKeys', { apiKeys, standalone: true });
  const provider = owner(next);
  const urls = ['https://api1.example.invalid/v1', 'https://api2.example.invalid/v1'];
  for (const [index, baseUrl] of urls.entries()) {
    next = run(next, 'supplierChannelSave', {
      name: '连接 ' + index, protocol: 'OpenAI', interfaceType: 'openai', baseUrl,
      authMode: 'specific', apiKeyId: provider.apiKeys[0].id,
    });
  }
  assert.deepEqual(supplierChannelResources(next, provider).map(row => row.baseUrl).sort(), urls);
  assert.equal(providerApiKeyRows(next, provider).length, 2);
  assert.equal(provider.defaultApiKeyId || '', '');
  assert.ok(provider.apiKeys.every(key => key.standalone));
  assert.ok(supplierChannelResources(next, provider).every(row =>
    row.authMode === 'specific' && row.apiKeyId === provider.apiKeys[0].id && !row.keyGroupId));
  assert.deepEqual([provider.website, provider.logo, provider.description], [profile.website, profile.logo, profile.description]);
  for (const secret of secrets) assert(!JSON.stringify(next).includes(secret));
  for (const key of ['models', 'modelTemplates', 'modelSupplies', 'modelSalePrices']) assert.deepEqual(next[key], before[key]);
  assert.deepEqual(state, before);
});

test('provider, connection and key commands reject invalid edits without changing their input state', async () => {
  const state = initialModelWorkspace(), before = structuredClone(state), { apiKeys } = await providerApiKeysDraft(['fixture-first-secret-123456']);
  assert.throws(() => run(state, 'create', { ...profile, description: profile.description + '超' }), /300 字/);
  for (const sourceType of ['other', undefined]) {
    assert.throws(() => run(state, 'create', { ...profile, sourceType }), /供给类型/);
  }
  assert.throws(() => run(state, 'create', profile, '只读观察员'), /无权/);
  assert.deepEqual(state, before);

  const saved = run(state, 'create', profile), unchanged = structuredClone(saved), provider = owner(saved);
  for (const keys of [[...apiKeys, ...apiKeys], [{ fingerprint: 'x', maskedKey: 'bad' }], Array(21).fill(apiKeys[0])]) {
    assert.throws(() => run(saved, 'addApiKeys', { apiKeys: keys }), /API 密钥/);
  }
  for (const operation of ['summary', 'profile']) {
    assert.throws(() => run(saved, operation, { ...provider, expectedUpdatedAt: provider.updatedAt, code: 'changed-code' }), /不可修改/);
  }
  assert.throws(() => run(saved, 'supplierChannelSave', {
    name: '非法连接', protocol: 'OpenAI', interfaceType: 'openai', authMode: 'inherit',
    baseUrl: 'https://user:secret@example.invalid/v1',
  }), /地址/);
  assert.deepEqual(saved, unchanged);
});

test('saving supplier offers matches canonical codes and preserves distinct identities with the same display name', () => {
  const state = referenceWorkspace(), before = structuredClone(state), provider = state.providers[0];
  const master = state.modelTemplates.find(row => row.type === 'text');
  const input = { code: 'another-model-version', name: master.name, type: master.type,
    bindings: [{ upstream: 'vendor/model-version', protocol: 'OpenAI Chat Completions', url: 'https://example.invalid/v1/chat/completions' }] };
  const save = (current, offer) => commitAdminState(current, { type: 'modelOperations', operation: 'supplierOffersSave',
    data: { providerId: provider.id, offers: [offer] } }, '平台管理员');
  const created = save(state, input);
  const added = created.modelTemplates.find(row => row.modelId === input.code);
  assert.equal(added.name, master.name);
  assert.notEqual(added.id, master.id);
  assert.equal(created.modelTemplates.length, state.modelTemplates.length + 1);
  assert.deepEqual(created.modelTemplates.filter(row => row.id !== added.id), before.modelTemplates);
  const newRegistration = created.providers[0].catalogModels.find(row => row.modelId === input.code);
  assert.equal(newRegistration.libraryId, added.id);
  const repeated = save(created, { ...input, name: '新的展示名' });
  assert.deepEqual(repeated.modelTemplates, created.modelTemplates);
  assert.equal(repeated.providers[0].catalogModels.filter(row => row.modelId === input.code).length, 1);
  const updated = repeated.providers[0].catalogModels.find(row => row.modelId === input.code);
  assert.equal(updated.id, newRegistration.id);
  assert.equal(updated.offerFields.name, '新的展示名');
  const reused = save(state, { ...input, code: master.modelId, name: '另一个展示名' });
  assert.equal(reused.providers[0].catalogModels.find(row => row.modelId === master.modelId).libraryId, master.id);
  assert.deepEqual(reused.modelTemplates, before.modelTemplates);
  assert.deepEqual(state, before);
});

test('supplier bindings follow task-specific formats and preserve existing nonstandard paths and unversioned rerank offers', () => {
  for (const format of API_FORMATS) {
    for (const type of format.types) {
      const binding = { upstream: 'model-one', protocol: format.label,
        url: 'https://supplier.example.invalid' + format.path.replace('{model}', 'model-one') };
      const offer = { type, code: 'example-model', name: '供应模型', bindings: [binding] };
      assert.ok(supplierProtocolOptions(type).some(row => row.id === format.id));
      assert.doesNotThrow(() => validateOffer(offer, {}), format.name);
      const wrongType = type === 'audio' ? 'text' : 'audio';
      assert.throws(() => validateOffer({ ...offer, type: wrongType }, {}), /接口格式/);
    }
  }
  const url = 'https://supplier.example.invalid/tenant/score';
  const protocol = formatForId('cohere-rerank-v2').label;
  const binding = { upstream: 'rank', protocol, url };
  const offer = { type: 'rerank', code: 'rank', name: '排序', bindings: [binding] };
  assert.doesNotThrow(() => validateOffer(offer, {}));
  assert.throws(() => validateOffer({ ...offer, bindings: [{ ...binding, url: 'https://supplier.example.invalid/v1/rerank' }] }, {}), /完整 URL/);
  const legacy = { ...offer, bindings: [{ ...binding, protocol: 'Rerank' }] };
  assert.throws(() => validateOffer(legacy, {}), /接口格式/);
  assert.doesNotThrow(() => validateOffer({ ...legacy, name: '更新名称' }, { catalogModels: [{ offerFields: legacy }] }));
  const channel = { endpoint: { modelProtocol: 'cohere-rerank-v2' }, upstreamModelId: 'rank', apiAddresses: [{ baseUrl: url }] };
  assert.deepEqual(offerFields({ master: offer, channels: [channel] }, {}).bindings, [binding]);
});

test('embedding and rerank offers only match their own protocol and complete request URL when added to a connection', async () => {
  const initial = referenceWorkspace(), providerId = initial.providers[0].id;
  const save = (current, operation, data) => commitAdminState(current, {
    type: 'modelOperations', operation, data: { providerId, ...data },
  }, '平台管理员');
  const baseUrl = 'https://supplier.example.invalid/v1';
  const offers = [
    { code: 'test-retrieval-embedding', type: 'embedding', name: '向量测试',
      bindings: [{ upstream: 'vendor/embedding', protocol: 'OpenAI Embeddings', url: baseUrl + '/embeddings' }] },
    { code: 'test-retrieval-rerank', type: 'rerank', name: '重排测试',
      bindings: [{ upstream: 'vendor/rerank', protocol: formatForId('cohere-rerank-v1').label, url: baseUrl + '/rerank' }] },
  ];
  const registered = save(initial, 'supplierOffersSave', { offers });
  const groups = providerMaterialModels(registered, registered.providers[0]);
  for (const offer of offers) {
    const other = offers.find(row => row !== offer);
    const [binding] = offer.bindings;
    assert.ok(supplierProtocolOptions(offer.type).some(row => row.label === binding.protocol));
    assert.deepEqual(offerFields(groups.find(row => row.master.modelId === offer.code), registered.providers[0]), offer);
    assert.throws(() => save(initial, 'supplierOffersSave', { offers: [{ ...offer, bindings: other.bindings }] }), /接口格式/);
    assert.throws(() => save(initial, 'supplierOffersSave', { offers: [{ ...offer,
      bindings: [{ ...binding, url: other.bindings[0].url }] }] }), /完整 URL/);

    const creationId = crypto.randomUUID();
    const { apiKeys } = await providerApiKeysDraft(['local-supplier-test-' + offer.type]);
    const connected = save(registered, 'channelDirectoryCreate', {
      baseUrl, modelProtocol: offer.type === 'embedding' ? 'openai-embeddings' : 'cohere-rerank-v1',
      channelSourceType: 'thirdParty', authMode: 'independent', keyStrategy: 'priority',
      rows: [{ creationId, name: offer.name, keys: apiKeys }],
    });
    const connection = state => connectionDirectoryRows(state, [state.providers[0]])
      .find(row => row.endpoint.directoryCreationId === creationId);
    const channel = connection(connected);
    const candidates = channelModelCandidates(connected, channel);
    assert.deepEqual(candidates.map(row => row.upstreamModelId), [binding.upstream]);
    assert.deepEqual(channelModelCandidates(connected, { ...channel, endpoint: { ...channel.endpoint, baseUrl: baseUrl + '/other' } }), []);
    const saved = save(connected, 'channelQuickCreate', { values: { endpointId: channel.id,
      models: candidates.map(row => ({ libraryId: row.id, upstreamModelId: row.upstreamModelId })) } });
    const added = connection(saved);
    assert.equal(channelListType(added), binding.protocol);
    assert.deepEqual(channelListPaths(added), [binding.url.slice(baseUrl.length)]);
    assert.deepEqual(added.models.map(row => row.master.type), [offer.type]);
    assert.equal(channelModelCandidates(saved, added)[0].added, true);
  }
});

test('archiving material hides it from registration choices without detaching configured upstreams', () => {
  const state = initialModelWorkspace();
  const provider = state.providers.find(row => row.id === 'provider-moma');
  const group = providerMaterialModels(state,provider).find(row => row.channels.length > 1);
  const ids = new Set(group.channels.map(row => row.id));
  const linked = () => connectionDirectoryRows(state,[provider]).flatMap(row => row.models)
    .filter(row => ids.has(row.association.id))
    .map(row => [row.association.id,row.association.endpointId,row.association.upstreamModelId]);
  const before = linked();
  assert.equal(before.length,ids.size);
  state.modelData.archivedCatalogueIds.push(group.id);
  assert(!providerMaterialModels(state,provider).some(row => row.id === group.id));
  assert.deepEqual(linked(),before);
});

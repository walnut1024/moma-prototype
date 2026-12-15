import assert from 'node:assert/strict';
import test from 'node:test';
import { adminBreadcrumbs } from '../src/admin-v2/breadcrumbs.mjs';
import { adminSections, canAccessPage, pageFromHash } from '../src/admin-v2/navigation.mjs';
import {
  channelSetupIssue, contextRoutingEnabled, preferredServiceChannels,
  readNewServices, serviceChannelShares, serviceFormIssue, serviceFormIssues, simulatedServiceChannels,
} from '../src/admin-v2/model-services-new.js';
import { prepareListedChannelInterface } from '../src/admin-v2/channel-connection-directory.js';
import {
  compatibleServiceProtocols, modelServiceProtocolIssue, platformEndpoint, serviceEndpointOption,
  serviceProtocolCoverage, serviceProtocolOptions, sourceServiceProtocols,
} from '../src/admin-v2/model-service-protocols.js';

test('the new service catalogue and detail have independent routes', () => {
  const params = new URLSearchParams({ service: 'new-service', tab: 'channels' });
  assert.equal(pageFromHash('#/admin-2/listing-new?' + params), 'listing-new');
  assert.equal(canAccessPage('平台管理员', 'listing-new'), true);
  assert.equal(canAccessPage('运维人员', 'listing-new'), false);
  const visibleServices = adminSections.find(section => section.id === 'models').items.filter(item => item.label === '模型服务');
  assert.deepEqual(visibleServices.map(item => item.id), ['warehouse-new']);
  assert.deepEqual(adminBreadcrumbs('listing-new', params).slice(1), [
    { label: '模型服务', href: '#/admin-2/listing-new' }, { label: '服务详情' },
  ]);
  assert.deepEqual(adminBreadcrumbs('listing-new', params, { service: 'GLM 模型服务' }).slice(1), [
    { label: '模型服务', href: '#/admin-2/listing-new' }, { label: 'GLM 模型服务' },
  ]);
});

test('client API protocols constrain provider models by both endpoint and model task', () => {
  const source = (type, paths, modelProtocol) => ({
    type, provider: {}, endpoint: { modelProtocol },
    apiAddresses: paths.map(path => ({ baseUrl: 'https://example.test' + path })),
  });
  const chat = source('text', ['/v1/chat/completions']);
  const dual = source('text', ['/v1/chat/completions', '/v1/messages']);
  const video = source('video', ['/api/v3/contents/generations/tasks'], 'ark-video');
  const service = { type: 'text', protocols: ['openai', 'anthropic'] };
  assert.match(modelServiceProtocolIssue([], 'text'), /至少一种/);
  assert.match(modelServiceProtocolIssue(['ark-video'], 'text'), /模型类型/);
  assert.match(modelServiceProtocolIssue(['openai', 'ark-video'], ''), /同一模型任务/);
  assert.equal(modelServiceProtocolIssue(service.protocols, service.type), '');
  assert.deepEqual(sourceServiceProtocols(video), ['ark-video']);
  assert.deepEqual(compatibleServiceProtocols(service, video), []);
  assert.deepEqual(compatibleServiceProtocols(service, source('multimodal', ['/v1/chat/completions'])), []);
  assert.deepEqual(compatibleServiceProtocols(service, chat), ['openai']);
  assert.equal(serviceProtocolCoverage(service, [chat, video]), false);
  assert.equal(serviceProtocolCoverage(service, [dual]), true);
});

test('embedding and rerank services keep distinct public protocols and match both listed and full-path upstreams', () => {
  const tasks = [
    ['embedding', 'openai-embeddings', 'OpenAI Embeddings', '/embeddings'],
    ['rerank', 'rerank', 'Rerank', '/rerank'],
  ];
  const baseUrl = 'https://example.test/v1';
  const sources = tasks.map(([type, interfaceType, , endpointPath]) => ({
    type, managed: true, provider: {}, endpoint: prepareListedChannelInterface({ interfaceType, baseUrl, endpointPath }),
  }));
  for (const [type, id, label, endpoint] of tasks) {
    const service = { type, protocols: [id] };
    const options = serviceProtocolOptions(type);
    assert.deepEqual(options.map(option => option.id), [id]);
    assert.equal(serviceProtocolOptions().filter(option => option.id === id).length, 1);
    assert.equal(options[0].label, label);
    assert.equal(options[0].path, '/v1' + endpoint);
    assert.equal(platformEndpoint(options[0].path), endpoint);
    for (const kind of ['create', 'edit', 'batchCreate']) {
      const text = serviceEndpointOption(options[0], kind, value => value);
      assert.ok(text.includes(label) && text.endsWith(kind === 'create' ? endpoint.slice(1) : endpoint));
    }
    assert.equal(modelServiceProtocolIssue(service.protocols, type), '');
    for (const source of sources) {
      assert.equal(serviceProtocolCoverage(service, [source]), source.type === type);
    }
    const byPath = { type, provider: {}, endpoint: {}, apiAddresses: [{ baseUrl: baseUrl + endpoint }] };
    assert.deepEqual(compatibleServiceProtocols(service, byPath), [id]);
    assert.equal(serviceProtocolCoverage(service, [{ ...byPath, apiAddresses: [{ baseUrl: baseUrl + '/chat/completions' }] }]), false);
  }
  assert.ok(modelServiceProtocolIssue(['openai-embeddings', 'rerank'], ''));
});

test('simulated channel options use the service ID and retain saved choices when registered supply becomes usable', () => {
  const service = { id: 'service-a', callId: 'glm-5.3' };
  const simulated = simulatedServiceChannels(service, [{ id: 'channel-a', reason: '连接未启用' }]);
  assert.deepEqual(simulated.map(row => row.name), ['上游模型 A', '上游模型 B', '备用上游模型']);
  assert.ok(simulated.every(row => row.simulated && row.upstreamModelId === 'mock/glm-5.3'));
  assert.notEqual(simulatedServiceChannels({ ...service, id: 'service-b' }, [])[0].id, simulated[0].id);
  const registered = [{ id: 'channel-a', reason: '' }];
  assert.deepEqual(simulatedServiceChannels(service, registered), []);
  assert.deepEqual(simulatedServiceChannels({ ...service, channels: [{ channelId: simulated[1].id, simulated: true }] }, registered), [simulated[1]]);
  assert.deepEqual(simulatedServiceChannels(null, []), []);
});

test('context routing filters incompatible channels before grouping by priority and normalizing weights', () => {
  const channels = [
    { id: 'short', enabled: true, priority: 0, weight: 80, context: 32000 },
    { id: 'long', enabled: true, priority: 0, weight: 20, context: 128000 },
    { id: 'backup', enabled: true, priority: 1, weight: 50, context: 256000 },
    { id: 'unavailable', enabled: true, reason: '验证失效', priority: 0, weight: 80, context: 256000 },
    { id: 'disabled', enabled: false, priority: 0, weight: 80, context: 256000 },
  ];
  assert.deepEqual([...serviceChannelShares(channels)], [['short', 0.8], ['long', 0.2]]);
  assert.deepEqual([...serviceChannelShares(channels, 32000)], [['short', 0.8], ['long', 0.2]]);
  assert.deepEqual([...serviceChannelShares(channels, 60000)], [['long', 1]]);
  assert.deepEqual([...serviceChannelShares(channels, 160000)], [['backup', 1]]);
  assert.deepEqual([...serviceChannelShares(channels, 300000)], []);
  assert.deepEqual(preferredServiceChannels(channels, 60000).map(row => row.id), ['long']);
  assert.deepEqual(preferredServiceChannels(channels, 160000).map(row => row.id), ['backup']);
  assert.equal(channelSetupIssue({ tokenizer: 'test', channels }), '');
  assert.match(channelSetupIssue({ tokenizer: 'test', channels: [{ enabled: true, context: null }] }), /上下文长度/);
});

test('paused context settings remain stored and only enabled channels require lengths on resume', () => {
  const service = { tokenizer: 'test', channels: [{ enabled: true, context: 32000 }, { enabled: false }] };
  const paused = { ...service, contextPaused: true };
  assert.equal(contextRoutingEnabled({ channels: [] }), false);
  assert.equal(contextRoutingEnabled(paused), false);
  assert.equal(channelSetupIssue({ ...paused, channels: [{ enabled: true }] }), '');
  const resumed = { ...paused, contextPaused: false };
  assert.equal(contextRoutingEnabled(resumed), true);
  assert.equal(channelSetupIssue(resumed), '');
  assert.equal(resumed.channels[0].context, 32000);
});

test('reads browser records for explicit import with all original fields', () => {
  const previous = {
    id: 'service-a', callId: 'sample/a', channels: [{ id: 'channel-a', context: 32000 }],
    grants: [{ tenantId: 'tenant-a', level: 'L3' }], limits: { L3: { rpm: 120 } },
    tokenizer: 'test', batch: { mode: 'chat', reserve: 10 },
  };
  assert.deepEqual(readNewServices({ getItem: () => null }), []);
  assert.deepEqual(readNewServices({ getItem: () => JSON.stringify([previous]) }), [previous]);
  assert.throws(() => readNewServices({ getItem: () => JSON.stringify([{ id: 'invalid' }]) }), /配置无法读取/);
});

test('service creation permits an unlinked record and limits new or updated descriptions to 300 characters', () => {
  const draft = { name: '模型服务', callId: 'example/model', description: '字'.repeat(300) };
  const longer = { ...draft, description: draft.description + '字' };
  assert.equal(serviceFormIssue({ ...draft, callId: '' }, []), '请填写模型 ID');
  assert.deepEqual(serviceFormIssues({ ...draft, name: ' ', callId: '' }, []), {
    name: '请填写模型服务名称', callId: '请填写模型 ID',
  });
  assert.equal(serviceFormIssue(draft, []), '');
  assert.match(serviceFormIssue(longer, []), /不能超过 300 字/);
  assert.equal(serviceFormIssue({ ...longer, name: '更名' }, [{ ...longer, id: 'old' }], 'old'), '');
  assert.match(serviceFormIssue({ ...longer, description: longer.description + '字' }, [{ ...longer, id: 'old' }], 'old'), /不能超过 300 字/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { adminBreadcrumbs } from '../src/admin-v2/breadcrumbs.mjs';
import { adminSections, canAccessPage, pageFromHash } from '../src/admin-v2/navigation.mjs';
import {
  channelSetupIssue, contextRoutingEnabled, preferredServiceChannels,
  readNewServices, serviceChannelShares, serviceFormIssue, serviceFormIssues, simulatedServiceChannels,
} from '../src/admin-v2/model-services-new.js';
import { GATEWAY_FORMATS, formatForId } from '../src/admin-v2/api-formats.js';
import { prepareListedChannelInterface } from '../src/admin-v2/channel-connection-directory.js';
import { describeApprovalMutation } from '../server/approval-business.js';
import {
  compatibleServiceProtocols, modelServiceProtocolIssue, serviceEndpointOption,
  serviceEndpoints, serviceGatewayBase, serviceProtocolCoverage, serviceProtocolOptions, sourceServiceProtocols,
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
  assert.match(modelServiceProtocolIssue(['openai', 'openai-video'], ''), /同一模型任务/);
  assert.equal(modelServiceProtocolIssue(service.protocols, service.type), '');
  assert.deepEqual(sourceServiceProtocols(video), ['openai-video']);
  assert.deepEqual(compatibleServiceProtocols(service, video), []);
  assert.deepEqual(compatibleServiceProtocols(service, source('multimodal', ['/v1/chat/completions'])), []);
  assert.deepEqual(compatibleServiceProtocols(service, chat), ['openai']);
  assert.equal(serviceProtocolCoverage(service, [chat, video]), false);
  assert.equal(serviceProtocolCoverage(service, [dual]), true);
});

test('service creation, linking and editing retain each supported API format and its task', () => {
  assert.deepEqual(serviceProtocolOptions(), GATEWAY_FORMATS);
  for (const format of GATEWAY_FORMATS) {
    const { id, types, name, paths, prefix } = format;
    const endpoint = prepareListedChannelInterface({ interfaceType: id, baseUrl: 'https://example.test' + prefix, endpointPath: paths[0] });
    assert.equal(serviceProtocolOptions().filter(item => item.id === id).length, 1);
    assert.equal(serviceEndpointOption(format), `${name}（${format.path}）`);
    assert.equal(serviceEndpointOption(format, true), `${name} (${format.path})`);
    for (const type of types) {
      const service = { type, protocols: [id] };
      const source = { type, endpoint, provider: {}, managed: true };
      assert.equal(modelServiceProtocolIssue(service.protocols, type), '');
      assert.deepEqual(compatibleServiceProtocols(service, source), [id]);
      assert.equal(serviceProtocolCoverage(service, [source]), true);
      assert.deepEqual(serviceEndpoints(service, [source]), [{ ...format, supported: true }]);
      assert.deepEqual(serviceEndpoints(service, []), [{ ...format, supported: false }]);
      assert.deepEqual(serviceEndpoints({ type }, [source]), [{ ...format, supported: true }]);
    }
  }
  assert.ok(modelServiceProtocolIssue(['openai-embeddings', 'cohere-rerank-v1'], ''));
});

test('rerank versions share one gateway handler while provider routes require matching versions and paths', () => {
  const source = (type, path, modelProtocol) => ({
    type, endpoint: { modelProtocol }, provider: {}, apiAddresses: [{ baseUrl: 'https://example.test' + path }],
  });
  const service = { type: 'rerank', protocols: ['cohere-rerank-v1', 'cohere-rerank-v2', 'rerank'] };
  assert.ok(modelServiceProtocolIssue(['rerank'], 'rerank'));
  assert.equal(modelServiceProtocolIssue(['rerank'], 'rerank', ['rerank']), '');
  assert.equal(serviceEndpointOption(formatForId('rerank')), 'Rerank（/rerank）');
  for (const path of ['/rerank', '/v1/rerank', '/v2/rerank']) {
    const legacy = source('rerank', path);
    assert.deepEqual(sourceServiceProtocols(legacy), ['rerank']);
    assert.equal(serviceProtocolCoverage(service, [legacy]), true);
  }
  for (const id of ['cohere-rerank-v1', 'cohere-rerank-v2', 'dashscope-rerank']) {
    const upstream = source('rerank', formatForId(id).path, id);
    assert.equal(serviceProtocolCoverage(service, [upstream]), true);
    assert.deepEqual(sourceServiceProtocols(source('rerank', '/private/tasks', id)), []);
  }
  assert.deepEqual(sourceServiceProtocols(source('rerank', '/v1/rerank', 'cohere-rerank-v2')), []);
  assert.deepEqual(sourceServiceProtocols(source('rerank', '/v3/rerank')), []);
  assert.deepEqual(sourceServiceProtocols(source('rerank', '/api/v1/services/rerank/text-rerank/text-rerank', 'dashscope-rerank')), []);
  assert.deepEqual(sourceServiceProtocols(source('embedding', '/v1/rerank', 'cohere-rerank-v1')), []);
  assert.deepEqual(sourceServiceProtocols(source('embedding', '/v1/embeddings', 'unknown-format')), []);
});

test('only supported video adapters with exact paths can serve the public videos route', () => {
  const source = (path, modelProtocol) => ({
    type: 'video', endpoint: { modelProtocol }, provider: {}, apiAddresses: [{ baseUrl: 'https://example.test' + path }],
  });
  const service = { type: 'video', protocols: ['openai-video'] };
  assert.deepEqual(serviceProtocolOptions('video').map(({ id }) => id), service.protocols);
  for (const id of ['ark-video', 'dashscope-video', 'minimax-video-v2']) {
    const format = formatForId(id);
    const upstream = source(format.path, id);
    assert.equal(serviceProtocolCoverage(service, [upstream]), true);
    assert.deepEqual(sourceServiceProtocols(source(format.path)), service.protocols);
    assert.deepEqual(sourceServiceProtocols(source(format.paths[0], id)), []);
    assert.deepEqual(serviceEndpoints({ type: 'video', protocols: [id] }, [upstream]), []);
    assert.ok(modelServiceProtocolIssue([id], 'video'));
  }
  assert.deepEqual(sourceServiceProtocols(source('/api/v1/services/aigc/image2video/video-synthesis', 'dashscope-video')), []);
  assert.deepEqual(sourceServiceProtocols(source('/v2/video_generation', 'minimax-video')), []);
  assert.deepEqual(sourceServiceProtocols(source('/v1/video_generation')), []);
  assert.deepEqual(sourceServiceProtocols(source('/video_generation')), []);
});

test('each relative endpoint composes with the displayed gateway base exactly once', () => {
  const gateway = 'https://example.test/tenant/api/v1';
  for (const [id, address] of [
    ['openai', '/api/v1/chat/completions'],
    ['openai-embeddings', '/api/v1/embeddings'],
    ['gemini', '/api/v1beta/models/{model}:generateContent'],
    ['cohere-rerank-v2', '/api/v2/rerank'],
    ['openai-video', '/api/v1/videos'],
  ]) {
    const option = formatForId(id);
    assert.equal(serviceGatewayBase(gateway, option) + option.paths[0], 'https://example.test/tenant' + address);
  }
  const configured = 'https://example.test/tenant/api/v3';
  for (const id of ['openai', 'openai-responses', 'anthropic', 'openai-embeddings']) {
    assert.equal(serviceGatewayBase(configured, formatForId(id)), configured);
  }
  assert.equal(serviceGatewayBase(configured, formatForId('minimax-video')), '');
  assert.equal(serviceGatewayBase(undefined, formatForId('openai-video')), '');
  assert.equal(serviceGatewayBase(configured + '/', formatForId('openai-video')), gateway);
  assert.equal(serviceGatewayBase(configured, formatForId('cohere-rerank-v1')), gateway);
});

test('approvals distinguish a protocol version change even when the relative paths are the same', async () => {
  const before = { name: '重排序', protocols: ['cohere-rerank-v1'] };
  const next = { ...before, protocols: ['cohere-rerank-v2'], routingCustom: true };
  const approval = await describeApprovalMutation({ path: '/model-services-new', body: {}, validation: { before, next } });
  assert.deepEqual(approval.ruleIds, ['platform-routing', 'model-operations']);
  assert.deepEqual(approval.before.接口端点, ['/v1/rerank']);
  assert.deepEqual(approval.after.接口端点, ['/v2/rerank']);
  assert.deepEqual(approval.before.对外协议, [formatForId('cohere-rerank-v1').name]);
  assert.deepEqual(approval.after.对外协议, [formatForId('cohere-rerank-v2').name]);
  const video = await describeApprovalMutation({ path: '/model-services-new', body: {}, validation: {
    before: { protocols: ['ark-video'] }, next: { protocols: ['openai-video'] },
  } });
  assert.deepEqual(video.before.原接口格式, [formatForId('ark-video').name]);
  assert.equal(video.before.对外协议, undefined);
  assert.equal(video.before.接口端点, undefined);
  assert.deepEqual(video.after.接口端点, ['/v1/videos']);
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

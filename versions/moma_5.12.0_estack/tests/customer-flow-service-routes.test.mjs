import assert from 'node:assert/strict';
import test from 'node:test';
import { thirdPartyObservationServices } from '../src/admin-v2/customer-flow-service-routes.js';
import { channelFingerprint } from '../src/admin-v2/provider-channels.js';
import { DEFAULT_ROUTING_STRATEGY } from '../src/admin-v2/service-routing-strategies.mjs';

function fixture() {
  const workspace = { providers: [], endpoints: [], modelSupplies: [] };
  function register(id, name, upstreamModelIds, sourceType = 'thirdParty') {
    const providerId = 'provider-' + id;
    const endpoint = {
      id, name, providerId, channelSourceType: sourceType, status: '运行中',
      baseUrl: 'https://' + id + '.example.invalid/v1', protocol: 'OpenAI', credentialRef: 'test-fixture-key',
      interfaceType: 'openai', modelProtocol: 'openai', endpointPath: '/chat/completions',
    };
    const entries = upstreamModelIds.map(upstreamModelId => {
      const association = { id: id + ':' + upstreamModelId, modelId: upstreamModelId, upstreamModelId, endpointId: id, enabled: true };
      return { ...association, health: { result: '通过', fingerprint: channelFingerprint({ ...association, endpoint }) } };
    });
    workspace.endpoints.push(endpoint);
    workspace.providers.push({
      id: providerId, name: '服务商 ' + name, sourceType: 'thirdParty', status: '已启用',
      catalogModelIds: upstreamModelIds, catalogConnections: entries,
    });
    return { endpoint, links: entries.map(entry => ({
      id: 'mapping-' + entry.id, channelId: entry.id, fingerprint: entry.health.fingerprint, weight: 100, priority: 0, enabled: true,
    })) };
  }
  const shared = register('shared', '共享连接', ['actual/chat', 'actual/second']);
  const external = register('external', '备用第三方连接', ['backup/chat']);
  const internal = register('internal', '自有推理连接', ['owned/chat'], 'selfHosted');
  const unknown = register('unknown', '未识别来源连接', ['unknown/chat'], 'unclassified');
  const service = { id: 'service-one', name: '平台聊天服务', callId: 'tenant/chat', listed: true, channels: [shared.links[0]] };
  const second = { id: 'service-two', name: '平台第二服务', callId: 'tenant/second', listed: true, channels: [shared.links[1]] };
  const read = (services, strategy = DEFAULT_ROUTING_STRATEGY) => thirdPartyObservationServices(workspace, services, strategy);
  return { workspace, service, second, shared, external, internal, unknown, read };
}

test('platform services keep distinct IDs and upstream models even when sharing one current connection', () => {
  const { service, second, shared, workspace, read } = fixture();
  const before = structuredClone({ workspace, service, second });
  const observed = read([service, second]);
  assert.deepEqual(observed, [
    { id: 'service-one', name: '平台聊天服务', callId: 'tenant/chat', strategy: DEFAULT_ROUTING_STRATEGY, priority: 0, routes: [{
      providerId: 'provider-shared', providerName: '服务商 共享连接', connectionId: 'shared', connectionName: '共享连接',
      format: 'OpenAI Chat', endpointPaths: ['/chat/completions'],
      upstreamModelId: 'actual/chat', associationId: 'shared:actual/chat', weight: 100, share: 1,
    }] },
    { id: 'service-two', name: '平台第二服务', callId: 'tenant/second', strategy: DEFAULT_ROUTING_STRATEGY, priority: 0, routes: [{
      providerId: 'provider-shared', providerName: '服务商 共享连接', connectionId: 'shared', connectionName: '共享连接',
      format: 'OpenAI Chat', endpointPaths: ['/chat/completions'],
      upstreamModelId: 'actual/second', associationId: 'shared:actual/second', weight: 100, share: 1,
    }] },
  ]);
  assert.deepEqual({ workspace, service, second }, before);
  shared.endpoint.name = '当前连接名称';
  delete shared.endpoint.channelSourceType;
  workspace.providers[0].name = '当前服务商名称';
  const [{ name, routes: [route] }] = read([{ ...service, name: '当前模型服务名称' }]);
  assert.equal(name, '当前模型服务名称');
  assert.equal(route.connectionName, '当前连接名称');
  assert.equal(route.providerName, '当前服务商名称');
  assert.equal(route.connectionId, 'shared');
});

test('unavailable connections and stale, simulated or disabled mappings never produce observed routes', () => {
  const { service, shared, read } = fixture();
  const [link] = service.channels;
  for (const candidate of [
    { ...service, listed: false },
    { ...service, tokenizer: 'example-tokenizer' },
    { ...service, channels: [{ ...link, fingerprint: 'old configuration' }] },
    { ...service, channels: [{ ...link, enabled: false }] },
    { ...service, channels: [{ ...link, simulated: true }] },
    { ...service, channels: [{ ...link, channelId: 'missing-association' }] },
  ]) assert.deepEqual(read([candidate]), []);
  shared.endpoint.frozen = true;
  assert.deepEqual(read([service]), []);
});

test('selects the current primary group and applies configured weights without filtering out mixed destinations', () => {
  const { service, shared, external, internal, unknown, read } = fixture();
  const [primary] = service.channels;
  const [backup] = external.links;
  const withBackup = { ...service, channels: [primary, { ...backup, priority: 1 }] };
  assert.deepEqual(read([withBackup])[0].routes.map(route => [route.connectionId, route.share]), [['shared', 1]]);
  shared.endpoint.frozen = true;
  const [fallback] = read([withBackup]);
  assert.equal(fallback.priority, 1);
  assert.deepEqual(fallback.routes.map(route => [route.connectionId, route.share]), [['external', 1]]);
  shared.endpoint.frozen = false;
  const weighted = { ...service, channels: [primary, { ...backup, weight: 300 }] };
  assert.deepEqual(read([weighted])[0].routes.map(route => [route.connectionId, route.weight, route.share]), [
    ['shared', 25, 0.25], ['external', 75, 0.75],
  ]);
  assert.deepEqual(read([weighted], 'latency-based-routing'), []);
  const [latency] = read([withBackup], 'latency-based-routing');
  assert.equal(latency.strategy, 'latency-based-routing');
  assert.deepEqual(latency.routes.map(route => [route.share, route.weight]), [[1, undefined]]);
  assert.deepEqual(read([{ ...service, channels: [primary, ...internal.links] }]), []);
  assert.deepEqual(read([{ ...service, channels: [primary, ...unknown.links] }]), []);
});

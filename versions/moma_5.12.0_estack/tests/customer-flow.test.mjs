import assert from 'node:assert/strict';
import test from 'node:test';
import { thirdPartyObservationServices } from '../src/admin-v2/customer-flow-service-routes.js';
import { channelFingerprint } from '../src/admin-v2/provider-channels.js';
import { DEFAULT_ROUTING_STRATEGY } from '../src/admin-v2/service-routing-strategies.mjs';
import { beijing, demoCallUser, lookupDemoTenants } from '../src/admin-v2/customer-analysis-demo.js';

test('tenant lookup accepts the stable tenant ID and its displayed alias without conflating user IDs', () => {
  const tenant = lookupDemoTenants('tenantId', ' DEMO-7 ')[0];
  assert.equal(tenant.name, beijing);
  for (const [field, value] of [['tenantId', tenant.displayId], ['userId', demoCallUser.id], ['userId', demoCallUser.label]]) {
    assert.deepEqual(lookupDemoTenants(field, value), [tenant], value);
  }
  for (const [field, value] of [['tenantId', demoCallUser.id], ['tenantId', 'demo-'], ['userId', tenant.id]]) {
    assert.deepEqual(lookupDemoTenants(field, value), [], value);
  }
  assert.deepEqual(lookupDemoTenants('userId', 'CIDC-U-4342fc'), []);
});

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

test('a shared connection keeps the service and upstream model identities distinct', () => {
  const { service, second, shared, read } = fixture();
  const observed = read([service, second]);
  assert.deepEqual(observed.map(({ id, routes: [route] }) => [id, route.connectionId, route.upstreamModelId]), [
    [service.id, shared.endpoint.id, 'actual/chat'],
    [second.id, shared.endpoint.id, 'actual/second'],
  ]);
  const stale = { ...service, channels: [{ ...service.channels[0], fingerprint: 'obsolete' }] };
  assert.deepEqual(read([stale]), []);
});

test('a frozen primary selects the backup and mixed destinations remain excluded', () => {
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
  assert.deepEqual(read([{ ...service, channels: [primary, ...internal.links] }]), []);
  assert.deepEqual(read([{ ...service, channels: [primary, ...unknown.links] }]), []);
});

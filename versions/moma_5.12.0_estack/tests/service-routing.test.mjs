import { withAdminSession } from './admin-session-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminSeed as baseCreateAdminSeed, commitAdminState, persistModelAction } from '../src/admin-v2/store.js';
import {
  routingServices, routingChannels, serviceRoute, activeRouteVersion,
  routeSourceVersion, validateRouteConfig, routingStatus, routePreview,
} from '../src/admin-v2/service-routing.js';
import { connectionFingerprint } from '../src/admin-v2/connection-state.js';
import { canAccessPage, pageFromHash, pages } from '../src/admin-v2/navigation.mjs';
import { initialModelWorkspace } from '../server/model-repository.js';
import { routeCommandCandidates, routeCommandPayload, routeCommandConfig } from './service-route-command-fixture.mjs';
import { routeMappingAddresses } from '../src/admin-v2/service-model-mappings.js';
import { forwardingChanges } from '../src/admin-v2/service-route-forwarding.js';

const baseline = () => {
  const state = createAdminSeed(); state.models.find(item=>item.id==='model-1').serviceMode='standard'; const service = routingServices(state).find(item => item.modelId === 'model-1' && item.mode === 'standard');
  for (const endpoint of state.endpoints.filter(item=>state.modelSupplies.some(supply=>supply.modelId===service.modelId && supply.endpointId===item.id))) {endpoint.baseUrl=endpoint.baseUrl.replace(/\/$/,'')+'/chat/completions';endpoint.connectionTest={fingerprint:connectionFingerprint(endpoint),result:'通过',testedAt:'2026-01-01'};}
  const channels = routingChannels(state, service).filter(item => item.available);
  assert.ok(channels.length >= 2);
  const config = { strategy: 'weighted', autoFailover: true, channels: channels.slice(0, 2).map((item, i) => ({ supplyId: item.id, weight: i ? 30 : 70, enabled: true })) };
  return { state, service, channels, config };
};
const action = (state, service, config, operation = 'serviceRoutePublish', patch = {}) => ({ type: 'modelOperations', operation, data: { serviceId: service.id, expectedVersion: serviceRoute(state, service.id)?.activeVersion || 0, sourceVersion: routeSourceVersion(state, service), config, ...patch } });

test('rollback revalidates live channels and creates a new version without deleting history', () => {
  const { state, service, config } = baseline();
  const first = commitAdminState(state, action(state, service, config));
  const second = commitAdminState(first, action(first, service, { ...config, channels:config.channels.map((row,index)=>({...row,weight:index?70:30})) }));
  const third = commitAdminState(second, action(second, service, null, 'serviceRouteRollback', { version: 1 }));
  const route = serviceRoute(third, service.id);
  assert.equal(route.activeVersion, 3);
  assert.equal(route.versions.length, 3);
  assert.deepEqual(route.versions.slice(0, 2), serviceRoute(second, service.id).versions);
  assert.equal(activeRouteVersion(route).rollbackFrom, 1);
  third.modelSupplies.find(item => item.id === config.channels[0].supplyId).status = '已停用';
  assert.equal(routingStatus(third, service).label, '需调整');
  assert.throws(() => commitAdminState(third, action(third, service, null, 'serviceRouteRollback', { version: 1 })), /停用/);
});

test('only operators can configure service routes; generic collection writes cannot bypass validation', () => {
  const { state, service, config } = baseline();
  assert.equal(pages['service-routing'], undefined);
  for (const role of ['平台管理员', '运营人员', '运维人员', '财务人员', '只读观察员']) assert.equal(canAccessPage(role, 'service-routing'), false);
  for (const role of ['平台管理员', '运营人员']) {
    assert.equal(pageFromHash('#/admin-2/service-routing?service=old', role), 'dashboard');
    assert.equal(canAccessPage(role, 'listing-new'), true);
  }
  for (const role of ['运维人员', '财务人员', '只读观察员']) {
    assert.throws(() => commitAdminState({ ...state, currentRole: role }, action(state, service, config)), /无权/);
  }
  assert.throws(() => commitAdminState(state, { type: 'add', collection: 'serviceRoutes', record: { id: 'forged' } }), /路由管理/);
});

test('revision conflicts and storage failures retain the original route and supplied draft', () => {
  const { state, service, config } = baseline(), input = action(state, service, config), before = structuredClone(state), draft = structuredClone(config);
  const stale = { getItem: () => JSON.stringify({ ...state, revision: state.revision + 1 }), setItem: () => assert.fail('must not write') };
  assert.throws(() => persistModelAction(state, input, stale), /数据已变化/);
  const full = { getItem: () => JSON.stringify(state), setItem: () => { throw new Error('quota'); } };
  assert.throws(() => persistModelAction(state, input, full), /quota/);
  assert.deepEqual(state, before); assert.deepEqual(config, draft);
});

function createAdminSeed(...args) { return withAdminSession(baseCreateAdminSeed(...args)); }

test('minimum TPM uses real zero and respects shared RPM/TPM limits; unknown counters never become zero',()=>{
 const {state,service,config,channels}=baseline();
 const a=state.endpoints.find(row=>row.id===channels[0].endpointId),b=state.endpoints.find(row=>row.id===channels[1].endpointId);
 a.metrics={tokensPerMinute:100,requestsPerMinute:2,rpmLimit:10,tpmLimit:1000};b.metrics={tokensPerMinute:0,requestsPerMinute:1,rpmLimit:10,tpmLimit:1000};
 assert.deepEqual(routePreview(state,service,{...config,strategy:'tpm'}).map(row=>row.share),[0,100]);
 b.metrics.requestsPerMinute=10;
 assert.deepEqual(routePreview(state,service,{...config,strategy:'tpm'}).map(row=>row.share),[100,0]);
 assert.deepEqual(routePreview(state,service,config).map(row=>row.share),[100,0]);
 a.metrics.tokensPerMinute=1000;
 assert.deepEqual(routePreview(state,service,config).map(row=>row.share),[0,0]);
 delete b.metrics.requestsPerMinute;
 assert.throws(()=>validateRouteConfig(state,service,config),/实际分钟用量/);
 b.metrics.requestsPerMinute=1;b.metrics.tpmLimit=-1;
 assert.throws(()=>validateRouteConfig(state,service,config),/限额配置无效/);
});

test('channel interface routes publish together, use registered addresses, and keep earlier versions', () => {
  const state = initialModelWorkspace();
  const service = routingServices(state).find(row => row.callId === 'glm-5.3-moma');
  const route = serviceRoute(state, service.id);
  const config = routeCommandConfig(service, route);
  const channels = routeCommandCandidates(state, service);
  const channel = channels.find(row => row.id === config.channels.find(member => member.enabled && !member.backup)?.supplyId);
  const chat = '/v1/chat/completions';
  const messages = '/v1/messages';
  const responses = '/v1/responses';
  const current = routeMappingAddresses(service, channel, config);
  assert.equal(current.find(row => row.path === messages).forwarding, '原生转发');
  const submit = forwarding => commitAdminState(state, {
    type:'modelOperations', operation:'serviceRouteConfigure', modelId:service.modelId,
    data:routeCommandPayload(state, service, {...config, forwarding}, channels),
  }, '平台管理员');
  const next = submit([{path:responses, upstreamPath:chat}, {path:messages, upstreamPath:chat}]);
  const nextRoute = serviceRoute(next, service.id);
  const after = routeMappingAddresses(service, channel, activeRouteVersion(nextRoute).config);
  const changes = forwardingChanges(current, after);
  assert.equal(changes.length, 2);
  assert.equal(changes.find(row => row.path === responses).previous, undefined);
  assert.equal(changes.find(row => row.path === messages).next.url, current.find(row => row.path === chat).url);
  assert.deepEqual(nextRoute.versions.slice(0, route.versions.length), route.versions);
  assert.throws(() => submit([{path:responses, upstreamPath:responses}]), /没有匹配的上游接口/);
  assert.throws(() => submit([{path:responses, upstreamPath:chat}, {path:responses, upstreamPath:chat}]), /重复/);
  assert.throws(() => submit([{path:chat, upstreamPath:messages}]), /转换方向无效/);
});

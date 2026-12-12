import { filterCallLogs, logFilters, logMinuteRange, logWindow, shouldShowSampleLogs } from '../src/admin-v2/call-log-filters.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessPage } from '../src/admin-v2/navigation.mjs';
import { buildRequestTrace, readRequestBody } from '../src/admin-v2/call-log-detail.mjs';
import { applyLogPolicy, createCallLogSimulation, simulateLogRequest, routingDemoRequestId } from '../src/admin-v2/call-log-simulation.mjs';
import { channelHealthRows } from '../src/admin-v2/channel-health-observations.mjs';
import {
  callObservations, changeObservationTenant, filterObservations, observationFilters, observationGroups,
  observationHash, observationWindow, searchObservationIdentities, summarizeObservations,
} from '../src/admin-v2/call-observations.mjs';
import { channelHealthCatalogue } from '../src/admin-v2/channel-health-catalogue.mjs';

const now = Date.parse('2026-11-08T11:15:15+08:00');
const time = offset => new Date(now + offset).toISOString();
const base = { modelId: 'model', publicModelId: 'demo-chat', createdAt: time(-180_000), userId: 'user' };
const attempts = [
  { dispatched: true, startedAt: time(-75_000), channelId: 'a', providerId: 'provider-a', endpointId: 'ea',
    httpStatus: 429, durationMs: 4, error: 'upstream_rate_limited', usage: { input: 0, output: 0 } },
  { dispatched: true, startedAt: time(-62_000), channelId: 'b', providerId: 'provider-b', endpointId: 'eb',
    upstreamModelId: 'vendor/demo-chat-0901', httpStatus: 200, durationMs: 110, usage: { input: 12, output: 8, cached: 5 } },
];
const success = { ...base, requestId: 'req-fallback', httpStatus: 200, durationMs: 200,
  stream: true, ttftMs: 40, firstPacketMs: -1, usage: { input: 12, output: 8, cached: 5 }, attempts };
const state = {
  modelTemplates: [{ id: 'material', modelId: 'demo-model' }],
  models: [{ id: 'model', name: '示例模型', templateId: 'material', modelId: 'model-default', type: 'text' }],
  users: [{ id: 'user', name: '示例用户' }],
  apiKeys: [{ id: 'key', keyId: 'ak-fixture', name: '生产 Key', secretPreview: 'sensitive-fixture' }],
  requests: [
    { ...success, keyId: 'key' }, { ...success },
    { ...base, publicModelId: undefined, requestId: 'req-rejected', providerId: 'candidate-only', httpStatus: 0, ttftMs: -1,
      attempts: [{ dispatched: false, endpointId: 'ea', error: 'auth_rejected' }] },
    { ...base, requestId: 'req-interrupted', httpStatus: 200, streamInterrupted: true },
    { ...base, requestId: 'req-pending', httpStatus: 202, finalStatus: 'pending' },
    { ...base, requestId: 'req-canceled', httpStatus: 0, isCanceled: true },
    { ...base, requestId: 'req-legacy', httpStatus: 200,
      attempts: [{ dispatched: true, channelId: 'a', durationMs: 10, error: null }] },
  ],
};

test('maintenance and operations roles have separate log and channel access', () => {
  assert.equal(canAccessPage('运维人员', 'logs'), true);
  assert.equal(canAccessPage('运营人员', 'logs'), false);
  assert.equal(canAccessPage('运维人员', 'ops-monitoring'), true);
  assert.equal(canAccessPage('运营人员', 'ops-monitoring'), false);
  assert.equal(canAccessPage('运营人员', 'providers-health'), true);
  assert.equal(canAccessPage('运维人员', 'providers-health'), false);
  assert.equal(canAccessPage('平台管理员', 'providers-health'), true);
});

test('channel health keeps inactive inventory and filters failed upstream attempts within the same snapshot', () => {
  const inventory = channelHealthCatalogue(['a', 'b', 'idle'].map(id => ({
    id, name: id, status: id === 'idle' ? '已停用' : '已启用', provider: { id: 'provider', name: '服务商' },
    endpoint: { baseUrl: id === 'idle' ? 'https://user:secret@example.test/v1' : 'https://example.test/v1' },
    models: [{ key: id, association: { upstreamModelId: 'm', enabled: true } }],
  })));
  const attempts = inventory.slice(0, 2).map((item, index) => ({
    ...item, at: 5, outcome: index ? 'failed' : 'success', channelModelName: item.channel,
  }));
  const filters = observationFilters();
  const groups = observationGroups(attempts, 'channelModel');
  const result = channelHealthRows(inventory, groups, filters, attempts, 10);
  assert.deepEqual(result.map(row => [row.channel, row.health, row.uptime?.available ?? null]), [
    ['a', '样本不足', 100], ['b', '样本不足', 0], ['idle', '暂无观测', null],
  ]);
  assert.equal(result[2].enabledLabel, '已停用');
  assert.equal(result[0].baseUrl, 'https://example.test/v1');
  assert.equal(result[2].baseUrl, undefined);
  assert.deepEqual(channelHealthRows(inventory, [], { supply: [['provider', 'idle']] }, [], 10).map(row => row.channel), ['idle']);
  const hash = observationHash('logs', filters, { period: 'custom',
    start: new Date(0).toISOString(), end: new Date(10).toISOString(),
    supply: [['provider', 'b']], upstreamModelId: ['m'], view: 'upstream', outcome: 'failed' });
  const query = new URLSearchParams(hash.split('?')[1]);
  assert.equal(query.get('view'), 'upstream');
  assert.deepEqual(filterObservations(attempts, observationFilters(query), observationWindow(observationFilters(query))), [attempts[1]]);
});

test('channel availability counts three days of responses while health uses qualified minutes', () => {
  const [channel] = channelHealthCatalogue([{ id: 'a', name: 'a', status: '已启用', provider: { id: 'p', name: '服务商' },
    models: [{ association: { upstreamModelId: 'm', enabled: true } }] }]);
  const observations = (at, count, success, extra = {}) => Array.from({ length: count }, (_, index) => ({
    ...channel, at: Date.parse(at) + index * 100, outcome: index < success ? 'success' : 'failed', ...extra,
  }));
  const attempts = [
    ...observations('2026-11-18T12:59:00Z', 10, 10),
    ...observations('2026-11-18T23:59:00Z', 10, 0),
    ...observations('2026-11-19T00:00:00Z', 10, 8),
    ...observations('2026-11-19T00:00:05Z', 12, 0, { status: 429 }),
    ...observations('2026-11-20T09:30:00Z', 9, 0),
    ...observations('2026-11-20T09:30:20Z', 3, 0, { status: 400 }),
    ...observations('2026-11-20T09:30:20Z', 3, 0, { code: 'upstream_rate_limit' }),
    ...observations('2026-11-20T09:30:20Z', 3, 0, { outcome: 'canceled' }),
    ...observations('2026-11-21T12:00:00Z', 10, 7),
  ];
  const [row] = channelHealthRows([channel], [], {}, attempts, Date.parse('2026-11-21T13:00:00Z'));
  assert.equal(row.count, 0);
  assert.equal(row.health, '异常');
  assert.equal(row.uptime.available, 15 * 100 / 57);
  assert.deepEqual(row.uptime.periods.map(period => [period.success, period.count, period.rate]), [
    [8, 32, 25], [0, 15, 0], [7, 10, 70],
  ]);
});

test('request outcome and duration observations are independent of attempts and HTTP acceptance', () => {
  const data = callObservations(state);
  const [request, rejected, interrupted, pending, canceled] = data.requests;
  assert.equal(data.requests.length, 6);
  assert.equal(request.total, 20);
  assert.equal(request.firstPacket, null);
  assert.equal(request.ttft, 40);
  assert.equal(request.provider, 'provider-b');
  assert.equal(request.channel, 'b');
  assert.equal(request.userName, '示例用户');
  assert.equal(request.keyName, '生产 Key');
  assert.equal(request.callId, 'demo-chat');
  assert.equal(request.registeredModelId, 'demo-model');
  assert.equal(request.attempts[1].upstreamModelId, 'vendor/demo-chat-0901');
  assert.equal(request.keyDisplayId, 'ak-fixture');
  assert.equal(request.keyMasked, 'sensitiv*****ture');
  assert.equal(rejected.callId, undefined);
  assert.equal(rejected.registeredModelId, 'demo-model');
  assert.equal(rejected.keyMasked, null);
  assert.equal(rejected.provider, null);
  assert.equal(rejected.attempts.length, 0);
  assert.deepEqual([rejected, interrupted, pending, canceled].map(row => row.outcome), ['failed', 'failed', 'pending', 'canceled']);
  assert.equal(summarizeObservations(data.requests).failureRate, 50);
  assert.ok(!JSON.stringify(data).includes('sensitive-fixture'));
  assert.equal(data.attempts[0].fallback, true);
  assert.equal(data.attempts[1].outcome, 'success');
});

test('tenant scope includes anonymous calls and narrows identity searches and filters independently', () => {
  const rows = [
    { id: 'human', at: 1, tenant: 'a', tenantName: 'Tenant A', user: 'user-a', userName: 'Alex', key: 'old-key', keyName: 'App' },
    { id: 'application', at: 2, tenant: 'a', tenantName: 'Tenant A', key: 'old-key', keyName: 'App' },
    { id: 'other', at: 3, tenant: 'b', tenantName: 'Tenant B', user: 'user-b', userName: 'Alex', key: 'key-b', keyDisplayId: 'ak-b', keyName: 'App' },
  ];
  const window = { start: 0, end: 4 };
  assert.deepEqual(filterObservations(rows, { tenant: ['a'] }, window).map(row => row.id), ['human', 'application']);
  assert.deepEqual(filterObservations(rows, { tenant: ['a'], user: ['user-a'] }, window).map(row => row.id), ['human']);
  assert.deepEqual(filterObservations(rows, { tenant: ['a'], userRecord: 'uncollected' }, window).map(row => row.id), ['application']);
  assert.deepEqual(searchObservationIdentities(rows, 'user', ['a'], 'alex').items.map(item => item.id), ['user-a']);
  assert.deepEqual(searchObservationIdentities(rows, 'key', null, '').items, []);
  assert.deepEqual(searchObservationIdentities(rows, 'key', null, 'app').items, []);
  assert.deepEqual(searchObservationIdentities(rows, 'key', ['a'], 'app').items.map(item => item.id), ['old-key']);
  assert.deepEqual(searchObservationIdentities(rows, 'key', null, 'AK-B').items.map(item => item.id), ['key-b']);
  assert.equal(searchObservationIdentities(rows, 'key', ['a', 'b'], 'app', 1).hasMore, true);
  assert.deepEqual(changeObservationTenant(rows, { user: ['user-a'], key: ['old-key', 'key-b'] }, ['b']),
    { tenant: ['b'], user: null, key: ['key-b'] });
});

test('same Request ID in different customers has separate attempts and project scope', () => {
  const { requests, attempts: upstream } = callObservations({
    ...state,
    projects: [{ id: 'project-a', name: '项目 A' }, { id: 'project-b', name: '项目 B' }],
    requests: [
      { ...success, tenantId: 'a', projectId: 'project-a', httpStatus: 500 },
      { ...success, tenantId: 'a', projectId: 'project-a', updatedAt: time(-1000),
        projectRouteId: 'route-a', routeMatch: { field: 'metadata._user', ruleIndex: 0 } },
      { ...success, tenantId: 'b', projectId: 'project-b' },
      { ...success, tenantId: 'b', requestId: 'unassigned' },
    ],
  });
  assert.equal(requests.length, 3);
  assert.equal(new Set(requests.map(row => row.id)).size, 3);
  assert.equal(new Set(upstream.map(row => row.id)).size, 6);
  assert.equal(requests.find(row => row.tenant === 'a').status, 200);
  const filters = observationFilters(new URLSearchParams('period=1h&tenant=a&project=project-a'));
  const window = observationWindow(filters, now);
  const [request] = filterObservations(requests, filters, window);
  assert.equal(request.projectName, '项目 A');
  assert.deepEqual(filterObservations(upstream, filters, window).map(row => row.parentId), [request.id, request.id]);
  assert.deepEqual(buildRequestTrace(request).nodes.find(node => node.id === 'project-route').fields,
    [['项目路由 ID', 'route-a'], ['匹配字段', 'metadata._user'], ['规则序号', 1]]);
  assert.equal(filterObservations(requests, { ...filters, tenant: ['b'] }, window).length, 0);
  assert.deepEqual(filterObservations(requests, { project: ['__uncollected__'] }, window).map(row => row.requestId), ['unassigned']);
});

test('preflight errors require evidence that rejection preceded dispatch', () => {
  const { requests } = callObservations({ ...state, requests: [
    { ...base, requestId: 'blocked', httpStatus: 429, attempts: [{ dispatched: false, error: 'rate_limit_exceeded' }] },
    { ...base, requestId: 'unattributed-429', httpStatus: 429 },
    { ...success, requestId: 'blocked-after-dispatch', httpStatus: 429,
      attempts: [attempts[0], { dispatched: false, error: 'rate_limit_exceeded' }] },
    { ...base, requestId: 'unknown-dispatch', httpStatus: 429,
      attempts: [{}, { dispatched: false, error: 'rate_limit_exceeded' }] },
  ] });
  assert.deepEqual(requests.filter(row => row.preflightType).map(row => row.requestId), ['blocked']);
});

test('log policy samples only new errors and captures new bodies in the allowed project', () => {
  const initial = createCallLogSimulation(now);
  assert.equal(applyLogPolicy(initial, { ...initial.policy, projectId: 'other-project' }, now), null);
  assert.equal(applyLogPolicy(initial, { ...initial.policy, sampleRate: 0 }, now), null);
  const rejected = simulateLogRequest(initial, now + 30, { preflight: true, random: () => .90 });
  assert.equal(rejected.preflightEvents.length, initial.preflightEvents.length + 1);
  assert.equal(rejected.data.requests.length, initial.data.requests.length);
  const policy = { ...rejected.policy, captureBody: true, projectId: 'demo-log-project', sampleRate: 100 };
  const configured = applyLogPolicy(rejected, policy, now + 30);
  assert.equal(configured.data.requests.length, initial.data.requests.length);
  const accepted = simulateLogRequest(configured, now + 60, { preflight: true, random: () => .99 });
  assert.equal(accepted.data.requests[0].requestId, accepted.latestRequestId);
  const recorded = simulateLogRequest(accepted, now + 1060);
  assert.equal(readRequestBody(recorded.evidence[recorded.latestRequestId]).state, 'available');
  assert.equal(readRequestBody(recorded.evidence[routingDemoRequestId]).state, 'not-retained');
  const expired = applyLogPolicy(recorded, { ...policy, retentionDays: 1 }, now + 90_000_000);
  assert.equal(expired.preflightEvents.length, recorded.preflightEvents.length);
  assert.equal(callObservations(expired.data).requests.filter(row => row.preflightType).length, 0);
});

test('request body access and retention are checked before returning any text', () => {
  const body = { allowed: true, segments: [
    { id: 'input', state: 'expired', text: 'expired body' },
    { id: 'output', text: 'visible body' },
  ] };
  assert.deepEqual(readRequestBody({ body: { ...body, allowed: false } }), { state: 'denied', segments: [] });
  assert.deepEqual(readRequestBody({ body }).segments.map(row => [row.state, row.text]), [
    ['expired', null], ['available', 'visible body'],
  ]);
});

test('call log samples yield to recorded requests in either the default or selected date range', () => {
  const day = 86_400_000;
  const selected = { start: now - 10 * day, end: now - 9 * day };
  assert.equal(shouldShowSampleLogs([], selected, now), true);
  assert.equal(shouldShowSampleLogs([{ at: now - 1000 }], selected, now), false);
  assert.equal(shouldShowSampleLogs([{ at: selected.start }], selected, now), false);
  assert.equal(shouldShowSampleLogs([{ at: selected.end }], selected, now), true);
  assert.equal(shouldShowSampleLogs([], null, now), false);
});

test('a manual log range includes the final selected minute and limits displayed dates to 30 days', () => {
  const range = logMinuteRange(Date.parse('2026-10-01T09:00:10+08:00'), Date.parse('2026-10-31T09:00:50+08:00'));
  assert.deepEqual(range, { period: 'custom', start: '2026-10-01T01:00:00.000Z', end: '2026-10-31T01:01:00.000Z' });
  const filters = { ...logFilters(), ...range };
  const window = logWindow(filters, now);
  const rows = [{ at: window.start - 1 }, { at: window.start }, { at: window.end - 1 }, { at: window.end }];
  assert.deepEqual(filterCallLogs(rows, filters, window), rows.slice(1, 3));
  assert.equal(logMinuteRange(window.start, window.end), null);
  assert.equal(logMinuteRange(window.end, window.start), null);
});

test('log search matches a customer request ID or an upstream request ID in the attempt time window', () => {
  const sample = createCallLogSimulation(now);
  const data = callObservations(sample.data);
  const window = observationWindow({ period: '24h' }, now);
  const ids = query => filterCallLogs(data.attempts, { query }, window, true).map(row => [row.requestId, row.index]);
  assert.deepEqual(ids(' UP-D-ROUTE-001 '), [[routingDemoRequestId, 4]]);
  assert.deepEqual(ids(routingDemoRequestId), [1, 2, 3, 4].map(index => [routingDemoRequestId, index]));
  assert.deepEqual(filterCallLogs(data.requests, { query: 'up-D-ROUTE-001' }, window), []);
  const preflight = data.requests.filter(row => row.preflightType);
  const matching = filterCallLogs(preflight, logFilters(new URLSearchParams('errorCode=auth_rejected')), window);
  assert.deepEqual(matching.map(row => row.code), ['auth_rejected']);
  assert.deepEqual(filterCallLogs(data.requests, logFilters(new URLSearchParams('request=req-73F2')), window)
    .map(row => row.requestId), ['req-73F2']);
});

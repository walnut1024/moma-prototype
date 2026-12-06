import { filterCallLogs, logFilters } from '../src/admin-v2/call-log-filters.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { sections, pages, canAccessPage } from '../src/admin-v2/navigation.mjs';
import { buildRequestTrace, readRequestBody } from '../src/admin-v2/call-log-detail.mjs';
import { applyLogPolicy, createCallLogSimulation, simulateLogRequest, routingDemoRequestId } from '../src/admin-v2/call-log-simulation.mjs';
import { channelHealthPerformance, channelHealthRows, channelHealthSampleObservations } from '../src/admin-v2/channel-health-observations.mjs';
import {
  attemptCapacity, attemptsForMetric, callObservations, changeObservationTenant, compareLogRows, filterObservations, logCsv, observationBuckets,
  observationFilters, observationGroups, observationHash, observationWindow,
  searchObservationIdentities, summarizeObservations,
} from '../src/admin-v2/call-observations.mjs';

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

test('channel health ignores retired request filters while keeping upstream model scope', async () => {
  const { channelHealthObservationFilters } = await import('../src/admin-v2/channel-health-observations.mjs');
  const filters = channelHealthObservationFilters(new URLSearchParams(
    'tenant=old-tenant&project=old-project&purpose=customer&upstreamModelId=upstream',
  ));
  const observed = [
    { at: now - 1, purpose: 'customer', tenant: 'tenant', project: 'project', upstreamModelId: 'upstream' },
    { at: now - 1, purpose: 'diagnostic', upstreamModelId: 'upstream' },
    { at: now - 1, purpose: 'diagnostic', upstreamModelId: 'another' },
  ];
  assert.equal(filters.period, '24h');
  assert.deepEqual(filterObservations(observed, filters, observationWindow(filters, now)), observed.slice(0, 2));
  assert.equal(observationHash('providers-health', filters), '#/admin-2/providers-health?period=24h&upstreamModelId=upstream');
});

test('channel health keeps inactive inventory and filters failed upstream attempts within the same snapshot', async () => {
  const { channelHealthRows } = await import('../src/admin-v2/channel-health-observations.mjs');
  const { channelHealthCatalogue } = await import('../src/admin-v2/channel-health-catalogue.mjs');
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

test('channel availability counts three days of responses while health uses qualified minutes', async () => {
  const { channelHealthRows } = await import('../src/admin-v2/channel-health-observations.mjs');
  const { channelHealthCatalogue } = await import('../src/admin-v2/channel-health-catalogue.mjs');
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

test('channel health advances the three-day window at Beijing midnight', async () => {
  const { channelHealthRows } = await import('../src/admin-v2/channel-health-observations.mjs');
  const channel = { channelModel: 'channel-model', enabled: false };
  const midnight = Date.parse('2027-01-01T00:00:00+08:00');
  const start = Date.parse('2026-12-30T00:00:00+08:00');
  const attempts = [
    ...Array.from({ length: 10 }, (_, index) => ({ ...channel, at: start - 1 - index, outcome: 'failed' })),
    ...Array.from({ length: 10 }, (_, index) => ({ ...channel, at: start + index, outcome: 'success' })),
  ];
  const [before] = channelHealthRows([channel], [], {}, attempts, midnight - 1);
  const [after] = channelHealthRows([channel], [], {}, attempts, midnight);
  assert.equal(before.health, '异常');
  assert.equal(after.health, '健康');
  assert.equal(after.uptime.available, 50);
  assert.equal(after.enabledLabel, '已停用');
});

test('channel trends use per-request P50 and cache telemetry from the upstream attempt', async () => {
  const records = [[100, 2, 1, 0], [200, 10, 2, 10], [900, 900, 30, undefined]].map(([ttftMs, output, duration, cached], index) => ({
    ...base, requestId: 'channel-metric-' + index, usage: { input: 100, cached: 90 },
    attempts: [{ dispatched: true, startedAt: time(index), status: 'success', ttftMs,
      generationDurationMs: duration * 1000, usage: { input: 10 + index * 10, output, cached } }],
  }));
  const rows = callObservations({ ...state, requests: records }).attempts;
  assert.deepEqual(rows.map(row => row.cached), [0, 10, null]);
  assert.deepEqual(channelHealthPerformance(rows), { ttft: 200, otps: 5, cacheRate: 100 / 3 });
  assert.deepEqual(channelHealthPerformance(rows.slice(2)), { ttft: 900, otps: 30, cacheRate: null });
});

test('channel health simulation compares upstream channels and covers all four health states', async () => {
  const { channelHealthPerformance, channelHealthRows } = await import('../src/admin-v2/channel-health-observations.mjs');
  for (const clock of [now, Date.parse('2026-11-08T23:55:00Z')]) {
    const simulation = createCallLogSimulation(clock, { channelTrend: true });
    const { attempts } = callObservations(simulation.data);
    const filters = { ...observationFilters(), ...simulation.channelTrendFilters };
    const window = observationWindow(filters, clock);
    const observed = filterObservations(attempts, filters, window);
    const rows = channelHealthRows(simulation.channelTrendCatalogue, observationGroups(observed, 'channelModel'), filters, attempts, clock);
    assert.equal(rows.length, 6);
    assert.equal(new Set(rows.map(row => row.provider)).size, 3);
    assert(rows.every(row => typeof row.baseUrl === 'string' && URL.canParse(row.baseUrl) && !row.baseUrl.includes('.example.invalid')));
    assert.equal(new Set(rows.map(row => row.upstreamModelId)).size, 3);
    assert.equal(rows.filter(row => row.upstreamModelId === 'deepseek-v4-pro').length, 3);
    assert.deepEqual(rows.filter(row => row.upstreamModelId === 'deepseek-v4-pro').map(row => row.uptime.available).sort((a, b) => a - b),
      [70 * 100 / 86, 71 * 100 / 74, 92 * 100 / 94]);
    assert.deepEqual(rows.find(row => row.channelName === '直连主线').costs[0].items.map(item => item.amount),
      [2_200_000, 8_800_000]);
    for (const row of rows) {
      assert.equal(row.costs[0].items.length, 2);
      assert(row.costs[0].items.every(item => item.amount > 0));
      const trend = observationBuckets(observed.filter(attempt => attempt.channelModel === row.id), window, 'day')
        .filter(bucket => bucket.rows.length).map(bucket => channelHealthPerformance(bucket.rows));
      if (row.endpoint === 'demo-health-ark-reserve') {
        assert.equal(row.enabledLabel, '已停用');
        assert.equal(row.health, '暂无观测');
        assert.equal(row.uptime, undefined);
        assert.deepEqual([row.ttft, row.otps, row.cacheRate], [null, null, null]);
        assert.equal(trend.length, 0);
      } else {
        assert.equal(row.enabledLabel, '已启用');
        assert.equal(row.health, row.channelName === '直连备线' ? '异常' : row.upstreamModelId === 'deepseek-v4-flash' ? '样本不足' : '健康');
        assert.equal(row.uptime.periods.filter(period => Number.isFinite(period.rate)).length, 3);
        assert.equal(trend.length, 3);
        assert(trend.every(bucket => [bucket.ttft, bucket.otps, bucket.cacheRate].every(Number.isFinite)));
      }
    }
  }
  assert.equal(createCallLogSimulation(now).channelTrendCatalogue, undefined);
});

test('channel health samples use registered fixture identities and defer to recent or selected observations', () => {
  const hour = 3_600_000;
  const registered = (provider, channel, upstreamModelId) => ({
    provider, providerName:provider, channel, channelName:channel, endpoint:channel, upstreamModelId,
    channelModel:JSON.stringify([provider, channel, upstreamModelId]), enabled:true,
  });
  const ark = registered('provider-ark-official', 'supplier-review-CH-201', 'doubao-pro');
  const moma = registered('provider-moma', 'showcase-channel-moma-self', 'glm-5.3');
  const user = registered(ark.provider, ark.channel, 'custom-model');
  const video = registered(ark.provider, 'supplier-review-CH-204', 'doubao-seedance-2-0-260128');
  const catalogue = [ark, moma, user, video];
  const recent = { ...ark, id:'actual-recent', at:now - 48 * hour, outcome:'success', status:200 };
  const old = { ...moma, id:'actual-older', at:now - 100 * hour, outcome:'success', status:200 };
  const window = { start:now - 24 * hour, end:now };
  const recorded = [recent, old];
  const result = channelHealthSampleObservations(catalogue, recorded, window, now);
  assert.deepEqual(result, channelHealthSampleObservations(catalogue, recorded, window, now));
  assert.deepEqual([...result.sampleGroups], [moma.channelModel]);
  assert.deepEqual(result.attempts.slice(0, 2), recorded);
  assert(result.attempts.slice(2).every(row => row.channel === moma.channel && row.upstreamModelId === moma.upstreamModelId && row.source === '模拟观测'));
  const rows = filterObservations(result.attempts, {}, window);
  const displayed = channelHealthRows(catalogue, observationGroups(rows, 'channelModel'), {}, result.attempts, now);
  assert.equal(displayed.find(row => row.id === ark.channelModel).uptime.available, 100);
  assert.equal(displayed.find(row => row.id === ark.channelModel).ttft, null);
  const sample = displayed.find(row => row.id === moma.channelModel);
  assert(sample.uptime.available > 90 && sample.uptime.available < 100);
  assert(['健康', '异常'].includes(sample.health));
  assert(sample.ttft > 100 && sample.otps > 40 && sample.cacheRate > 20 && sample.cacheRate < 80);
  const trend = observationBuckets(rows, window, 'hour').filter(bucket => bucket.rows.length)
    .map(bucket => channelHealthPerformance(bucket.rows));
  assert(trend.length > 20 && new Set(trend.map(point => point.ttft)).size > 5);
  assert.equal(channelHealthSampleObservations(catalogue, recorded, { ...window, start:now - 120 * hour }, now).attempts, recorded);
  assert.equal(channelHealthSampleObservations(catalogue, recorded, { start:now - 120 * hour, end:now - 96 * hour }, now).attempts, recorded);
  assert.equal(channelHealthSampleObservations(catalogue, recorded, null, now).attempts, recorded);
});

test('channel health appends presentation-only samples when a custom catalogue has no recent observations', () => {
  const day = 86_400_000;
  const window = { start:now - day, end:now };
  const custom = { provider:'custom-supplier', providerName:'现有服务商', channel:'custom-channel', channelName:'实际连接',
    endpoint:'custom-channel', upstreamModelId:'custom-model', channelModel:'["custom-supplier","custom-channel","custom-model"]' };
  for (const attempts of [[], [{ ...custom, id:'aged', at:now - 5 * day, status:200, outcome:'success' }]]) {
    const result = channelHealthSampleObservations([custom], attempts, window, now);
    const [actual, ...examples] = result.catalogue;
    assert.equal(actual, custom);
    assert.equal(examples.length, 4);
    assert(examples.every(row => row.exampleConnection && row.channelName.includes(' - ') && new URL(row.baseUrl).hostname.endsWith('.example.invalid')));
    assert.deepEqual(examples.map(row => row.channelModel), [...result.sampleGroups]);
    assert.deepEqual(result.attempts.slice(0, attempts.length), attempts);
    assert.deepEqual(channelHealthSampleObservations(result.catalogue, attempts, window, now), result);
    const groups = observationGroups(filterObservations(result.attempts, {}, window), 'channelModel');
    const rows = channelHealthRows(result.catalogue, groups, {}, result.attempts, now);
    assert.equal(rows[0].id, custom.channelModel);
    assert.equal(rows[0].health, '暂无观测');
    assert(rows.filter(row => row.exampleConnection).every(row => [row.ttft, row.otps, row.cacheRate, row.uptime.available].every(Number.isFinite)));
  }
  const recorded = [{ ...custom, id:'recent', at:now - 2 * day, status:200, outcome:'success' }];
  const result = channelHealthSampleObservations([custom], recorded, window, now);
  assert.deepEqual(result.catalogue, [custom]);
  assert.equal(result.attempts, recorded);
  assert.equal(result.sampleGroups.size, 0);
});

test('maintenance navigation keeps model routes and global routing settings', () => {
  const { items } = sections.find(section => section.id === 'gateway');
  assert.deepEqual(items.map(item => item.id), ['gateway', 'global-routing']);
  assert.equal(pages.logs.groupId, 'runtime');
  assert.deepEqual(items.flatMap(item => item.children.map(([id]) => id)), ['routes', 'global-routing']);
  assert.equal(canAccessPage('运维人员', 'logs'), true);
  assert.equal(canAccessPage('运营人员', 'logs'), false);
  for (const id of ['monitoring', 'alerts', 'incidents', 'sla']) {
    assert.equal(pages[id], undefined);
    assert.equal(canAccessPage('平台管理员', id), false);
  }
  const channelManagement = sections.find(section => section.id === 'models').items.find(item => item.id === 'channels-reference');
  assert.deepEqual(channelManagement.children, [['providers-reference', '连接列表'], ['providers-health', '连接健康']]);
  assert.equal(canAccessPage('运营人员', 'providers-health'), true);
  assert.equal(canAccessPage('运维人员', 'providers-health'), false);
  assert.equal(canAccessPage('平台管理员', 'providers-health'), true);
  assert.equal(canAccessPage('平台管理员', 'channel-health'), false);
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

test('time buckets and request filters preserve half-open windows and failure conditions', () => {
  const data = callObservations(state);
  const filter = observationFilters(new URLSearchParams('period=1h'));
  const window = observationWindow(filter, now);
  const timed = filterObservations(data.attempts, filter, window);
  const buckets = observationBuckets(timed, window, 'minute');
  const failureBucket = buckets.find(bucket => bucket.rows.some(attempt => attempt.fallback));
  assert.equal(failureBucket.rows.length, 2);
  assert.deepEqual(filterObservations(data.attempts, { supply: [[null, 'a']], http: '429' },
    failureBucket).map(row => row.index), [1]);
  const failed = { ...filter, outcome: 'failed', http: '0' };
  assert.deepEqual(filterObservations(data.requests, failed, window).map(row => row.requestId), ['req-rejected']);
  assert.equal(timed.length, 2);
  assert.equal(filterObservations(data.attempts, { ...filter, query: 'req-legacy' }, window).length, 0);
  assert.equal(buildRequestTrace(data.requests.find(row => row.requestId === 'req-legacy')).recordedCount, 1);
});

test('provider and channel pairs retain their scope when serialized in observation URLs', () => {
  const rows = [
    { id: 'a-shared', provider: 'a', channel: 'shared' },
    { id: 'a-uncollected', provider: 'a' },
    { id: 'b-shared', provider: 'b', channel: 'shared' },
    { id: 'b-other', provider: 'b', channel: 'other' },
    { id: 'c-shared', provider: 'c', channel: 'shared' },
    { id: 'provider-uncollected', channel: 'shared' },
  ].map(row => ({ ...row, at: now - 1 }));
  const window = { start: now - 10, end: now };
  const filters = { ...observationFilters(), supply: [['a', null], ['b', 'shared']] };
  const ids = scope => filterObservations(rows, scope, window).map(row => row.id);
  const fromHash = hash => observationFilters(new URLSearchParams(hash.split('?')[1]));
  assert.deepEqual(ids(filters), ['a-shared', 'a-uncollected', 'b-shared']);
  assert.deepEqual(fromHash(observationHash('logs', filters)).supply, filters.supply);
  assert.deepEqual(ids(observationFilters(new URLSearchParams('provider=a,b&channel=other'))), ['b-other']);
  assert.deepEqual(ids(observationFilters(new URLSearchParams('channel=shared'))),
    ['a-shared', 'b-shared', 'c-shared', 'provider-uncollected']);
  assert.deepEqual(ids(observationFilters(new URLSearchParams('supply=[null]'))), []);
});

test('capacity uses observed minutes and keeps absent attempt usage distinct from zero', () => {
  const data = callObservations(state);
  const window = { start: now - 120_000, end: now };
  const measured = data.attempts.slice(0, 2);
  assert.deepEqual(attemptCapacity(measured, window), { averageRpm: 1, peakRpm: 2, averageTpm: 10, peakTpm: 20 });
  assert.equal(attemptCapacity([...measured, { ...measured[1], total: null }], window).peakTpm, null);
  assert.equal(attemptCapacity([measured[0]], window).peakTpm, 0);
  assert.equal(attemptCapacity([], window).averageTpm, null);
});

test('monitor counts and details share actual attempts even when the parent recovered', () => {
  const simulation = createCallLogSimulation(now);
  const data = callObservations(simulation.data);
  const window = { start: now - 15 * 60_000, end: now };
  const rows = filterObservations(data.attempts, { supply: [['demo-log-provider', 'demo-channel-A']] }, window);
  const metrics = summarizeObservations(rows);
  for (const [metric, count] of [['failed', 3], ['timeout', 2], ['rateLimit', 1]]) {
    assert.equal(metrics[metric], count);
    assert.equal(attemptsForMetric(rows, metric).length, count);
  }
  const attempt = attemptsForMetric(rows, 'failed').find(row => row.requestId === 'req-73F2');
  const parent = data.requests.find(row => row.id === attempt.parentId);
  const trace = buildRequestTrace(parent, simulation.evidence[parent.requestId]);
  assert.equal(parent.outcome, 'success');
  assert.equal(parent.channelName, '连接 B');
  assert.equal(attempt.outcome, 'failed');
  assert.equal(trace.nodes.find(node => node.id === attempt.id).attempt.channelName, '连接 A');
});

test('preflight requires an observed gateway rejection before any dispatch', () => {
  const simulation = createCallLogSimulation(now);
  const { requests } = callObservations({ ...simulation.data, requests: [...simulation.data.requests,
    { ...base, requestId: 'unattributed-429', httpStatus: 429 },
    { ...success, requestId: 'blocked-after-dispatch', httpStatus: 429,
      attempts: [attempts[0], { dispatched: false, error: 'rate_limit_exceeded' }] },
    { ...base, requestId: 'unknown-dispatch', httpStatus: 429,
      attempts: [{}, { dispatched: false, error: 'rate_limit_exceeded' }] },
  ] });
  assert.deepEqual(requests.filter(row => row.preflightType).map(row => [row.requestId, row.preflightType]),
    [['req-49C1', 'rate-limit'], ['req-49D3', 'auth'], ['req-4A92', 'parameters']]);
});

test('log sort keeps uncollected values last in both directions and breaks ties by latest time', () => {
  const rows = [
    { id: 'missing', duration: null, at: now },
    { id: 'old', duration: 20, at: now - 10 },
    { id: 'new', duration: 20, at: now - 1 },
    { id: 'zero', duration: 0, at: NaN },
  ];
  const sort = (field, direction) => [...rows].sort((a, b) => compareLogRows(a, b, field, direction)).map(row => row.id);
  assert.deepEqual(sort('duration', 1), ['zero', 'new', 'old', 'missing']);
  assert.deepEqual(sort('duration', -1), ['new', 'old', 'zero', 'missing']);
  assert.deepEqual(sort('at', -1), ['missing', 'new', 'old', 'zero']);
});

test('CSV keeps missing and zero distinct, quotes names and prevents formula execution', () => {
  assert.equal(logCsv([['连接,"A"', null, 0, '  =formula']]), '\ufeff"连接,""A""","","0","\'  =formula"');
});

test('the routing demo shows group retry, cross-group switching and backup model under one request', () => {
  const simulation = createCallLogSimulation(now);
  const parent = callObservations(simulation.data).requests.find(row => row.requestId === routingDemoRequestId);
  const trace = buildRequestTrace(parent, simulation.evidence[parent.requestId]);
  assert.equal(parent.status, 200);
  assert.equal(trace.attemptCount, 4);
  assert.deepEqual(trace.nodes.filter(row => row.attempt).map(row => row.attempt.channelName), ['连接 A','连接 B','连接 C','连接 D']);
  assert.deepEqual(trace.nodes.filter(row => row.attempt).map(row => row.attempt.upstreamModelId), [
    'deepseek-v4-pro','deepseek-v4-pro','deepseek-v4-pro','deepseek-v4-flash',
  ]);
  assert.deepEqual(trace.nodes.filter(row => ['group-retry','group-switch','model-fallback'].includes(row.id)).map(row => row.label), [
    '组内重试','跨组切换','切换备用模型服务',
  ]);
});

test('channel model separates the actually selected upstream and computes performance only from measured samples', () => {
  const simulation = createCallLogSimulation(now);
  const upstream = callObservations(simulation.data).attempts.filter(row => row.requestId === routingDemoRequestId);
  const groups = observationGroups(upstream, 'channelModel');
  const backup = groups.find(row => row.name.includes('deepseek-v4-flash'));
  assert.equal(groups.length, 4);
  assert.equal(backup.rows[0].index, 4);
  assert.equal(backup.rows[0].project, 'demo-log-project');
  assert.equal(backup.rows[0].purpose, 'diagnostic');
  assert.equal(channelHealthPerformance(upstream).ttft, 214);
  assert.equal(channelHealthPerformance(upstream).otps, 44_000 / 180);
  assert.equal(channelHealthPerformance(upstream.slice(0, 3)).otps, null);
  assert.equal(attemptsForMetric(upstream, 'otps')[0].id, backup.rows[0].id);
  const [interrupted] = callObservations({ ...simulation.data, requests: [{
    ...simulation.data.requests[0],
    attempts: [{ ...simulation.data.requests[0].attempts[3], status: 'success', streamInterrupted: true }],
  }] }).attempts;
  assert.equal(interrupted.status, 200);
  assert.equal(interrupted.outcome, 'failed');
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
  let capped = applyLogPolicy(initial, { ...policy, maxSamples: 100 }, now);
  for (let index = 1; index <= 100; index++) {
    capped = simulateLogRequest(capped, now + index * 1000, { preflight: true, random: () => 0 });
  }
  assert.equal(capped.preflightEvents.length, 103);
  assert.equal(callObservations(capped.data).requests.filter(row => row.preflightType).length, 100);
  assert.equal(capped.data.requests.some(row => row.requestId === 'req-49C1'), false);
});

test('a sorted attempt links to its original parent node even without an upstream ID', () => {
  const simulation = createCallLogSimulation(now);
  const { requests, attempts: upstream } = callObservations(simulation.data);
  const parent = requests.find(row => row.requestId === 'req-73F2');
  const trace = buildRequestTrace(parent, simulation.evidence[parent.requestId]);
  const selected = upstream.filter(row => row.parentId === parent.id).sort((a, b) => compareLogRows(a, b, 'index', -1));
  assert.deepEqual(selected.map(row => trace.nodes.find(node => node.id === row.id)?.attempt.index), [2, 1]);
  assert.equal(selected[1].upstreamRequestId, undefined);
  assert.equal(trace.nodes.find(node => node.id === selected[1].id).offset, 20);
  assert.equal(trace.attemptCount, 2);
  assert.equal(trace.longest.id, selected[1].id);
});

test('a closed retention simulation returns an ID without changing either history view', () => {
  const initial = createCallLogSimulation(now);
  const recorded = simulateLogRequest(initial, now);
  const closed = simulateLogRequest({ ...recorded, retainNew: false }, now + 1);
  assert.equal(closed.data, recorded.data);
  assert.equal(closed.evidence, recorded.evidence);
  assert.notEqual(closed.latestRequestId, recorded.latestRequestId);
  const { requests, attempts: upstream } = callObservations(closed.data);
  const window = observationWindow(observationFilters(undefined, '24h'), now + 2);
  const search = (rows, query) => filterObservations(rows, { query }, window);
  assert.equal(search(requests, closed.latestRequestId).length, 0);
  assert.equal(search(upstream, closed.latestRequestId).length, 0);
  assert.equal(search(requests, recorded.latestRequestId).length, 1);
  assert.equal(search(requests, 'req-73F2').length, 1);
  assert.equal(search(upstream, 'req-73F2').length, 2);
  assert.equal(readRequestBody(closed.evidence['req-61AE']).state, 'available');
  const resumed = simulateLogRequest({ ...closed, retainNew: true }, now + 2);
  assert.equal(resumed.data.requests.some(row => row.requestId === closed.latestRequestId), false);
  assert.equal(resumed.evidence[resumed.latestRequestId].traceState, 'not-retained');
});

test('trace distinguishes missing start, invalid interval and confirmed zero attempts', () => {
  const simulation = createCallLogSimulation(now);
  const { requests } = callObservations(simulation.data);
  const read = id => {
    const row = requests.find(request => request.requestId === id);
    return buildRequestTrace(row, simulation.evidence[id]);
  };
  const partial = read('req-19BF');
  assert.equal(partial.attemptCount, null);
  assert.equal(partial.recordedCount, 1);
  assert.equal(partial.nodes[0].attempt.index, 2);
  assert.equal(partial.nodes[0].offset, null);
  assert.equal(partial.nodes[0].duration, 410);
  assert.equal(partial.hasChart, false);
  assert.equal(read('req-49C1').attemptCount, 0);
  assert.equal(read('req-52C0').attemptCount, 1);
  const recovered = requests.find(row => row.requestId === 'req-73F2');
  const [first, second] = recovered.attempts;
  const untimed = buildRequestTrace({ ...recovered, attempts: [{ ...first, at: NaN }, second] });
  assert.deepEqual(untimed.nodes.filter(node => node.attempt).map(node => node.id), [first.id, second.id]);
  const interrupted = requests.find(row => row.requestId === 'req-82D1');
  assert.equal(interrupted.status, 200);
  assert.equal(interrupted.outcome, 'failed');
  const invalid = buildRequestTrace({ ...interrupted, duration: 10 });
  assert.equal(invalid.nodes[0].timingConflict, true);
  assert.equal(invalid.hasChart, false);
});

test('body permissions and per-segment retention are enforced before presentation', () => {
  const simulation = createCallLogSimulation(now);
  const body = simulation.evidence['req-61AE'].body;
  assert.deepEqual(readRequestBody({ body: { ...body, allowed: false } }), { state: 'denied', segments: [] });
  assert.equal(readRequestBody(simulation.evidence['req-73F2']).state, 'not-retained');
  const details = readRequestBody(simulation.evidence['req-52C0']);
  assert.equal(details.segments[0].state, 'expired');
  assert.equal(details.segments[0].text, null);
  assert.match(details.segments[1].text, /up-A-6C0/);
  assert.doesNotMatch(JSON.stringify(callObservations(simulation.data)), /列出三个服务巡检项/);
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

test('diagnostic project calls remain traceable with their purpose in log URLs', () => {
  const { requests, attempts: upstream } = callObservations({ ...state, requests: [
    { ...success, projectId: 'project-a', tenantId: 'a', purpose: 'customer' },
    { ...success, projectId: 'project-a', tenantId: 'a', requestId: 'probe', purpose: 'gateway-test' },
  ] });
  const scope = new URLSearchParams('tenant=a&project=project-a&period=1h');
  const customer = observationFilters(scope, 'today', ['customer']);
  const window = observationWindow(customer, now);
  assert.deepEqual(filterObservations(requests, customer, window).map(row => row.requestId), [success.requestId]);
  assert.equal(filterObservations(requests, { ...customer, project: ['unknown-project'] }, window).length, 0);
  const hash = observationHash('logs', { ...customer, purpose: ['diagnostic'] });
  const filters = observationFilters(new URLSearchParams(hash.split('?')[1]));
  assert.deepEqual(filterObservations(upstream, filters, window).map(row => row.requestId), ['probe', 'probe']);
  const all = observationHash('logs', { ...customer, purpose: null });
  assert.equal(observationFilters(new URLSearchParams(all.split('?')[1]), '24h', ['customer']).purpose, null);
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

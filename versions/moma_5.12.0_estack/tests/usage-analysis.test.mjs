import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  usagePreset, operationsPeriod, operationsPeriodFromQuery, usageValue, usageFacts, usageTotals,
  usageGroups, usageBuckets, usageCallBuckets,
} from '../src/admin-v2/usage-analysis.js';
import { userCallRows } from '../src/admin-v2/user-analysis.js';
import { userBusinessData } from '../src/business-facts.mjs';
import { createAdminSeed, parseAdminState, serializeAdminState } from '../src/admin-v2/store.js';

const now = Date.parse('2026-09-24T12:30:00+08:00');
const state = {
  models: [{ id: 'm', type: 'text' }],
  endpoints: [{ id: 'e', providerId: 'p' }],
  providers: [{ id: 'p', sourceType: 'selfHosted' }],
  requests: [],
};
const request = (id, at, tenantId, usage, extra = {}) => ({ id, requestId: id, createdAt: at, updatedAt: at, tenantId, modelId: 'm', endpointId: 'e', httpStatus: 200, usage, ...extra });
const filters = { types: ['text'], tenant: null, model: null, source: '' };

test('saved today recalculates in Beijing time and excludes future requests and unstarted buckets', () => {
  const saved = JSON.parse(JSON.stringify({ period: 'today', range: { start: '2026-09-23', end: '2026-09-23' } }));
  const restored = operationsPeriod(saved.period, saved.range, now);
  assert.deepEqual(restored, { period: 'today', range: { start: '2026-09-24', end: '2026-09-24' } });
  assert.deepEqual(operationsPeriod(saved.period, saved.range, Date.parse('2026-09-24T00:30:00+08:00')), restored);
  const facts = usageFacts({ ...state, requests: [
    request('before-now', '2026-09-24T12:29:00+08:00', 'one', { input: 10, output: 1 }),
    request('future', '2026-09-24T12:31:00+08:00', 'one', { input: 20, output: 2 }),
  ] }, restored.range, filters, now);
  assert.deepEqual(facts.current.map(row => row.id), ['before-now']);
  const buckets = usageBuckets(facts.current, facts.prior, facts.window);
  assert.equal(buckets.length, 13);
  assert.equal(buckets[0].label, '00:00');
  assert.equal(buckets.at(-1).label, '12:00');
  assert.equal(buckets.at(-1).partial, true);
  assert.equal(buckets.at(-1).end, now);
  assert.ok(buckets.every(bucket => bucket.start < now && bucket.end <= now));
  assert.equal(buckets.reduce((sum, bucket) => sum + bucket.calls, 0), 1);
});

test('customer request identity and confirmed usage reconcile', () => {
  const requests = [
    request('a', '2026-09-24T08:00:00+08:00', 'one', { input: 999_999, output: 0, cached: 100 }),
    request('a', '2026-09-24T08:00:00+08:00', 'one', { input: 999_999, output: 0, cached: 100 }, { updatedAt: '2026-09-24T08:05:00+08:00' }),
    request('b', '2026-09-24T09:00:00+08:00', 'two', { input: 1_000_000, output: 0 }),
    request('c', '2026-09-24T10:00:00+08:00', 'three', { input: 0, output: 0 }),
    request('d', '2026-09-24T11:00:00+08:00', 'four', { input: 10, output: 2 }, { httpStatus: 504 }),
    request('e', '2026-09-24T11:30:00+08:00', null, { input: 5, output: 5 }),
    request('prior', '2026-09-23T11:00:00+08:00', 'one', { input: 100, output: 20 }),
    request('late', '2026-09-23T14:00:00+08:00', 'one', { input: 100, output: 20 }),
    request('future', '2026-09-24T13:00:00+08:00', 'one', { input: 100, output: 20 }),
  ];
  const facts = usageFacts({ ...state, requests }, usagePreset('today', now), filters, now);
  assert.equal(facts.current.length, 5);
  assert.equal(facts.prior.length, 1);
  const totals = usageTotals(facts.current, ['input', 'output']);
  assert.equal(totals.calls, 5);
  assert.equal(totals.total, 2_000_009);
  assert.equal(totals.pendingCalls, 1);
  assert.equal(totals.customers, 4);
  assert.equal(totals.unknownCustomers, 1);
  assert.deepEqual(usageValue({ httpStatus: 504, usage: { input: 5, output: 6 }, usageConfirmed: true }, ['input', 'output']), { input: 5, output: 6, total: 11, complete: true });
});

test('multi-select filters and rankings keep Tokens separate from image, duration and character usage', () => {
  const models = [{ id: 'm', type: 'text' }, { id: 'img', type: 'image' }, { id: 'vid', type: 'video' }, { id: 'tts', type: 'audio', usageUnit: '字符' }, { id: 'rank', type: 'rerank' }, { id: 'video-token', type: 'video', usageUnit: 'Token' }];
  const requests = [
    request('text', '2026-09-24T08:00:00+08:00', 'one', { input: 10, output: 5 }),
    request('img', '2026-09-24T08:10:00+08:00', 'one', { images: 2 }, { modelId: 'img' }),
    request('vid', '2026-09-24T08:20:00+08:00', 'one', { seconds: 6 }, { modelId: 'vid' }),
    request('tts', '2026-09-24T08:30:00+08:00', 'one', { characters: 120 }, { modelId: 'tts' }),
    request('rank', '2026-09-24T08:40:00+08:00', 'one', { input: 7 }, { modelId: 'rank' }),
    request('video-token', '2026-09-24T08:50:00+08:00', 'one', { input: 4, output: 11 }, { modelId: 'video-token' }),
  ];
  const fixture = { ...state, models, requests }, range = usagePreset('today', now);
  const all = usageFacts(fixture, range, { ...filters, types: null }, now);
  const grouped = usageGroups(all.current, 'tenantId')[0];
  assert.equal(grouped.total, 37);
  assert.equal(grouped.calls, 6);
  const tokenBucket = usageBuckets(all.current.filter(row => row.unit === 'Token'), [], all.window).find(row => row.label === '08:00');
  assert.equal(tokenBucket.total, 37); assert.equal(tokenBucket.visual, 15);
  assert.deepEqual(grouped.units, { '张': 2, '秒': 6, '字符': 120 });
  const selected = usageFacts(fixture, range, { ...filters, types: ['visual', 'audio'] }, now);
  assert.deepEqual(selected.current.map(row => row.modelId), ['img', 'vid', 'tts', 'video-token']);
  const buckets = usageBuckets([], [], all.window);
  const calls = usageCallBuckets(selected.current, buckets).find((_, i) => buckets[i].label === '08:00');
  assert.equal(calls.total, 4); assert.equal(calls.visual, 3); assert.equal(calls.audio, 1);
});

test('user call rows use registered accounts, latest request revisions and explicit user IDs at the selected cutoff', () => {
  const registeredAt = '2026-09-20T09:00:00+08:00';
  const created = '2026-09-24T08:00:00+08:00';
  const fixture = {
    ...state,
    users: [
      { id: 'u1', name: '用户一', registeredAt },
      { id: 'u2', nickname: '用户二', registeredAt },
      { id: 'idle', registeredAt },
      { id: 'later', registeredAt: '2026-09-24T13:00:00+08:00' },
      { id: 'sample-only', registeredAt },
    ],
    accountUserIds: ['u1', 'u2', 'idle', 'later'],
    tenants: [{ id: 'tenant', ownerId: 'u1', type: '个人' }],
    apiKeys: [{ id: 'shared-key', ownerId: 'u1', createdAt: registeredAt }],
    requests: [
      request('revised', created, 'tenant', { input: 90, output: 90 }, { userId: 'u2' }),
      request('revised', created, 'tenant', { input: 10, output: 2 }, { userId: 'u1', updatedAt: '2026-09-24T08:01:00+08:00' }),
      request('revised', created, 'other-tenant', { input: 3, output: 0 }, { userId: 'u2' }),
      request('prior', '2026-09-23T23:59:59+08:00', 'tenant', { input: 3, output: 1 }, { userId: 'u1' }),
      request('unowned', created, 'tenant', { input: 500, output: 500 }, { keyId: 'shared-key' }),
      request('diagnostic', created, 'tenant', { input: 200, output: 200 }, { userId: 'u1', purpose: 'trial' }),
      request('future', '2026-09-24T12:31:00+08:00', 'tenant', { input: 400, output: 400 }, { userId: 'u1' }),
      request('future-account', created, 'tenant', { input: 20, output: 20 }, { userId: 'later' }),
      request('sample-only', created, 'tenant', { input: 60, output: 60 }, { userId: 'sample-only' }),
    ],
  };
  const data = userBusinessData(fixture, fixture.requests);
  assert.deepEqual(userCallRows(fixture, data, usagePreset('today', now), now), [
    { id: 'u1', name: '用户一', calls: 1, input: 10, output: 2, total: 12, pendingTokenCalls: 0, errorRate: 0 },
    { id: 'u2', name: '用户二', calls: 1, input: 3, output: 0, total: 3, pendingTokenCalls: 0, errorRate: 0 },
    { id: 'idle', name: 'idle', calls: 0, input: 0, output: 0, total: 0, pendingTokenCalls: 0, errorRate: null },
  ]);
  assert.equal(userCallRows(fixture, data, usagePreset('yesterday', now), now)[0].total, 4);
});

test('user call rows keep known outcomes and Token quantities separate from pending and other units', () => {
  const registeredAt = '2026-09-20T09:00:00+08:00';
  const at = '2026-09-24T08:00:00+08:00';
  const owned = (id, usage, extra = {}) => request(id, at, 'tenant', usage, { userId: 'u1', ...extra });
  const fixture = {
    ...state,
    users: [{ id: 'u1', registeredAt }, { id: 'media', registeredAt }],
    tenants: [],
    apiKeys: [],
    models: [...state.models, { id: 'embedding', type: 'embedding' }, { id: 'image', type: 'image' }],
    requests: [
      owned('success', { input: 20, output: 3 }),
      owned('confirmed-failure', { input: 2, output: 6 }, { httpStatus: 503, usageStatus: 'confirmed' }),
      owned('unconfirmed', { input: 123, output: 345 }, { usageConfirmed: false }),
      owned('canceled', { input: 1 }, { isCanceled: true }),
      owned('pending', { input: 300 }, { httpStatus: 102, finalStatus: 'pending' }),
      owned('embedding', { input: 7, output: 999 }, { modelId: 'embedding' }),
      owned('image', { images: 6 }, { modelId: 'image' }),
      owned('unknown-image', { images: 1 }, { userId: 'media', modelId: 'image', httpStatus: 102 }),
    ],
  };
  const data = userBusinessData(fixture, fixture.requests);
  assert.deepEqual(userCallRows(fixture, data, usagePreset('today', now), now), [
    { id: 'u1', name: 'u1', calls: 7, input: 30, output: 9, total: 38, pendingTokenCalls: 3, errorRate: 20 },
    { id: 'media', name: 'media', calls: 1, input: null, output: null, total: null, pendingTokenCalls: 0, errorRate: null },
  ]);
});

test('customer drill-down inherits URL dates, restores presets and bounds invalid ranges without changing the customer', () => {
  const params = new URLSearchParams('customer=tenant-gov&start=2026-09-01&end=2026-09-18'), before = params.toString();
  assert.deepEqual(operationsPeriodFromQuery(params,now),{period:'custom',range:{start:'2026-09-01',end:'2026-09-18'}});
  assert.equal(params.toString(),before);
  assert.deepEqual(operationsPeriodFromQuery(new URLSearchParams('customer=tenant-gov&period=7d&start=old&end=old'),now),operationsPeriod('7d',null,now));
  assert.deepEqual(operationsPeriodFromQuery(new URLSearchParams('customer=tenant-gov'),now),operationsPeriod('yesterday',null,now));
  assert.deepEqual(operationsPeriodFromQuery(new URLSearchParams('start=2026-09-23&end=2099-01-01'),now).range,{start:'2026-09-23',end:'2026-09-24'});
  for(const query of ['start=bad&end=bad','start=2020-01-01&end=2026-09-01','start=2026-09-20&end=2026-09-01'])assert.deepEqual(operationsPeriodFromQuery(new URLSearchParams(query),now),operationsPeriod('yesterday',null,now));
});

test('project usage counts the final revision of each customer request and keeps unattributed requests', () => {
  const at = '2026-09-24T08:00:00+08:00';
  const fixture = { ...state, requests: [
    request('same', at, 'a', { input: 1, output: 0 }, { projectId: 'pa' }),
    request('same', at, 'a', { input: 4, output: 0 }, { projectId: 'pa', updatedAt: '2026-09-24T08:01:00+08:00' }),
    request('same', at, 'b', { input: 2, output: 0 }, { projectId: 'pb' }),
    request('trial', at, 'b', { input: 99, output: 0 }, { purpose: 'metering-test' }),
    request('legacy', at, 'b', { input: 0, output: 0 }),
  ] };
  const range = usagePreset('today', now);
  const all = usageFacts(fixture, range, filters, now).current;
  assert.deepEqual(usageGroups(all, 'projectId').map(row => [row.id, row.calls, row.total]),
    [['pa', 1, 4], ['pb', 1, 2], ['__unknown__', 1, 0]]);
  assert.deepEqual(usageFacts(fixture, range, { ...filters, tenant: ['b'], project: ['__uncollected__'] }, now).current.map(row => row.id), ['legacy']);
});

test('sample calls are rebuilt separately from saved records and never assigned to new keys', t => {
  t.mock.method(Date, 'now', () => now);
  const workspace = createAdminSeed();
  const original = workspace.apiKeys.find(row => row.status === '有效');
  const recorded = request('recorded', '2026-09-24T08:00:00+08:00', 'a', { input: 2, output: 3 });
  workspace.requests.push(recorded);
  workspace.apiKeys.unshift({ ...original, id: 'user-key', keyId: 'user-key' });
  const saved = serializeAdminState(workspace);
  const persisted = JSON.parse(saved).requests;
  assert.ok(persisted.some(row => row.id === recorded.id));
  assert.ok(!persisted.some(row => row.id.startsWith('usage-demo-')));
  const restored = parseAdminState(saved).requests;
  const derived = restored.filter(row => row.id.startsWith('usage-demo-'));
  assert.ok(derived.length > 0);
  assert.ok(!derived.some(row => row.keyId === 'user-key'));
  assert.deepEqual(restored.find(row => row.id === recorded.id), recorded);
});

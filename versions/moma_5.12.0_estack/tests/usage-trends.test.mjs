import { test } from 'node:test';
import assert from 'node:assert/strict';
import { usageFacts, usageFilterOptions } from '../src/admin-v2/usage-analysis.js';
import { defaultTrend, trendSeries } from '../src/admin-v2/usage-trends.js';

const now = Date.parse('2026-10-27T12:00:00+08:00');
const range = { start: '2026-10-25', end: '2026-10-26' };
const filters = { types: null, tenant: null, model: null, channels: null, providers: [], user: null };
const req = (id, modelId, endpointId, userId, input, output, extra = {}) => ({ id, requestId: id, modelId, endpointId, userId, tenantId: userId ? `customer-${userId}` : undefined, createdAt: '2026-10-26T08:00:00+08:00', httpStatus: 200, usage: { input, output }, ...extra });
const state = {
  tenants: [{ id: 'customer-u1', name: 'Customer A' }, { id: 'customer-u2', name: 'Customer B' }],
  models: [{ id: 'm1', name: 'Model', type: 'text' }, { id: 'm2', name: 'Model', type: 'embedding' }, { id: 'img', name: 'Image', type: 'image' }],
  providers: [{ id: 'p1', name: 'Supplier' }, { id: 'p2', name: 'Supplier' }],
  endpoints: [{ id: 'e1', name: 'Channel', providerId: 'p1' }, { id: 'e2', name: 'Channel', providerId: 'p1' }, { id: 'e3', providerId: 'p2' }],
  requests: [req('a', 'm1', 'e1', 'u1', 10, 5), req('b', 'm2', 'e2', 'u2', 20), req('c', 'm1', 'e3', 'u2', 30, 7), req('d', 'img', 'e3', undefined, undefined, undefined, { usage: { images: 2 } })],
};
const get = (f = filters, s = state) => usageFacts(s, range, f, now);
const plot = (dimension, calls = false, f = filters, s = state, metric = 'total') => trendSeries(s, get(f, s), f, { ...defaultTrend(), dimension, metric }, calls);

test('supplier and channel selections count each matching request once across dimensions', () => {
  const selected = { ...filters, providers: ['p1'], channels: ['e1', 'e3'], model: ['m1'], user: ['u2'] };
  assert.deepEqual(get(selected).current.map(row => row.id), ['c']);
  assert.equal(get({ ...filters, providers: ['p1'], channels: ['e1'] }).current.length, 2);
  assert.equal(get({ ...filters, providers: [], channels: [] }).current.length, 0);
  assert.equal(get({ ...filters, model: [] }).current.length, 0);
  assert.equal(get({ ...filters, user: [] }).current.length, 0);
  const futureChannel = { ...state, endpoints: [...state.endpoints, { id: 'e4', providerId: 'p1' }], requests: [...state.requests, req('new', 'm1', 'e4', 'u1', 1, 2)] };
  assert.equal(get({ ...filters, providers: ['p1'], channels: [] }, futureChannel).current.length, 3);
});

test('supplier grouping filters final channel after retry and keeps orphan channel identity', () => {
  const fixture = { ...state, requests: [req('a', 'm1', 'e1', 'u1', 1, 2), req('a', 'm1', 'e3', 'u1', 3, 4, { updatedAt: '2026-10-26T08:01:00+08:00' }), req('old', 'm1', 'deleted', undefined, 2, 3)] };
  assert.equal(get({ ...filters, providers: ['p1'], channels: [] }, fixture).current.length, 0);
  const trend = plot('providerId', true, filters, fixture);
  assert.deepEqual(trend.total.values, [0, 2]);
  assert.ok(trend.groups.some(row => row.id === '__unknown__'));
  assert.ok(usageFilterOptions(fixture).channels.some(row => row.id === 'deleted'));
});

test('unconfirmed totals leave a gap while known input remains visible', () => {
  const fixture = { ...state, requests: [...state.requests, req('missing', 'm1', 'e1', 'u1', 5, null)] };
  const trend = plot('modelId', false, filters, fixture);
  assert.deepEqual(trend.total.values, [0, null]);
  assert.equal(trend.pending, 1);
  assert.deepEqual(trend.groups.find(row => row.id === 'm2').values, [0, 20]);
  assert.deepEqual(plot('total', false, filters, fixture, 'input').total.values, [0, 65]);
  const fractional = { ...state, requests: [req('fraction', 'm1', 'e1', 'u1', 0.5, 0)] };
  assert.deepEqual(plot('total', false, filters, fractional).total.values, [0, null]);
  assert.equal(plot('total', false, filters, fractional).pending, 1);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { usageFacts } from '../src/admin-v2/usage-analysis.js';
import { usageDistributions, usageShare } from '../src/admin-v2/usage-distributions.js';
import { usageReport } from '../src/admin-v2/usage-report.js';

test('selected, seven-day and monthly usage use the same request facts and distinct reporting windows', () => {
  const now = Date.parse('2026-11-10T10:30:00+08:00');
  const range = { start: '2026-11-09', end: '2026-11-09' };
  const filters = { types: null, tenant: null, model: null };
  const row = (id, date, modelId, input, extra) => ({ id, modelId, httpStatus: 200, usage: { input, output: 0 },
    createdAt: `2026-11-${date}T08:00:00+08:00`, ...extra });
  const state = {
    models: ['jiutian-test', 'qwen-test', 'other'].map(id => ({ id, modelId: id, type: 'text' })),
    endpoints: [], providers: [],
    requests: [
      row('month-only', '02', 'jiutian-test', 9),
      row('prior', '08', 'qwen-test', 9),
      row('paid', '09', 'qwen-test', 9, { charge: { micros: 1, currency: 'CNY' }, usageScene: 'marketplace' }),
      row('free', '09', 'other', 9, { usageBillingClass: 'free', usageScene: 'dedicated' }),
      row('internal', '09', 'other', 9, { settlement: 'internal', usageScene: 'marketplace' }),
      row('zero-charge', '09', 'other', 0, { charge: { micros: 0, currency: 'CNY' } }),
      row('incomplete', '09', 'other', 9, { usage: { input: 9 }, usageBillingClass: 'paid' }),
      row('today', '10', 'other', 500),
    ],
  };
  const facts = usageFacts(state, range, filters, now);
  const report = usageReport(state, range, facts, filters, now);
  assert.equal(report.selected.tokens, 27);
  assert.equal(report.selected.calls, 5);
  assert.equal(report.selected.pending, 1);
  assert.deepEqual(report.selected.buckets.paid, { tokens: 9, calls: 2 });
  assert.deepEqual(report.selected.buckets.free, { tokens: 9, calls: 1 });
  assert.deepEqual(report.selected.buckets.pending, { tokens: 9, calls: 2 });
  assert.deepEqual(report.selected.buckets.internal, { tokens: 9, calls: 1 });
  assert.equal(report.selected.buckets.marketplace.tokens, 9);
  assert.equal(report.weekStart, '2026-11-03');
  assert.equal(report.week.tokens, 36);
  assert.equal(report.daily.at(-1).tokens, 27);
  assert.deepEqual(report.month, { total: 5, jiutian: 1, qwen: 2, other: 2 });
  assert.equal(report.models.total, report.selected.tokens);
  assert.equal(report.providers.total, report.selected.tokens);
});

test('fact meter fields determine Token totals and customer attribution never comes from user IDs', () => {
  const at = '2026-10-26T08:00:00+08:00';
  const state = {
    models: [{ id: 'vector', type: 'embedding' }, { id: 'rank', type: 'rerank' }, { id: 'image-token', type: 'image', usageUnit: 'Token' }, { id: 'image', type: 'image' }, { id: 'text', type: 'text' }],
    endpoints: [], providers: [],
    requests: [
      { id: 'a', modelId: 'vector', tenantId: 'customer-a', userId: 'same-user', usage: { input: 8, output: 300 } },
      { id: 'b', modelId: 'rank', tenantId: 'customer-b', userId: 'same-user', usage: { input: 4 } },
      { id: 'c', modelId: 'image-token', usage: { input: 2, output: 3 } },
      { id: 'd', modelId: 'image', tenantId: null, usage: { images: 2 } },
      { id: 'e', modelId: 'text', tenantId: '', usage: { input: 1 } },
      { id: 'f', modelId: 'text', tenantId: '__unknown__', userId: 'known-user', usage: { input: 0, output: 0 } },
    ].map(row => ({ ...row, createdAt: at, updatedAt: at, httpStatus: 200 })),
  };
  const rows = usageFacts(state, { start: '2026-10-26', end: '2026-10-26' }, { types: null, tenant: null, model: null }, Date.parse('2026-10-27T00:00:00+08:00')).current;
  const share = usageShare(rows, 'modelId', 'total');
  assert.equal(share.total, 17);
  assert.equal(share.pendingCalls, 1);
  assert.equal(usageShare(rows.filter(row => ['embedding', 'rerank'].includes(row.modelType)), 'modelId', 'output').pendingCalls, 0);
  const distribution = usageDistributions(rows);
  assert.equal(distribution.customerCount, 2);
  assert.equal(distribution.unknownCustomerCalls, 4);
  assert.equal(distribution.tokenCalls, 4);
  assert.equal(distribution.pendingTokenCalls, 1);
  assert.equal(distribution.nonTokenCalls, 1);
  assert.deepEqual(distribution.tokens.map(row => row.value), [1, 3, 0, 0, 0, 0]);
});

test('customer tiers use cumulative Token thresholds and recorded bands count each request once', () => {
  const values = [1e10, 5e9, 3e9, 1e9, 1e9 - 1, 0];
  const rows = values.map((total, index) => ({
    tenantId: index, unit: 'Token', value: { total, complete: true }, usagePriceBand: '0–32K',
  })).map(row => ({ ...row, tenantId: String(row.tenantId) }));
  rows.push({ tenantId: 'no-token', unit: '秒', usagePriceBand: '1080P' });
  rows.push({ tenantId: 'pending', unit: 'Token', value: { total: 1e10, complete: false } });
  rows.push({ tenantId: 'other-band', unit: '秒', usagePriceBand: '640P' });
  const data = usageDistributions(rows);
  assert.equal(data.tokenCustomerCount, 6);
  assert.deepEqual(data.tokenCustomers.map(row => row.value), [1, 1, 1, 1, 2]);
  assert.deepEqual(data.billingBands.find(row => row.label === '0-32K'), { label: '0-32K', value: 6 });
  assert.deepEqual(data.billingBands.find(row => row.label === '1080P'), { label: '1080P', value: 1 });
  assert.deepEqual(data.billingBands.at(-1), { label: '其他', value: 2 });
  assert.equal(data.missingBillingBands, 1);
  assert.equal(data.billingBands.reduce((sum, row) => sum + row.value, 0), rows.length);
});

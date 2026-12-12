import test from 'node:test';
import assert from 'node:assert/strict';
import { APPLICATION_CONFIG, validateApplicationConfig, initialApplicationData } from '../src/mock/application-data.js';
import { createAdminSeed, loadAdminState, serializeAdminState, STORAGE_KEY } from '../src/admin-v2/store.js';
import { tenantUsageData } from '../src/usage-data.mjs';
import { overviewTimeline } from '../src/admin-v2/overview.js';

test('initial samples are independent and reloading does not refill emptied collections', () => {
  const original = structuredClone(APPLICATION_CONFIG);
  assert.doesNotThrow(validateApplicationConfig);
  initialApplicationData(0).users[0].name = 'manual';
  assert.deepEqual(APPLICATION_CONFIG, original);

  const records = new Map();
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const state = loadAdminState(storage);
  const collections = ['apiKeys', 'users', 'tenants', 'orders', 'organizations', 'tariffDictionary'];
  for (const key of collections) state[key] = [];
  storage.setItem(STORAGE_KEY, serializeAdminState(state));
  const loaded = loadAdminState(storage);
  for (const key of collections) assert.deepEqual(loaded[key], [], key);
});

test('tenant and platform totals agree after deduplication and preserve unknown usage', () => {
  const state = createAdminSeed();
  const now = new Date('2026-11-02T02:00:00Z');
  const facts = { tenantId: 'tenant-gov', modelId: 'model-1', createdAt: '2026-11-02T01:00:00Z', httpStatus: 200 };
  const known = { ...facts, id: 'one', requestId: 'req-one', usage: { input: 3, output: 2 }, durationMs: 200 };
  const unknown = { ...facts, id: 'two', requestId: 'req-two', usage: {} };
  state.requests = [known, unknown];
  const report = records => tenantUsageData({ records, models: state.models, start: '2026-11-02', end: '2026-11-02', now });
  const { summary, buckets } = report([known, unknown, known]);
  const platform = overviewTimeline(state, now.getTime()).today;
  assert.equal(summary.requests, 2);
  assert.equal(buckets.reduce((sum, bucket) => sum + bucket.requests, 0), summary.requests);
  assert.equal(summary.total, 5);
  assert.equal(platform.calls, summary.requests);
  assert.equal(platform.total, summary.total);
  assert.equal(platform.pending, 1);
  assert.equal(report([unknown]).summary.total, undefined);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { usageMetricValue, usageRanking } from '../src/tenant-usage-report.mjs';

test('detail-only per-minute counters do not silently become ranking metrics', () => {
  const group = { input: 10, output: 8, cacheHit: 6, cacheWrite: 4, cacheRead: 2 };
  const report = { summary: group, rankings: { modelId: new Map([['model', group]]) }, minutes: 2 };
  for (const metric of ['inputMinute', 'outputMinute', 'cacheReadMinute', 'cacheCreateMinute', 'explicitReadMinute']) {
    assert.ok(usageMetricValue(group, metric, undefined, report.minutes) > 0, metric);
    assert.deepEqual(usageRanking(report, 'modelId', metric), [], metric);
  }
});

test('fee rankings keep a measured zero and exclude amounts recorded only in another currency', () => {
  const paid = { fees: new Map([['CNY', 1250000], ['USD', 7000000]]) };
  const free = { fees: new Map([['CNY', 0]]) };
  const other = { fees: new Map([['USD', 3000000]]) };
  const rankings = { modelId: new Map([['free', free], ['other', other], ['paid', paid]]) };
  assert.deepEqual(usageRanking({ summary: paid, rankings }, 'modelId', 'fees', 'CNY'), [
    { id: 'paid', group: paid, amount: 1.25, share: 100 },
    { id: 'free', group: free, amount: 0, share: 0 },
  ]);
});

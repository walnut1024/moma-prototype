import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demoTenants, flash, glm, idb, usageRanks } from '../src/admin-v2/customer-analysis-demo.js';
import { customerDetailSample, customerDetailWindow } from '../src/admin-v2/customer-detail-demo.js';

const sum = (rows, value) => rows.reduce((total, row) => total + value(row), 0);

test('every demo tenant has a distinct fixed week with consistent detail and totals', () => {
  const fingerprints = new Set();
  for (const tenant of demoTenants) {
    const result = customerDetailSample(tenant, customerDetailWindow);
    fingerprints.add(result.days.map(day => day.tokens).join());
    assert.equal(result.activeDays, 7);
    assert.deepEqual(result.days.map(day => day.date), Array.from({ length: 7 }, (_, index) => `2026-11-${13 + index}`));
    assert.deepEqual(result.modelTotals.map(total => total.model), [idb, flash, glm]);
    assert.equal(result.tokens, sum(result.modelTotals, row => row.tokens));
    assert.equal(result.requests, sum(result.days, row => row.requests));
    assert.equal(result.success, sum(result.days, row => row.success));
    assert.equal(result.requests, sum(result.calls, row => row[2]));
    assert.equal(result.tokens, sum(result.calls, row => row[3]));
    assert.equal(result.requests, sum(result.requestStates, row => row[1]));
    assert.equal(result.requestStates[0][1], result.success);
    assert.ok(Math.abs(sum(result.tokenParts, row => row[1]) - result.tokens / 1e8) < .00001);
    assert.ok(Math.abs(sum(result.clientMix, row => row[1]) - 100) < .00001);
    assert.ok(result.limits.every(row => row.user === tenant.id.replace('demo-', 'demo-user-')));
    assert.ok(result.models.every(row => sum(row[8], value => value) === 100));
  }
  assert.equal(fingerprints.size, demoTenants.length);
});

test('known daily totals reconcile with the overview and fixed query results are reproducible', () => {
  const tenant = demoTenants[0];
  const first = customerDetailSample(tenant, customerDetailWindow);
  assert.deepEqual(first, customerDetailSample(tenant, customerDetailWindow));
  assert.equal(first.days.find(day => day.date === '2026-11-19').tokens, Math.round(Number(tenant.liveTokens) * 1e8));
  const rankedVolume = usageRanks.find(([name]) => name === tenant.name)[2];
  assert.equal(first.days.find(day => day.date === '2026-11-18').tokens, Math.round(Number(rankedVolume) * 1e8));
});

test('day and model queries keep compatible observations and exclude empty ranges', () => {
  const tenant = demoTenants[6];
  const range = { start: '2026-11-17', end: '2026-11-17' };
  const all = customerDetailSample(tenant, range);
  const model = customerDetailSample(tenant, range, name => name === flash);
  assert.equal(model.activeDays, 1);
  assert.deepEqual(model.modelTotals, all.modelTotals.filter(total => total.model === flash));
  assert.deepEqual(model.calls, all.calls.filter(call => call[1] === flash));
  assert.equal(model.limits.length, 1);
  assert.equal(model.models[0][2], '100.00%');
  assert.equal(model.models[0][4], '100.00%');
  assert.ok(model.calls.every(([time, , requests, tokens, , , , , ttft, p50, p90, p99, tpot, e2e, cache]) =>
    /^2026-11-17 \d\d:\d\d:\d\d$/.test(time) && requests > 0 && tokens > 0
      && p50 <= ttft && ttft < p90 && p90 < p99 && tpot > 0 && e2e >= ttft && cache < 100));
  assert.ok(model.calls.every((call, index) => index === 0 || model.calls[index - 1][0] >= call[0]));
  for (const empty of [
    customerDetailSample(tenant, { start: '2026-12-01', end: '2026-12-01' }),
    customerDetailSample(tenant, range, () => false),
    customerDetailSample({ id: 'unregistered' }, range),
  ]) {
    assert.equal(empty.activeDays, 0);
    assert.equal(empty.requests, 0);
    assert.equal(empty.tokens, 0);
    assert.ok(Object.values(empty).filter(Array.isArray).every(rows => rows.length === 0));
  }
});

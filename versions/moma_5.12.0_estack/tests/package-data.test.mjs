import test from 'node:test';
import assert from 'node:assert/strict';
import { canShowPackageSamples, packageReportSource, packageSamples } from '../src/admin-v2/package-claim-demo.js';
import { packageReport } from '../src/admin-v2/package-order-report.js';

const now = Date.parse('2026-11-08T20:50:00+08:00');

test('package sample details restrict claims, distribution and costs to the selected tier', () => {
  const state = { tokenPackages: [], packageOrders: [] };
  const range = { start: '2026-10-10', end: '2026-11-08' };
  const all = packageReportSource(state, new URLSearchParams(), now);
  assert.equal(canShowPackageSamples(state), true);
  assert.equal(all.demo, true);
  const grouped = packageReport(all.orders, [], range, now).distribution;
  assert.equal(grouped.length, packageSamples.length);
  for (const plan of packageSamples) {
    const params = new URLSearchParams({ sample: plan.id, period: '30d' });
    const source = packageReportSource(state, params, now);
    assert.equal(source.sample.id, plan.id);
    assert.ok(source.prices.length);
    const report = packageReport(source.orders, [], range, now);
    assert.deepEqual(report.distribution, grouped.filter(row => row.label === plan.name));
    assert.ok(report.rows.length);
    assert.equal(report.rows.length, report.distribution[0].value);
    assert.equal(report.totals.tokens, plan.entitlement * report.rows.length);
    assert.equal(report.totals[plan.accountType], report.rows.length);
    assert.ok(report.rows.every(row => row.packageId === plan.id &&
      Date.parse(row.expiresAt) - Date.parse(row.createdAt) === plan.validDays * 86400000));
  }
  assert.deepEqual(state, { tokenPackages: [], packageOrders: [] });
});

test('explicit package queries and existing orders never pick up sample claims or prices', () => {
  const params = new URLSearchParams({ sample: packageSamples[0].id });
  const first = { packageId: 'actual', id: 'entitlement-a' };
  const actual = { packageOrders: [first, { packageId: 'another', id: 'entitlement-b' }] };
  assert.equal(canShowPackageSamples(actual), false);
  assert.deepEqual(packageReportSource(actual, params, now).orders, actual.packageOrders);
  params.set('package', first.packageId);
  const filtered = packageReportSource(actual, params, now);
  assert.deepEqual(filtered.orders, [first]);
  assert.deepEqual(filtered.prices, []);
  assert.deepEqual(packageReportSource({}, params, now).orders, []);
  assert.deepEqual(packageReportSource({}, new URLSearchParams({ sample: 'unknown' }), now).orders, []);
});

test('all-package claims can be illustrated without orders, but single-tier samples require an empty loaded workspace', () => {
  const params = new URLSearchParams({ sample: packageSamples[0].id });
  const configured = { tokenPackages: [{ id: 'actual' }], packageOrders: [] };
  assert.equal(packageReportSource(configured, new URLSearchParams(), now).demo, true);
  assert.equal(canShowPackageSamples(configured), false);
  assert.equal(packageReportSource(configured, params, now).demo, false);
  for (const state of [{ storageError: 'failed' }, { loading: true }, { loadError: 'failed' }, { error: 'failed' }]) {
    assert.equal(canShowPackageSamples(state), false);
    assert.equal(packageReportSource(state, params, now).demo, false);
    assert.equal(packageReportSource(state, new URLSearchParams(), now).demo, false);
  }
});

test('package report uses Beijing acquisition dates, excludes future facts and counts distinct account types', () => {
  const range = { start: '2026-11-07', end: '2026-11-08' };
  const orders = [
    { id: 'prior-active', packageId: 'a', createdAt: '2026-11-06T15:59:59Z', expiresAt: '2026-12-07T00:00:00Z' },
    { id: 'first', packageId: 'a', createdAt: '2026-11-06T16:00:00Z', accountType: 'individual', userId: 'one', entitlement: 100, used: 0, amount: 0 },
    { id: 'repeat', packageId: 'a', createdAt: '2026-11-07T16:00:00Z', accountType: 'individual', userId: 'one', entitlement: 200, used: 150 },
    { id: 'expires', packageId: 'b', createdAt: '2026-11-08T10:00:00Z', expiresAt: '2026-11-08T12:00:00Z',
      accountType: 'enterprise', userId: 'employee-a', tenantId: 'team-a', entitlement: 400, used: 200, status: '生效中' },
    { id: 'last', packageId: 'b', createdAt: '2026-11-08T12:50:00Z',
      accountType: 'enterprise', userId: 'employee-b', tenantId: 'team-a', entitlement: 300, used: 300, status: '生效中' },
    { id: 'future', createdAt: '2026-11-08T12:51:00Z' },
    { id: 'unknown-date' },
  ];
  const before = structuredClone(orders);
  const report = packageReport(orders, [{ id: 'a', name: '个人试用' }, { id: 'b', name: '团队试用' }], range, now);
  assert.deepEqual(report.rows.map(row => row.id), ['last', 'expires', 'repeat', 'first']);
  assert.deepEqual(report.rows.map(row => [row.used, row.remaining, row.status]), [
    [300, 0, '已用完'], [200, 0, '已过期'], [150, 50, undefined], [0, 100, undefined],
  ]);
  assert.deepEqual(report.trend, [{ label: '11-07', individual: 1, enterprise: 0 }, { label: '11-08', individual: 1, enterprise: 2 }]);
  assert.deepEqual(report.distribution, [{ label: '个人试用', value: 2 }, { label: '团队试用', value: 2 }]);
  assert.deepEqual(report.totals, { individual: 2, enterprise: 2, individualAccounts: 1, enterpriseAccounts: 1, tokens: 1000, cost: null });
  assert(report.rows.every(row => row.usage === null));
  assert.deepEqual(orders, before);
});

test('single-day report uses hourly labels and leaves historical and missing measurements unknown', () => {
  const orders = [{ id: 'older', createdAt: '2026-11-06T23:59:00Z', entitlement: 100, used: 42, cost: 2.3, usage: [], accountType: 'individual' }];
  const range = { start: '2026-11-07', end: '2026-11-07' };
  const history = packageReport(orders, [], range, now);
  assert.equal(history.trend.length, 24);
  assert.deepEqual(history.trend[7], { label: '11-07 07:00', individual: 1, enterprise: 0 });
  assert.deepEqual(history.trend[23], { label: '11-07 23:00', individual: 0, enterprise: 0 });
  assert.deepEqual(history.rows.map(row => [row.used, row.remaining, row.cost, row.usage]), [[null, null, null, null]]);
  assert.deepEqual(history.totals, { individual: 1, enterprise: 0, individualAccounts: 0, enterpriseAccounts: 0, tokens: 100, cost: null });

  const today = { start: '2026-11-08', end: '2026-11-08' };
  const incomplete = packageReport([{ createdAt: '2026-11-08T00:00:00Z', used: 0, cost: 0 }], [], today, now);
  assert.equal(incomplete.trend.length, 21);
  assert.equal(incomplete.trend.at(-1).label, '11-08 20:00');
  assert.equal(incomplete.totals.tokens, null);
  assert.equal(incomplete.totals.cost, 0);
  assert.equal(incomplete.rows[0].remaining, null);
  assert.deepEqual(packageReport([], [], today, now).totals,
    { individual: 0, enterprise: 0, individualAccounts: 0, enterpriseAccounts: 0, tokens: 0, cost: 0 });
});

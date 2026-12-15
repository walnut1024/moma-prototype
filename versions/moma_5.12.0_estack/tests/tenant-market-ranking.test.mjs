import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { transform } from 'esbuild';

const entry = new URL('../tenant-xa27/tenant-preview/activity.js', import.meta.url);
const { code } = await transform(readFileSync(entry, 'utf8'), { format: 'cjs' });
const requireActivity = createRequire(entry);
const now = Date.parse('2026-12-09T04:34:00Z');
const dayMs = 86_400_000;
const beijingDate = at => new Date(at + 28_800_000).toISOString().slice(0, 10);
const dashboardDays = (days, at) => Array.from({ length: days },
  (_, index) => beijingDate(at - (days - 1 - index) * dayMs));
const trendPath = '/model-rankings/tokens/trend';
const rankingPath = '/model-rankings/tokens/ranking';

function setup(readRanking) {
  class FixedDate extends Date {
    static now() { return now; }
  }
  const dependencies = {
    '@workspace/dashboardDates': { beijingDate, dashboardDays },
    '@workspace/workspaceNavigation': {},
    './market.js': {},
    './live.js': { marketRequest: async path => {
      assert.equal(path, 'ranking');
      return readRanking();
    } },
  };
  const module = { exports: {} };
  runInNewContext(code, {
    module, Date: FixedDate,
    require: path => Object.hasOwn(dependencies, path) ? dependencies[path] : requireActivity(path),
  });
  return module.exports.activity;
}

test('empty public usage has coherent sample trends and ranked totals for each Beijing period', async () => {
  const activity = setup(() => ({ rows: [] }));
  const periods = [
    ['today', 'hourlyTrend', 13, '00:00', '12:00'],
    ['week', 'weekDayTrend', 7, '2026-12-03', '2026-12-09'],
    ['month', 'monthDayTrend', 30, '2026-11-10', '2026-12-09'],
  ];
  const totals = {};
  for (const [period, field, count, first, last] of periods) {
    const trend = await activity(trendPath, { period });
    const ranking = await activity(rankingPath, { period });
    assert.equal(trend.sample, true);
    assert.equal(ranking.sample, true);
    const buckets = trend[field];
    assert.equal(buckets.length, count);
    assert.equal(buckets[0].date, first);
    assert.equal(buckets.at(-1).date, last);
    assert.equal(new Set(buckets.map(row => row.date)).size, count);
    totals[period] = ranking.list.reduce((sum, row) => sum + row.totalTokens, 0);
    assert(ranking.list.length >= 8);
    assert(ranking.list.every(row => row.sampleLogo && row.successRate > 0 && row.successRate <= 100));
    for (const model of ranking.list) {
      const { dates, data } = model.successTrend;
      assert.deepEqual([...dates], Array.from(buckets, bucket => bucket.date));
      assert.equal(data.length, dates.length);
      assert(data.some(Number.isFinite));
      assert(data.every(rate => rate === null || (rate >= 0 && rate <= 100)));
      const rankedTokens = buckets.flatMap(bucket => bucket.modelBreakdown).filter(row => row.modelName === model.modelName)
        .reduce((sum, row) => sum + row.totalTokens, 0);
      assert.equal(model.totalTokens, rankedTokens);
    }
    assert.deepEqual(ranking, await activity(rankingPath, { period }));
  }
  assert(totals.month > totals.week && totals.week > totals.today);
});

test('stability uses weighted totals, preserves failed calls and does not fill gaps or invent hourly observations', async () => {
  const model = { id: 'a', name: 'A', maker: 'Provider', tokens: 0 };
  const activity = setup(() => ({ rows: [
    { ...model, day: '2026-12-06', calls: 1, successes: 1 },
    { ...model, day: '2026-12-08', calls: 0, successes: 0 },
    { ...model, day: '2026-12-09', calls: 99, successes: 0 },
    { ...model, id: 'b', name: 'B', day: '2026-12-07', calls: 4, successes: 3 },
  ] }));
  const [a, b] = await activity(rankingPath, { period: 'week' });
  assert.equal(a.successRate, 1);
  assert.deepEqual([...a.successTrend.data], [null, null, null, 100, null, null, 0]);
  assert.deepEqual([...b.successTrend.data], [null, null, null, null, 75, null, null]);
  const [today] = await activity(rankingPath, { period: 'today' });
  assert.deepEqual([...today.successTrend.dates], ['2026-12-09']);
  assert.deepEqual([...today.successTrend.data], [0]);
  const [month] = await activity(rankingPath, { period: 'month' });
  assert.deepEqual([...month.successTrend.dates], ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09']);
  assert.deepEqual([...month.successTrend.data], [100, null, null, 0]);
});

test('existing public records and failed requests never substitute samples', async () => {
  const activity = setup(() => ({ rows: [
    { day: '2026-12-08', id: 'actual', name: 'Actual Model', maker: 'Actual Provider', tokens: 4500, calls: 8, successes: 6, duration: 1200 },
  ] }));
  const today = await activity(rankingPath, { period: 'today' });
  assert.equal(today.length, 0);
  assert.equal(today.sample, undefined);
  const week = await activity(rankingPath, { period: 'week' });
  assert(Array.isArray(week));
  assert.equal(week.length, 1);
  assert.equal(week[0].totalTokens, 4500);
  assert.equal(week[0].successRate, 75);
  assert.equal(week[0].sampleLogo, undefined);
  assert.equal((await activity(trendPath, { period: 'week' })).sample, undefined);

  const failing = setup(() => { throw Error('offline'); });
  await assert.rejects(failing(rankingPath, { period: 'week' }), /offline/);
});

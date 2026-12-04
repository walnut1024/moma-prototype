import assert from 'node:assert/strict';
import test from 'node:test';
import { billingTestExamples, billingTestKeys, billingTestResults, billingTestServices, billingTestWindow } from '../src/admin-v2/billing-test.mjs';

const now = Date.parse('2026-12-04T04:00:00.000Z');
const minute = 60_000;
const hour = 60 * minute;
const olderRange = { period: 'custom', start: now - 48 * hour, end: now - 24 * hour };
const [qwen, glm, deepSeek] = billingTestServices;
const { launch, repricing } = billingTestExamples;

test('the launch batch reports each new model without combining repricing requests', () => {
  const groups = billingTestResults(launch, now);
  assert.equal(groups.length, 20);
  assert.equal(new Set(groups.map(({ service }) => service.callId)).size, 20);
  assert.deepEqual(groups.map(({ service }) => service.id), launch.serviceIds);
  assert.deepEqual(groups.slice(0, 3).map(({ service, requests }) => [service.id, requests.length]),
    [[qwen.id, 10], [glm.id, 3], [deepSeek.id, 4]]);
  assert.equal(groups.filter(({ outcome }) => outcome === 'passed').length, 18);
  const failures = groups.filter(({ outcome }) => outcome === 'failed');
  assert.deepEqual(failures.map(({ service }) => service.callId), [deepSeek.callId, 'wan3.0-video']);
  const [failed] = failures;
  assert.deepEqual(failed.counts, { matched: 3, difference: 1 });
  const [duplicateCharge] = failed.requests;
  assert.equal(duplicateCharge.requestId, 'req-batch-deepseek-004');
  assert.equal(duplicateCharge.status, 'difference');
  assert.equal(duplicateCharge.delta.micros, 640);
  const input = duplicateCharge.items.find(item => item.id === 'input');
  assert.deepEqual([input.estimatedQuantity, input.actualQuantity], [920, 1240]);
  assert.ok(groups.every(({ requests }) => requests.length > 0));
  const requests = groups.flatMap(group => group.requests);
  assert.equal(new Set(requests.map(row => row.requestId)).size, requests.length);
  assert.ok(requests.every(row => row.actual && row.expectedVersion === 'v1' && row.requestId.startsWith('req-batch-')));
});

test('the launch batch reconciles video seconds, image counts and speech characters at their quoted rates', () => {
  const groups = billingTestResults(launch, now);
  const examples = [
    { callId: 'wan3.0-video', outcome: 'failed', delta: 800_000,
      items: [['视频输出时长', '秒', 5, 6, 4_000_000, 4_800_000]] },
    { callId: 'qwen-image-3.0-pro', outcome: 'passed', delta: 0,
      items: [['图像输出', '张', 2, 2, 320_000, 320_000]] },
    { callId: 'qwen-audio-3.0-tts-flash', outcome: 'passed', delta: 0,
      items: [['语音合成字符数', '字符', 360, 360, 72_000, 72_000]] },
    { callId: 'minimax-h3', outcome: 'passed', delta: 0,
      items: [['视频输入时长', '秒', 4, 4, 800_000, 800_000], ['视频输出时长', '秒', 5, 5, 4_500_000, 4_500_000]] },
    { callId: 'SenseVoiceSmall', outcome: 'passed', delta: 0,
      items: [['音频输入时长', '秒', 42.5, 42.5, 42_500, 42_500]] },
  ];
  for (const { callId, outcome, delta, items } of examples) {
    const group = groups.find(({ service }) => service.callId === callId);
    assert.equal(group.outcome, outcome, callId);
    const [request] = group.requests;
    assert.deepEqual(request.items.map(item => [
      item.label, item.unit, item.estimatedQuantity, item.actualQuantity, item.expected.micros, item.actual.micros,
    ]), items, callId);
    assert.equal(request.expected.micros, items.reduce((total, item) => total + item[4], 0), callId);
    assert.equal(request.actual.micros, items.reduce((total, item) => total + item[5], 0), callId);
    assert.equal(request.delta.micros, delta, callId);
  }
});

test('repricing compares issued bills against the price at call time and applies the limit after filtering', () => {
  const [result, qwenWithoutRepricing] = billingTestResults({ ...repricing, serviceIds: [deepSeek.id, qwen.id] }, now);
  const rows = result.requests;
  assert.equal(result.outcome, 'failed');
  assert.deepEqual(result.counts, { matched: 9, difference: 1 });
  assert.equal(qwenWithoutRepricing.outcome, 'no-samples');
  assert.deepEqual(qwenWithoutRepricing.requests, []);
  assert.deepEqual(rows.map(row => row.requestId), [
    'req-billing-008', 'req-billing-007', 'req-billing-006', 'req-billing-005', 'req-billing-004',
    'req-billing-003', 'req-billing-002', 'req-billing-001', 'req-billing-013', 'req-billing-014',
  ]);
  assert.equal(rows[2].status, 'difference');
  assert.deepEqual(rows[2].delta, { micros: -1000, currency: 'CNY' });
  const latestPreChange = rows.find(row => row.requestId === 'req-billing-003');
  assert.deepEqual([latestPreChange.expectedVersion, latestPreChange.actualVersion, latestPreChange.status], ['v1', 'v1', 'matched']);
  const firstPostChange = rows.find(row => row.requestId === 'req-billing-004');
  assert.deepEqual([firstPostChange.expectedVersion, firstPostChange.actualVersion, firstPostChange.status], ['v2', 'v2', 'matched']);

  const unissuedOnly = { ...repricing, period: 'custom', start: now - 13 * minute, end: now };
  const [withoutIssuedBills] = billingTestResults(unissuedOnly, now);
  assert.deepEqual(withoutIssuedBills.requests, []);
  assert.equal(withoutIssuedBills.outcome, 'no-samples');
  assert.deepEqual(withoutIssuedBills.counts, { matched: 0, difference: 0 });
});

test('estimated charge items avoid double counting cached tokens and preserve recorded charge differences', () => {
  const rows = billingTestResults(repricing, now)[0].requests;
  const cached = rows.find(row => row.requestId === 'req-billing-005');
  assert.equal(cached.usage.input, 1280);
  assert.deepEqual(cached.items.map(item => [item.id, item.estimatedQuantity, item.expected.micros]),
    [['input', 640, 1920], ['output', 320, 2560], ['cached', 640, 640]]);
  assert.equal(cached.expected.micros, 5120);
  assert.equal(cached.actual.micros, 5120);

  const repriced = rows.find(row => row.requestId === 'req-billing-006');
  assert.equal(repriced.expectedVersion, 'v2');
  assert.equal(repriced.actualVersion, 'v1');
  assert.deepEqual(repriced.items.map(item => [item.estimatedQuantity, item.actualQuantity, item.delta.micros]),
    [[1000, 1000, -1000], [500, 500, 0], [0, 0, 0]]);

  const quantityMismatch = billingTestResults({ ...repricing, ...olderRange }, now)[0].requests
    .find(row => row.requestId === 'req-billing-011');
  const output = quantityMismatch.items.find(item => item.id === 'output');
  assert.equal(quantityMismatch.status, 'difference');
  assert.equal(output.estimatedQuantity, 310);
  assert.equal(output.actualQuantity, 308);
  assert.equal(output.expected.micros, 2480);
  assert.equal(output.actual.micros, 2464);
  assert.equal(quantityMismatch.delta.micros, -16);
});

test('time ranges filter each model before applying the request limit', () => {
  const recent = billingTestResults({ ...launch, period: '1h' }, now);
  assert.deepEqual(recent.slice(0, 3).map(({ requests }) => requests.length), [8, 3, 4]);
  assert.ok(recent.flatMap(({ requests }) => requests).every(row => Date.parse(row.createdAt) >= now - hour));
  const older = billingTestResults({ ...repricing, ...olderRange }, now);
  assert.deepEqual(older[0].requests.map(row => row.requestId), ['req-billing-011', 'req-billing-012']);
  const custom = { ...repricing, period: 'custom', start: now - 30 * minute, end: now - 21 * minute };
  assert.deepEqual(billingTestResults(custom, now)[0].requests.map(row => row.requestId),
    ['req-billing-008', 'req-billing-007']);
});

test('one API Key scopes all selected models while preserving selection order and zero-request rows', () => {
  const serviceIds = [glm.id, qwen.id, 'unknown-service', glm.id, deepSeek.id];
  const groups = billingTestResults({ ...launch, serviceIds, keyId: billingTestKeys[1].id }, now);
  assert.deepEqual(groups.map(({ service, requests }) => [service.id, requests.length]),
    [[glm.id, 0], [qwen.id, 3], [deepSeek.id, 0]]);
  assert.deepEqual(groups[1].requests.map(row => row.requestId), ['req-launch-003', 'req-launch-002', 'req-launch-001']);
  assert.deepEqual(groups[0].counts, { matched: 0, difference: 0 });
  assert.equal(groups[0].outcome, 'no-samples');
  assert.deepEqual(billingTestResults({ ...launch, serviceIds: [] }, now), []);
});

test('the latest 10, 20, or 30 requests are limited independently per model', () => {
  const groups = billingTestResults({ ...launch, requestLimit: 30 }, now);
  assert.deepEqual(groups.slice(0, 3).map(({ requests }) => requests.length), [12, 3, 4]);
  for (const { requests } of groups) {
    assert.ok(requests.slice(1).every((row, index) => row.createdAt < requests[index].createdAt));
  }
  assert.deepEqual(billingTestResults({ ...launch, requestLimit: undefined }, now), billingTestResults(launch, now));
  for (const requestLimit of [10, 20]) {
    const results = billingTestResults({ ...launch, requestLimit }, now);
    assert.deepEqual(results.map(({ requests }) => requests),
      groups.map(({ requests }) => requests.slice(0, requestLimit)));
  }
  assert.equal(billingTestResults({ ...repricing, requestLimit: 20 }, now)[0].requests.length, 20);
  const thirty = billingTestResults({ ...repricing, requestLimit: 30, period: '48h' }, now)[0].requests;
  assert.equal(thirty.length, 30);
  assert.deepEqual(thirty.slice(-2).map(row => row.requestId), ['req-billing-011', 'req-billing-012']);
  for (const requestLimit of [9, 17, 31, 10.5]) {
    assert.deepEqual(billingTestResults({ ...launch, requestLimit }, now), []);
  }
});

test('custom ranges are limited to 48 hours and cannot end in the future', () => {
  const range = { period: 'custom', start: now - 48 * hour, end: now };
  assert.deepEqual(billingTestWindow(range, now), { start: range.start, end: range.end });
  assert.equal(billingTestWindow({ ...range, start: range.start - minute }, now), null);
  assert.equal(billingTestWindow({ ...range, start: range.start + minute, end: now + minute }, now), null);
  assert.equal(billingTestWindow({ ...range, end: range.start - minute }, now), null);
  assert.equal(billingTestWindow({ ...range, end: undefined }, now), null);
});

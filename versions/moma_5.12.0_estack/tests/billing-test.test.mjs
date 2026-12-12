import assert from 'node:assert/strict';
import test from 'node:test';
import { billingTestExamples, billingTestKeys, billingTestResults, billingTestServices } from '../src/admin-v2/billing-test.mjs';

const now = Date.parse('2026-12-04T04:00:00Z');
const { launch, repricing } = billingTestExamples;

test('reconciliation uses the call-time price and charges cached input only once', () => {
  const [result] = billingTestResults(repricing, now);
  const cached = result.requests.find(row => row.requestId === 'req-billing-005');
  const quantity = id => cached.items.find(item => item.id === id).estimatedQuantity;
  assert.ok(quantity('cached') > 0);
  assert.equal(quantity('input') + quantity('cached'), cached.usage.input);
  assert.equal(cached.expected.micros, 5120);
  assert.equal(cached.actual.micros, cached.expected.micros);

  const repriced = result.requests.find(row => row.requestId === 'req-billing-006');
  assert.equal(repriced.expectedVersion, 'v2');
  assert.equal(repriced.actualVersion, 'v1');
  assert.equal(repriced.delta.micros, -1000);
  assert.equal(result.outcome, 'failed');
});

test('video charges use seconds and report the difference between measured and billed duration', () => {
  const video = billingTestResults(launch, now).find(group => group.service.callId === 'wan3.0-video');
  const [request] = video.requests;
  const [item] = request.items;
  assert.equal(item.unit, '秒');
  assert.equal(item.estimatedQuantity, 5);
  assert.equal(item.actualQuantity, 6);
  assert.equal(request.delta.micros, 800_000);
  assert.equal(video.outcome, 'failed');
});

test('filtering by Key keeps a model with no samples distinct from a successful reconciliation', () => {
  const serviceIds = ['glm-4.5', 'qwen3-32b'].map(id => billingTestServices.find(service => service.callId === id).id);
  const [empty, billed] = billingTestResults({ ...launch, serviceIds, keyId: billingTestKeys[1].id }, now);
  assert.equal(empty.outcome, 'no-samples');
  assert.deepEqual(empty.requests, []);
  assert.ok(billed.requests.length > 0);
  assert.ok(billed.requests.every(row => row.requestId.startsWith('req-launch-')));
});

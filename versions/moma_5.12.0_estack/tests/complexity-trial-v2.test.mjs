import assert from 'node:assert/strict';
import test from 'node:test';
import { predictTierSuccess } from '../src/admin-v2/complexity-trial-v2.mjs';

const request = '请用 Python 编写函数，先读取 Redis 缓存，然后将未命中的数据写入缓存。';

// Reference values from v1.113.4 tier_predictor.py and ultrafeedback_tiers.json.
// These are predicted quality probabilities, not live service observations.
test('v2 general Chinese prompt uses three cohort rows and the missing fourth tier domain mean', () => {
  assert.deepEqual(predictTierSuccess(request), {
    requestType: 'general',
    cohort: 'general|short|code=1|math=0|mc=0|intl=1',
    probabilities: [0.7926039425750072, 0.8701522651000183, 0.9020887951011245, 0.9844772976161567],
    threshold: 0.75, tier: 'SIMPLE', unmet: false,
  });
});

test('v2 chooses the lowest tier meeting the exact threshold, then the fourth if none meets it', () => {
  for (const [threshold, tier, unmet] of [
    [0, 'SIMPLE', false], [0.7926039425750072, 'SIMPLE', false],
    [0.792604, 'MEDIUM', false], [0.9, 'COMPLEX', false],
    [0.98, 'REASONING', false], [1, 'REASONING', true],
  ]) {
    const result = predictTierSuccess(request, threshold);
    assert.deepEqual([result.tier, result.unmet], [tier, unmet]);
  }
});

test('v2 English code and maths requests use independent domain and cohort statistics', () => {
  const code = predictTierSuccess('Write a Python function');
  assert.equal(code.cohort, 'code_generation|short|code=1|math=0|mc=0|intl=0');
  assert.deepEqual(code.probabilities, [0.7397031632255725, 0.8645400659780663, 0.9063389412180005, 0.9777027236462356]);
  assert.equal(code.tier, 'MEDIUM');
  const maths = predictTierSuccess('Solve the equation x = 3.');
  assert.equal(maths.cohort, 'analytical_reasoning|short|code=0|math=1|mc=0|intl=0');
  assert.deepEqual(maths.probabilities, [0.6834852773097378, 0.7697077602826611, 0.9282432509463485, 0.9899018980880182]);
  assert.equal(maths.tier, 'MEDIUM');
});

test('v2 enforces monotone probabilities and uses domain means for an unseen cohort', () => {
  const debug = predictTierSuccess('Fix this error', 0.94);
  assert.equal(debug.requestType, 'code_understanding');
  // Raw tier 3 is 0.9126002750345287, below tier 2.
  assert.deepEqual(debug.probabilities, [0.8871369780384613, 0.9484244571076544, 0.9484244571076544, 0.9844892349143327]);
  assert.equal(debug.tier, 'MEDIUM');
  const unseen = predictTierSuccess('Define SQL = A. 数据库语言');
  assert.equal(unseen.cohort, 'factual_lookup|short|code=1|math=1|mc=1|intl=1');
  assert.deepEqual(unseen.probabilities, [0.9176986537315709, 0.9494216284588605, 0.974933285601514, 0.9933650716466432]);
});

test('v2 preserves source order, Unicode word boundaries, choice case and strict non-ASCII ratio', () => {
  assert.equal(predictTierSuccess('What is probability? Write a Python script').requestType, 'code_generation');
  assert.equal(predictTierSuccess('Design a database schema').requestType, 'technical_design');
  assert.equal(predictTierSuccess('Draft an email').requestType, 'writing');
  assert.match(predictTierSuccess('写Python程序').cohort, /code=0/);
  assert.match(predictTierSuccess('a. 123456中').cohort, /mc=0\|intl=0$/);
  assert.match(predictTierSuccess('A) 12345中').cohort, /mc=1\|intl=1$/);
});

test('v2 limits request type matching to 2000 code points but computes cohort flags on the full prompt', () => {
  for (const [length, expected] of [[199, 'short'], [200, 'medium'], [799, 'medium'], [800, 'long'], [1999, 'long'], [2000, 'very_long']]) {
    assert.equal(predictTierSuccess('😀'.repeat(length)).cohort.split('|')[1], expected);
  }
  const prefix = '😀'.repeat(1500);
  assert.equal(predictTierSuccess(prefix + ' Write a Python function').requestType, 'code_generation');
  const tail = predictTierSuccess(prefix + ' '.repeat(500) + 'Write a Python function: x = 3');
  assert.equal(tail.cohort, 'general|very_long|code=1|math=1|mc=0|intl=1');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { keywordMatches, scoreComplexity } from '../src/admin-v2/complexity-trial-v1.mjs';

// Expected results from LiteLLM v1.113.4 _score_and_classify on CPython 3.12.
const prompt = '请用 Python 编写函数，先读取 Redis 缓存，然后将未命中的数据写入缓存。';
const draft = { dimensionWeights: { codePresence: 0.35, reasoningMarkers: 0.20 } };
const signals = result => Object.fromEntries(result.dimensions.map(({ key, score }) => [key, score]));

test('v1 estimates length by character count and applies the current weights to seven discrete signals', () => {
  const live = scoreComplexity(prompt);
  assert.equal(live.tokenCount, 10);
  assert.deepEqual(live.matched, []);
  assert.deepEqual(signals(live), {
    codePresence: 0.5, reasoningMarkers: 0, technicalTerms: 0, tokenCount: -1,
    simpleIndicators: 0, multiStepPatterns: 0, questionComplexity: 0,
  });
  const edited = scoreComplexity(prompt, draft);
  assert.deepEqual(signals(edited), signals(live));
  assert.equal(live.score, 0.15 - 0.10);
  assert.equal(edited.score, 0.175 - 0.10);
  assert.deepEqual([live.tier, edited.tier], ['SIMPLE', 'SIMPLE']);
  assert.deepEqual(edited.dimensions.filter(d => d.contribution), [
    { key: 'codePresence', score: 0.5, weight: 0.35, contribution: 0.175 },
    { key: 'tokenCount', score: -1, weight: 0.10, contribution: -0.10 },
  ]);
});

test('v1 and direct rules use Python word boundaries, escaping, CJK and literal phrase matching', () => {
  for (const [text, keyword, match] of [
    ['CAPITAL', 'api', false], ['API_2', 'api', false], ['éAPI', 'api', false],
    ['调用API接口', 'api', false], ['调用 API 接口', 'Api', true],
    ['我需要开发票', '发票', true], ['a𠂉z', '𠂉', true], ['xPull Requesty', 'pull request', true],
    ['a1b and xa.b', 'a.b', false], ['a.b', 'a.b', true], ['c++', 'c++', false],
  ]) assert.equal(keywordMatches(text, keyword), match, text);
});

test('v1 deduplicates technical extensions against the base list and counts distinct hits', () => {
  const settings = { customTechnicalKeywords: ['CPU', 'Redis', '缓存', 'redis'] };
  const extended = scoreComplexity(prompt, settings);
  assert.deepEqual(extended.matched, ['redis', '缓存']);
  assert.equal(signals(extended).technicalTerms, 0.5);
  for (const [text, expected] of [
    ['CPU cpu', 0], ['CPU Redis', 0.5], ['CPU GPU Redis', 0.5], ['CPU GPU Redis 使用缓存', 1],
  ]) assert.equal(signals(scoreComplexity(text, settings)).technicalTerms, expected);
});

test('v1 uses strict token cutoffs and counts astral characters as one code point', () => {
  for (const [length, expected] of [[59, -1], [60, 0], [1603, 0], [1604, 1]]) {
    const result = scoreComplexity('😀'.repeat(length));
    assert.equal(result.tokenCount, Math.floor(length / 4));
    assert.equal(signals(result).tokenCount, expected);
  }
  assert.equal(signals(scoreComplexity(prompt, { tokenThresholds: { simple: 5, complex: 9 } })).tokenCount, 1);
});

test('v1 promotes two distinct reasoning signals only when the raw score reaches simpleMedium', () => {
  const one = scoreComplexity('evaluate evaluate');
  assert.equal(signals(one).reasoningMarkers, 0.7);
  assert.equal(one.reasoningOverride, false);
  const two = scoreComplexity('evaluate logical');
  assert.deepEqual([two.score, two.tier, two.reasoningOverride], [0.15, 'REASONING', true]);
  const raised = scoreComplexity('evaluate logical', { tierBoundaries: { simpleMedium: 0.16 } });
  assert.deepEqual([raised.tier, raised.reasoningOverride], ['SIMPLE', false]);
  assert.equal(scoreComplexity('evaluate logical hi').tier, 'SIMPLE');
});

test('v1 includes equality in the higher tier and sums weighted contributions before comparing', () => {
  const medium = scoreComplexity('Python'.padEnd(60, '.'));
  const complex = scoreComplexity('Python def'.padEnd(60, '.'), draft);
  const reasoning = scoreComplexity('python def logical cpu gpu latency performance hi ????', draft);
  assert.deepEqual([medium.score, medium.tier], [0.15, 'MEDIUM']);
  assert.deepEqual([complex.score, complex.tier], [0.35, 'COMPLEX']);
  assert.deepEqual([reasoning.score, reasoning.tier, reasoning.reasoningOverride], [0.60, 'REASONING', false]);
});

test('v1 uses the four step patterns and only counts ASCII question marks above three', () => {
  for (const text of ['first read then write', 'Step ４', '123. x', 'a) x', 'Step 1. a) x']) {
    assert.equal(signals(scoreComplexity(text)).multiStepPatterns, 0.5);
  }
  assert.equal(signals(scoreComplexity('first\nthen')).multiStepPatterns, 0);
  assert.equal(signals(scoreComplexity('???？')).questionComplexity, 0);
  assert.equal(signals(scoreComplexity('????')).questionComplexity, 0.5);
  assert.equal(scoreComplexity('Write a Python function to first read the Redis cache and then cache missing data.').score, 0.315);
});

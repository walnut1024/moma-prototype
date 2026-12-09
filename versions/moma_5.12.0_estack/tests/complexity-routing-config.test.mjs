import assert from 'node:assert/strict';
import test from 'node:test';
import {
  complexityRoutingIssue, defaultComplexityRouting, HEURISTIC_DIMENSION_WEIGHTS,
  parseHeuristicKeywords, rebalanceHeuristicWeights,
} from '../src/admin-v2/complexity-routing-config.mjs';

const serviceId = 'model-service-00000000-0000-4000-8000-000000000001';

test('editing one heuristic weight pins it and proportionally distributes integer percentage points', () => {
  const weights = { codePresence: 0.30 };
  const balanced = rebalanceHeuristicWeights(weights, 'codePresence', 40);
  assert.deepEqual(balanced, {
    tokenCount: 0.09, codePresence: 0.40, reasoningMarkers: 0.21, technicalTerms: 0.21,
    simpleIndicators: 0.04, multiStepPatterns: 0.03, questionComplexity: 0.02,
  });
  assert.deepEqual(weights, { codePresence: 0.30 });
  assert.equal(rebalanceHeuristicWeights({ ...HEURISTIC_DIMENSION_WEIGHTS, tokenCount: 0 }, 'codePresence', 40).tokenCount, 0);
});

test('zero peers share points evenly with deterministic ties when the edited weight falls below 100 percent', () => {
  const pinned = rebalanceHeuristicWeights(undefined, 'codePresence', 100);
  assert.deepEqual(pinned, {
    tokenCount: 0, codePresence: 1, reasoningMarkers: 0, technicalTerms: 0,
    simpleIndicators: 0, multiStepPatterns: 0, questionComplexity: 0,
  });
  assert.deepEqual(rebalanceHeuristicWeights(pinned, 'codePresence', 69), {
    tokenCount: 0.06, codePresence: 0.69, reasoningMarkers: 0.05, technicalTerms: 0.05,
    simpleIndicators: 0.05, multiStepPatterns: 0.05, questionComplexity: 0.05,
  });
});

test('keyword fields parse comma-separated phrases and preserve the first spelling', () => {
  assert.deepEqual(parseHeuristicKeywords(' Kafka，Redis、kafka,\r\n Postgres  SQL，\n'), ['Kafka', 'Redis', 'Postgres  SQL']);
});

test('both heuristic algorithms accept keyword configuration and preserve partial scoring weights', () => {
  const config = defaultComplexityRouting();
  config.tiers.REASONING = [serviceId];
  const dimensionWeights = { codePresence: 0.34 };
  const classifier = {
    dimensionWeights, customTechnicalKeywords: ['Kafka', 'Redis'],
    keywordTierRules: [{ keywords: ['Kafka'], tier: 'REASONING' }],
  };
  for (const type of ['heuristic', 'heuristic_v2']) {
    assert.equal(complexityRoutingIssue({ ...config, classifier: { ...classifier, type } }), '');
  }
  assert.deepEqual(dimensionWeights, { codePresence: 0.34 });
});

test('keyword rules require normalized nonempty entries and a configured target tier', () => {
  const config = defaultComplexityRouting();
  const withRules = rules => ({ ...config, classifier: { ...config.classifier, keywordTierRules: rules } });
  const draftValidation = { requireConfiguredRuleTargets: false };
  for (const rule of [
    { keywords: [], tier: 'SIMPLE' },
    { keywords: ['Kafka', ' '], tier: 'SIMPLE' },
    { keywords: ['Kafka, Redis'], tier: 'SIMPLE' },
    { keywords: ['Kafka'], tier: 'UNKNOWN' },
  ]) {
    assert.match(complexityRoutingIssue(withRules([rule])), /须包含关键词和有效的目标档位/);
    assert.match(complexityRoutingIssue(withRules([rule]), draftValidation), /须包含关键词和有效的目标档位/);
  }
  const unconfiguredTarget = withRules([{ keywords: ['Kafka'], tier: 'SIMPLE' }]);
  assert.match(complexityRoutingIssue(unconfiguredTarget), /须至少配置一个模型服务/);
  assert.equal(complexityRoutingIssue(unconfiguredTarget, draftValidation), '');
  assert.match(complexityRoutingIssue({ ...config, classifier: { ...config.classifier, customTechnicalKeywords: ['Kafka', 'kafka'] } }),
    /请检查自定义技术关键词/);
  assert.equal(complexityRoutingIssue(withRules([])), '');
});

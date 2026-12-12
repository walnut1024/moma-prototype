import assert from 'node:assert/strict';
import test from 'node:test';
import { complexityRoutingIssue, defaultComplexityRouting, HEURISTIC_DIMENSION_WEIGHTS, rebalanceHeuristicWeights } from '../src/admin-v2/complexity-routing-config.mjs';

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

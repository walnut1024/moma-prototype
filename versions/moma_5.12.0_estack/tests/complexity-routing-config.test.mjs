import assert from 'node:assert/strict';
import test from 'node:test';
import { acceptsRoutingService, classifierServiceIssue, complexityRoutingIssue, defaultComplexityRouting,
  HEURISTIC_DIMENSION_WEIGHTS, rebalanceHeuristicWeights, switchClassifier } from '../src/admin-v2/complexity-routing-config.mjs';
import { resourceId } from '../src/resource-id.mjs';

test('LLM eligibility checks the declared service type, status and Chat Completions endpoint together', () => {
  const service = { listed: true, type: 'text', protocols: ['anthropic', 'openai'] };
  assert.equal(acceptsRoutingService(service), true);
  assert.equal(acceptsRoutingService({ ...service, type: 'multimodal' }), true);
  for (const type of ['image', 'audio', 'video', 'embedding', 'rerank', undefined]) {
    assert.equal(acceptsRoutingService({ ...service, type }), false);
  }
  for (const protocols of [[], null, undefined, 'openai', ['openai-responses'], ['anthropic'], ['gemini']]) {
    assert.equal(acceptsRoutingService({ ...service, protocols }), false);
  }
  assert.equal(acceptsRoutingService({ ...service, listed: false }), false);
  const catalogue = new Map([['a', service], ['b', { ...service, protocols: ['anthropic'] }]]);
  const classifier = { type: 'llm', modelServiceId: 'a', fallback: 'default_model', defaultServiceId: 'b' };
  assert.equal(classifierServiceIssue(classifier, catalogue), '');
  assert.match(classifierServiceIssue({ ...classifier, modelServiceId: 'b' }, catalogue), /Chat Completions/);
  catalogue.delete('b');
  assert.match(classifierServiceIssue(classifier, catalogue), /默认模型/);
});

test('LLM defaults and keyword rules survive switching without carrying classifier-only fields into rules', () => {
  const id = resourceId('model-service');
  const config = defaultComplexityRouting();
  const original = { type: 'heuristic', keywordTierRules: [{ keywords: ['API'], tier: 'SIMPLE' }], tokenThresholds: { simple: 21 } };
  const classifier = { ...switchClassifier(original, 'llm'), modelServiceId: id };
  assert.equal(classifier.timeoutMs, 3000);
  assert.equal(classifier.fallback, 'heuristic');
  assert.match(complexityRoutingIssue({ ...config, classifier }), /目标档位/);
  config.tiers.SIMPLE = [id];
  assert.equal(complexityRoutingIssue({ ...config, classifier }), '');
  for (const patch of [{ timeoutMs: 0 }, { timeoutMs: 0.5 }, { modelServiceId: '' }, { fallback: 'default_model' }]) {
    assert.ok(complexityRoutingIssue({ ...config, classifier: { ...classifier, ...patch } }));
  }
  assert.deepEqual(switchClassifier(classifier, 'heuristic'), original);
});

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

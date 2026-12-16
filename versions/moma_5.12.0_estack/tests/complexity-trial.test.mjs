import assert from 'node:assert/strict';
import test from 'node:test';
import { previewClassification, previewSelection, selectTrialService, trialExample, TRIAL_EXAMPLE_PROMPT } from '../src/admin-v2/complexity-trial.mjs';
import { projectTrialAccess, trialKeys, trialProjects } from '../src/admin-v2/complexity-trial-access.mjs';

const sample = '请用 Python 编写函数，先读取 Redis 缓存，然后将未命中的数据写入缓存。';
const weighted = { type: 'heuristic' };

test('example follows only the algorithm, with default scoring and a stable fictional selection', () => {
  for (const type of ['heuristic', 'heuristic_v2']) {
    const draft = { type, keywordTierRules: [{ keywords: ['Python'], tier: 'REASONING' }], successThreshold: 1,
      dimensionWeights: { codePresence: 0.35 }, tierBoundaries: { simpleMedium: 0 } };
    const { classifier, result } = trialExample(draft, 'Example service');
    const { candidates, rows, selected, ...classification } = result;
    assert.deepEqual(classifier, { type });
    assert.deepEqual(classification, previewClassification(TRIAL_EXAMPLE_PROMPT, { type }));
    assert.deepEqual(rows.map(row => row.service), candidates);
    assert.equal(new Set(candidates.map(row => row.id)).size, 2);
    assert.equal(selected, candidates[0]);
    assert.deepEqual(trialExample({ type }, '示例服务').result.selected.id, selected.id);
  }
  assert.equal(trialExample({ type: 'llm' }, 'Example service').result.cause, 'llm_classifier');
});

test('LLM preview uses keyword precedence, structured tier replies and separate failure paths', () => {
  const llm = { type: 'llm', keywordTierRules: [{ keywords: ['API'], tier: 'REASONING' }] };
  assert.deepEqual(previewClassification('API', llm, 'timeout'), { tier: 'REASONING', keywords: ['API'] });
  assert.deepEqual(previewClassification(sample, llm, 'MEDIUM'), { tier: 'MEDIUM', cause: 'llm_classifier' });
  assert.deepEqual(previewClassification(sample, llm, 'timeout'), { ...previewClassification(sample, weighted), failure: 'timeout' });
  const direct = previewClassification(sample, { ...llm, fallback: 'default_model', defaultServiceId: 'd' }, 'invalid_response');
  assert.equal(direct.tier, undefined);
  const services = [{ id: 'd', active: true }, { id: 'b', active: true }];
  assert.equal(previewSelection(direct, {}, services, {}).selected.id, 'd');
  assert.equal(previewSelection(direct, {}, services, { access: () => 'denied' }).selected, null);
  services[0].active = false;
  assert.equal(previewSelection(direct, {}, services, { fallbackId: 'b' }).selected, null);
});

test('blank or unsupported input has no result; first literal in the highest matched tier wins', () => {
  assert.equal(previewClassification('  ', weighted), null);
  assert.equal(previewClassification('test', { type: 'llm' }), null);
  const keywordTierRules = [
    { keywords: ['Java'], tier: 'MEDIUM' },
    { keywords: ['API', '发票'], tier: 'COMPLEX' },
    { keywords: ['Redis'], tier: 'COMPLEX' },
  ];
  for (const type of ['heuristic', 'heuristic_v2']) {
    const settings = { type, keywordTierRules };
    assert.deepEqual(previewClassification('java api 发票 Redis', settings), { tier: 'COMPLEX', keywords: ['API'] });
    assert.deepEqual(previewClassification('帮我开发票', settings), { tier: 'COMPLEX', keywords: ['发票'] });
    assert.equal(previewClassification('JavaScript capital 中文API', settings).keywords, undefined);
  }
});

test('the same user message uses the active classifier or valid draft, independent of the other algorithm', () => {
  const draft = { dimensionWeights: { codePresence: 0.35, reasoningMarkers: 0.20 } };
  const baseline = previewClassification(sample, weighted);
  const modified = previewClassification(sample, { ...weighted, ...draft });
  assert.equal(baseline.tier, 'SIMPLE');
  assert.equal(modified.tier, 'SIMPLE');
  assert(Math.abs(baseline.score - 0.05) < 1e-10);
  assert(Math.abs(modified.score - 0.075) < 1e-10);
  const success = previewClassification(sample, { type: 'heuristic_v2', ...draft });
  assert.equal(success.tier, 'SIMPLE');
  assert.equal(success.cohort, 'general|short|code=1|math=0|mc=0|intl=1');
  assert.deepEqual(success.probabilities.map(p => (p * 100).toFixed(2)), ['79.26', '87.02', '90.21', '98.45']);
  assert.equal(previewClassification(sample, { type: 'heuristic_v2', successThreshold: success.probabilities[1] }).tier, 'MEDIUM');
  assert.equal(previewClassification(sample, { type: 'heuristic_v2', successThreshold: 1 }).unmet, true);
});

const service = { id: 's', active: true, protocols: ['openai'] };
const backup = { ...service, id: 'backup' };
const services = [service, backup, { ...service, id: 'stopped', active: false },
  { ...service, id: 'unhealthy', channels: [{ enabled: true, reason: 'offline' }] },
  { ...service, id: 'mismatch', protocols: ['anthropic'] }];

test('only linked and eligible peers participate; selection never changes the classified tier', () => {
  const scope = { protocol: 'openai', fallbackId: 'backup' };
  const result = selectTrialService(['s', 's', 'stopped', 'missing', 'unhealthy', 'mismatch'], services, scope);
  assert.deepEqual(result.candidates, [service]);
  assert.equal(result.selected, service);
  assert.equal(selectTrialService(['mismatch'], services, scope).reason, 'endpoint');
  assert.equal(selectTrialService(['missing'], services, scope).selected, null);
  assert.equal(selectTrialService([], services).reason, 'empty');
  assert.equal(selectTrialService([], services, scope).selected, backup);
  assert.equal(selectTrialService(['unhealthy', 'stopped'], services, scope).selected, backup);
  const peers = selectTrialService(['s', 'backup'], services, scope);
  assert(peers.candidates.includes(peers.selected));
});

test('fallback must pass the same checks and cannot bypass permissions, budgets or endpoint constraints', () => {
  for (const reason of ['denied', 'budget', 'endpoint']) {
    const scope = { fallbackId: 'backup', access: row => row === service ? reason : '' };
    assert.equal(selectTrialService(['s'], services, scope).selected, null);
    const empty = selectTrialService([], services, { ...scope, access: () => reason });
    assert.equal(empty.selected, null);
    assert.equal(empty.fallback.reason, reason);
  }
});

function workspace() {
  return {
    tenants: [{ id: 'org', type: '企业', name: 'org', status: '正常', modelRules: [{ modelId: 's' }] }],
    projects: [{ id: 'p', tenantId: 'org', name: 'team', status: '正常', modelPermissions: [{ modelId: 's' }] }],
    marketModelServices: [{ id: 's', independentService: true, listed: 1, saleStage: 'formal' }],
    orders: [{ marketOrder: true, tenantId: 'org', serviceId: 's', modelIds: ['s'], status: '生效中' }],
    apiKeys: [{ id: 'k', tenantId: 'org', projectId: 'p', status: '有效', modelIds: ['s'] }],
    grants: [], requests: [],
  };
}

test('project checks require the exact service, order and key scope; no authority inferred from a name', () => {
  const state = workspace();
  assert.equal(trialProjects(state)[0].value, 'p');
  assert.equal(trialKeys(state, 'other').length, 0);
  assert.equal(projectTrialAccess(state, 'p', 'k')(service), '');
  assert.equal(projectTrialAccess(state, 'p', 'k')(backup), 'denied');
  for (const invalidate of [
    state => { state.orders[0].tenantId = 'other'; },
    state => { state.tenants[0].modelRules = []; },
    state => { state.projects[0].modelPermissions = []; },
    state => { state.apiKeys[0].projectId = 'other'; },
    state => { state.apiKeys[0].modelIds = []; },
    state => { state.apiKeys[0].expiresAt = '2020-01-01'; },
    state => { state.apiKeys[0].billingType = 'Token Plan'; },
    state => { state.marketModelServices[0].independentService = false; },
  ]) {
    const next = workspace();
    invalidate(next);
    assert.equal(projectTrialAccess(next, 'p', 'k')(service), 'denied');
  }
  state.grants = [{ subjectType: 'tenant', subjectId: 'org', status: '生效中', limit: 100, used: 100 }];
  assert.equal(projectTrialAccess(state, 'p', 'k')(service), 'budget');
});

test('internal services require explicit space and project grants even without an order', () => {
  const state = workspace();
  state.spacePolicy = { operatingMode: 'internal', internalTenantId: 'org' };
  state.orders = [];
  assert.equal(projectTrialAccess(state, 'p')(service), '');
  delete state.projects[0].modelPermissions;
  assert.equal(projectTrialAccess(state, 'p')(service), 'denied');
});

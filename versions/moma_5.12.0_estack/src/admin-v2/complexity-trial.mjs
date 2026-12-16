import { COMPLEXITY_TIERS } from './complexity-routing-config.mjs';
import { keywordMatches, scoreComplexity } from './complexity-trial-v1.mjs';
import { predictTierSuccess } from './complexity-trial-v2.mjs';

// One user message, without conversation history, tools or semantic matching.
export function previewClassification(prompt, classifier, simulatedReply) {
  const text = prompt.trim();
  if (!text || !['heuristic', 'heuristic_v2', 'llm'].includes(classifier.type)) return null;
  // v1.113.4 _lexical_tier_override keeps the first match within the highest matching tier.
  for (const tier of [...COMPLEXITY_TIERS].reverse()) {
    for (const rule of classifier.keywordTierRules ?? []) {
      if (rule.tier !== tier) continue;
      const word = rule.keywords.find(keyword => keywordMatches(text, keyword));
      if (word) return { tier, keywords: [word] };
    }
  }
  // Only the classifier response is simulated. No local scorer impersonates a language model.
  if (classifier.type === 'llm') {
    if (COMPLEXITY_TIERS.includes(simulatedReply)) return { tier: simulatedReply, cause: 'llm_classifier' };
    if (!['timeout', 'invalid_response'].includes(simulatedReply)) return null;
    if (classifier.fallback === 'default_model') {
      return { cause: 'default_model_fallback', failure: simulatedReply, directServiceId: classifier.defaultServiceId };
    }
    return { ...scoreComplexity(text, classifier), failure: simulatedReply };
  }
  return classifier.type === 'heuristic'
    ? scoreComplexity(text, classifier)
    : predictTierSuccess(text, classifier.successThreshold ?? 0.75);
}

export const TRIAL_EXAMPLE_PROMPT = '请用 Python 编写函数，先读取 Redis 缓存，然后将未命中的数据写入缓存。';

// Only the algorithm carries over. Example services never enter the workspace catalogue or permission checks.
export function trialExample({ type }, serviceLabel) {
  const classifier = { type };
  const classification = previewClassification(TRIAL_EXAMPLE_PROMPT, classifier, 'COMPLEX');
  if (!classification) return null;
  const candidates = ['A', 'B'].map(letter => ({
    id: 'example-' + letter, name: serviceLabel + ' ' + letter, callId: 'example-service-' + letter.toLowerCase(),
  }));
  const rows = candidates.map(service => ({ id: service.id, service }));
  return { classifier, result: { ...classification, rows, candidates, selected: candidates[0] } };
}

export function previewSelection(classification, tiers, services, scope) {
  const direct = classification.cause === 'default_model_fallback';
  const ids = direct ? [classification.directServiceId] : tiers[classification.tier];
  const selection = selectTrialService(ids, services, direct ? { ...scope, fallbackId: '' } : scope);
  return { ...classification, ...selection };
}

// Equal chance among eligible peers, as in LiteLLM's random.choice. Never sample before filtering.
function choosePeer(rows) {
  if (rows.length === 1) return rows[0];
  const limit = 2 ** 32 - (2 ** 32 % rows.length);
  const number = new Uint32Array(1);
  do { crypto.getRandomValues(number); } while (number[0] >= limit);
  return rows[number[0] % rows.length];
}

export function selectTrialService(ids, services, { protocol, access, fallbackId } = {}) {
  const catalogue = new Map(services.map(row => [row.id, row]));
  function evaluate(id) {
    const service = catalogue.get(id);
    if (!service) return { id, reason: 'missing' };
    const reason = access?.(service) ||
      (protocol && !service.protocols?.includes(protocol) ? 'endpoint' : '') ||
      (!service.active || (service.channels?.length && !service.channels.some(row => row.enabled && !row.reason)) ? 'offline' : '');
    return { id, service, reason };
  }
  const rows = [...new Set(ids)].map(evaluate);
  const candidates = rows.filter(row => !row.reason).map(row => row.service);
  if (candidates.length) return { rows, candidates, selected: choosePeer(candidates) };
  // An inaccessible or unknown service must not unlock a fallback. Distinguish an empty
  // tier from a configured tier in which all eligible services are offline.
  const reason = ['offline', 'endpoint', 'budget', 'denied', 'missing'].find(code =>
    rows.some(row => row.reason === code)) ?? 'empty';
  if (fallbackId && (reason === 'empty' || reason === 'offline')) {
    const fallback = evaluate(fallbackId);
    return { rows, candidates, reason, fallback, selected: fallback.reason ? null : fallback.service };
  }
  return { rows, candidates, reason, selected: null };
}

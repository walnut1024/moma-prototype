import { isResourceId } from '../resource-id.mjs';
import { formatForId, isGatewayFormat } from './api-formats.js';
import { serviceEndpoints } from './model-service-protocols.js';
import { channelFingerprint } from './provider-channels.js';
import { registeredServiceUpstreams } from './service-model-mappings.js';

export const COMPLEXITY_TIERS = ['SIMPLE', 'MEDIUM', 'COMPLEX', 'REASONING'];
export const CLASSIFIER_TIMEOUT_MS = 3000;

// Resolve the same public endpoints shown in Model Services without editing the service.
export function routingServiceEndpoints(rows, workspace) {
  let sources;
  return rows.map(service => {
    if (service.protocols !== undefined || !service.listed || !['text', 'multimodal'].includes(service.type) ||
        !service.channels?.length) return service;
    sources ??= new Map(registeredServiceUpstreams(workspace).map(source => [source.id, source]));
    const active = service.channels.flatMap(link => {
      const source = sources.get(link.channelId);
      return link.enabled && !link.simulated && source && !source.simulated && !source.reason &&
        channelFingerprint(source) === link.fingerprint ? [source] : [];
    });
    return { ...service, protocols: serviceEndpoints(service, active).map(format => format.id) };
  });
}

// MoMA's text preview uses the Chat Completions path. The classifier provider is unrestricted.
export function acceptsRoutingService(service, forClassification = true) {
  if (service?.listed !== true || !['text', 'multimodal'].includes(service.type) ||
      !Array.isArray(service.protocols)) return false;
  return forClassification ? service.protocols.includes('openai') :
    service.protocols.some(id => isGatewayFormat(id) && formatForId(id).types.includes(service.type));
}

export function classifierServiceIssue(classifier, services) {
  if (classifier.type !== 'llm') return '';
  if (!acceptsRoutingService(services.get(classifier.modelServiceId))) {
    return '分类模型须为服务中的语言模型或多模态理解模型，并支持 OpenAI Chat Completions';
  }
  if (classifier.fallback === 'default_model' && !acceptsRoutingService(services.get(classifier.defaultServiceId), false)) {
    return '请选择服务中且支持对话生成的默认模型';
  }
  return '';
}

export const HEURISTIC_DIMENSION_WEIGHTS = {
  tokenCount: 0.10,
  codePresence: 0.30,
  reasoningMarkers: 0.25,
  technicalTerms: 0.25,
  simpleIndicators: 0.05,
  multiStepPatterns: 0.03,
  questionComplexity: 0.02,
};
export const HEURISTIC_TIER_BOUNDARIES = { simpleMedium: 0.15, mediumComplex: 0.35, complexReasoning: 0.60 };
export const HEURISTIC_TOKEN_THRESHOLDS = { simple: 15, complex: 400 };

export function rebalanceHeuristicWeights(weights, editedKey, percent) {
  if (!Object.hasOwn(HEURISTIC_DIMENSION_WEIGHTS, editedKey) || !Number.isInteger(percent) || percent < 0 || percent > 100) {
    throw new RangeError('Expected an existing dimension and a weight from 0 to 100 percent');
  }

  const effective = { ...HEURISTIC_DIMENSION_WEIGHTS, ...weights };
  const keys = Object.keys(HEURISTIC_DIMENSION_WEIGHTS);
  const peers = keys.filter(key => key !== editedKey);
  const peerTotal = peers.reduce((total, key) => total + effective[key], 0);
  const remaining = 100 - percent;
  const shares = peers.map(key => {
    const exact = peerTotal ? remaining * (effective[key] / peerTotal) : remaining / peers.length;
    const whole = Math.floor(exact);
    // Ignore floating-point noise so equal remainders use the dimension order.
    return { key, whole, remainder: Math.round((exact - whole) * 1e12) };
  });

  const leftover = remaining - shares.reduce((total, share) => total + share.whole, 0);
  const points = Object.fromEntries(shares.map(({ key, whole }) => [key, whole]));
  for (const { key } of shares.sort((a, b) => b.remainder - a.remainder).slice(0, leftover)) points[key] += 1;
  points[editedKey] = percent;
  return Object.fromEntries(keys.map(key => [key, points[key] / 100]));
}

const keywordSeparators = /[,，、\r\n]/;

export function parseHeuristicKeywords(text) {
  const words = new Map();
  for (const entry of text.split(keywordSeparators)) {
    const keyword = entry.trim();
    const lower = keyword.toLowerCase();
    if (keyword && !words.has(lower)) words.set(lower, keyword);
  }
  return [...words.values()];
}

export const defaultComplexityRouting = () => ({
  tiers: Object.fromEntries(COMPLEXITY_TIERS.map(tier => [tier, []])),
  classifier: { type: 'heuristic' },
});

const llmFields = ['modelServiceId', 'timeoutMs', 'contextWindowSize', 'contextBudgetChars', 'includeAssistantTurns'];
const fallbackFields = ['fallback', 'defaultServiceId'];
// Keep each algorithm's scoring settings on switch. Keyword tier rules apply to both.
const heuristicFields = ['dimensionWeights', 'tierBoundaries', 'tokenThresholds', 'successThreshold',
  'customTechnicalKeywords', 'keywordTierRules'];
const classifierFields = {
  heuristic: heuristicFields,
  heuristic_v2: heuristicFields,
  llm: [...llmFields, ...fallbackFields, ...heuristicFields],
  heuristic_first: [...llmFields, ...fallbackFields, 'localHeuristic', 'heuristicMaxTier', 'heuristicMaxContextTokens'],
  hybrid: [...llmFields, ...fallbackFields, 'localHeuristic', 'hybridBoundaryMargin'],
  capability: [...llmFields, 'efficientTier', 'capableTier', 'successThreshold'],
  oss_classifier: [...llmFields.filter(field => field !== 'modelServiceId'), ...fallbackFields, 'provider', 'model'],
};

export function switchClassifier(value, type) {
  const next = { type };
  for (const key of classifierFields[type]) {
    if (value[key] !== undefined) next[key] = value[key];
  }
  if (type === 'llm') {
    next.timeoutMs ??= CLASSIFIER_TIMEOUT_MS;
    next.fallback ??= 'heuristic';
  }
  return next;
}

const validObject = value => value && typeof value === 'object' && !Array.isArray(value);
const integerAtLeast = (value, minimum) => Number.isSafeInteger(value) && value >= minimum;
const fraction = value => Number.isFinite(value) && value >= 0 && value <= 1;
const score = value => Number.isFinite(value) && value >= -1 && value <= 1;

function validOverrides(values, defaults, validNumber) {
  return values === undefined || (validObject(values) && Object.entries(values)
    .every(([key, value]) => Object.hasOwn(defaults, key) && validNumber(value)));
}

function validKeywordList(keywords) {
  return Array.isArray(keywords) && Array.from(keywords).every(keyword =>
    typeof keyword === 'string' && keyword.length > 0 && keyword === keyword.trim() && !keywordSeparators.test(keyword)) &&
    new Set(keywords.map(keyword => keyword.toLowerCase())).size === keywords.length;
}

function heuristicSettingsIssue({ dimensionWeights, tierBoundaries, tokenThresholds, customTechnicalKeywords, keywordTierRules },
  tiers, requireConfiguredRuleTargets) {
  if (!validOverrides(dimensionWeights, HEURISTIC_DIMENSION_WEIGHTS, fraction)) return '评分权重须为 0 到 1 之间的数字';
  if (!validOverrides(tierBoundaries, HEURISTIC_TIER_BOUNDARIES, score)) return '分类阈值须为 −1 到 1 之间的数字';
  const { simpleMedium, mediumComplex, complexReasoning } = { ...HEURISTIC_TIER_BOUNDARIES, ...tierBoundaries };
  if (simpleMedium > mediumComplex || mediumComplex > complexReasoning) return '分类阈值须按档位从低到高排列';
  if (!validOverrides(tokenThresholds, HEURISTIC_TOKEN_THRESHOLDS, threshold => integerAtLeast(threshold, 0))) {
    return 'Token 数量阈值须为非负整数';
  }
  const { simple, complex } = { ...HEURISTIC_TOKEN_THRESHOLDS, ...tokenThresholds };
  if (simple >= complex) return '短请求的 Token 阈值须小于长请求';
  if (customTechnicalKeywords !== undefined && !validKeywordList(customTechnicalKeywords)) return '请检查自定义技术关键词';
  if (keywordTierRules !== undefined) {
    if (!Array.isArray(keywordTierRules) || !Array.from(keywordTierRules).every(rule =>
      validObject(rule) && Object.keys(rule).length === 2 && COMPLEXITY_TIERS.includes(rule.tier) &&
      validKeywordList(rule.keywords) && rule.keywords.length > 0)) return '每条关键词直达规则须包含关键词和有效的目标档位';
    if (requireConfiguredRuleTargets && keywordTierRules.some(rule => tiers[rule.tier].length === 0)) {
      return '关键词直达规则的目标档位须至少配置一个模型服务';
    }
  }
  return '';
}

export function complexityRoutingIssue(values, { requireConfiguredRuleTargets = true } = {}) {
  if (!validObject(values) || Object.keys(values).some(key => key !== 'tiers' && key !== 'classifier')) {
    return '复杂度路由配置格式无效';
  }
  const { tiers, classifier } = values;
  if (!validObject(tiers) || Object.keys(tiers).length !== COMPLEXITY_TIERS.length ||
      !COMPLEXITY_TIERS.every(tier => {
        const ids = tiers[tier];
        return Object.hasOwn(tiers, tier) && Array.isArray(ids) &&
          ids.every(id => isResourceId(id, 'model-service')) && new Set(ids).size === ids.length;
      })) return '请检查四档的模型服务，每档内的模型服务不能重复';

  if (!validObject(classifier) || typeof classifier.type !== 'string' || !Object.hasOwn(classifierFields, classifier.type)) {
    return '请选择支持的分类方式';
  }
  const { type, modelServiceId, timeoutMs, contextWindowSize, contextBudgetChars, includeAssistantTurns,
    fallback = 'heuristic', defaultServiceId, successThreshold, localHeuristic, heuristicMaxTier,
    heuristicMaxContextTokens, hybridBoundaryMargin, efficientTier = 'SIMPLE', capableTier = 'REASONING', provider, model,
  } = classifier;
  const fields = classifierFields[type];
  if (Object.keys(classifier).some(key => key !== 'type' && !fields.includes(key))) return '当前分类方式含有不适用的配置项';
  if (fields.includes('modelServiceId') && !isResourceId(modelServiceId, 'model-service')) return '请选择分类模型服务';
  if ((timeoutMs !== undefined && !integerAtLeast(timeoutMs, 1)) ||
      (contextWindowSize !== undefined && !integerAtLeast(contextWindowSize, 0)) ||
      (contextBudgetChars !== undefined && !integerAtLeast(contextBudgetChars, 0)) ||
      (includeAssistantTurns !== undefined && typeof includeAssistantTurns !== 'boolean')) return '分类超时或对话上下文配置无效';
  if (!['heuristic', 'default_model'].includes(fallback) ||
      (fallback === 'default_model' ? !isResourceId(defaultServiceId, 'model-service') : defaultServiceId !== undefined)) {
    return '请选择有效的分类失败处理方式和回退模型服务';
  }
  if ((successThreshold !== undefined && !fraction(successThreshold)) ||
      (hybridBoundaryMargin !== undefined && !fraction(hybridBoundaryMargin))) return '成功阈值和混合边界范围为 0 到 1';
  if (fields === heuristicFields || type === 'llm') return heuristicSettingsIssue(classifier, tiers, requireConfiguredRuleTargets);
  if ((localHeuristic !== undefined && !['heuristic', 'heuristic_v2'].includes(localHeuristic)) ||
      (heuristicMaxTier !== undefined && !COMPLEXITY_TIERS.slice(0, 3).includes(heuristicMaxTier)) ||
      (heuristicMaxContextTokens !== undefined && !integerAtLeast(heuristicMaxContextTokens, 1))) return '本地分类规则配置无效';
  if (type === 'capability') {
    const efficientOrder = COMPLEXITY_TIERS.indexOf(efficientTier), capableOrder = COMPLEXITY_TIERS.indexOf(capableTier);
    if (efficientOrder < 0 || capableOrder <= efficientOrder || !tiers[efficientTier].length || !tiers[capableTier].length) {
      return '请设置包含模型服务的效率档和能力档，能力档须高于效率档';
    }
    if (!fraction(successThreshold)) return '请填写 0 到 1 之间的成功阈值';
  }
  if (type === 'oss_classifier' && (!['jev', 'laya', 'bespoke', 'databricks'].includes(provider) ||
      typeof model !== 'string' || !model.trim() || model.length > 200)) return '请选择开源分类器提供方并填写模型标识';
  return '';
}

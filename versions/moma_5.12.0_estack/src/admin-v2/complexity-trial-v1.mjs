// Offline port of LiteLLM v1.113.4 config.py and complexity_router.py (_score_and_classify).
// https://github.com/BerriAI/litellm/tree/v1.113.4/litellm/router_strategy/complexity_router
/*!
MIT License

Copyright (c) 2023 Berri AI

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
import { HEURISTIC_DIMENSION_WEIGHTS, HEURISTIC_TIER_BOUNDARIES,
  HEURISTIC_TOKEN_THRESHOLDS } from './complexity-routing-config.mjs';

const codeKeywords = [
  'function', 'class', 'def', 'const', 'let', 'var', 'import', 'export', 'return', 'async', 'await', 'try',
  'catch', 'exception', 'error', 'debug', 'api', 'endpoint', 'request', 'response', 'database', 'sql',
  'query', 'schema', 'algorithm', 'implement', 'refactor', 'optimize', 'python', 'javascript',
  'typescript', 'java', 'rust', 'golang', 'react', 'vue', 'angular', 'node', 'docker', 'kubernetes', 'git',
  'commit', 'merge', 'branch', 'pull request',
];
const reasoningKeywords = [
  'step by step', 'think through', "let's think", 'reason through', 'analyze this', 'break down',
  'explain your reasoning', 'show your work', 'chain of thought', 'think carefully', 'consider all',
  'evaluate', 'pros and cons', 'compare and contrast', 'weigh the options', 'logical', 'deduce', 'infer',
  'conclude',
];
const technicalKeywords = [
  'architecture', 'distributed', 'scalable', 'microservice', 'machine learning', 'neural network',
  'deep learning', 'encryption', 'authentication', 'authorization', 'performance', 'latency', 'throughput',
  'benchmark', 'concurrency', 'parallel', 'threading', 'memory', 'cpu', 'gpu', 'optimization', 'protocol',
  'tcp', 'http', 'grpc', 'websocket', 'container', 'orchestration',
];
const simpleKeywords = [
  'what is', "what's", 'define', 'definition of', 'who is', 'who was', 'when did', 'when was', 'where is',
  'where was', 'how many', 'how much', 'yes or no', 'true or false', 'simple', 'brief', 'short', 'quick',
  'hello', 'hi', 'hey', 'thanks', 'thank you', 'goodbye', 'bye', 'okay',
];

// Python re treats Unicode letters and numbers as word characters. A space or
// CJK in the keyword itself switches the whole term to literal substring search.
const cjk = /[\u3040-\u30ff\u31f0-\u31ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff66-\uff9d\u{20000}-\u{3ffff}]/u;
const word = '[\\p{L}\\p{N}_]';
const boundary = '(?:(?<!' + word + ')(?=' + word + ')|(?<=' + word + ')(?!' + word + '))';

function matchesLowered(text, keyword) {
  const term = keyword.toLowerCase();
  if (!term || !text.includes(term)) return false;
  if (term.includes(' ') || cjk.test(term)) return true;
  const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(boundary + literal + boundary, 'u').test(text);
}

export function keywordMatches(text, keyword) {
  return matchesLowered(text.toLowerCase(), keyword);
}

function extendTechnicalKeywords(custom = []) {
  const base = new Set(technicalKeywords);
  const extra = new Map();
  for (const keyword of custom) {
    const lower = keyword.toLowerCase();
    if (!base.has(lower)) extra.set(lower, keyword);
  }
  return [...technicalKeywords, ...extra.values()];
}

// The four upstream multi-step patterns each contribute at most one shared signal.
// Match Python's decimal digits, whitespace, case folding and dot (except LF).
const whitespace = '[\\p{White_Space}\\u001c-\\u001f]';
const multiStep = [
  /f[iı]r[sſ]t[^\n]*?then/u,
  new RegExp('[sſ]tep' + whitespace + '*\\p{Nd}', 'u'),
  new RegExp('\\p{Nd}\\.' + whitespace, 'u'),
  new RegExp('[a-zıſ]\\)' + whitespace, 'u'),
];

// CPython 3.12+ sum() uses compensated addition. Naive addition can land
// just below an inclusive tier boundary (e.g. 0.5999999999999999 vs 0.6).
function weightedScore(signals, weights) {
  let total = 0;
  let correction = 0;
  for (const [key, value] of Object.entries(signals)) {
    const part = value * weights[key];
    const next = total + part;
    correction += Math.abs(total) >= Math.abs(part) ? (total - next) + part : (part - next) + total;
    total = next;
  }
  return total + correction;
}

export function scoreComplexity(text, heuristic = {}) {
  const weights = { ...HEURISTIC_DIMENSION_WEIGHTS, ...heuristic.dimensionWeights };
  const bounds = { ...HEURISTIC_TIER_BOUNDARIES, ...heuristic.tierBoundaries };
  const limits = { ...HEURISTIC_TOKEN_THRESHOLDS, ...heuristic.tokenThresholds };
  const tokenCount = Math.floor(Array.from(text).length / 4);
  const userText = text.toLowerCase();
  const hits = keywords => keywords.filter(keyword => matchesLowered(userText, keyword));
  const code = hits(codeKeywords);
  const reasoning = hits(reasoningKeywords);
  const matched = hits(extendTechnicalKeywords(heuristic.customTechnicalKeywords));
  const simple = hits(simpleKeywords);
  const signals = {
    tokenCount: tokenCount < limits.simple ? -1 : tokenCount > limits.complex ? 1 : 0,
    codePresence: code.length >= 2 ? 1 : code.length ? 0.5 : 0,
    reasoningMarkers: reasoning.length >= 2 ? 1 : reasoning.length ? 0.7 : 0,
    technicalTerms: matched.length >= 4 ? 1 : matched.length >= 2 ? 0.5 : 0,
    simpleIndicators: simple.length ? -1 : 0,
    multiStepPatterns: multiStep.some(pattern => pattern.test(userText)) ? 0.5 : 0,
    questionComplexity: (text.match(/\?/g)?.length ?? 0) > 3 ? 0.5 : 0,
  };
  const score = weightedScore(signals, weights);
  const reasoningOverride = reasoning.length >= 2 && score >= bounds.simpleMedium;
  const tier = reasoningOverride ? 'REASONING'
    : score < bounds.simpleMedium ? 'SIMPLE'
    : score < bounds.mediumComplex ? 'MEDIUM'
    : score < bounds.complexReasoning ? 'COMPLEX' : 'REASONING';

  const dimensions = ['codePresence', 'reasoningMarkers', 'technicalTerms', 'tokenCount',
    'simpleIndicators', 'multiStepPatterns', 'questionComplexity'].map(key => ({
    key, score: signals[key], weight: weights[key], contribution: signals[key] * weights[key],
  }));
  return { score, tier, tokenCount, reasoningOverride, dimensions, matched };
}

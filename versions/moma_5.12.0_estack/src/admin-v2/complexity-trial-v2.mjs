// LiteLLM v1.113.4 adaptive_router/classifier.py and complexity_router/tier_predictor.py.
// The matching artifact and MIT license are in complexity-trial-v2-stats.mjs.
import { COMPLEXITY_TIERS } from './complexity-routing-config.mjs';
import {
  COHORT_PRIOR_MASS, COHORT_STATS, DOMAIN_PRIOR_MASS, DOMAIN_STATS, GLOBAL_STATS, ROUTING_THRESHOLD,
} from './complexity-trial-v2-stats.mjs';

const whitespace = '[\\p{White_Space}\\u001c-\\u001f]';

// Python re treats Unicode letters and numbers as word characters, including
// adjacent Chinese text. Its wildcard excludes only LF. Keep the source rules
// readable and translate those differences once, before running any trials.
function rule(pattern) {
  const word = '[\\p{L}\\p{N}_]';
  const boundary = '(?:(?<!' + word + ')(?=' + word + ')|(?<=' + word + ')(?!' + word + '))';
  return new RegExp(pattern.source
    .replaceAll('.', '[^\\n]')
    .replaceAll('\\w', word)
    .replaceAll('\\b', boundary)
    .replaceAll('\\s', whitespace), 'iu');
}

const REQUEST_RULES = [
  ['code_generation', rule(/\b(write|create|generate|implement|build)\s+(?:a |an |the |me )?(?:python|javascript|typescript|java|rust|go|c\+\+|sql|bash|shell)\b/)],
  ['code_generation', rule(/\b(write|create|implement|build)\b(?:\s+\w+){0,4}?\s+(function|class|method|script|program|api|endpoint|microservice)\b/)],
  ['code_understanding', rule(/\b(explain|describe|understand|walk me through|what does)\b.*\b(code|function|method|class|algorithm|snippet)\b/)],
  ['code_understanding', rule(/\b(debug|fix|why (?:is|does|isn't)|what.s wrong|trace)\b.*\b(error|bug|exception|stacktrace|stack trace|traceback)\b/)],
  ['code_understanding', rule(/\b(review|critique)\s+(?:this |my |the )?(?:code|pr|pull request|diff|patch)\b/)],
  ['technical_design', rule(/\b(design|architect|plan|architecture)\b.*\b(system|service|api|database|schema|module|microservice)\b/)],
  ['technical_design', rule(/\b(should i (?:use|choose|pick)|tradeoffs? between|compare)\b.*\b(library|framework|language|database|protocol|postgres|postgresql|mongodb|dynamodb|mysql|redis|kafka|sql|nosql)\b/)],
  ['technical_design', rule(/\bhow (?:should|do) i (?:design|structure|organize|model)\b/)],
  ['analytical_reasoning', rule(/\b(solve|compute|calculate|prove|derive)\b.*\b(equation|integral|derivative|theorem|proof|problem)\b/)],
  ['analytical_reasoning', rule(/\b(if .+ then|given .+ find|suppose|assume)\b/)],
  ['analytical_reasoning', rule(/\b(probability|statistics|combinatorics|optimization problem)\b/)],
  ['writing', rule(/\b(write|draft|compose|rewrite|edit|proofread|polish)\b.*\b(email|essay|blog|post|article|letter|memo|copy|paragraph|sentence)\b/)],
  ['writing', rule(/\b(make (?:this|it)|help me)\s+(?:more |less )?(?:concise|formal|casual|professional|persuasive)\b/)],
  ['factual_lookup', rule(/^\s*(who|what|when|where|which)\s+(?:is|was|were|are)\b/)],
  ['factual_lookup', rule(/^\s*(define|definition of|meaning of)\b/)],
  ['factual_lookup', rule(/^\s*how (?:do you spell|to spell|many .* are there|tall is)\b/)],
];
const CODE = rule(/\x60{3}|\b(def|class|function|python|javascript|typescript|sql|code)\b/);
const MATH = rule(/\b(solve|calculate|equation|probability|theorem|proof|integral)\b|[$=]/);
const MULTIPLE_CHOICE = new RegExp('(?:^|' + whitespace + ')[A-D][.)]' + whitespace, 'u');

function classify(text) {
  // Python re.IGNORECASE also equates i with the two Turkish variants.
  const prompt = text.replace(/[İı]/g, 'i');
  const characters = Array.from(prompt);
  const prefix = characters.slice(0, 2000).join('');
  const requestType = REQUEST_RULES.find(([, pattern]) => pattern.test(prefix))?.[0] ?? 'general';
  const length = characters.length;
  const bucket = length < 200 ? 'short' : length < 800 ? 'medium' : length < 2000 ? 'long' : 'very_long';
  let nonAscii = 0;
  for (const character of text) if (character.codePointAt(0) > 127) nonAscii++;
  const cohort = [
    requestType, bucket, 'code=' + Number(CODE.test(prompt)), 'math=' + Number(MATH.test(prompt)),
    'mc=' + Number(MULTIPLE_CHOICE.test(text)), 'intl=' + Number(nonAscii / Math.max(1, length) > 0.1),
  ].join('|');
  return { requestType, cohort };
}

function posterior(stat, mass, prior) {
  if (!stat) return prior;
  const [successes, observations] = stat;
  return (successes + mass * prior) / (observations + mass);
}

export function predictTierSuccess(text, threshold = ROUTING_THRESHOLD) {
  const { requestType, cohort } = classify(text);
  const probabilities = [];
  for (const [index, [successes, observations]] of GLOBAL_STATS.entries()) {
    const globalMean = (successes + 1) / (observations + 2);
    const domainMean = posterior(DOMAIN_STATS[requestType]?.[index], DOMAIN_PRIOR_MASS, globalMean);
    const raw = posterior(COHORT_STATS[cohort]?.[index], COHORT_PRIOR_MASS, domainMean);
    probabilities.push(Math.max(raw, probabilities[index - 1] ?? 0));
  }
  const index = probabilities.findIndex(value => value >= threshold);
  const tier = COMPLEXITY_TIERS[index] ?? 'REASONING';
  return { probabilities, tier, requestType, cohort, threshold, unmet: index < 0 };
}

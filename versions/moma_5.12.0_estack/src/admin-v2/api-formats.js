// label is the value saved in supplier records. name is the shared display name.
function format(id, name, group, types, prefix, endpoint, label = name, alternatives = []) {
  const task = !['openai', 'openai-responses', 'anthropic'].includes(id);
  const fixedVersion = prefix !== '/v1' || ['cohere-rerank-v1', 'openai-video', 'minimax-video'].includes(id);
  return { id, name, label, group, types, task, fixedVersion, prefix, path: prefix + endpoint, paths: [endpoint, ...alternatives] };
}

const conversation = ['text', 'multimodal'];
export const API_FORMATS = [
  format('openai', 'OpenAI Chat Completions', '对话生成', conversation, '/v1', '/chat/completions'),
  format('openai-responses', 'OpenAI Responses', '对话生成', conversation, '/v1', '/responses'),
  format('anthropic', 'Anthropic Messages', '对话生成', conversation, '/v1', '/messages'),
  format('gemini', 'Google Gemini GenerateContent', '对话生成', conversation, '/v1beta', '/models/{model}:generateContent'),
  format('openai-embeddings', 'OpenAI Embeddings', '向量化', ['embedding'], '/v1', '/embeddings'),
  format('cohere-rerank-v1', 'Cohere Rerank v1', '重排序', ['rerank'], '/v1', '/rerank'),
  format('cohere-rerank-v2', 'Cohere Rerank v2', '重排序', ['rerank'], '/v2', '/rerank'),
  format('dashscope-rerank', 'DashScope Rerank', '重排序', ['rerank'], '/compatible-api/v1', '/reranks'),
  format('images', 'OpenAI Images Generations', '图像生成', ['image'], '/v1', '/images/generations'),
  format('speech', 'OpenAI Audio Speech', '语音合成', ['audio'], '/v1', '/audio/speech'),
  format('transcription', 'OpenAI Audio Transcriptions', '语音识别', ['audio'], '/v1', '/audio/transcriptions'),
  format('openai-video', 'OpenAI Videos', '视频生成', ['video'], '/v1', '/videos'),
  format('ark-video', 'Volcengine Ark Video', '视频生成', ['video'], '/api/v3', '/contents/generations/tasks', '火山方舟 Video Generation'),
  format('dashscope-video', 'DashScope Video', '视频生成', ['video'], '/api/v1', '/services/aigc/video-generation/video-synthesis',
    'DashScope Video Generation', ['/services/aigc/image2video/video-synthesis']),
  format('minimax-video-v2', 'MiniMax Video v2', '视频生成', ['video'], '/v2', '/video_generation'),
];

// LiteLLM v1.109.0 Proxy exposes these routes. Provider-specific paths are upstream only.
const gatewayIds = new Set([
  'openai', 'openai-responses', 'anthropic', 'gemini', 'openai-embeddings', 'cohere-rerank-v1', 'cohere-rerank-v2',
  'images', 'speech', 'transcription', 'openai-video',
]);
export const isGatewayFormat = id => gatewayIds.has(id);
export const GATEWAY_FORMATS = API_FORMATS.filter(({ id }) => isGatewayFormat(id));

export const ALL_API_FORMATS = [
  ...API_FORMATS,
  format('rerank', 'Rerank', '重排序', ['rerank'], '/v1', '/rerank'),
  format('minimax-video', 'MiniMax Video v1', '视频生成', ['video'], '/v1', '/video_generation', 'MiniMax Video Generation'),
];
export const formatForId = id => ALL_API_FORMATS.find(item => item.id === id);

export function versionedGatewayBase(baseUrl, { fixedVersion, prefix }) {
  const base = baseUrl.replace(/\/+$/, '');
  return fixedVersion ? base.replace(/\/v\d+(?:beta\d*)?$/, '') + prefix : base;
}

function endpointPath(address) {
  if (!address || typeof address !== 'string') return '';
  try { return new URL(address, 'https://example.invalid').pathname.replace(/\/+$/, ''); }
  catch { return ''; }
}

const geminiModel = /\/models\/([^/]+):generateContent$/;
function suffixFor(format, path) {
  if (format.id === 'gemini') return path.match(geminiModel)?.[0];
  return format.paths.find(suffix => path.endsWith(suffix));
}

export function isKnownEndpoint(address) {
  const path = endpointPath(address);
  return API_FORMATS.some(format => suffixFor(format, path));
}

function matchesEndpoint(format, path, modelId) {
  const suffix = format && suffixFor(format, path);
  if (!suffix) return false;
  if (format.id === 'dashscope-rerank') return path.endsWith(format.path);
  const version = path.slice(0, -suffix.length).match(/\/v\d+(?:beta\d*)?$/)?.[0];
  if (format.id === 'gemini') {
    const model = suffix.match(geminiModel)[1];
    return (!version || version === '/v1' || version === '/v1beta') &&
      (!modelId || model === '%7Bmodel%7D' || model === encodeURIComponent(modelId.toWellFormed()));
  }
  return !format.fixedVersion || !version || format.prefix.endsWith(version);
}

export function formatMatchesAddress(id, address, modelId) {
  return matchesEndpoint(formatForId(id), endpointPath(address), modelId);
}

export function formatsForAddress(address, modelId) {
  const path = endpointPath(address);
  if (path.endsWith('/rerank')) return [formatForId('rerank')];
  if (path.endsWith('/video_generation') && matchesEndpoint(formatForId('minimax-video'), path)) return [formatForId('minimax-video')];
  return API_FORMATS.filter(format => matchesEndpoint(format, path, modelId));
}

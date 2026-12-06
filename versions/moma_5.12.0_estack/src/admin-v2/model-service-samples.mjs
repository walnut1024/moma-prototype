import { modelCategory } from '../model-types.mjs';

const chat = ['/v1/chat/completions'];
const chatAndResponses = [...chat, '/v1/responses'];
export const modelServiceSampleDefinitions = [
  ['948c5d53-5eea-4d09-96f9-19d3a63b25d6', 'deepseek-v4-pro', 'DeepSeek V4 Pro', 'text', '复杂推理', true, chatAndResponses],
  ['237331f0-4652-4db7-bf8c-116111f38637', 'glm-5-3', 'GLM 5.3', 'text', '工具调用', true, chatAndResponses],
  ['950e4571-0666-4085-83ee-d4c91fb530cd', 'qwen3-5-plus', 'Qwen3.5 Plus', 'multimodal', '文档与图像理解', true, chat],
  ['e311c282-7ed3-4a48-8183-5109e65416c4', 'kimi-k2-6', 'Kimi K2.6', 'text', '长文档分析', true, chatAndResponses],
  ['241a15a7-d0e1-4aba-8b7e-f897e363a069', 'minimax-m2-7', 'MiniMax M2.7', 'text', '代码生成', true, chat],
  ['fa5b44ac-e8bd-4126-a316-9148bddab5ef', 'doubao-seed-2-0-pro', 'Doubao Seed 2.0 Pro', 'multimodal', '视觉问答', true, chat],
  ['9fa99c3b-9143-470e-8d5e-7bba72f55ebc', 'qwen3-vl-plus', 'Qwen3-VL Plus', 'multimodal', '图表理解', false, chat],
  ['30cb206d-9459-4f3d-95d8-113c4f7bbea0', 'wan-2-6', 'Wan 2.6', 'video', '短视频生成', true, ['/v1/videos']],
  ['810fadb5-66e6-4da3-a226-efe35cf5a0ab', 'cosyvoice-3-0', 'CosyVoice 3.0', 'audio', '语音合成', true, ['/v1/audio/speech']],
  ['32909508-45fe-46f5-995b-6e608019dc32', 'funasr-nano', 'FunASR Nano', 'audio', '会议转写', false, ['/v1/audio/transcriptions']],
  ['e1b2b2c4-3505-4f53-9d86-8dc9fedc4559', 'qwen3-embedding-8b', 'Qwen3 Embedding 8B', 'embedding', '文本向量化', true, ['/v1/embeddings']],
  ['8dc169f9-f961-4a36-9e74-f1fc492755a7', 'bge-reranker-v2', 'BGE Reranker V2', 'rerank', '相关性重排', true, ['/v1/rerank']],
].map(([uuid, slug, name, type, note, listed, endpoints]) => ({
  id: 'model-service-' + uuid, slug, callId: 'moma/' + slug, name, type, note, listed, endpoints,
}));

const samples = modelServiceSampleDefinitions.map(({ id, callId, name, type, note, listed, endpoints }, index) => ({
  id, callId, name, type: modelCategory(type), note, listed, endpoints,
  createdBy: '模型运营', createdAt: new Date(Date.UTC(2026, 11, 5 - index, 2)).toISOString(), example: true,
}));

const normalizeName = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[\s._-]+/g, '');

export function modelServiceExamples({ rows, deletedIds, loading, error }, browserRows = []) {
  if (loading || error) return [];
  const known = [...rows, ...browserRows];
  const ids = new Set([...deletedIds, ...known.map(row => row.id)]);
  const callIds = new Set(known.map(row => row.callId));
  const names = new Set(known.map(row => normalizeName(row.name)));
  return samples.filter(row => !ids.has(row.id) && !callIds.has(row.callId) && !names.has(normalizeName(row.name)));
}

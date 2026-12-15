import { workspaceStoragePrefix } from '../workspace-storage.mjs';
import { MODEL_TYPE_LABELS, modelCategory } from '../model-types.mjs';

const storageKey = workspaceStoragePrefix + 'model-services-new:v1';
const simulatedChannelNames = ['上游模型 A', '上游模型 B', '备用上游模型'];
export const SERVICE_DESCRIPTION_LIMIT = 300;
export const MAX_SERVICE_PRIORITY_GROUPS = 5;
export const MAX_GROUP_UPSTREAM_MODELS = 10;
export const MAX_BATCH_MODEL_SERVICES = 50;
export const SERVICE_PRIORITY_GROUP_LIMIT = `每个模型服务最多配置 ${MAX_SERVICE_PRIORITY_GROUPS} 个优先级组`;
export const GROUP_UPSTREAM_MODEL_LIMIT = `每个优先级组最多关联 ${MAX_GROUP_UPSTREAM_MODELS} 个上游模型`;
export const MODEL_ID_LABEL = '模型 ID';
export const MODEL_ID_LOCKED = '模型 ID 创建后不可修改';

export const MODEL_SERVICE_TYPES = {
  text: [MODEL_TYPE_LABELS.text, '普通对话、文本生成、推理、代码生成'],
  multimodal: [MODEL_TYPE_LABELS.multimodal, '图片理解、视频理解、文档理解、视觉问答'],
  visual: [MODEL_TYPE_LABELS.visual, '文生图、图生图、图像编辑、文生视频、图生视频、视频编辑'],
  audio: [MODEL_TYPE_LABELS.audio, '语音识别、语音合成、语音对话、语音转语音、音乐生成、音频理解'],
  embedding: [MODEL_TYPE_LABELS.embedding, '文本向量化、图像向量化、多模态向量化'],
  rerank: [MODEL_TYPE_LABELS.rerank, '文本相关性重排、多模态重排'],
  other: [MODEL_TYPE_LABELS.other, '文本分类、内容审核、翻译、3D生成'],
};
export { modelCategory as modelServiceType };
export const serviceStatus = row => row.listed ? '服务中' : '已停服';

export const contextRoutingEnabled = service => typeof service.tokenizer === 'string' && Boolean(service.tokenizer.trim()) && !service.contextPaused;
export const validContextLength = value => Number.isSafeInteger(value) && value > 0;

export function servicePriorityGroups({ priorityGroups, channels }) {
  return [...new Set([...(priorityGroups ?? []), ...channels.map(channel => channel.priority)])].sort((a, b) => a - b);
}

export function channelSetupIssue(service) {
  if (!contextRoutingEnabled(service)) return '';
  return service.channels.some(row => row.enabled && !validContextLength(row.context))
    ? '请为每条已启用的上游模型配置上下文长度' : '';
}

export function preferredServiceChannels(channels, contextTokens = null) {
  const eligible = channels.filter(row => row.enabled && !row.reason
    && (contextTokens == null || validContextLength(row.context) && row.context >= contextTokens));
  const first = Math.min(...eligible.map(row => row.priority));
  return eligible.filter(row => row.priority === first);
}

export function serviceChannelShares(channels, contextTokens = null) {
  const preferred = preferredServiceChannels(channels, contextTokens);
  const total = preferred.reduce((sum, row) => sum + row.weight, 0);
  return new Map(preferred.map(row => [row.id, row.weight / total]));
}

export function groupWeights(rows) {
  if (rows.length > 100) throw Error('每组最多支持 100 个上游模型');
  const total = rows.reduce((sum, row) => sum + row.weight, 0);
  const shares = rows.map(row => row.weight * 100 / total);
  const weights = shares.map(value => Math.max(1, Math.floor(value)));
  let remaining = 100 - weights.reduce((sum, value) => sum + value, 0);
  while (remaining && rows.length) {
    const step = Math.sign(remaining);
    let best = -1;
    for (let index = 0; index < weights.length; index++) {
      if (step < 0 && weights[index] === 1) continue;
      if (best < 0 || step * (shares[index] - weights[index]) > step * (shares[best] - weights[best])) best = index;
    }
    weights[best] += step;
    remaining -= step;
  }
  return Object.fromEntries(rows.map((row, index) => [row.id, weights[index]]));
}

export function simulatedServiceChannels(service, registeredChannels) {
  if (!service) return [];
  const hasUsableChannel = registeredChannels.some(channel => !channel.reason);
  const saved = (service.channels || []).filter(link => link.simulated);
  const defaults = simulatedChannelNames.map((name, index) => ({
    id: `mock-service-channel:${service.id}:${index + 1}`,
    name,
    provider: { name: '模拟连接' },
    upstreamModelId: 'mock/' + service.callId,
    simulated: true,
  }));
  const retained = saved.filter(link => !defaults.some(channel => channel.id === link.channelId))
    .map(link => ({ id: link.channelId, name: link.name, provider: { name: link.provider },
      upstreamModelId: link.upstreamId, simulated: true }));
  return [...defaults.filter(channel => !hasUsableChannel || saved.some(link => link.channelId === channel.id)), ...retained];
}

export function readNewServices(storage) {
  const rows = JSON.parse(storage.getItem(storageKey) ?? '[]');
  if (!Array.isArray(rows) || rows.some(row => !row?.id || !Array.isArray(row.channels) ||
    (row.grants !== undefined && !Array.isArray(row.grants)))) {
    throw Error('模型服务配置无法读取');
  }
  return rows;
}

export function serviceFormIssues(values, rows, id) {
  const issues = {};
  if (!values.name.trim()) issues.name = '请填写模型服务名称';
  if (!values.callId) issues.callId = `请填写${MODEL_ID_LABEL}`;
  else if (!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(values.callId)) {
    issues.callId = `${MODEL_ID_LABEL} 需以字母或数字开头，最多 128 个字符，可使用 . _ : / -`;
  } else if (rows.some(row => row.id !== id && row.callId === values.callId)) issues.callId = `${MODEL_ID_LABEL} 已存在`;
  if (values.description?.length > SERVICE_DESCRIPTION_LIMIT
    && !rows.some(row => row.id === id && row.description === values.description)) issues.description = '描述不能超过 300 字';
  return issues;
}

export function serviceFormIssue(values, rows, id) {
  return Object.values(serviceFormIssues(values, rows, id))[0] ?? '';
}

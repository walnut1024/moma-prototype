import { modelCategory } from '../model-types.mjs';
import { CHANNEL_LIST_TYPES } from './channel-connection-directory.js';
import { channelAddresses } from './provider-channels.js';
import { workbenchProtocolLabel } from './workbench-protocol.js';

const language = ['text', 'multimodal'];
const listedTypes = {
  openai: language,
  'openai-responses': language,
  anthropic: language,
  'openai-embeddings': ['embedding'],
  rerank: ['rerank'],
  'ark-video': ['video'],
  'dashscope-video': ['video'],
  'minimax-video': ['video'],
};

export const MODEL_SERVICE_PROTOCOLS = [
  ...CHANNEL_LIST_TYPES.filter(({ id }) => Object.hasOwn(listedTypes, id)).map(({ id, label, prefix = id === 'anthropic' ? '' : '/v1', paths }) => ({
    id, label: workbenchProtocolLabel(label), path: prefix + paths[0], paths, types: listedTypes[id],
  })),
  { id: 'images', label: '图像生成', path: '/v1/images/generations', paths: ['/images/generations'], types: ['image'] },
  { id: 'speech', label: '语音合成', path: '/v1/audio/speech', paths: ['/audio/speech'], types: ['audio'] },
  { id: 'transcription', label: '语音识别', path: '/v1/audio/transcriptions', paths: ['/audio/transcriptions'], types: ['audio'] },
];

export const retrievalProtocols = MODEL_SERVICE_PROTOCOLS.filter(({ id }) => id === 'openai-embeddings' || id === 'rerank');
export const platformEndpoint = path => path.replace(/^\/v1(?=\/)/, '');

export function serviceEndpointOption({ path, label }, kind, t) {
  const endpoint = kind === 'create' ? platformEndpoint(path).replace(/^\//, '') : platformEndpoint(path);
  if (retrievalProtocols.some(option => option.path === path)) return `${t(label)} · ${endpoint}`;
  return kind === 'batchCreate' ? t(label) : endpoint;
}

export const serviceProtocolOptions = type => MODEL_SERVICE_PROTOCOLS.filter(({ types }) =>
  !type || types.some(task => type === task || type === modelCategory(task)));

export function modelServiceProtocolIssue(protocols, type) {
  if (protocols === undefined || Array.isArray(protocols) && !protocols.length) return '请选择至少一种对外协议';
  const options = new Map(serviceProtocolOptions(type).map(option => [option.id, option]));
  if (!Array.isArray(protocols) || new Set(protocols).size !== protocols.length ||
    protocols.some(id => !options.has(id))) return '请选择与模型类型匹配的对外协议';
  const tasks = options.get(protocols[0]).types;
  return tasks.some(task => protocols.every(id => options.get(id).types.includes(task)))
    ? '' : '请选择适用同一模型任务的对外协议';
}

export function sourceServiceProtocols(source) {
  if (!source.type || !source.endpoint || source.simulated) return [];
  const pathnames = channelAddresses(source.provider, source).flatMap(({ baseUrl }) =>
    URL.canParse(baseUrl) ? [new URL(baseUrl).pathname.replace(/\/+$/, '')] : []);
  return serviceProtocolOptions(source.type).filter(({ id, paths }) =>
    id === source.endpoint.modelProtocol || paths.some(path => pathnames.some(address => address.endsWith(path))))
    .map(({ id }) => id);
}

export function compatibleServiceProtocols(service, source) {
  if (service.type && modelCategory(service.type) !== modelCategory(source.type)) return [];
  const native = sourceServiceProtocols(source);
  return service.protocols.filter(id => native.includes(id));
}

export function serviceProtocolCoverage(service, sources) {
  const available = new Set(sources.flatMap(source => compatibleServiceProtocols(service, source)));
  return service.protocols.every(id => available.has(id));
}

import { modelCategory } from '../model-types.mjs';
import { ALL_API_FORMATS, GATEWAY_FORMATS, formatForId, formatsForAddress, isGatewayFormat } from './api-formats.js';
import { channelAddresses } from './provider-channels.js';

export const MODEL_SERVICE_PROTOCOLS = GATEWAY_FORMATS;

const isServiceProtocol = id => isGatewayFormat(id) || id === 'rerank';
export const declaredServiceProtocols = ids => ALL_API_FORMATS.filter(({ id }) => isServiceProtocol(id) && ids?.includes(id));
export const previousProviderFormats = ids => ALL_API_FORMATS.filter(({ id }) => !isServiceProtocol(id) && ids?.includes(id));

export function serviceGatewayBase(baseUrl, { id, fixedVersion, prefix }) {
  if (!baseUrl || !isServiceProtocol(id)) return '';
  const base = baseUrl.replace(/\/+$/, '');
  if (!fixedVersion) return base;
  return base.replace(/\/v\d+(?:beta\d*)?$/, '') + prefix;
}

export const serviceEndpointPath = format => format.id === 'rerank' ? format.paths[0] : format.path;
export const serviceEndpointOption = format => format.name + ' · ' + serviceEndpointPath(format);

function supportsTask({ types }, type) {
  return !type || types.some(task => type === task || type === modelCategory(task));
}

export function serviceProtocolOptions(type, original = []) {
  return ALL_API_FORMATS.filter(format => (isGatewayFormat(format.id) || format.id === 'rerank' && original.includes('rerank'))
    && supportsTask(format, type));
}

export function modelServiceProtocolIssue(protocols, type, original) {
  if (protocols === undefined || Array.isArray(protocols) && !protocols.length) return '请选择至少一种对外协议';
  const options = new Map(serviceProtocolOptions(type, original).map(option => [option.id, option]));
  if (!Array.isArray(protocols) || new Set(protocols).size !== protocols.length ||
    protocols.some(id => !options.has(id))) return '请选择与模型类型匹配的对外协议';
  const tasks = options.get(protocols[0]).types;
  return tasks.some(task => protocols.every(id => options.get(id).types.includes(task)))
    ? '' : '请选择适用同一模型任务的对外协议';
}

const rerankIds = new Set(['cohere-rerank-v1', 'cohere-rerank-v2', 'rerank']);
// LiteLLM 1.109.0 maps these provider adapters to its public video and rerank routes.
const providerRoutes = new Map([
  ['ark-video', 'openai-video'],
  ['dashscope-video', 'openai-video'],
  ['minimax-video-v2', 'openai-video'],
  ['dashscope-rerank', 'cohere-rerank-v1'],
]);

function publicRoute(format, address) {
  const { id, path } = format;
  if (isServiceProtocol(id) && !rerankIds.has(id)) return id;
  if (!URL.canParse(address)) return null;
  const url = new URL(address);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) return null;
  const pathname = url.pathname.replace(/\/+$/, '');
  if (id === 'rerank') {
    const version = pathname.match(/\/(v\d+(?:beta\d*)?)\/rerank$/)?.[1];
    return pathname.endsWith('/rerank') && (!version || version === 'v1' || version === 'v2') ? id : null;
  }
  if (!pathname.endsWith(path)) return null;
  return rerankIds.has(id) ? id : providerRoutes.get(id);
}

export function sourceServiceProtocols(source) {
  if (!source.type || !source.endpoint || source.simulated) return [];
  const selected = source.endpoint.modelProtocol;
  const declared = selected && selected !== 'custom' ? formatForId(selected) : null;
  if (selected && selected !== 'custom' && (!declared || !supportsTask(declared, source.type))) return [];
  if (declared && isGatewayFormat(selected) && !rerankIds.has(selected)) return [selected];
  const addresses = channelAddresses(source.provider ?? {}, source);
  const routes = addresses.flatMap(({ baseUrl }) => {
    const matches = declared ? [declared] : formatsForAddress(baseUrl, source.upstreamModelId);
    return matches.filter(format => supportsTask(format, source.type)).map(format => publicRoute(format, baseUrl));
  });
  return [...new Set(routes.filter(Boolean))];
}

export function serviceEndpoints(service, sources) {
  const available = new Set(service.example
    ? service.endpoints.flatMap(path => formatsForAddress(path).map(format => format.id))
    : sources.flatMap(source => service.protocols ? compatibleServiceProtocols(service, source) : sourceServiceProtocols(source)));
  return ALL_API_FORMATS.filter(format => isServiceProtocol(format.id) && (service.protocols
    ? service.protocols.includes(format.id)
    : available.has(format.id) && supportsTask(format, service.type)))
    .map(format => ({ ...format, supported: available.has(format.id) }));
}

export function compatibleServiceProtocols(service, source) {
  if (service.type && modelCategory(service.type) !== modelCategory(source.type)) return [];
  const native = sourceServiceProtocols(source);
  // /rerank, /v1/rerank and /v2/rerank all dispatch to the same arerank handler.
  return service.protocols.filter(id => native.includes(id)
    || rerankIds.has(id) && native.some(protocol => rerankIds.has(protocol)));
}

export function serviceProtocolCoverage(service, sources) {
  const available = new Set(sources.flatMap(source => compatibleServiceProtocols(service, source)));
  return service.protocols.every(id => available.has(id));
}

import { ALL_API_FORMATS, formatForId as channelTypeById, formatMatchesAddress, formatsForAddress, isKnownEndpoint } from './api-formats.js';
import { connectionDisplayName } from './inference-connection-example.mjs';
import { channelIdentity } from '../model-identities.mjs';
import { CHANNEL_INTERFACES, channelEndpointMatches, connectionRequestUrl, modelTaskUrl, prepareChannelInterface } from './channel-interface.js';
import { connectionKeys, connectionTestCurrent, connectionTestPending, connectionRecoveryRequired, connectionBlockReason } from './connection-state.js';
import { costRecords } from './model-pricing-workspace.js';
import { supplyModelRecord } from './supply-models.js';
import { supplierChannelAssociations, supplierChannelResources } from './supplier-resources.js';

export const CHANNEL_SOURCE_TYPES = ['thirdParty', 'selfHosted'];

export function channelSourceTypeLabel(sourceType) {
  switch (sourceType) {
    case 'thirdParty': return '第三方模型服务';
    case 'selfHosted': return '内置模型推理服务';
    default: return '—';
  }
}

export const CHANNEL_LIST_TYPES = ALL_API_FORMATS;
const channelTypeForUrl = url => formatsForAddress(url)[0];

export function prepareListedChannelInterface({ interfaceType, baseUrl, endpointPath, allowHttp }) {
  const type = channelTypeById(interfaceType);
  if (!type) throw Error('请选择接口格式');
  if (endpointPath == null && type.task && !formatMatchesAddress(type.id, baseUrl)) {
    throw Error(`请填写 ${type.name} 的完整请求地址，路径以 ${type.paths.join(' 或 ')} 结尾`);
  }
  const config = prepareChannelInterface({ interfaceType: type.task ? 'custom' : type.id, baseUrl, endpointPath, allowHttp });
  if (isKnownEndpoint(config.baseUrl)) {
    if (!formatMatchesAddress(type.id, config.baseUrl)) throw Error('服务地址与所选接口格式 ' + type.name + ' 不匹配');
    if (endpointPath) throw Error('服务地址已包含接口端点，请删除服务地址末尾的重复部分');
  }
  if (endpointPath && !channelEndpointMatches(type.id, config.baseUrl, endpointPath)) {
    throw Error('接口格式与接口端点配置不一致');
  }
  return endpointPath == null ? config : { ...config, modelProtocol: type.id };
}

export function channelListType({ endpoint, models, interfaceLabel }) {
  if (endpoint.adapterDraft) return interfaceLabel;
  const selected = channelTypeById(endpoint.modelProtocol);
  if (selected) return selected.label;
  if (['anthropic', 'openai-responses'].includes(endpoint.interfaceType)) return channelTypeById(endpoint.interfaceType).label;

  const baseType = channelTypeForUrl(endpoint.baseUrl);
  if (baseType) return baseType.label;
  if (endpoint.interfaceType === 'openai') {
    if (models.length && models.every(({ master, association }) => (master?.type || association.type) === 'embedding')) return channelTypeById('openai-embeddings').label;
    return channelTypeById('openai').label;
  }

  return channelTypeForUrl(endpoint.taskUrls?.video)?.label || interfaceLabel || '—';
}

export function connectionPickerLabel({ name, provider }) {
  return name.startsWith(provider.name + ' - ') ? name : name + ' - ' + provider.name;
}

export function channelRequestUrls(row) {
  const { endpoint } = row;
  if (endpoint.adapterDraft) return [];
  const { interfaceType, baseUrl, taskUrls, customAdapter, addressMode } = endpoint;
  if (endpoint.endpointPath) return [connectionRequestUrl(baseUrl, endpoint.endpointPath)];
  const urls = Object.values(taskUrls || {});
  if (CHANNEL_INTERFACES.some(option => option.id === interfaceType)) {
    const task = channelListType(row) === channelTypeById('openai-embeddings').label ? 'embedding' : 'text';
    try { urls.push(modelTaskUrl(endpoint, task)); }
    catch { if (channelTypeForUrl(baseUrl)) urls.push(baseUrl); }
  } else if (interfaceType === 'custom' || addressMode === 'task' || channelTypeForUrl(baseUrl)) {
    urls.push(baseUrl);
  }
  for (const { path } of customAdapter?.routes || []) {
    try { urls.push(new URL(path, baseUrl).href); } catch { /* Incomplete adapter. */ }
  }
  return [...new Set(urls.filter(Boolean))];
}

export function channelHttpProbeAddresses(endpoint) {
  if (!endpoint?.baseUrl || endpoint.adapterDraft) return [];
  const addresses = channelRequestUrls({ endpoint, models: [] });
  return (addresses.length ? addresses : [endpoint.baseUrl]).filter(address => {
    try {
      const url = new URL(address);
      return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash;
    } catch {
      return false;
    }
  });
}

export function channelListPaths(row) {
  if (row.endpoint.endpointPath) return [row.endpoint.endpointPath];
  return [...new Set(channelRequestUrls(row).flatMap(address => {
    try {
      const base = row.endpoint.baseUrl?.replace(/\/+$/, '');
      const path = base && address.length > base.length + 1 && address.startsWith(base + '/') ? address.slice(base.length) : new URL(address).pathname;
      return [path.replace(/\/+$/, '')].filter(Boolean);
    }
    catch { return []; }
  }))];
}

export function channelProtocolUsesFullAddress(interfaceType, current) {
  const type = channelTypeById(interfaceType);
  const legacyEmbeddingsRoot = type?.id === 'openai-embeddings' && current?.endpoint.interfaceType === 'openai' &&
    channelTypeForUrl(current.endpoint.baseUrl) !== type;
  return !current?.endpoint.endpointPath && (interfaceType === 'custom' || Boolean(type?.task && !legacyEmbeddingsRoot));
}

export function channelProtocolPaths({ interfaceType, baseUrl }, current) {
  if (current?.endpoint.endpointPath && current.endpoint.modelProtocol === interfaceType) return [current.endpoint.endpointPath];
  const type = channelTypeById(interfaceType);
  if (!type) return [];
  const root = typeof baseUrl === 'string' ? baseUrl.trim().replace(/\/+$/, '') : '';
  if (/\/v\d+(?:beta\d*)?$/.test(root) || !type.fixedVersion && type.id !== 'anthropic') return type.paths;
  const family = type.prefix.slice(0, type.prefix.lastIndexOf('/'));
  const prefix = family && root.endsWith(family) ? type.prefix.slice(family.length) : type.prefix;
  return type.paths.map(path => prefix + path);
}

export function connectionDirectoryRows(state, providers) {
  return providers.flatMap(provider => {
    const associations = supplierChannelAssociations(state, provider);
    const costs = costRecords(state, associations.map(association => ({
      owner: provider, master: supplyModelRecord(state, provider, association.modelId), channels: [association],
    })));
    return supplierChannelResources(state, provider).map(endpoint => {
      const models = costs.filter(cost => cost.association.endpointId === endpoint.id).map(cost => ({
        ...cost,
        modelName: cost.association.modelSnapshot?.name || cost.modelName,
        modelCode: cost.master?.modelId || cost.association.modelId,
        channelId: channelIdentity(state, cost.association.id),
      }));
      const block = connectionBlockReason(endpoint, provider);
      const status = endpoint.frozen ? '已冻结' : provider.status !== '已启用' ? '服务商已停用'
        : endpoint.adapterDraft ? '待适配' : endpoint.poolPaused ? '密钥池已暂停'
        : connectionRecoveryRequired(endpoint) ? '待复测' : block ? '待验证'
        : endpoint.status === '需关注' ? endpoint.status : '可用';
      const tested = connectionTestCurrent(endpoint);
      const credentials = connectionKeys(endpoint, provider, true).map(key => key.maskedKey).filter(Boolean);
      return {
        id: endpoint.id, endpoint, provider, models, credentials,
        modelCount: new Set(models.map(model => model.modelKey)).size,
        name: connectionDisplayName(endpoint),
        interfaceLabel: endpoint.adapterDraft ? endpoint.adapterDraft.label + ' · 待适配' :
          CHANNEL_INTERFACES.find(option => option.id === endpoint.interfaceType)?.label || endpoint.protocol,
        status,
        testStatus: connectionTestPending(endpoint) ? '测试中' : tested ? endpoint.connectionTest.result === '通过' ? '已通过' : '未通过' : endpoint.connectionTest ? '待复测' : '未测试',
      };
    });
  });
}

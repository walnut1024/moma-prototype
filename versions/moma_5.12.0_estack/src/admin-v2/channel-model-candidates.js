import { CHANNEL_LIST_TYPES, channelListType } from './channel-connection-directory.js';
import { channelProtocolSupportsTask, modelTaskUrl } from './channel-interface.js';
import { channelInterfaceIssue } from './provider-channels.js';
import { providerMaterialModels } from './provider-materials.js';
import { modelTypeLabel } from '../model-types.mjs';

const requestAddress = value => (value || '').trim().replace(/\/+$/, '');
const validUpstreamId = value => Boolean(value && value.length <= 200 && !/[\s\p{Cc}]/u.test(value));

function matchesBinding(endpoint, model, format, { protocol, url, upstream }) {
  if (protocol !== format.label || !validUpstreamId(upstream) || !url) return false;
  try {
    const target = modelTaskUrl(endpoint, model.type, { upstreamModelId: upstream });
    const address = format.id === 'gemini' ? url.replace(/\{model\}|%7Bmodel%7D/i, encodeURIComponent(upstream)) : url;
    return requestAddress(address) === requestAddress(target);
  } catch { return false; }
}

export function channelModelCandidates(state, channel) {
  const { provider, endpoint, models } = channel;
  const format = channelListType(channel);
  const listed = CHANNEL_LIST_TYPES.find(type => type.label === format);
  if (!listed) return [];
  const added = new Set(models.map(row => row.master?.id));
  const existingIds = new Set([
    ...models.map(row => row.association.upstreamModelId),
    ...(provider.catalogConnections || []).filter(row => row.endpointId === endpoint.id && !row.deletedAt).map(row => row.upstreamModelId),
  ]);
  return providerMaterialModels(state, provider).flatMap(({ master: model, entry }) => {
    const offer = entry?.offerFields;
    if (!offer?.bindings?.length || !channelProtocolSupportsTask(listed.id, model.type)) return [];
    const ids = new Set(offer.bindings.filter(binding => matchesBinding(endpoint, model, listed, binding)).map(row => row.upstream));
    if (ids.size !== 1) return [];
    const [upstreamModelId] = ids;
    if (channelInterfaceIssue(provider, { type: model.type, endpoint, upstreamModelId })) return [];
    return [{
      id: model.id, model, displayName: offer.name || model.name, upstreamModelId,
      added: added.has(model.id), duplicate: existingIds.has(upstreamModelId),
    }];
  });
}

export function matchesChannelModel(row, query) {
  const keyword = query.trim().toLowerCase();
  return !keyword || [row.model.name, row.displayName, row.model.modelId, modelTypeLabel(row.model.type), row.upstreamModelId]
    .some(value => value?.toLowerCase().includes(keyword));
}

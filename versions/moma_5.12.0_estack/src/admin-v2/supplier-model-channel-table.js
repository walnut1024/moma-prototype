import { providerCatalogueModel } from './moma-provider.js';
import { supplyModelDirectory } from './supply-models.js';
import { catalogueChannels } from './provider-channels.js';
import { supplierChannelResources, supplierChannelAssociations } from './supplier-resources.js';

export function supplierModelChannelGroups(state, provider) {
  const groups = supplyModelDirectory(state, [provider]).map(({ id, master, name, entries }) => {
    const channels = [...new Map(entries.flatMap(row => catalogueChannels(state, provider, row.modelId)).map(channel => [channel.id, channel])).values()];
    const primary = entries.find(row => providerCatalogueModel(provider, row.modelId)?.displayName) || entries.find(row => channels.some(channel => channel.modelId === row.modelId)) || entries[0];
    const entry = providerCatalogueModel(provider, primary.modelId);
    return { id, modelId: primary.modelId, modelIds: entries.map(row => row.modelId), name: entry?.displayName || name, master, entry, channels };
  });
  // Archived model mappings remain linked; they must not become editable unlinked channels.
  const linked = new Set(supplierChannelAssociations(state, provider).map(channel => channel.endpointId));
  const unlinked = supplierChannelResources(state, provider).filter(endpoint => !linked.has(endpoint.id));
  if (unlinked.length) groups.push({ id: 'unlinked-channels', modelId: null, name: '未关联模型', channels: unlinked.map(endpoint => ({ id: endpoint.id, endpointId: endpoint.id, endpoint, unlinked: true })) });
  return groups;
}

export function modelSupplyGroups(state,entries) {
  const groups=new Map();
  for(const entry of entries)for(const group of supplierModelChannelGroups(state,entry.provider))if(group.modelIds?.includes(entry.modelId))groups.set(entry.provider.id+':'+group.id,{...group,owner:entry.provider});
  return [...groups.values()];
}

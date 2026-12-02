import { contextRoutingEnabled, groupWeights, preferredServiceChannels, serviceChannelShares } from './model-services-new.js';
import { channelFingerprint } from './provider-channels.js';
import { channelListPaths, channelListType } from './channel-connection-directory.js';
import { registeredServiceUpstreams } from './service-model-mappings.js';
import { DEFAULT_ROUTING_STRATEGY } from './service-routing-strategies.mjs';
import { workbenchProtocolLabel } from './workbench-protocol.js';

export function thirdPartyObservationServices(workspace, rows, strategy) {
  const registered = registeredServiceUpstreams(workspace);
  const upstreams = new Map(registered.map(source => [source.id, source]));
  const connections = Map.groupBy(registered, source => source.endpointId);
  const weighted = strategy === DEFAULT_ROUTING_STRATEGY;
  return rows.flatMap(service => {
    if (!service.listed || contextRoutingEnabled(service)) return [];
    const channels = (service.channels || []).flatMap(link => {
      const source = upstreams.get(link.channelId);
      if (!link.enabled || link.simulated || !source || source.reason || channelFingerprint(source) !== link.fingerprint) return [];
      return [{ ...link, reason: source.reason, source }];
    });
    const preferred = preferredServiceChannels(channels);
    if (!preferred.length || preferred.some(({ source }) =>
      (source.endpoint.channelSourceType ?? source.provider.sourceType) !== 'thirdParty')) return [];
    // Other strategies need observations to choose among multiple equally preferred connections.
    if (!weighted && preferred.length !== 1) return [];
    const shares = weighted ? serviceChannelShares(preferred) : null;
    if (shares && [...shares.values()].some(share => !Number.isFinite(share) || share <= 0)) return [];
    const priority = preferred[0].priority;
    const group = weighted ? service.channels.filter(link => link.priority === priority) : [];
    const normalizedWeights = group.length && group.length <= 100 ? groupWeights(group) : {};
    const routes = preferred.map(({ id, source, weight }) => {
      const connection = {
        endpoint: source.endpoint,
        models: connections.get(source.endpointId).map(association => ({ association })),
        interfaceLabel: source.endpoint.protocol,
      };
      return {
        providerId: source.provider.id,
        providerName: source.provider.name,
        connectionId: source.endpointId,
        connectionName: source.endpoint.name || source.endpointId,
        format: workbenchProtocolLabel(channelListType(connection)),
        endpointPaths: channelListPaths(connection),
        upstreamModelId: source.upstreamModelId,
        associationId: source.id,
        ...(weighted && { weight: normalizedWeights[id] ?? weight }),
        share: weighted ? shares.get(id) : 1,
      };
    });
    return [{ id: service.id, name: service.name, callId: service.callId, strategy, priority, routes }];
  });
}

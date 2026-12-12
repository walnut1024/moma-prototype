import { supplierChannelAssociations } from './supplier-resources.js';
import { channelChangeImpact } from './channel-change-management.js';
import { connectionFingerprint, connectionKeys } from './connection-state.js';
import { resolveChannelAssociationModel } from './channel-association-model.js';
import { prepareChannelEnableConfirmation } from './channel-enable-confirmation.js';
import { channelSelectionSnapshot } from './channel-selection.js';
import { channelSelectionServiceImpact } from './channel-selection-impact.js';
import { providerRemovalPlan } from './provider-removal.js';

export function supplierChannelBatchPlan(state, providerId, associationIds) {
  const provider = state.providers.find(row => row.id === providerId && !row.deletedAt);
  if (!provider) throw Error('服务商不存在或已删除');
  if (!Array.isArray(associationIds) || !associationIds.length || associationIds.length > 500 || associationIds.some(id => typeof id !== 'string') || new Set(associationIds).size !== associationIds.length) throw Error('请选择 1–500 条不重复的上游模型');
  const all = supplierChannelAssociations(state, provider);
  const selected = associationIds.map(id => {
    const row = all.find(row => row.id === id);
    if (!row) throw Error('上游模型已变化，请重新选择');
    const master = resolveChannelAssociationModel(state, provider, row);
    if (master.archivedAt) throw Error('模型资料已归档，请重新选择');
    return row;
  });
  const connections = [...new Set(selected.map(row => row.endpointId))].map(id => {
    const impact = channelChangeImpact(state, provider.id, id);
    const endpoint = state.endpoints.find(row => row.id === id && !row.deletedAt);
    if (!endpoint) throw Error('连接已移除，请重新选择');
    return { endpoint, impact, rows: impact.mappings, selected: selected.filter(row => row.endpointId === id) };
  });
  const affected = connections.flatMap(row => row.rows);
  const signature = JSON.stringify([provider.id, provider.status,
    selected.map(row => [row.id, row.modelId, row.upstreamModelId, row.sourceName, row.name]).sort(),
    connections.map(({ endpoint, impact }) => [endpoint.id, connectionFingerprint(endpoint), connectionKeys(endpoint, provider, true).map(key => [key.id, key.fingerprint, key.status, key.revokedAt]), endpoint.candidateConfiguration?.id, impact.revision]).sort()]);
  return { provider, selected, connections, affected, additional: affected.filter(row => !associationIds.includes(row.id)), signature };
}

export function supplierChannelLifecyclePlan(state, providerId, associationIds, action) {
  if (!['enable', 'disable'].includes(action)) throw Error('请选择启用或停用上游模型');
  const plan = supplierChannelBatchPlan(state, providerId, associationIds);
  const selections = plan.selected.map(association => channelSelectionSnapshot({ provider: plan.provider, modelId: association.modelId, association }));
  const references = providerRemovalPlan(state, { providerId, associationIds });
  const blockers = [...references.blockers];
  if (action === 'enable') for (const connection of plan.connections) {
    try { prepareChannelEnableConfirmation(state, providerId, connection.endpoint.id, connection.selected.map(row => row.id)); }
    catch (error) { blockers.push(error.message); }
  }
  const serviceImpact = channelSelectionServiceImpact(state, selections);
  const shared = plan.connections.flatMap(({ rows }) => rows.filter(row => !associationIds.includes(row.id)).map(row => ({ ...row,
    effect: '保持原状' })));
  const signature = JSON.stringify([plan.signature, action, selections, plan.selected.map(row => row.enabled), references.signature, serviceImpact]);
  return { ...plan, selections, serviceImpact, references, shared, blockers: [...new Set(blockers)], signature };
}

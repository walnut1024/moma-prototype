import { deploymentConfigKeys } from '../src/admin-v2/deployments.js';
import { effectiveEnterpriseAdmins } from '../src/admin-v2/enterprise.js';

const organizationOperations = new Set([
  'create-unit', 'edit-unit', 'delete-unit', 'add-admin', 'add-admins', 'remove-admin', 'toggle-admin',
]);

const find = (rows, id) => rows.find(row => row.id === id);
const changed = (before, after) => JSON.stringify(before) !== JSON.stringify(after);

function changedRows(before, after, project, key = row => row.id) {
  const previous = new Map(before.map(row => [key(row), row]));
  const current = new Map(after.map(row => [key(row), row]));
  const result = { before: [], after: [] };
  for (const id of new Set([...previous.keys(), ...current.keys()])) {
    const a = previous.get(id), b = current.get(id);
    const oldView = a && project(a, b, 'before');
    const newView = b && project(b, a, 'after');
    if (!changed(oldView, newView)) continue;
    if (a) result.before.push(oldView);
    if (b) result.after.push(newView);
  }
  return result;
}

function organizationValues({ before, next }, tenantId, addingExistingMembers = false) {
  const previous = find(before.tenants, tenantId), current = find(next.tenants, tenantId);
  const users = state => new Map(state.users.map(user => [user.id, user]));
  const previousUsers = users(before), currentUsers = users(next);
  const inTenant = row => row.tenantId === tenantId;
  const previousDepartments = before.organizations.filter(inTenant), currentDepartments = next.organizations.filter(inTenant);
  const departments = changedRows(previousDepartments, currentDepartments, (row, _other, side) => {
    const old = side === 'before';
    return {
      编号: row.id, 名称: row.name, 说明: row.description,
      上级部门: row.parentId ? { 编号: row.parentId, 名称: find(old ? previousDepartments : currentDepartments, row.parentId)?.name } : undefined,
      负责人: row.ownerId ? { 编号: row.ownerId, 姓名: (old ? previousUsers : currentUsers).get(row.ownerId)?.name } : undefined,
    };
  });
  const members = changedRows(before.memberships.filter(inTenant), next.memberships.filter(inTenant), (row, other, side) => {
    const old = side === 'before';
    const department = id => id ? { 编号: id, 名称: find(old ? previousDepartments : currentDepartments, id)?.name } : undefined;
    const user = (old ? previousUsers : currentUsers).get(row.userId);
    return {
      编号: addingExistingMembers && !other ? row.userId : row.id,
      姓名: row.memberName || row.name || user?.name, 成员状态: row.status,
      角色: ['租户管理员', '企业管理员'].includes(row.role) ? '单位管理员' : row.role,
      主部门: department(row.organizationId), 管理范围: department(row.scopeId),
      包含下级部门: row.role === '部门管理员' ? Boolean(row.includeChildren) : undefined,
      联系资料: side === 'after' && other && row.memberPhone !== other.memberPhone ? '已调整' : undefined,
    };
  });
  const tenantValues = (state, row, people) => ({
    单位: row ? { 名称: row.name, 状态: row.status, 说明: row.notes,
      负责人: row.ownerId ? { 编号: row.ownerId, 姓名: people.get(row.ownerId)?.name } : undefined } : null,
    有效单位管理员: row ? effectiveEnterpriseAdmins(state, row).length : 0,
  });
  const oldValues = tenantValues(before, previous, previousUsers), newValues = tenantValues(next, current, currentUsers);
  if (changed(oldValues, newValues) || departments.before.length || departments.after.length ||
      members.before.length || members.after.length) {
    return {
      target: current?.name || previous?.name || tenantId,
      before: { ...oldValues, 部门: departments.before, 成员: members.before },
      after: { ...newValues, 部门: departments.after, 成员: members.after },
    };
  }
  return null;
}

function deploymentValues({ before, next }, action) {
  const deployments = changedRows(before.deployments, next.deployments, (row, other, side) => {
    const state = side === 'before' ? before : next;
    const names = key => find(state.models, key)?.name || key;
    const fields = side === 'after' && other ? deploymentConfigKeys.filter(key => changed(other[key], row[key])) : [];
    return {
      部署编码: row.deploymentId, 部署名称: row.name, 模型: names(row.modelId),
      集群: find(state.clusters, row.clusterId)?.name || row.clusterId, 命名空间: row.namespace,
      状态: row.retiredAt ? '已删除' : row.status, 副本数: row.replicas, 就绪副本: row.readyReplicas,
      每副本GPU: row.gpuPerReplica, 配置版本: row.configRevision,
      推理后端: [row.backend, row.backendVersion].filter(Boolean).join(' '),
      容器镜像: row.containerImage, 权重版本: row.weightId, 模型文件: row.modelFileId,
      部署位置: row.placement, 指定资源: row.placementTargets, 内部端点: row.enableInternalRoute !== false ? '启用' : '停用',
      重建实例: row.rebuildingInstances?.length ? row.rebuildingInstances : undefined,
      修改的配置项: fields.length ? fields : undefined,
    };
  }, row => row.deploymentId);
  const clusters = changedRows(before.clusters, next.clusters, row => ({
    集群: row.name, 已分配GPU: row.allocatedGpu, 总GPU: row.totalGpu,
  }));
  const instances = action.operation === 'batchRestartInstances' || action.operation === 'restartInstance'
    ? action.data?.instances?.map(row => row.id || row.ordinal) || [action.data?.instanceId || action.data?.instance]
    : undefined;
  return {
    target: deployments.after.length === 1 ? deployments.after[0].部署名称 : `${deployments.after.length || deployments.before.length} 项部署`,
    before: { 部署: deployments.before, GPU分配: clusters.before },
    after: { 部署: deployments.after, GPU分配: clusters.after, 重建实例: instances },
  };
}

const clusterFields = {
  clusterId: '集群编码', name: '集群名称', provider: '集群类型', status: '状态', isDefault: '默认集群',
  totalGpu: 'GPU总量', nodes: '节点数', description: '备注', region: '区域', nodePools: '节点池', topologyLayers: '拓扑层级',
};
const hiddenClusterFields = new Set(['updatedAt', 'createdAt', 'allocatedGpu']);
const configurationCredential = /(?:^|[\s"'])\w*(?:SECRET|TOKEN|PASSWORD|API[_-]?KEY|ACCESS[_-]?KEY|PRIVATE[_-]?KEY|AUTHORIZATION)[\w.-]*["']?\s*[:=]\s*\S|(?:--[\w-]*(?:secret|token|password|api[-_]?key|access[-_]?key|private[-_]?key)\s+)[^\s-]|\b\w+:\/\/[^\s/@]+:[^\s/@]+@/i;

function containsConfigurationCredential(value) {
  return Object.values(value || {}).some(nested => typeof nested === 'string'
    ? configurationCredential.test(nested)
    : nested && typeof nested === 'object' && containsConfigurationCredential(nested));
}

function clusterValues({ before, next }, actions) {
  const ids = new Set(actions.map(change => change.record?.id || change.id));
  const clusters = changedRows(before.clusters.filter(row => ids.has(row.id)), next.clusters.filter(row => ids.has(row.id)), (row, other, side) => {
    const fields = side === 'after' && other
      ? [...new Set([...Object.keys(other), ...Object.keys(row)])].filter(key => !hiddenClusterFields.has(key) && changed(other[key], row[key]))
      : [];
    return {
      ...Object.fromEntries(Object.entries(clusterFields).filter(([key]) => row[key] !== undefined)
        .map(([key, label]) => [label, row[key]])),
      修改的配置项: fields.length ? fields.map(key => clusterFields[key] || key) : undefined,
    };
  });
  return {
    target: clusters.after.length + clusters.before.length <= 2 && ids.size === 1
      ? (clusters.after[0] || clusters.before[0])?.集群名称 || [...ids][0]
      : `${ids.size} 个集群`,
    before: { 集群: clusters.before },
    after: { 集群: clusters.after },
  };
}

export function describeOrganizationOperationsApproval({ path, body, actor, organizationSession, validation }) {
  if (!actor || !validation) return null;
  if (organizationSession?.admin && body.action === 'organization') {
    const values = organizationValues(validation, organizationSession.tenant.id, body.data.type === 'addExistingMembers');
    if (!values) return null;
    return { ruleId: 'organization-permissions', title: validation.label, payload: validation.payload, ...values };
  }
  if (path !== '/application/commands') return null;
  const action = body.action;
  if (action.type === 'enterprise' && organizationOperations.has(action.operation)) {
    const values = organizationValues(validation, action.tenantId || action.ids?.tenant);
    if (!values) return null;
    return { ruleId: 'organization-permissions', title: validation.label, payload: body, ...values };
  }
  if (action.type === 'deploymentOperation' && !['check', 'reconcileSchedule'].includes(action.operation)) {
    return {
      ruleId: 'deployments', title: validation.label, payload: body, ...deploymentValues(validation, action),
      unsafe: containsConfigurationCredential(action.data),
    };
  }
  const actions = action.type === 'batch' ? action.changes : [action];
  const clusterActions = actions?.filter(change => change.collection === 'clusters');
  if (!clusterActions?.length) return null;
  const assigningDefault = clusterActions.every(change => change.type === 'update' && Object.hasOwn(change.changes, 'isDefault'));
  const title = assigningDefault ? '设置默认集群' : { add: '新增集群', update: '调整集群配置', remove: '删除集群' }[clusterActions[0].type];
  return {
    ruleId: 'deployments', title, payload: body, ...clusterValues(validation, clusterActions),
    unsafe: clusterActions.length !== actions.length || clusterActions.some(containsConfigurationCredential),
  };
}

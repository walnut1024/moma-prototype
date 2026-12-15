import { defaultComplexityRouting } from '../src/admin-v2/complexity-routing-config.mjs';
import { enterpriseGrant } from '../src/admin-v2/enterprise.js';
import { effectiveRoutingStrategy, routingParameters, retryTypes, savedRetryPolicy } from '../src/admin-v2/global-routing-parameters.mjs';
import { MODEL_SERVICE_PROTOCOLS } from '../src/admin-v2/model-service-protocols.js';
import { activeRouteVersion, serviceRoute } from '../src/admin-v2/service-routing.js';
import { ROUTING_STRATEGIES } from '../src/admin-v2/service-routing-strategies.mjs';
import { modelAuthorizationScopes } from '../src/admin-v2/tenant-service-settings.mjs';
import { marketAudience, marketCardExampleIds, marketCardsForService, marketCardVisible } from '../src/market-cards.mjs';
import { activeCustomer } from '../src/service-access.mjs';
import { PROJECT_BUDGET_PERIODS } from '../src/project-token-budget.mjs';
import { activeTenantVersion } from '../src/tenant-routing.mjs';
import { tenantModelAllowed } from '../src/tenant-service-policy.mjs';
import { independentModelServiceSql } from './model-repository.js';
import { describeCommercialApproval } from './approval-commercial.js';
import { describeOrganizationOperationsApproval } from './approval-organization-operations.js';
import { describePlatformApproval } from './approval-platform.js';

const routeOperations = new Set([
  'serviceRouteConfigure', 'serviceRoutePublish', 'serviceRouteRollback', 'serviceRouteStop', 'serviceRouteRestore',
  'serviceFailoverConfigure', 'guidedRouteConfigure', 'associateServiceChannels', 'associateServiceChannelsBatch',
  'associateServiceProvider', 'removeServiceProvider', 'removeServiceChannel',
]);
const saleOperations = new Set(['startSales', 'stopSales', 'pauseSales', 'salesSettings', 'reprice', 'unifiedPrice']);
const immediateOperations = new Set([
  'serviceRouteDraft', 'serviceRouteDirectoryOrder', 'channelHealthTest', 'checkConnection', 'verifySupply',
  'recordFailedOperation', 'prepareModelOperationsExamples', 'prepareServiceShowcase', 'prepareServiceReviewCases',
  'prepareSupplierBatch', 'saveSupplierBatch', 'saveOnboarding', 'guidedRouteSave', 'guidedReserveComplete',
  'channelDraftSave', 'channelDraftComplete', 'channelDraftDiscard',
  'channelDiscoveryRecord', 'channelDiscoveryPreview', 'channelDirectoryBalance', 'channelDirectoryDefaultTest',
  'channelTestEvidenceJob', 'channelTestEvidenceReceipt', 'channelTestEvidenceAppend',
  'channelTemporaryTestJob', 'channelTemporaryTestReceipt', 'supplierModelsTest',
  'channelCandidateSave', 'channelCandidateRollback', 'channelCandidateDiscard', 'channelCandidatePoolSave',
  'channelCandidateTest', 'channelCandidateTestJob', 'channelCandidateTestReceipt',
  'keyGroupCandidateSave', 'keyGroupCandidateRollback', 'keyGroupCandidateDiscard',
  'keyGroupCandidateTest', 'keyGroupCandidateTestJob', 'keyGroupCandidateTestReceipt',
  'serviceMappingValidate', 'serviceMappingDiscard', 'priceDraft', 'recordPlatformPublication',
]);
const scopeOperations = new Set(['open-models', 'remove-model', 'remove-models', 'model-limits']);

const changed = (before, after) => JSON.stringify(before) !== JSON.stringify(after);
const failure = (status, code, message) => { throw Object.assign(new Error(message), { status, code }); };
const find = (rows, id) => rows?.find(row => row.id === id);
const limit = value => value ?? '不限';
const ids = rows => rows?.map(row => row.modelId) || [];
const limitExpanded = (before, after) => before != null && (after == null || after > before);
const labelled = (key, value) => ({ [key]: value });
const safeFields = (item, keys) => Object.fromEntries(keys.filter(key => item?.[key] !== undefined).map(key => [key, item[key]]));
const safeKey = row => ({ 名称: row.name, RPM: limit(row.qpmLimit), TPM: limit(row.tpmLimit),
  可调用模型: row.modelIds || [], 到期时间: row.expiresAt ?? '长期有效' });
const projectName = project => project?.name || project?.id;
const stageLabels = { formal: '正式在售', gray: '灰度在售', paused: '已停售', unlisted: '未发布' };

function budgetValues(budget) {
  return {
    '项目 Token 额度': limit(budget?.limit),
    重置周期: PROJECT_BUDGET_PERIODS[budget?.period || 'total'],
    RPM: limit(budget?.rpm), TPM: limit(budget?.tpm), '每日批处理 Token 限额': limit(budget?.dailyBatchLimit),
  };
}

function projectRoute(route) {
  const active = activeTenantVersion(route);
  return {
    启用: Boolean(route?.enabled), 版本: active?.number ?? '—',
    默认模型: active?.config?.fallbackModel ?? '—', 候选模型: active?.config?.models || [],
    路由参数: safeFields(active?.config, ['sort', 'providers', 'providerOrder', 'excludedModels', 'excludedProviders', 'allowProviderFallbacks']),
  };
}

function keyPermissionExpanded(before, after) {
  return ['tpmLimit', 'qpmLimit'].some(field => limitExpanded(before[field], after[field]))
    || after.modelIds?.some(id => !before.modelIds?.includes(id))
    || Boolean(before.expiresAt && (!after.expiresAt || Date.parse(after.expiresAt) > Date.parse(before.expiresAt)));
}

function tenantMutation(body, session, { before, next }) {
  if (!session || session.admin || session.tenant.type === '个人') return null;
  const { action, data } = body;
  const projectId = data?.projectId;
  const previous = find(before.projects, projectId), current = find(next.projects, projectId);
  if (!current || current.tenantId !== session.tenant.id) return null;
  const common = { projectId, target: projectName(current), payload: body };
  if (action === 'projectUpdate' && data.type === 'tokenBudget') {
    const a = previous?.tokenBudget, b = current.tokenBudget;
    const periodChanged = (a?.period || 'total') !== (b?.period || 'total');
    const expanded = ['limit', 'tpm', 'rpm', 'dailyBatchLimit'].some(field => limitExpanded(a?.[field], b?.[field]));
    if (!periodChanged && !expanded) return null;
    return { ...common, ruleId: 'project-budget', title: '调整项目 Token 预算', before: budgetValues(a), after: budgetValues(b) };
  }
  if (action === 'projectUpdate' && data.type === 'models') {
    const a = ids(previous?.modelPermissions), b = ids(current.modelPermissions);
    if (!b.some(id => !a.includes(id))) return null;
    const permissions = rows => (rows || []).map(({ modelId, rpm, tpm }) => ({
      模型服务: find(before.models, modelId)?.name || modelId, RPM: limit(rpm), TPM: limit(tpm),
    }));
    return { ...common, ruleId: 'project-models', title: '开通项目模型',
      before: labelled('项目模型', permissions(previous?.modelPermissions)), after: labelled('项目模型', permissions(current.modelPermissions)) };
  }
  if (action === 'routes' && data.kind === 'auto' && ['publish', 'switch', 'stop'].includes(data.action)) {
    const projectStrategy = row => row.tenantId === session.tenant.id && row.projectId === projectId && row.callId === data.callId;
    return { ...common, ruleId: 'project-routing', title: '调整项目智能路由', target: projectName(current) + ' / ' + data.callId,
      before: projectRoute(before.tenantRoutes?.find(projectStrategy)), after: projectRoute(next.tenantRoutes?.find(projectStrategy)) };
  }
  if (action === 'keys') {
    const expanded = (data.rows || []).flatMap(row => {
      const a = find(before.apiKeys, row.id), b = find(next.apiKeys, row.id);
      return a && b && a.kind !== 'experience' && keyPermissionExpanded(a, b) ? [[a, b]] : [];
    });
    if (!expanded.length) return null;
    return { ...common, keyId: expanded.length === 1 ? expanded[0][0].id : '', keyIds: expanded.map(([row]) => row.id),
      ruleId: 'project-key', title: '扩大 API 密钥权限或限额',
      before: labelled('业务密钥限额', expanded.map(([row]) => safeKey(row))), after: labelled('业务密钥限额', expanded.map(([, row]) => safeKey(row))) };
  }
  return null;
}

function serviceConfiguration(row) {
  if (!row) return null;
  return {
    服务名称: row.name, 模型调用名: row.callId, 服务状态: row.listed ? '服务中' : '已停用',
    路由策略: row.routingCustom ? row.routingStrategy : '继承全局策略',
    故障转移: row.failoverCustom ? row.failover : '继承全局策略',
    上游关联: row.channels?.map(channel => ({
      上游模型: channel.name, 优先级: channel.priority, 权重: channel.weight, 启用: channel.enabled,
    })),
  };
}

const serviceEndpointPaths = protocols => protocols && MODEL_SERVICE_PROTOCOLS
  .filter(({ id }) => protocols.includes(id)).map(({ path }) => path.replace(/^\/v1(?=\/)/, ''));

function standaloneService(body, { before, next, label, autoPauseSale, archiveSale }) {
  if (Array.isArray(next)) {
    return { ruleId: 'model-operations', title: label, target: '模型服务', before: null,
      after: labelled('新增服务', next.map(serviceConfiguration)), payload: body };
  }
  const routing = Boolean(before && next && ['channels', 'priorityGroups', 'routingCustom', 'routingStrategy', 'failoverCustom', 'failover'].some(field =>
    changed(before[field], next[field])));
  const previousEndpoints = serviceEndpointPaths(before?.protocols), nextEndpoints = serviceEndpointPaths(next?.protocols);
  const endpointsChanged = Boolean(before && next && changed(previousEndpoints, nextEndpoints));
  const details = endpointsChanged || Boolean(before && next && ['name', 'listed', 'type', 'description', 'note', 'tokenizer', 'contextPaused'].some(field =>
    changed(before[field], next[field])));
  const previous = serviceConfiguration(before);
  return {
    ruleIds: routing ? ['platform-routing', ...(details ? ['model-operations'] : [])] : ['model-operations'],
    title: routing && !details ? '修改模型服务路由' : label, target: next?.name || before?.name || body.id,
    before: archiveSale ? { ...previous, 模型售卖: archiveSale.status }
      : endpointsChanged ? { ...previous, 接口端点: previousEndpoints ?? '随上游模型配置' } : previous,
    after: { ...serviceConfiguration(next), ...(endpointsChanged && { 接口端点: nextEndpoints }),
      ...(next ? {} : { 服务状态: '删除' }), ...(autoPauseSale && { 模型售卖: '随停服自动停售' }),
      ...(archiveSale && { 模型售卖: '随服务归档' }) },
    payload: next ? body : { ...body, expectedSale: archiveSale },
  };
}

function globalRoutingSnapshot(state) {
  const policy = { retryAfter: state.globalRetryAfter, ...state.globalRoutingParameters };
  const retry = savedRetryPolicy(policy);
  return {
    路由策略: ROUTING_STRATEGIES[effectiveRoutingStrategy(policy.strategy)].label,
    ...Object.fromEntries(routingParameters.map(({ key, label, initial }) => [label, policy[key] ?? initial])),
    异常重试规则: Object.fromEntries(Object.entries(retry).map(([key, amount]) => [retryTypes[key] || key, amount])),
    ...(policy.failoverEnabled !== undefined && { 启用故障转移: policy.failoverEnabled }),
  };
}

function complexityRoutingSnapshot(state) {
  const { tiers, classifier } = state.complexityRouting || defaultComplexityRouting();
  return { 分档候选: tiers, 分类策略: classifier, ...state.planningComplexityRoutingSettings };
}

function adminApplication(body, { before, next, label, objectId }) {
  const action = body.action;
  const common = { title: label, payload: body };
  if (action.type === 'setModelAuthorizationScope') {
    const snapshot = state => ({ 授权对象: (modelAuthorizationScopes(state).get(action.serviceId) || [])
      .map(tenant => ({ 组织: tenant.name, 组织ID: tenant.id })) });
    return { ...common, ruleId: 'organization-grant', target: find(before.marketModelServices, action.serviceId)?.name || action.serviceId,
      before: snapshot(before), after: snapshot(next) };
  }
  if (action.type === 'tenantServiceSettings' && scopeOperations.has(action.operation)) {
    const a = find(before.tenants, action.tenantId), b = find(next.tenants, action.tenantId);
    const summary = tenant => ({ 授权模型服务: tenant?.modelRules?.map(rule => ({
      模型服务: find(before.marketModelServices, rule.modelId)?.name || find(before.models, rule.modelId)?.name || rule.modelId,
      RPM: limit(rule.rpm), TPM: limit(rule.tpm),
    })) || [] });
    return { ...common, ruleId: 'organization-grant', target: b?.name || action.tenantId, before: summary(a), after: summary(b) };
  }
  const routingSnapshot = { saveComplexityRouting: complexityRoutingSnapshot, saveGlobalRoutingParameters: globalRoutingSnapshot }[action.type];
  if (routingSnapshot) return { ...common, ruleId: 'platform-routing', target: label, before: routingSnapshot(before), after: routingSnapshot(next) };
  const effects = Array.isArray(action.changes) ? action.changes : [action];
  const routeIds = effects.filter(change => change.collection === 'routes').map(change => change.id || change.record?.id);
  if (!routeIds.length) return null;
  const routes = state => routeIds.map(id => {
    const route = find(state.routes, id);
    return route ? {
      名称: route.name || route.routeId, 状态: route.status, 路径: route.pathMatch?.value, 请求模型: route.modelMatch?.value,
      上游目标: route.targets?.map(target => ({
        端点: find(state.endpoints, target.endpointId)?.name || target.endpointId,
        权重: target.weight, 映射: target.mapping, 多模态透传: target.passMultimodal,
      })),
      降级: route.degrade, 请求头: route.requestHeaders?.entries?.map(({ name }) => name),
    } : null;
  });
  return { ...common, ruleId: 'platform-routing', unsafe: routeIds.length !== effects.length,
    target: find(next.routes, objectId)?.name || label,
    before: labelled('网关路由', routes(before)), after: labelled('网关路由', routes(next)) };
}

function legacyModel(body, { before, next, label, evidence }) {
  const { operation, data = {}, modelId } = body.action;
  if (immediateOperations.has(operation) ||
      operation === 'provider' && data.operation === 'supplierModelsTest' ||
      ['supplierSelection', 'supplierChannelBatchLifecycle'].includes(operation) && data.action === 'test' ||
      operation === 'supplierChannelBatchEdit' && data.field === 'address' && data.phase === 'prepare') return null;
  if (operation === 'supplierChannelEdit' && data.prepareConnection === true) {
    const current = find(before.endpoints, data.endpointId), staged = find(next.endpoints, data.endpointId);
    if (current && staged && !['directoryNote', 'channelSourceType'].some(field => changed(current[field], staged[field]))) return null;
  }
  if (operation === 'keyGroupPriority') {
    const current = find(before.providers, data.providerId), staged = find(next.providers, data.providerId);
    if (current && staged && !changed(current.apiKeyGroups, staged.apiKeyGroups)) return null;
  }
  if (operation === 'serviceMappingSave') {
    const current = find(before.modelSupplies, data.id), staged = find(next.modelSupplies, data.id);
    if (staged?.serviceMapping?.pending && current?.mappingName === staged.mappingName) return null;
  }
  const ruleId = routeOperations.has(operation) ? 'platform-routing'
    : saleOperations.has(operation) || (operation === 'commercialPublish' && data.kind === 'price') ? 'model-sale' : 'model-operations';
  if (operation === 'marketCardLinkExample') {
    const cardId = data.card_id;
    const examples = state => labelled('API 调用示例', marketCardExampleIds(state.modelData, cardId).map(id => ({
      模板: id, 语言: state.modelData.marketCallExampleLanguages?.[cardId]?.[id] || '全部有代码的语言',
    })));
    const audit = next.audits[0];
    return { ruleId, title: label, target: audit.changes?.[0]?.object || cardId,
      before: examples(before), after: examples(next), changes: audit.changes, payload: body };
  }
  const objectId = modelId || data.serviceId || data.objectId || data.endpointId || data.providerId;
  const locate = state => [state.models, state.endpoints, state.providers, state.modelTemplates].map(rows => find(rows, objectId)).find(Boolean);
  const snapshot = row => safeFields(row, ['name','modelId','status','state','visibility','listingStatus','releaseStage','published','routeStrategy','capacity','callsEnabled']);
  const routing = state => {
    const route = serviceRoute(state, data.serviceId), active = activeRouteVersion(route);
    return { 生效版本: active?.version ?? '未生效', 路由策略: active?.config?.strategy,
      上游模型: active?.config?.channels?.map(channel => safeFields(channel, ['supplyId','priority','weight','enabled'])) };
  };
  const target = locate(next)?.name || locate(before)?.name || evidence?.resources?.[0]?.id || objectId || label || '模型运营';
  return { ruleId, title: label || '修改模型配置', target, payload: body,
    changes: evidence?.changes?.map(row => ({ field: row.field, before: row.before, after: row.after })),
    before: evidence?.changes?.length ? labelled('配置', evidence.changes.map(row => [row.field, row.before])) : ruleId === 'platform-routing' && data.serviceId ? routing(before) : snapshot(locate(before)),
    after: evidence?.changes?.length ? labelled('配置', evidence.changes.map(row => [row.field, row.after])) : {
      ...(ruleId === 'platform-routing' && data.serviceId ? routing(next) : snapshot(locate(next))), 操作: label || operation,
    } };
}

function saleValues(row) {
  if (!row) return null;
  const price = row.prices?.at(-1) || row;
  return { 售卖状态: stageLabels[row.stage], 灰度组织: row.grayTenantIds, 价格: price.items, 生效时间: price.effectiveAt };
}

export async function describeApprovalMutation({ path, body, actor, session, organizationSession, validation }) {
  if (!validation) return null;
  const input = { path, body, actor, organizationSession, validation };
  const commercial = describeCommercialApproval(input);
  if (commercial) return commercial;
  const organization = describeOrganizationOperationsApproval(input);
  const platform = await describePlatformApproval(input);
  const application = path === '/application/commands' ? adminApplication(body, validation) : null;
  const proposals = [organization, platform, application].filter(Boolean);
  if (proposals.length > 1) {
    return { ruleIds:proposals.map(proposal => proposal.ruleId), payload:body, unsafe:true };
  }
  if (proposals.length) return proposals[0];
  const { before, next, label } = validation;
  switch (path) {
    case '/market/commands': return tenantMutation(body, session, validation);
    case '/model-operations/commands': return legacyModel(body, validation);
    case '/model-services-new': return standaloneService(body, validation);
    case '/model-service-sales':
    case '/model-service-prices': return {
      ruleId: path === '/model-service-sales' ? 'model-sale' : 'enterprise-price',
      title: label, target: validation.service?.name || body.serviceId, before: saleValues(before), after: saleValues(next), payload: body,
    };
    case '/model-version-aliases': return { ruleId: 'model-operations', title: label,
      target: next?.alias || before?.alias || body.id, before: labelled('目标模型服务', before?.targetCallId),
      after: labelled('目标模型服务', next?.targetCallId), payload: body };
    case '/traffic-limits': return { ruleId: 'traffic-limits', title: label, target: body.id || '限流配置',
      before: labelled('限流规则', validation.changes.map(row => [row.objectId, row.before])),
      after: labelled('限流规则', validation.changes.map(row => [row.objectId, row.after])), payload: body };
    default: return null;
  }
}

export async function organizationGrantCandidates({ db, session, license, serviceId }) {
  if (!session?.tenant.internal || license?.commercial !== false) return [];
  const [workspace, { results }] = await Promise.all([
    db.prepare('SELECT reference_json,meta_json FROM model_workspace WHERE id=1').first(),
    db.prepare(`SELECT n.id,n.revision,n.record_json FROM new_model_services n
      WHERE n.deleted_at IS NULL AND ${independentModelServiceSql} AND json_extract(n.record_json,'$.listed')=1${serviceId ? ' AND n.id=?' : ''}`)
      .bind(...(serviceId ? [serviceId] : [])).all(),
  ]);
  const reference = JSON.parse(workspace.reference_json), cards = JSON.parse(workspace.meta_json).modelData?.marketCards || {};
  const tenant = find(reference.tenants, session.tenant.id);
  const member = reference.memberships?.find(item => item.tenantId === tenant?.id && item.userId === session.user.id && item.status === '正常');
  if (!tenant || !activeCustomer(tenant) || !['租户管理员', '企业管理员'].includes(member?.role)) return [];
  const grant = session.tenant.grant || enterpriseGrant(reference, tenant.id);
  const audience = marketAudience(reference, { tenantId: tenant.id, member });
  return results.flatMap(row => {
    if ((Array.isArray(tenant.modelRules) || Array.isArray(grant?.modelIds)) && tenantModelAllowed(tenant, grant, row.id)) return [];
    const match = marketCardsForService(cards, row.id).find(({ card }) => marketCardVisible(card, row.id, audience));
    if (!match) return [];
    const { name, callId } = JSON.parse(row.record_json);
    return [{ id: row.id, cardId: match.cardId, name, callId, revision: row.revision }];
  });
}

export async function organizationGrantCandidate(options) {
  const [candidate] = await organizationGrantCandidates(options);
  if (!candidate) failure(404, 'MODEL_UNAVAILABLE', '模型服务不可申请或本单位已获授权');
  return candidate;
}

export async function buildOrganizationGrant({ db, ctx, record, actor, license }) {
  const effectiveLicense = license || ctx.license;
  if (effectiveLicense?.commercial !== false || actor.role !== '平台管理员') failure(403, 'FORBIDDEN', '当前账号无权执行单位模型授权');
  const modelServiceId = record.modelServiceId || record.payload?.modelServiceId;
  const operationId = record.id;
  const prior = await db.prepare('SELECT response_json FROM operations WHERE id=? AND actor_id=?').bind(operationId, actor.id).first();
  if (prior) return { result: JSON.parse(prior.response_json) };
  const [workspace, candidates] = await Promise.all([
    db.prepare('SELECT application_revision FROM model_workspace WHERE id=1').first(),
    organizationGrantCandidates({
      db, serviceId: modelServiceId, license: effectiveLicense,
      session: { tenant: { id: record.tenantId, internal: true }, user: { id: record.applicantId } },
    }),
  ]);
  const [service] = candidates, serviceRevision = record.payload?.serviceRevision;
  if (!service || serviceRevision && service.revision !== serviceRevision) {
    failure(409, 'REVISION_CONFLICT', '模型服务、申请资格或单位授权状态已变更，请重新核对');
  }
  return {
    path: '/application/commands', key: operationId,
    body: { operationId, expectedRevision: workspace.application_revision,
      action: { type: 'tenantServiceSettings', tenantId: record.tenantId, operation: 'open-models', data: { modelIds: [modelServiceId] } } },
  };
}

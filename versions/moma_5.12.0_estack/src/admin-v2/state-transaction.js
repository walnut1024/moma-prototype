import { resourceId } from '../resource-id.mjs';
import { assertPersonalProjects } from '../personal-project.mjs';
import {trackUserConfiguration} from "../mock/application-data.js";
import {prepareServiceShowcase} from './service-showcase.js';
import {trackModelUserChanges} from "../mock/model-data.js";
import { MOMA_PROVIDER } from './moma-provider.js';
import { platformPublicationFingerprint } from './platform-publication-state.js';
import { modelAuditContext, modelAuditChanges } from './model-operation-history.js';


import { enterpriseTransaction } from "./enterprise.js";
import { individualTransaction } from "./individual-users.js";
import { modelTransaction } from "./model-management.js";
import { providerTransaction } from "./provider-management.js";
import { adminAccountTransaction } from './admin-accounts.js';
import { deploymentCanServe, deploymentTransaction } from './deployments.js';
import { operationsTransaction } from './model-operations.js';
import { lifecycleSignature, assertOrderAccess } from '../service-access.mjs';
import { channelIdentity } from '../model-identities.mjs';
import { clusterGatherIssue, clusterRemovalIssue } from './ops-cluster-domain.js';
import { validateTopologyLayers } from './ops-resources.js';
const now='2026-09-15T10:30:00+08:00';
const record=(id,value)=>({id,createdAt:now,updatedAt:now,...value});

export function isGatewayRouteRemoval(action) {
  if (action.type !== 'batch' || !Array.isArray(action.changes) || action.changes.length !== 1) return false;
  const [change] = action.changes;
  return change?.type === 'remove' && change.collection === 'routes' &&
    Object.keys(change).every(key => ['type', 'collection', 'id'].includes(key));
}

export function gatewayRouteRemovalIssue(state, route) {
  if (state.fallbacks?.some(rule => rule.routeId === route.id && !rule.deletedAt)) {
    return '该路由仍有回退规则引用，无法删除';
  }
  // Playground and benchmark route selection resolve active routes through running deployment endpoints.
  if (route.status === '已启用' && route.targets?.some(target => target.weight > 0 &&
    state.endpoints?.some(endpoint => endpoint.id === target.endpointId && !endpoint.deletedAt && endpoint.status === '运行中') &&
    state.deployments?.some(deployment => deployment.endpointId === target.endpointId && deployment.modelId === route.modelId &&
      !deployment.retiredAt && deploymentCanServe(deployment)))) {
    return '该路由仍供运行中的模型部署使用，请先停用路由';
  }
}

export function canMutate(role, action) {
  if (action.collection === 'artifacts' ||
      action.type === 'batch' && action.changes?.some(change => change.collection === 'artifacts')) return false;
  if (action.type === 'deploymentOperation') return ['平台管理员', '运维人员'].includes(role);
  if (action.type === 'modelOperations') return ['installModelCatalogue', 'cleanModelCatalogue', 'prepareServiceShowcase'].includes(action.operation) ? role === '平台管理员' : ['平台管理员', '运营人员'].includes(role);
  if (action.type === 'adminAccount') return role === '平台管理员';
  if (action.type === 'providerOperation') return ['平台管理员', '运营人员'].includes(role);
  if (action.type === "individual") return ["平台管理员", "运营人员"].includes(role);
  if (action.type === 'modelOperation') return ['平台管理员', '运营人员'].includes(role) || (role === '财务人员' && ['priceDraft', 'pricePublish', 'procurement'].includes(action.operation));
  if (action.type === "enterprise") return ["平台管理员", "运营人员"].includes(role);
  if (action.type === "setRole" || role === "平台管理员") return true;
  if (role === "只读观察员") return false;
  const collection = action.collection || action.changes?.[0]?.collection || (action.type === "setSettings" ? "settings" : "");
  const allowed = {
    运营人员: ["providers","endpoints","supplyPrices","models","modelVersions","validations","tenants","projects","memberships","users","organizations","apiKeys","grants","products","prices","orders"],
    运维人员: ["clusters","deployments","routes","alerts","incidents","integrations"],
    财务人员: ["prices","orders","ledger","bills","settlements","adjustments"],
    安全管理员: ["apiKeys"],
  };
  return allowed[role]?.includes(collection) || false;
}

export function commitAdminState(state, action, actor = state.currentRole) {
  const removingGatewayRoute = isGatewayRouteRemoval(action);
  const writingMarketCard = action.type === 'modelOperations' && ['marketCardCreate', 'marketCardEdit', 'marketCardLink', 'marketCardLinkExample', 'marketCardSetStatus', 'marketCardDelete'].includes(action.operation);
  const reorderingMarket = action.type === 'modelOperations' && action.operation === 'marketReorder';
  if (action.type === 'setRole') throw new Error('请切换后台账号以更换身份');
  if (action.type === 'enterAdmin') {
    const account = state.admins.find(row => row.id === action.accountId && row.status === '已启用');
    if (!account) throw new Error('后台账号不可用');
    return { ...state, adminSession: { accountId: account.id }, currentRole: account.role, revision: state.revision + 1 };
  }
  const cleaningCatalogue = action.type === 'modelOperations' && action.operation === 'cleanModelCatalogue';
  const installingCatalogue = action.type === 'modelOperations' && action.operation === 'installModelCatalogue';
  const preparingDataset = action.type === 'modelOperations' && action.operation === 'prepareServiceShowcase';
  const publishingCommercial = action.type === 'modelOperations' && action.operation === 'commercialPublish';
  const commercialKind = publishingCommercial ? action.data?.kind : null;
  const ordinaryListing = action.type === 'modelOperation' && ['publish', 'unlist'].includes(action.operation);
  // Supplier controls must not cancel in-flight tasks belonging to other suppliers.
  const supplierLifecycle = action.type === 'modelOperations' && ['pauseSales','marketCardSetStatus','marketCardLink','serviceProviderListing','serviceProviderServing','removeServiceProvider','providerRemovalPrepare','providerRemovalCommit'].includes(action.operation);
  const changingReferenceMaterial = action.type === 'modelOperations' && ['templateSave', 'templatePublish', 'templateDelete'].includes(action.operation);
  const savingClassification = action.type === 'modelOperations' && action.operation === 'modelClassificationSave';
  const directChanges=action.type==='batch'?action.changes:[action];
  if (directChanges?.some(change => change.type === 'setSettings' && Object.hasOwn(change.changes || {}, 'trafficLimits')
    || change.collection === 'tenants' && Object.hasOwn(change.changes || change.record || {}, 'trafficPolicy'))) throw new Error('限流配置须通过流量运营维护');
  if (action.type === 'tokenPackage' || directChanges?.some(change => ['tokenPackages', 'tokenPackageTypes', 'tokenPackageFactors'].includes(change.collection))) throw new Error('请在套餐管理中维护套餐');
  if (directChanges?.some(change => change.collection === 'announcements')) throw new Error('公告须通过公告管理维护');
  if (action.type!=='modelOperations' && directChanges?.some(change=>change.collection==='models' && ['callsEnabled','listingStatus','releaseStage','releaseTenantIds','salesScope','salesPaused','purpose','archivedAt','marketVisible','openScope','tenantIds','commercialDrafts','commercialPublications','materialDraft','materialPublication','lifecycleStopReason','requestGeneration','serviceProviders','serviceMode','serviceModeRevision'].some(key=>Object.hasOwn(change.changes || change.record || {},key)) || change.collection==='modelSalePrices' && ['model','provider'].includes((change.record || change.changes)?.scope || state.modelSalePrices.find(price=>price.id===change.id)?.scope))) throw new Error('模型服务关联及模型刊例价须通过服务管理操作');
  if (action.type !== 'modelOperations' && directChanges?.some(change => change.collection === 'modelTemplates' && ['materialDraft', 'materialPublication'].some(key => Object.hasOwn(change.changes || change.record || {}, key)))) throw new Error('模型资料须通过模型资料维护操作');
  if (action.type!=='modelOperations' && directChanges?.some(change=>change.collection==='endpoints' && Object.hasOwn(change.changes || change.record || {},'frozen'))) throw new Error('连接冻结状态须通过供应管理操作');
  const isEnterprise = ['enterprise', 'individual', 'adminAccount'].includes(action.type);
  if (action.type !== 'adminAccount' && (action.collection === 'admins' || Array.isArray(action.changes) && action.changes.some(change => change.collection === 'admins'))) throw new Error('后台账号须通过账号管理操作');
  if (action.type !== 'modelOperations' && (action.collection === 'serviceRoutes' || Array.isArray(action.changes) && action.changes.some(change => change.collection === 'serviceRoutes'))) throw new Error('服务路由须通过路由管理操作');
  if (action.type !== 'modelOperations' && (action.collection === 'tariffDictionary' || Array.isArray(action.changes) && action.changes.some(change => change.collection === 'tariffDictionary'))) throw new Error('计费字典仅提供内置项');
  if (!canMutate(actor, action)) throw new Error(`${actor}无权执行此操作`);
  if (action.type === "enterprise") action = enterpriseTransaction(state, action);
  if (action.type === "individual") action = individualTransaction(state, action, actor);
  if (action.type === "modelOperations") action = operationsTransaction(state, action);
  if (action.type === "modelOperation") action = modelTransaction(state, action);
  if (action.type === 'providerOperation') action = providerTransaction(state, action);
  if (action.type === 'adminAccount') action = adminAccountTransaction(state, action);
  if (action.type === 'deploymentOperation') action = deploymentTransaction(state, action);
  for (const change of action.type === 'batch' ? action.changes : [action]) {
    if (change.type === 'update' && Object.hasOwn(change.changes || {}, 'id') && change.changes.id !== change.id) throw Error('永久 ID 创建后不可修改');
    if (change.type === 'update' && change.collection === 'clusters' && Object.hasOwn(change.changes || {}, 'topologyLayers')) {
      if (!canMutate(actor, change)) throw Error(`${actor}无权修改集群拓扑`);
      if (!Array.isArray(change.changes.topologyLayers)) throw Error('集群拓扑须填写有效的层级列表');
      validateTopologyLayers(change.changes.topologyLayers);
    }
  }
  if ((action.type === 'batch' ? action.changes : [action]).some(change => change.type === 'remove' && change.collection === 'providers' && change.id === MOMA_PROVIDER.id)) throw new Error('内置平台服务商不可删除');
  const next = state.cloudOperations ? {...state,...Object.fromEntries(['models','modelTemplates','providers','endpoints','modelSupplies','modelSalePrices','supplyPrices','modelVersions','validations','modelOnboardings','serviceRoutes','tariffDictionary','modelData',...(preparingDataset?['tenants']:[]),...(removingGatewayRoute?['routes']:[])].map(key=>[key,structuredClone(state[key])])),audits:[...state.audits]} : structuredClone(state), timestamp = new Date().toISOString();
  const identityChanges = action.type === 'batch' ? action.changes : [action];
  const providerChanges = new Set(identityChanges.filter(change=>change.collection==='providers').map(change=>change.id));
  const supplyChanges = new Set(identityChanges.filter(change=>change.collection==='modelSupplies').map(change=>change.id));
  for (const provider of state.providers || []) for (const channel of provider.catalogConnections || []) {
    if (!channel.id || state.modelData?.mappingIds?.[channel.id] || !providerChanges.has(provider.id) && !(state.modelSupplies || []).some(row=>row.channelId===channel.id && supplyChanges.has(row.id))) continue;
    const id = channelIdentity(state,channel.id);
    if (id === channel.id) continue;
    next.modelData ||= {}; next.modelData.mappingIds ||= {}; next.modelData.mappingIds[channel.id] = id;
  }
  if (action.type === "setRole") next.currentRole = action.role;
  else if (action.type === "setSettings") next.settings = { ...next.settings, ...action.changes };
  else if (action.type === "add") {
    if (!Array.isArray(next[action.collection])) throw new Error("未知数据集合");
    if (next[action.collection].some(item => item.id === action.record.id)) throw new Error("记录 ID 已存在");
    next[action.collection].unshift({ createdAt: timestamp, updatedAt: timestamp, ...action.record });
  } else if (action.type === "update") {
    const index = next[action.collection]?.findIndex(item => item.id === action.id) ?? -1;
    if (index < 0) throw new Error("记录不存在");
    next[action.collection][index] = { ...next[action.collection][index], ...action.changes, updatedAt: timestamp };
  } else if (action.type === "batch") {
    for (const change of action.changes) {
      if (!Array.isArray(next[change.collection])) throw new Error("未知数据集合");
      if (change.type === "add") {
        if (next[change.collection].some(item => item.id === change.record.id)) throw new Error("记录 ID 已存在");
        next[change.collection].unshift({ createdAt: timestamp, updatedAt: timestamp, ...change.record });
      } else {
        const index = next[change.collection].findIndex(item => item.id === change.id);
        if (index < 0) throw new Error("记录不存在");
        if (change.type === 'remove') {
          if (change.collection === 'clusters') {
            if (!canMutate(actor, change)) throw new Error(`${actor}无权删除集群`);
            const issue = clusterRemovalIssue(state, state.clusters.find(row => row.id === change.id));
            if (issue) throw new Error(issue);
          } else if (removingGatewayRoute) {
            if (!canMutate(actor, change)) throw new Error(`${actor}无权删除模型路由`);
            const issue = gatewayRouteRemovalIssue(state, next.routes[index]);
            if (issue) throw new Error(issue);
          } else if (change.collection !== 'tariffDictionary') throw new Error('不支持删除此集合');
          next[change.collection].splice(index, 1);
        } else next[change.collection][index] = { ...next[change.collection][index], ...change.changes, updatedAt: timestamp };
      }
    }
  } else throw new Error("未知操作");
  for (const change of identityChanges) {
    if (change.type !== 'update' || change.collection !== 'clusters' || !Object.hasOwn(change.changes || {}, 'topologyLayers')) continue;
    const cluster = next.clusters.find(row => row.id === change.id);
    if (!cluster) continue;
    const issue = clusterGatherIssue(next.deployments, cluster.id, cluster.topologyLayers);
    if (issue) throw Error(issue);
  }
  for (const order of next.orders.filter(row => !state.orders.some(old => old.id === row.id) || row.status === '已开通' && state.orders.find(old => old.id === row.id)?.status !== '已开通')) assertOrderAccess(next, order);
  for (const model of next.models) {
    const before = state.models.find(row => row.id === model.id);
    if (!before?.deletedAt && ['standard','provider'].includes(before?.serviceMode) && before.serviceMode !== model.serviceMode) throw new Error('服务模式设置后不可修改');
    if (before && publishingCommercial && Object.entries(model.commercialPublications || {}).some(([key, value]) => before.commercialPublications?.[key]?.version !== value.version)) {
      model.platformPublications = (model.platformPublications || []).map(row => row.fingerprint === platformPublicationFingerprint(state, before, row.serviceId) ? { ...row, fingerprint: platformPublicationFingerprint(next, model, row.serviceId) } : row);
    }
    if (before && !supplierLifecycle && !(publishingCommercial && commercialKind === 'price') && lifecycleSignature(before) !== lifecycleSignature(model)) {
      model.accessGeneration = (before.accessGeneration || 0) + 1;
      if (!ordinaryListing) model.requestGeneration = (before.requestGeneration || 0) + 1;
    }
  }
  if (['users', 'tenants', 'memberships', 'grants'].some(key => JSON.stringify(state[key]) !== JSON.stringify(next[key]))) next.identityGeneration = (state.identityGeneration || 0) + 1;
  if (action.marketCard && action.type === 'batch' && action.marketCard.cardId === action.objectId && writingMarketCard) {
    const { cardId, card, modelId, templateIds, templateLanguages } = action.marketCard;
    if (templateIds !== undefined || card === null) {
      const [primary, ...additional] = templateIds || [];
      const data = next.modelData ??= {};
      if (primary) (data.marketCallExampleTemplateIds ??= {})[cardId] = primary;
      else delete data.marketCallExampleTemplateIds?.[cardId];
      if (additional.length) (data.marketAdditionalCallExampleTemplateIds ??= {})[cardId] = additional;
      else delete data.marketAdditionalCallExampleTemplateIds?.[cardId];
      if (templateLanguages && Object.keys(templateLanguages).length) (data.marketCallExampleLanguages ??= {})[cardId] = templateLanguages;
      else delete data.marketCallExampleLanguages?.[cardId];
    }
    if (card !== undefined) {
      const marketCards = { ...next.modelData?.marketCards };
      if (card === null) {
        delete marketCards[cardId];
        // Prevent the service-derived card from reappearing after deletion.
        if (modelId) marketCards[modelId] = { status: 'deleted' };
      } else {
        if (card.model_id && marketCards[card.model_id]?.status === 'deleted') delete marketCards[card.model_id];
        marketCards[cardId] = card;
      }
      next.modelData = { ...next.modelData, marketCards, ...(action.marketOrder && { marketOrder: action.marketOrder }) };
    }
  }
  if (changingReferenceMaterial && action.referenceMaterial && action.referenceMaterial.id === action.objectId) {
    next.modelData = { ...next.modelData, referenceMaterials: {
      ...next.modelData?.referenceMaterials, [action.objectId]: action.referenceMaterial,
    } };
  }
  if (savingClassification) next.modelData = { ...next.modelData, modelClassification: action.modelClassification };
  const currentAdmin = next.admins.find(row => row.id === next.adminSession?.accountId);

  if (currentAdmin) next.currentRole = currentAdmin.role;
  next.revision += 1; next.updatedAt = timestamp;
  const auditBefore = modelAuditContext(state, action), auditAfter = modelAuditContext(next, action);
  if (action.type !== "setRole") next.audits.unshift(record(resourceId('audit-event'), { createdAt: timestamp, updatedAt: timestamp, actor, action: action.label || action.type, objectId: action.record?.id || action.id || action.objectId || "batch", objectLabel: auditAfter.objectLabel, relatedModelIds: [...new Set([...auditBefore.relatedModelIds, ...auditAfter.relatedModelIds])], relatedEndpointIds:[...new Set([...auditBefore.relatedEndpointIds,...auditAfter.relatedEndpointIds])], result: action.auditFailure ? '失败' : '成功', changes: modelAuditChanges(state,action), ...(action.auditFailure ? { reason: action.auditFailure } : {}), before: isEnterprise ? action.changes.filter(change => change.type === 'update').map(change => ({ collection: change.collection, id: change.id, values: Object.fromEntries(Object.keys(change.changes).map(key => [key, state[change.collection].find(item => item.id === change.id)?.[key]])) })) : null, after: action.record || action.changes,
  }));
  if (savingClassification) {
    next.audits[0].before = action.classificationBefore;
    next.audits[0].after = action.classificationEntry;
  }
  if (action.directoryOperationResults) next.audits[0].directoryOperationResults = action.directoryOperationResults;
  if (preparingDataset) next.modelData = prepareServiceShowcase(state).modelData;
  else if (installingCatalogue) {
    const added = next.modelTemplates.filter(row => !state.modelTemplates.some(before => before.id === row.id)).map(row => row.id);
    next.modelData = { ...next.modelData, builtinIds: { ...next.modelData?.builtinIds, modelTemplates: [...new Set([...(next.modelData?.builtinIds?.modelTemplates || []), ...added])] }, catalogueIds: [...new Set([...(next.modelData?.catalogueIds || []), ...action.catalogueIds])] };
  } else if (cleaningCatalogue) next.modelData = { ...next.modelData, archivedCatalogueIds: action.archivedCatalogueIds };
  else if (reorderingMarket) next.modelData = { ...next.modelData, marketOrder: action.marketOrder };
  else trackModelUserChanges(state, next);
  assertPersonalProjects(state, next);
  if(!state.cloudOperations)trackUserConfiguration(state, next);
  return next;
}


import { enterpriseGrant } from './enterprise.js';
import { activeCustomer, offerGrayTenants, offerStage, providerOffer, offerKey, salesCustomer, serviceCallsEnabled, serviceReferences } from '../service-access.mjs';
import { tenantQuotaEnabled } from '../tenant-service-policy.mjs';
import { allowsSpace, internalSpace } from '../operating-space.mjs';

export const TENANT_SERVICE_LEVELS = ['L0','L1','L2','L3','L4','L5'];
export const tenantModelHasTpm = model => ['text','multimodal','embedding','rerank'].includes(model?.type);

export function tenantModelCatalogue(state, tenantId) {
  const catalogue = new Map();
  for (const service of serviceReferences(state)) {
    const { model, modelId, callId } = service;
    const row = catalogue.get(modelId) || { calls:new Set(), serviceIds:new Set(), listed:false, availability:'' };
    if (callId) row.calls.add(callId);
    const entry = service.providerId ? providerOffer(model,offerKey(service)) : null;
    if (service.model_service_id) row.serviceIds.add(service.model_service_id);
    if (serviceCallsEnabled(model,entry)) row.listed = true;
    const stage = offerStage(model,entry);
    if (callId && !model.deletedAt && model.visibility==='公开' && serviceCallsEnabled(model,entry) && (!model.salesScope || salesCustomer(model,tenantId))) {
      if (stage==='formal') row.availability='已上架';
      else if (!row.availability && stage==='gray' && offerGrayTenants(model,entry).includes(tenantId)) row.availability='灰度上架';
    }
    catalogue.set(modelId,row);
  }
  if (internalSpace(state.spacePolicy, state.tenants?.find(tenant => tenant.id === tenantId))) {
    for (const service of state.marketModelServices || []) {
      catalogue.set(service.id, { service, calls:new Set([service.callId]), serviceIds:new Set([service.id]),
        listed:service.listed, availability:service.listed && service.independentService ? '服务中' : '' });
    }
  }
  return catalogue;
}

export function tenantModelRules(state, tenant, catalogue) {
  if (Array.isArray(tenant.modelRules)) return tenant.modelRules;
  const grant = enterpriseGrant(state,tenant.id);
  const ids = Array.isArray(grant?.modelIds)
    ? (grant.status==='生效中' ? grant.modelIds : [])
    : [...catalogue].filter(([,model])=>model.availability && !model.service).map(([id])=>id);
  return [...new Set(ids)].map(modelId=>({modelId,rpm:null,tpm:null}));
}

export function modelAuthorizationOrganizations(state) {
  return state.tenants.filter(tenant => tenant.type !== '个人' && allowsSpace(state.spacePolicy, tenant));
}

export function modelAuthorizationScopes(state) {
  const scopes = new Map();
  for (const tenant of modelAuthorizationOrganizations(state)) {
    const rules = tenantModelRules(state, tenant, tenantModelCatalogue(state, tenant.id));
    for (const { modelId } of rules) {
      const organizations = scopes.get(modelId) || [];
      organizations.push(tenant);
      scopes.set(modelId, organizations);
    }
  }
  return scopes;
}

export function modelAuthorizationTransaction(state, { serviceId, organizationIds }, at, grantor) {
  const service = state.marketModelServices.find(row => row.id === serviceId);
  if (!service) throw Error('未找到模型服务');
  const organizations = modelAuthorizationOrganizations(state);
  const byId = new Map(organizations.map(tenant => [tenant.id, tenant]));
  const selected = new Set(organizationIds);
  if (selected.size !== organizationIds.length || organizationIds.some(id => byId.get(id)?.status !== '正常')) {
    throw Error('请选择状态正常的组织，每个组织仅可选择一次。');
  }
  const changes = [];
  for (const tenant of organizations.filter(tenant => tenant.status === '正常')) {
    const rules = tenantModelRules(state, tenant, tenantModelCatalogue(state, tenant.id));
    const present = rules.some(rule => rule.modelId === serviceId);
    if (present === selected.has(tenant.id)) continue;
    if (!present && (!service.listed || !service.independentService)) {
      throw Error(service.independentService ? '模型服务启动后才可新增授权对象。' : '该模型服务由原授权方式管理。');
    }
    const modelAuthorizationAudit = { ...tenant.modelAuthorizationAudit };
    if (present) delete modelAuthorizationAudit[serviceId];
    else modelAuthorizationAudit[serviceId] = { grantedAt: new Date(at).toISOString(), grantedBy: grantor };
    const modelRules = present ? rules.filter(rule => rule.modelId !== serviceId)
      : [{ modelId: serviceId, rpm: null, tpm: null }, ...rules];
    changes.push({ type: 'update', collection: 'tenants', id: tenant.id, changes: { modelRules, modelAuthorizationAudit } });
  }
  return changes.length ? { label: '配置模型授权', changes } : null;
}

export function tenantServiceTransaction(state, action, at = Date.now(), grantor) {
  const { tenantId, operation, data } = action;
  const tenant = state.tenants.find(row => row.id === tenantId);
  if (!activeCustomer(tenant)) throw Error('请先启用组织');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('请填写配置');
  const updateTenant = changes => [{type:'update', collection:'tenants', id:tenantId, changes}];
  if (operation === 'level') {
    if (!TENANT_SERVICE_LEVELS.includes(data.level)) throw Error('请选择 L0 至 L5 的服务等级');
    return { label:'设置服务等级', changes:updateTenant({serviceLevel:data.level}) };
  }
  if (['open-models','model-limits','remove-model','remove-models'].includes(operation)) {
    const catalogue = tenantModelCatalogue(state,tenantId);
    const rules = tenantModelRules(state,tenant,catalogue);
    const opened = new Set(rules.map(row=>row.modelId));
    const save = (label,modelRules,modelAuthorizationAudit)=>({label,changes:updateTenant({modelRules,
      ...(modelAuthorizationAudit && {modelAuthorizationAudit})})});
    if (operation==='open-models') {
      const { modelIds } = data;
      if (!Array.isArray(modelIds) || !modelIds.length || new Set(modelIds).size!==modelIds.length) throw Error('请选择要授权的模型服务');
      if (modelIds.some(id=>opened.has(id))) throw Error('已授权，请刷新后重试');
      if (modelIds.some(id=>!catalogue.get(id)?.availability)) throw Error('存在当前组织无法授权的模型服务');
      const modelAuthorizationAudit = tenant.type !== '个人' && grantor ? {
        ...tenant.modelAuthorizationAudit,
        ...Object.fromEntries(modelIds.map(id=>[id,{ grantedAt:new Date(at).toISOString(), grantedBy:grantor }]))
      } : undefined;
      return save('授权模型服务',[...modelIds.map(modelId=>({modelId,rpm:null,tpm:null})),...rules],modelAuthorizationAudit);
    }
    if (operation==='remove-model' || operation==='remove-models') {
      if (operation==='remove-models' && tenant.type==='个人') throw Error('仅单位支持批量移除授权');
      const modelIds = operation==='remove-model' ? [data.modelId] : data.modelIds;
      if (!Array.isArray(modelIds) || !modelIds.length || new Set(modelIds).size!==modelIds.length) throw Error('请选择要移除授权的模型服务');
      if (modelIds.some(id=>!opened.has(id))) throw Error(operation==='remove-model' ? '该模型服务尚未授权' : '存在尚未授权的模型服务');
      const removed = new Set(modelIds);
      const modelAuthorizationAudit = tenant.modelAuthorizationAudit && Object.fromEntries(
        Object.entries(tenant.modelAuthorizationAudit).filter(([id])=>!removed.has(id)));
      return save(operation==='remove-model' ? '移除授权' : '批量移除授权',rules.filter(row=>!removed.has(row.modelId)),modelAuthorizationAudit);
    }
    const { modelId, rpm, tpm } = data;
    if (!opened.has(modelId)) throw Error('该模型服务尚未授权');
    if ([rpm,tpm].some(value=>value!==null && (!Number.isSafeInteger(value) || value<1))) throw Error('RPM 和 TPM 须为正整数');
    if (tpm!==null && !tenantModelHasTpm(state.models.find(row=>row.id===modelId))) throw Error('该模型不支持 TPM 限流');
    return save('设置组织模型限流',rules.map(row=>row.modelId===modelId ? {...row,rpm,tpm} : row));
  }
  if (operation === 'quota') {
    const grant = enterpriseGrant(state,tenantId);
    const used = grant?.used ?? 0;
    if (typeof data.enabled !== 'boolean' || typeof data.reason !== 'string' || !data.reason.trim() || data.reason.trim().length > 500) {
      throw Error('请填写调整原因（最多 500 字）');
    }
    if (!data.enabled && !tenantQuotaEnabled(grant)) throw Error('配额尚未启用');
    const limit = data.enabled ? data.limit : grant?.limit;
    if (!Number.isSafeInteger(limit) || limit < used || data.enabled && limit < 1) throw Error('总额度须为正整数，且不低于已用额度');
    if (data.enabled && (typeof data.expiresAt !== 'string' || !(Date.parse(data.expiresAt) > at))) throw Error('有效期须晚于当前时间');
    if ((!grant && !action.ids?.grant) || !action.ids?.ledger) throw Error('缺少配额操作标识');
    const changes = { quotaEnabled:data.enabled, limit, used, expiresAt:data.enabled ? new Date(data.expiresAt).toISOString() : grant.expiresAt ?? null };
    return { label:'调整组织 Token 配额', changes:[
      grant ? {type:'update',collection:'grants',id:grant.id,changes} : {type:'add',collection:'grants',record:{
        id:action.ids.grant,subjectId:tenantId,subjectType:'tenant',period:'total',status:'生效中', ...changes }},
      { type:'add',collection:'ledger',record:{id:action.ids.ledger,accountId:tenantId,sourceId:action.ids.ledger,
        type:'租户配额调整', delta:limit-(grant?.limit || 0), balance:limit-used, reason:data.reason.trim(), status:'已完成', ...changes} },
    ] };
  }
  throw Error('未知组织配置操作');
}

import { displayLabel } from '../display-label.mjs';
import { modelMaterial } from './model-library.js';
import { marketCardExampleIds } from '../market-cards.mjs';

const names = { models: '模型', modelTemplates: '模型资料', providers: '服务商', endpoints: '连接', modelSupplies: '上游模型关联', serviceRoutes: '模型路由', modelSalePrices: '模型刊例价', modelOnboardings: '接入任务' };
export const MODEL_OPERATION_NAMES = {startSales:'开售',salesSettings:'保存销售设置',enableService:'启动服务',disableService:'停止服务',stopSales:'停售',servicePurpose:'变更服务用途',serviceRouteConfigure:'保存上游模型关联与路由',guidedRouteConfigure:'保存接入路由',configureServiceModelIdentity:'修改模型 ID', serviceMappingCreate:"关联上游模型", serviceMappingSave:"保存上游模型关联", serviceMappingValidate:"验证上游模型关联", serviceMappingApply:"应用上游模型关联", serviceMappingDiscard:"放弃关联上游模型变更", serviceMappingEnable:"启用关联上游模型", serviceMappingDisable:"停用关联上游模型", serviceMappingRemove:"移除关联上游模型", serviceProviderListing:'修改模型服务展示', serviceProviderServing:'修改模型服务技术状态', marketVisibility: '修改模型广场可见性', templateDraft: '保存资料草稿', templatePublish: '发布模型资料', templateDiscard: '放弃资料草稿', commercialDraft: '保存销售配置草稿', commercialPublish: '发布销售配置', commercialDiscard: '放弃售卖草稿', serviceMode: '设置服务模式', configureServiceIdentity: '保存模型 ID', configureServiceProvider: '配置服务商服务', associateServiceProvider: '关联服务商', removeServiceProvider: '移除关联上游模型', removeServiceChannel: '移除关联上游模型', associateServiceChannels: '关联上游模型', associateServiceChannelsBatch: '批量关联上游模型', serviceRouteDraft: '保存路由草稿', serviceRoutePublish: '发布路由', serviceRouteRollback: '回滚路由', serviceRouteStop: '停用路由', serviceRouteRestore:'恢复路由', serviceFailoverConfigure:'保存故障转移', recordPlatformPublication: '保存平台验证结果', publish: '开售', unlist: '停售' };

export function modelOperationTarget(state, modelId, data) {
  const direct = [modelId, data.id].find(id => id && (state.models.some(row => row.id === id) || state.modelTemplates.some(row => row.id === id)));
  return direct || state.models.find(model => data.serviceId === `standard:${model.id}` || typeof data.serviceId === 'string' && data.serviceId.startsWith(`provider:${model.id}:`))?.id;
}

export function modelAuditContext(state, action) {
  if (action.referenceMaterial) return { relatedModelIds: [], relatedEndpointIds: [], objectLabel: '模型资料：' + action.referenceMaterial.name };
  const changes = action.type === 'batch' ? action.changes : [action];
  const references = new Set([action.objectId, action.modelId, action.marketCard?.card?.model_id, action.marketCard?.modelId, action.record?.id, action.id].filter(Boolean));
  const related = new Set(), endpoints = new Set();
  for (const change of changes) {
    const record = change.record || state[change.collection]?.find(row => row.id === change.id);
    if(change.collection==='endpoints' && (change.id || record?.id))endpoints.add(change.id || record.id);
    if(change.collection==='providers' && change.changes?.catalogConnections){
      const before=state.providers.find(row=>row.id===change.id)?.catalogConnections || [],after=change.changes.catalogConnections;
      for(const row of [...before,...after])if(JSON.stringify(before.find(item=>item.id===row.id))!==JSON.stringify(after.find(item=>item.id===row.id)))if(row.endpointId)endpoints.add(row.endpointId);
    }
    if (change.id || record?.id) references.add(change.id || record.id);
    if (record?.modelId && ['modelSupplies', 'modelSalePrices', 'modelOnboardings'].includes(change.collection)) related.add(record.modelId);
    if (change.collection === 'serviceRoutes') {
      const service = record?.serviceId || '';
      for (const model of state.models) if (service === `standard:${model.id}` || service.startsWith(`provider:${model.id}:`)) related.add(model.id);
    }
  }
  for (const model of state.models) {
    if (references.has(model.id) || references.has(model.templateId)) related.add(model.id);
    for (const supply of state.modelSupplies || []) if (supply.modelId === model.id) {
      const endpoint = state.endpoints.find(row => row.id === supply.endpointId);
      if ([supply.id, supply.endpointId, endpoint?.providerId].some(id => id && references.has(id))) related.add(model.id);
    }
  }
  if (action.marketCard) return { relatedModelIds: [...related], relatedEndpointIds: [], objectLabel: '模型卡片：' + (action.marketCard.card?.content.name ?? action.marketCard.name) };
  let objectLabel = action.objectId || action.record?.id || action.id || '批量操作';
  for (const [collection, label] of Object.entries(names)) {
    const object = state[collection]?.find(row => row.id === objectLabel);
    if(object && collection==='serviceRoutes'){const model=state.models.find(row=>object.serviceId===`standard:${row.id}` || object.serviceId.startsWith(`provider:${row.id}:`));objectLabel='模型路由：'+(model?.name || object.serviceId);break;}
    if (object) { objectLabel = `${label}：${displayLabel(object.serviceName || object.name || object.modelId, object.id)}`; break; }
  }
  return { relatedModelIds: [...related], relatedEndpointIds:[...endpoints], objectLabel };
}

export function modelOperationHistory(state, model) {
  const masterId = model.templateId || model.id;
  const serviceMatches = id => id === `standard:${model.id}` || typeof id === 'string' && id.startsWith(`provider:${model.id}:`);
  const historicalMatch = record => {
    if (record.objectId === model.id || record.objectId === masterId) return true;
    const changes = Array.isArray(record.after) ? record.after : record.after ? [record.after] : [];
    return changes.some(change => {
      const value = change.record || change;
      return change.collection === 'models' && (change.id === model.id || value.id === model.id)
        || change.collection === 'modelTemplates' && (change.id === masterId || value.id === masterId)
        || value.modelId === model.id || serviceMatches(value.serviceId);
    });
  };
  return state.audits.filter(record => record.relatedModelIds ? record.relatedModelIds.includes(model.id) : historicalMatch(record))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

const auditFields={name:'名称',serviceName:'模型服务名称',serviceMode:'服务模式',modelId:'模型关联 ID',callId:'模型 ID',upstreamModelId:'上游模型 ID',status:'状态',listingStatus:'售卖状态',releaseStage:'售卖阶段',releaseTenantIds:'销售对象',callsEnabled:'调用开关',marketVisible:'可见性',salesScope:'销售对象',purpose:'服务用途',archivedAt:'归档时间',baseUrl:'服务地址',protocol:'接口格式',openScope:'开放范围',tenantIds:'组织范围',enabled:'启用状态',amount:'价格',currency:'货币',unit:'单位',condition:'条件',listPrice:'服务商成本价',purchasePrice:'服务商成本价',strategy:'策略',supplyId:'关联上游模型',activeVersion:'生效路由',salesEnabled:'销售开关'};
const auditFieldName = (key, collection) => key === 'modelId'
  ? collection === 'modelTemplates' ? '模型编码' : collection === 'models' ? '模型 ID' : '模型关联 ID'
  : auditFields[key] || {items:'计费项',scenarios:'计费项',config:'路由配置',serviceProviders:'服务商服务'}[key];
function auditValue(value,key,state) {
  if(key==='tenantIds' && Array.isArray(value))return value.map(id=>{const tenant=state.tenants?.find(row=>row.id===id);return tenant?displayLabel(tenant.name, id):id;});
  if(key==='openScope')return {all:'全部有效组织',selected:'指定组织'}[value] || value;
  if(key==='strategy')return {fixed:'固定上游模型',weighted:'加权分流',latency:'最低延迟'}[value] || value;
  if(['amount','purchasePrice','listPrice'].includes(key) && typeof value==='number')return String(value/1000000);
  if(value===undefined || value===null)return '未设置';
  if(typeof value==='boolean')return value?'是':'否';
  if(typeof value==='string' || typeof value==='number')return String(value).slice(0,500);
  if(Array.isArray(value))return value.map(row=>typeof row==='object'?Object.fromEntries(Object.entries(row).filter(([field])=>auditFields[field]).map(([field,item])=>[auditFields[field],auditValue(item,field,state)])):auditValue(row,key,state)).slice(0,100);
  return Object.fromEntries(Object.entries(value).filter(([field])=>auditFields[field]).map(([field,item])=>[auditFields[field],auditValue(item,field,state)]));
}
export function modelAuditChanges(state,action) {
  if (action.referenceMaterial) {
    const after = action.referenceMaterial;
    const before = modelMaterial(state, after.id);
    const fields = { name: '模型展示名称', type: '模型类型', description: '模型描述',
      capabilities: '调用能力资料', referenceDeletedAt: '删除时间' };
    const values = Object.entries(fields).filter(([key]) => JSON.stringify(before?.[key]) !== JSON.stringify(after[key]))
      .map(([key, field]) => ({ object: after.name, field, before: before?.[key] ?? null, after: after[key] }));
    if (JSON.stringify(before?.profile) !== JSON.stringify(after.profile)) {
      const profile = ({ logo, ...metadata } = {}) => ({ ...metadata, ...(logo && { logo: '已设置' }) });
      values.push({ object: after.name, field: '模型资料字段', before: profile(before?.profile), after: profile(after.profile) });
    }
    return values;
  }
  if (action.marketCard) {
    const { cardId, card, name, linked, templateIds } = action.marketCard;
    if (templateIds !== undefined || card === null) {
      const changes = card === null ? [{ object: name, field: '关联服务', before: linked, after: [] }] : [];
      const before = marketCardExampleIds(state.modelData, cardId), after = templateIds ?? [];
      if (JSON.stringify(before) !== JSON.stringify(after)) changes.push({ object: name, field: 'API 调用示例', before, after });
      const languages = state.modelData?.marketCallExampleLanguages?.[cardId] ?? {};
      const selected = action.marketCard.templateLanguages ?? {};
      if (JSON.stringify(languages) !== JSON.stringify(selected)) changes.push({ object: name, field: '示例语言', before: languages, after: selected });
      return changes;
    }
    const before = state.modelData?.marketCards?.[cardId];
    const fields = { status: '可见性', linked: '关联服务', shown: '展示服务', scope: '可见范围' };
    return Object.entries(fields).filter(([key]) => JSON.stringify(before?.[key]) !== JSON.stringify(card[key]))
      .map(([key, field]) => ({ object: card.content.name, field, before: before?.[key] ?? null, after: card[key] }));
  }
  if (action.marketPosition) {
    return [{ object: (state.models.find(model => model.id === action.objectId) || state.modelTemplates.find(model => model.id === action.objectId))?.name, field: '序号', ...action.marketPosition }];
  }
  return (action.type==='batch'?action.changes:action.collection?[action]:[]).flatMap(change=>{
    const old=state[change.collection]?.find(row=>row.id===change.id),value=change.changes || change.record || {};
    return Object.entries(value).filter(([key])=>auditFields[key] || ['items','scenarios','config','serviceProviders'].includes(key)).filter(([key,next])=>JSON.stringify(old?.[key])!==JSON.stringify(next)).map(([key,next])=>({object:value.serviceName || old?.serviceName || value.name || old?.name || change.id || value.id,field:auditFieldName(key,change.collection),before:auditValue(old?.[key],key,state),after:auditValue(next,key,state)}));
  });
}

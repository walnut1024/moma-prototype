import { enterpriseGrant } from './enterprise.js';
import { tenantModelCatalogue } from './tenant-service-settings.mjs';
import { activeCustomer } from '../service-access.mjs';
import { modelServiceKey } from '../model-identities.mjs';

const services = [
  { uuid:'7792bfc0-c887-4291-9ecd-d1b76f9f13f7', name:'知识库问答 · DeepSeek-V3.2', callId:'kb-chat-v1', type:'text', authorized:true },
  { uuid:'dd35880d-87de-4cd9-bdcb-005c303efd3c', name:'票据与文档理解 · Qwen2.5-VL', callId:'doc-vision-v1', type:'multimodal', authorized:true },
  { uuid:'64e9fa47-7ea6-4088-9c24-0fbb706785b6', name:'知识库向量检索 · BGE-M3', callId:'kb-embedding-v1', type:'embedding', authorized:true },
  { uuid:'559bbc3f-2f61-4713-b157-a76d9ffef472', name:'检索结果重排 · BGE Reranker v2 M3', callId:'kb-rerank-v1', type:'rerank', authorized:true },
  { uuid:'63f6ab35-3fbb-4bb7-a337-7d4393bb43bd', name:'存量问答 · Qwen2.5-72B-Instruct', callId:'kb-chat-legacy', type:'text', authorized:true, stopped:true },
  { uuid:'f92509f9-a855-4630-8d99-52fe6945cc9e', name:'研报推理 · DeepSeek-R1', callId:'research-reasoning-v1', type:'text' },
  { uuid:'1dfa4fbb-3a64-4912-8a31-4b335723ac0a', name:'文档摘要 · GLM-4-9B', callId:'doc-summary-v1', type:'text' },
  { uuid:'0ee963d2-ca59-4cfe-8c20-10bec572968d', name:'向量检索升级 · Qwen3-Embedding-8B', callId:'kb-embedding-v2', type:'embedding', gray:true },
];
const serviceId = uuid => 'model-service-' + uuid;

export function shouldShowTenantAuthorizationDemo(state, tenant) {
  if (tenant.source !== '内置演示' || !activeCustomer(tenant)) return false;
  if (Array.isArray(tenant.modelRules) || Array.isArray(enterpriseGrant(state, tenant.id)?.modelIds)) return false;
  const available = [...tenantModelCatalogue(state, tenant.id)].filter(([, row]) => row.availability);
  if (!available.length) return true;
  const reviewExamples = new Set(state.models.filter(model => model.serviceReviewCase).map(model => model.id));
  return tenant.id === 'zqzh' && available.every(([id, row]) => !row.service && reviewExamples.has(id));
}

export function createTenantModelAuthorizationDemo(tenant, spacePolicy) {
  const models = services.map(({uuid, name, callId, type, gray, stopped}) => ({
    id:serviceId(uuid), name, modelId:callId, type, serviceMode:'standard',
    visibility:'公开', listingStatus:stopped ? '已下架' : '已上架', callsEnabled:!stopped,
    releaseStage:gray ? 'gray' : 'formal', releaseTenantIds:gray ? [tenant.id] : [],
    salesScope:{openScope:'selected', tenantIds:[tenant.id]},
  }));
  const modelRules = services.filter(service => service.authorized)
    .map(({uuid}) => ({modelId:serviceId(uuid), rpm:null, tpm:null}));
  return {
    tenants:[{id:tenant.id, type:tenant.type, status:tenant.status, modelRules}],
    models, spacePolicy,
    modelData:{ resourceIds:Object.fromEntries(models.map(model => [modelServiceKey(model), model.id])) },
    marketModelServices:models.map(({id,name,modelId,callsEnabled}) => ({
      id, name, callId:modelId, listed:callsEnabled, independentService:true,
    })),
  };
}

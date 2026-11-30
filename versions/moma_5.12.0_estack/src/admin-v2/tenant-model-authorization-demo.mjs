const services = [
  { slug:'glm-53', name:'GLM-5.3', modelId:'glm-5.3', authorized:true },
  { slug:'qwen3-32b', name:'Qwen3-32B', modelId:'qwen3-32b', authorized:true, stopped:true },
  { slug:'deepseek-v4-flash', name:'DeepSeek-V4-Flash', modelId:'deepseek-v4-flash' },
  { slug:'bge-m3', name:'BGE-M3', modelId:'bge-m3' },
  { slug:'qwen3-embedding', name:'Qwen3-Embedding-8B', modelId:'qwen3-embedding-8b', gray:true },
];

export function createTenantModelAuthorizationDemo(tenant, spacePolicy) {
  const models = services.map(({slug, name, modelId, gray, stopped}) => ({
    id:'demo-tenant-auth-' + slug, name, modelId, serviceMode:'standard',
    visibility:'公开', listingStatus:stopped ? '已下架' : '已上架', callsEnabled:!stopped,
    releaseStage:gray ? 'gray' : 'formal', releaseTenantIds:gray ? [tenant.id] : [],
    salesScope:{openScope:'selected', tenantIds:[tenant.id]},
  }));
  const modelRules = services.filter(service => service.authorized)
    .map(({slug}) => ({modelId:'demo-tenant-auth-' + slug, rpm:null, tpm:null}));
  return {
    tenants:[{id:tenant.id, type:tenant.type, status:tenant.status, modelRules}],
    models, spacePolicy,
    marketModelServices:models.map(({id,name,modelId,callsEnabled}) => ({
      id, name, callId:modelId, listed:callsEnabled, independentService:true,
    })),
  };
}

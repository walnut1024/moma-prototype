import { modelServiceKey } from '../model-identities.mjs';
import { MODEL_DATA_COLLECTIONS } from '../mock/model-data.js';
import { resourceId } from '../resource-id.mjs';

export function marketDemoState(currentRole) {
  const providers = ['示例服务商 A', '示例服务商 B', '示例服务商 C'].map(name => ({ id: resourceId('provider'), name }));
  const tenants = ['示例科技公司', '示例研究院', '示例软件公司'].map(name => ({
    id: resourceId('tenant'), name, status: '正常',
  }));
  const marketCards = {}, resourceIds = {};
  const models = [
    { name: 'DeepSeek V4 Pro', modelId: 'deepseek-v4-pro', type: 'text', author: 'DeepSeek', description: '用于复杂推理、长文本分析和代码生成。' },
    { name: 'GLM 5.3', modelId: 'glm-5.3', type: 'multimodal', author: '智谱 AI', description: '用于图像理解、文档阅读和多轮问答。' },
  ].map(({ name, modelId, type, author, description }, index) => {
    const model = {
      id: resourceId('model'), name, modelId, type, description,
      capabilities: { context: index ? 1048576 : 131072 },
      profile: { author, precision: 'BF16',
        inputModalities: index ? ['文本', '图片'] : ['文本'], outputModalities: ['文本'], tags: [] },
      serviceMode: 'provider', callsEnabled: true, visibility: '公开',
      serviceProviders: providers.map((provider, providerIndex) => ({
        providerId: provider.id, callId: `${modelId}-${providerIndex + 1}`, callsEnabled: true, listingStage: 'unlisted',
      })),
    };
    const ids = model.serviceProviders.map(row => resourceIds[modelServiceKey(model, row.providerId)] = resourceId('model_service'));
    marketCards[model.id] = {
      content: { name, type, description: model.description,
        profile: model.profile, capabilities: model.capabilities, tags: model.profile.tags },
      linked: ids.slice(0, 1), shown: [], status: index ? 'preview' : 'draft', scope: { type: 'all', tenantIds: [] },
    };
    return model;
  });
  return { ...Object.fromEntries(MODEL_DATA_COLLECTIONS.map(key => [key, []])),
    revision: 0, currentRole, cloudOperations: true, models, providers, tenants,
    orders: [], audits: [], admins: [], memberships: [], users: [], projects: [],
    spacePolicy: { internalTenantId: tenants[0].id }, modelData: { marketCards, resourceIds } };
}

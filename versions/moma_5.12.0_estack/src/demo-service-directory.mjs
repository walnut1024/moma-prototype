import { modelOperationsView } from './mock/model-data.js';
import { isServiceShowcase } from './admin-v2/service-showcase.js';
import { libraryRecord } from './admin-v2/model-library.js';
import { AUTH_DATA_KEY, readLinkedState, resolveUserIdentity, serviceReferences, serviceAccess } from './service-access.mjs';
import { getMockServiceSnapshots, mockServiceReadiness } from './admin-v2/mock-onboarding-service.js';
import { MOMA_PROVIDER } from './admin-v2/moma-provider.js';
import { modelPresentation } from './model-identities.mjs';
import { serviceGuideRequest } from './admin-v2/service-guide.js';
import { experienceTasks, servicePresentation } from './service-directory.mjs';

export function directorySnapshot(storage = globalThis.localStorage) {
  const state = readLinkedState(storage), auth = JSON.parse(storage.getItem(AUTH_DATA_KEY) || 'null');
  let identity = null, identityError = '';
  try { identity = resolveUserIdentity(state, auth); } catch (error) { identityError = error.message; }
  const published = getMockServiceSnapshots();
  const defaultModelIds = new Set(modelOperationsView(state).models.map(row=>row.id));
  const models = serviceReferences(state).flatMap(service => {
    if (service.providerId && service.model.serviceProviders.find(row=>row.providerId===service.providerId)?.marketVisible===false) return [];
    const material = libraryRecord(state, service.model.id);
    const model = { ...material, ...service.model, profile: { ...material?.profile, ...service.model.profile } };
    if (model.listingStatus !== '已上架' || model.visibility !== '公开' || model.callsEnabled !== true) return [];
    const proofs = (model.platformPublications || []).filter(row => row.serviceId === service.id && row.source === 'mock');
    const live = proofs.length === 1 && published.find(row => row.id === proofs[0].mockServiceId);
    if (!identity && (auth?.currentUserId || model.releaseStage==='gray')) return [];
    let access = identity ? serviceAccess(state, service, identity.tenantId, live) : { allowed: false, reason: identityError };
    if (access.code === 'model_forbidden' || access.code === 'customer_unavailable') return [];
    if (access.allowed) access = mockServiceReadiness(state, live);
    const tasks = experienceTasks(model), supplier = service.providerId ? state.providers?.find(row => row.id === service.providerId)?.name : MOMA_PROVIDER.name;
    return [{ ...servicePresentation(model), modelKey: model.id, marketVisible: model.marketVisible !== false, showcase: isServiceShowcase(model), defaultCatalogue: defaultModelIds.has(model.id), guideRequest: serviceGuideRequest(model, service.callId, service.providerId), id: service.id, callId: service.callId, name: modelPresentation(state,model).name, type: model.type === 'audio' ? 'voice' : model.type, providerId: service.providerId || MOMA_PROVIDER.id, providerName: supplier || '未配置', provider: supplier || '未配置', maker: modelPresentation(state,model).profile?.author || modelPresentation(state,model).maker || '未填写', desc: modelPresentation(state,model).description || '', description: modelPresentation(state,model).description || '', context: model.capabilities?.context ? `${Math.round(model.capabilities.context / 1024)}K` : '未填写', contextTokens: model.capabilities?.context ?? null, date: model.updatedAt?.slice(0,10) || '', series: model.profile?.family || '', input: (model.profile?.inputModalities || []).map(item => item === '图片' ? '图像' : item), outputModalities: [...new Set([...(model.profile?.outputModalities || []), ...(model.profile?.resultTypes || [])])].map(item => item === '图片' ? '图像' : item), businessTasks: model.profile?.tasks || [], output: model.capabilities?.output ?? '未填写', tags: model.tags || [], tasks, inputModalities: (model.profile?.inputModalities || []).map(item => ({ 文本: 'text', 图片: 'image', 音频: 'audio', 视频: 'video' }[item] || item)), documentation: modelPresentation(state,model).profile?.documentation || '', billing: '按量计费', salePrices: live?.published?.config.salePrices?.map(({ amount, currency, unit, effectiveAt, expiresAt }) => ({ amount, currency, unit, effectiveAt, expiresAt })) || [], icon: 1, callable: access.allowed && tasks.length > 0, reason: access.reason || (tasks.length ? '' : '当前任务暂无在线体验入口'), generation: model.accessGeneration || 0 }];
  });
  return { models, identity, identityError, error: '' };
}

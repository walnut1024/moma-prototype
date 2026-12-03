import { axiosInstance } from './request'
import { BASE_MODEL_URL, BASE_URL } from '@/utils/common'

// 查询基础模型信息
export function queryModelList(poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/models/base?poolId=${poolId}`)
}

// 获取模型图表base64
export function queryModelIcon(modelId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/models/base/${modelId}/icon`)
}

// 获取模型卡片
export function queryModelCard(modelId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/models/base/${modelId}`)
}

// 申请单列表
export function queryApplicationList(modelName) {
  return axiosInstance.get(`${BASE_MODEL_URL}/reviews?modelName=${encodeURIComponent(modelName)}`)
}

// 申请单详情
export function queryApplicationInfo(reviewId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/reviews/${reviewId}`)
}

// 创建申请单
export function createApplication(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/reviews`, data)
}

// 申请单上传附件
export function uploadFile(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/reviews/upload-attachment`, data, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })
}

// 申请单列表
export function downloadFile(attachmentId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/reviews/download-attachment?attachmentId=${attachmentId}`, {
    responseType: 'blob',
    timeout: 5 * 60 * 1000
  })
}

// 列出模型标签 原模型类型
export function queryModelLabels(poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/model-labels`)
}

// 列出模型类型
export function queryDomainTypes(poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/domain-types`)
}

// 列出模型系列
export function queryModelFamilies(poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/model-families`)
}

// 列出模型参数量
export function queryModelParams(poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/model-params`)
}

// 列出模型精度
export function queryModelAccuracies() {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/model-accuracies`)
}

// 模型卡片列表
export function queryModelCardList(poolId, data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/model-square/query?poolId=${sessionStorage.getItem('pool_id')}`, data)
}

// 列出模型参数量
export function queryModelInfo(modelName, poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/${encodeURIComponent(modelName)}?poolId=${poolId}`)
}

// 列出微调方式字典
export function queryTunesDict() {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/dict-tunes`)
}

// 获取模型图标
export function queryModelSquareIcon(modelName) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/${encodeURIComponent(modelName)}/icon`)
}

// 获取所有平台级推理
export function queryPlatformInferences() {
  return axiosInstance.get(`${BASE_MODEL_URL}/inferences/platform`)
}

//获取某个类型模型 "TEXT"文本 "SPEECH"语音
export function queryTypeModel(domainType, subType) {
  if (subType) {
    return axiosInstance.get(`${BASE_MODEL_URL}/inferences/platform/by-domain?domainType=${domainType}&subType=${subType}`)
  } else {
    return axiosInstance.get(`${BASE_MODEL_URL}/inferences/platform/by-domain?domainType=${domainType}`)
  }
}

//筛选某个类型模型, 某个系列模型
export function filterTypeModelbyFamily(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inferences/platform/by-domain/by-family`, data)
}

//筛选某个类型模型, 某个系列模型
export function filterTypeModelbyFamilyPools(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inferences/platform/by-domain/by-family/pools`, data)
}

//获取视觉类模型
export function queryVisionModel(subType) {
  return axiosInstance.get(`${BASE_MODEL_URL}/inferences/platform/vision?subType=${subType}`)
}

// 列出基础模型在指定资源池的模型实例 Id
export function queryModelIds(modelName, poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/${encodeURIComponent(modelName)}/ids?poolId=${poolId}`)
}
// 查询api迁移通知
export function queryApiReminder() {
  return axiosInstance.get(`${BASE_MODEL_URL}/reminder/status`)
}
// 设置api迁移通知成功
export function setApiReminder(remindType) {
  return axiosInstance.get(`${BASE_MODEL_URL}/reminder/set-reminded?remindEvent=${remindType}`)
}
// 获取智算所有的项目空间
export const getProjectPrefix = () => {
  let prefix = ''
  if (process.env.NODE_ENV === 'development') {
    prefix = 'https://ecloud.10086.cn:31015/api/web/icp'
  } else {
    prefix = '/maas'
  }
  return prefix
}

// 获取智算是否订购状态
export const getIcpOrderPrefix = () => {
  let prefix = ''
  if (process.env.NODE_ENV === 'development') {
    prefix = 'https://ecloud.10086.cn:31015/api/web/icp-order'
  } else {
    prefix = '/icp-order'
  }
  return prefix
}

export function queryAllProject(currentPoolId) {
  return axiosInstance.get(`${BASE_URL}/projects-common`, {
    headers: {
      'current-pool-id': currentPoolId
    }
  })
}

export function createProject(data, currentPoolId) {
  return axiosInstance.post(`${BASE_URL}/projects`, data, {
    headers: {
      'current-pool-id': currentPoolId
    }
  })
}

export function getIcpPlatformStatus(currentPoolId) {
  return axiosInstance.get(`/icp-order/orders/status?poolId=${currentPoolId}`, {
    headers: {
      'current-pool-id': currentPoolId
    }
  })
}

// 从局数据里拿预置模型的价格
export function getMaasGroup(currentPoolId) {
  return axiosInstance.get(`/icp-order/orders/maas/groups?poolId=${currentPoolId}&feeType=2`, {
    headers: {
      'current-pool-id': currentPoolId
    }
  })
}

// 查询默认资源池
export function queryDefaultPool() {
  return axiosInstance.get(`${BASE_MODEL_URL}/consume-pools/default-pool`)
}

export function queryIcon(modelName) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/${encodeURIComponent(modelName)}/icon`, {
    responseType: 'blob'
  })
}

export function queryProviderIcon(providerName) {
  return axiosInstance.get(`/manage/api/v1/providers/${encodeURIComponent(providerName)}/icon`, {
    responseType: 'blob'
  })
}

export function getAiccSDKUrl(type) {
  return axiosInstance.get(`${BASE_MODEL_URL}/sdks/${type}/download-url`)
}

// 查询模型调用量趋势（period: today=今天(按小时)/week=本周(按周聚合)/month=本月(按周聚合)）
export function queryTokenTrend(period = 'week') {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-rankings/tokens/trend`, { params: { period } })
}

// 查询模型调用量排行榜（Top 20）
export function queryTokenRanking(period) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-rankings/tokens/ranking`, { params: { period } })
}

// 查询模型性能趋势（近10天TPS）
export function queryPerformanceTrend() {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-rankings/performance/trend`)
}

// 查询模型性能排行榜（Top 20 TPS）
export function queryPerformanceRanking(period) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-rankings/performance/ranking`, { params: { period } })
}

// 查询模型稳定性趋势（近10天成功率）
export function queryStabilityTrend() {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-rankings/stability/trend`)
}

// 查询模型稳定性排行榜（Top 20 成功率）
export function queryStabilityRanking(period) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-rankings/stability/ranking`, { params: { period } })
}

// 查询模型价格排行榜（Top 20）
export function queryPriceRanking() {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-rankings/prices/ranking`)
}
// 模型服务商列表
export function queryModelProvider() {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/model-providers`)
}

// 模型输入输出
export function queryModelFormat() {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-square/model-formats`)
}

// 模型调用
export function queryModelCall(modelName) {
  return axiosInstance.get(`${BASE_MODEL_URL}/model-detail/model-call?modelName=${modelName}`)
}

// 模型服务商信息
export function queryModelProviderPage(data) {
  const params = { ...data }
  return axiosInstance.get(`${BASE_MODEL_URL}/model-detail/model-providers`, { params })
}

// 模型资费/价格查询（offer 查询，REST 规范化路径，便于网关侧权限控制）
export function queryModelProviderDetail(data) {
  return axiosInstance.post(`/manage/api/v1/models/offer/query`, { ...data })
}

// 模型折扣信息
export function queryModelBill(data) {
  const params = { ...data }
  return axiosInstance.get(`${BASE_MODEL_URL}/model-detail/model-bill`, { params })
}

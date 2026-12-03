import { axiosInstance } from './request'
import { BASE_MODEL_URL, BASE_EXP_URL } from '@/utils/common'
// 获取所有平台级推理
export function queryPlatformInferences(poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/inferences/platformAll?poolId=${poolId ? poolId : ''}`)
}

// 获取所有平台级模型（雄安moma新增的接口，返回模型列表结构）
export function queryPlatformModelAll() {
  return axiosInstance.get(`${BASE_MODEL_URL}/models/platformModelAll`)
}

export function queryTokenRemain() {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/base-model/remain`)
}

export function queryTokenUsage(params) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inference-usages/statistics`, params)
}

export function queryStatisticsList(params) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inference-usages/statisticsList`, params)
}

export function queryStatisticsByDay(params) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inference-usages/invokeTrend/by-day`, params)
}

export function queryStatisticsByHour(params) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inference-usages/invokeTrend/by-hour`, params)
}

export function queryStatisticsListByHour(params) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inference-usages/invokeTrend/by-hour`, params)
}

export function queryStatisticsListByDay(params) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inference-usages/invokeTrend/by-day`, params)
}

export function queryExceptionDistribution(params) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inference-usages/invokeStatus/statistics`, params)
}

export function queryAICCTokenUsage(params) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inference-usages/observeStatistics`, params)
}

export function queryAICCStatisticsList(params) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inference-usages/observeStatisticsList`, params)
}

// 支持名称搜索list接口
export function queryApiKeyListByNameLike(params) {
  return axiosInstance.get(`${BASE_MODEL_URL}/inference-usages/apiKeys`, { params })
}

export function queryTokenTrend(params) {
  return axiosInstance.post(`${BASE_MODEL_URL}/model-observations/usage-trend`, params)
}

// 调用日志列表
export function queryCallLogs(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/api-call-records/list`, data)
}

// 导出调用日志
export function exportCallLogs(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/api-call-records/export`, data, { responseType: 'blob' })
}

// 查询租户账户余额
export function queryAccountBalance(tenantId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/api/tenant/finance/balance/${tenantId}`)
}

// 查询账单汇总
export function queryBillSummary(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/api/tenant/finance/bill/summary`, data)
}

// 查询近一周用量
export function queryWeeklyUsage(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/inference-usages/statistics/weekly`, data)
}

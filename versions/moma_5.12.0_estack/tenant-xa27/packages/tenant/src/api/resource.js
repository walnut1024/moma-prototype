import { useAppConfig } from '@/utils/appConfig'
import { axiosInstance } from './request'
import { BASE_APP_URL, BASE_MODEL_URL, BASE_ORDER_URL } from '@/utils/common'
import useConfigStore from '@/store/modules/config'

// 分页查询资源包列表
export function queryResourceList(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/instances/platform/once`, data)
}

// 分页查询按量计费列表
export function queryQuantityList(data) {
  return axiosInstance.post(`${BASE_ORDER_URL}/instances/platform/demand`, data)
}

// 大模型服务平台退订接口
export function unsubscribeQuantity(params) {
  return axiosInstance.delete(`${BASE_ORDER_URL}/instances/platform/cancel`, { params })
}

// 获取应用列表
export function queryAppList() {
  return axiosInstance.get(`${BASE_APP_URL}/apps`)
}

// 获取推理列表
export function queryInferenceList(poolId) {
  return axiosInstance.get(`${BASE_MODEL_URL}/inferences/platform?poolId=${poolId}`)
}

// 应用用量明细 小时
export function queryAppUsageHour(appId, params) {
  return axiosInstance.get(`${BASE_APP_URL}/app-usages/${appId}/by-hour`, { params })
}

// 应用用量明细 天
export function queryAppUsageDay(appId, params) {
  return axiosInstance.get(`${BASE_APP_URL}/app-usages/${appId}/by-day`, { params })
}

// 推理用量明细 小时
export function queryInferenceUsageHour(inferenceId, params, doAs) {
  const isEisEnv = useAppConfig().platform?.eisEnv
  return axiosInstance.get(`${isEisEnv ? BASE_MODEL_URL : BASE_APP_URL}/inference-usages/${inferenceId}/by-hour?doAs=${doAs}`, { params })
}

// 推理用量明细 天
export function queryInferenceUsageDay(inferenceId, params, doAs) {
  const isEisEnv = useAppConfig().platform?.eisEnv
  return axiosInstance.get(`${isEisEnv ? BASE_MODEL_URL : BASE_APP_URL}/inference-usages/${inferenceId}/by-day?doAs=${doAs}`, { params })
}

// 查询基础模型剩余Token
export function queryRemainingToken() {
  return axiosInstance.post(`${BASE_ORDER_URL}/instances/platform/baseModel-remaining-token`)
}

// eis小站获取用户列表
export function queryUserList() {
  return axiosInstance.get(`${BASE_MODEL_URL}/inference-usages/user-ids`)
  // return axiosInstance.get('http://100.76.6.155:7002/mock/60/web/eis/user')
}

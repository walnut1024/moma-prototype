import { axiosInstance } from './request'
import { BASE_MODEL_URL } from '@/utils/common'

// 查询智能路由列表
export function querySmartRouteList(data) {
  return axiosInstance.get(
    `${BASE_MODEL_URL}/v2/smart-route/config-list?pageNo=${data.pageNo}&pageSize=${data.pageSize}&searchKey=${encodeURIComponent(data.keyword || '')}`
  )
}

// 创建智能路由
export function createSmartRoute(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/v2/smart-route/create-config`, data)
}

// 更新智能路由
export function updateSmartRoute(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/v2/smart-route/update-config`, data)
}

// 删除智能路由
export function deleteSmartRoute(endpoint) {
  return axiosInstance.delete(`${BASE_MODEL_URL}/v2/smart-route/config?endpoint=${endpoint}`)
}

// 获取智能路由详情
export function getSmartRouteDetail(id) {
  return axiosInstance.get(`${BASE_MODEL_URL}/v2/smart-route/config-detail/${id}`)
}
// 判断重名
export function checkSmartRouteNameExistName(name) {
  return axiosInstance.get(`${BASE_MODEL_URL}/v2/smart-route/check-duplicate-name?name=${name}`)
}

// 获取智能路由模型列表
export function getSmartRouteModelList() {
  return axiosInstance.get(`${BASE_MODEL_URL}/inferences/models/smart-routing`)
}

// 查询当前用户智能路由配置
export function getSmartRouteCurrentConfig() {
  return axiosInstance.get(`${BASE_MODEL_URL}/gateway-manager/v1/smart-route-config/current-config`)
}

// 保存/修改当前用户智能路由配置（创建与更新共用同一接口）
export function saveSmartRouteConfig(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/gateway-manager/v1/smart-route-config/save-config`, data)
}

// 查询智能路由白名单
export function querySmartRoutingWhite() {
  return axiosInstance.get(`${BASE_MODEL_URL}/sys-acls/SMART_ROUTING_WHITELIST/inspect`)
}

// 查询供应商列表（订购页供应商名称映射用）
export function queryProviderList() {
  return axiosInstance.get('/manage/api/v1/providers')
}

/**
 * 智能路由用量观测-小时
 * @param {Object} data - 请求参数
 * @param {string[]} data.ramIds - RAM ID 列表
 * @param {string} data.poolId - 资源池ID
 * @param {string} data.beginTime - 开始时间
 * @param {string} data.endTime - 结束时间
 * @returns {Promise} - 返回用量观测数据
 */
export function getSmartRoutingUsageByHour(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/smart-routing-usages/invokeTrend/by-hour`, data)
}

/**
 * 智能路由模型观测-天级
 * @param {Object} data - 请求参数
 * @param {string[]} data.ramIds - RAM ID 列表
 * @param {string} data.poolId - 资源池ID
 * @param {string} data.beginTime - 开始时间
 * @param {string} data.endTime - 结束时间
 * @returns {Promise} - 返回用量观测数据
 */
export function getSmartRoutingUsageByDay(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/smart-routing-usages/invokeTrend/by-day`, data)
}

/**
 * 智能路由模型调用次数-饼图
 * @param {Object} data - 请求参数
 * @param {string[]} data.ramIds - RAM ID 列表
 * @param {string} data.poolId - 资源池ID
 * @param {string} data.beginTime - 开始时间
 * @param {string} data.endTime - 结束时间
 * @returns {Promise} - 返回模型调用统计数据
 */
export function getSmartRoutingModelCallStatistics(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/smart-routing-usages/modelCallStatistics`, data)
}

/**
 * 智能路由-成本节约
 * @param {Object} data - 请求参数
 * @param {string} data.baselineModelName - 基准模型名称
 * @param {string} data.beginDate - 开始日期
 * @param {string} data.endDate - 结束日期
 * @param {number} data.callSource - 调用来源
 * @returns {Promise} - 返回成本节约数据
 */
export function getSmartRoutingCostSaving(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/smart-routing-usages/cost-saving`, data)
}

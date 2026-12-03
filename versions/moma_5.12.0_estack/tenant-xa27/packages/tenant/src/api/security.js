import { axiosInstance } from './request'
import { BASE_SAFETY_URL } from '@/utils/common'

/**
 * 查询安全规则列表
 * @param {Object} data - 查询参数
 * @returns {Promise}
 */
export function querySafetyRuleList(data) {
  return axiosInstance.get(`${BASE_SAFETY_URL}/strategies`, {
    params: data
  })
}

/**
 * 查询安全规则详情
 * @param {string|number} ruleId - 规则ID
 * @returns {Promise}
 */
export function queryRuleDetail(ruleId) {
  return axiosInstance.get(`${BASE_SAFETY_URL}/strategies/${ruleId}`)
}

/**
 * 创建安全规则
 * @param {Object} data - 规则数据
 * @returns {Promise}
 */
export function createRule(data) {
  return axiosInstance.post(`${BASE_SAFETY_URL}/strategies`, data)
}

/**
 * 更新安全规则
 * @param {Object} data - 规则数据
 * @returns {Promise}
 */
export function updateRule(data) {
  return axiosInstance.put(`${BASE_SAFETY_URL}/strategies`, data)
}

/**
 * 删除安全规则
 * @param {string|number} ruleId - 规则ID
 * @returns {Promise}
 */
export function deleteRule(ruleId) {
  return axiosInstance.delete(`${BASE_SAFETY_URL}/strategies/${ruleId}`)
}

/**
 * 创建关键词策略
 * @param {Object} data - 关键词策略数据
 * @returns {Promise}
 */
export function createKeywordsStrategy(data) {
  return axiosInstance.post(`${BASE_SAFETY_URL}/keyword-strategies/create`, data)
}

/**
 * 检查关键词策略名称是否重复
 * @param {string} name - 策略名称
 * @returns {Promise}
 */
export function checkKeywordsStrategyName(name) {
  return axiosInstance.post(`${BASE_SAFETY_URL}/keyword-strategies/name-valid`, { strategyName: name })
}

/**
 * 更新关键词策略
 * @param {Object} data - 策略数据
 * @returns {Promise}
 */
export function updateKeywordsStrategy(data) {
  return axiosInstance.put(`${BASE_SAFETY_URL}/keyword-strategies/update`, data)
}

/**
 * 分页查询关键词策略详情
 * @param {Object} data - 查询参数
 * @returns {Promise}
 */
export function queryKeywordsStrategyDetail(data, strategy_id) {
  return axiosInstance.get(`${BASE_SAFETY_URL}/keyword-strategies/query-detail`, {
    params: data,
    headers: {
      strategy_id: strategy_id
    }
  })
}

/**
 * 分页获取关键词策略列表
 * @param {Object} data - 查询参数
 * @returns {Promise}
 */
export function queryKeywordsStrategyList(data) {
  return axiosInstance.get(`${BASE_SAFETY_URL}/keyword-strategies/list`, {
    params: data
  })
}

// ## DELETE 删除关键词策略
export function deleteKeywordsStrategy(id) {
  return axiosInstance.delete(`${BASE_SAFETY_URL}/keyword-strategies/delete/${id}`)
}

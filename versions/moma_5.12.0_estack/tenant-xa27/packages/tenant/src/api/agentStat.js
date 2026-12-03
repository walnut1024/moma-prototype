import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'

/**
 * 查询智能体列表
 * @returns
 */
export function queryStatAgentList() {
  return axiosInstance.get(`${BASE_WORKS_URL}/agent-usage/published/agents`)
}

/**
 * 按天查询智能体数据
 * @param {*} data
 * @returns
 */
export function queryStatAgentByDay(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-usage/overview/day`, data)
}

/**
 * 按小时查询智能体数据
 * @param {*} data
 * @returns
 */
export function queryStatAgentByHour(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-usage/overview/hour`, data)
}

// 智能体构建-发布渠道分布
export function getAgentPublishChannel(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-usage/overview/agent-publish`, data)
}

// 智能体调用及调用性能详情
export function getAgentCallData(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-usage/overview/agent-call`, data)
}

// 智能体排行及调用来源
export function getAgentCallRank(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-usage/overview/agent-call-ranking`, data)
}

// 异常调用明细
export function getAgentCallError(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-usage/overview/agent-call-error/detail`, data)
}

// 智能体构建统计
export function getAgentBuild(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-usage/overview/agent-build`, data)
}

// 获取异常情况分布
export function getAgentCallErrorDis(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-usage/overview/agent-call-error/distribute`, data)
}

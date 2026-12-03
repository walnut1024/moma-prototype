/*
 * @Author: panyangyang
 * @Date: 2025-08-08 10:41:56
 * @LastEditors: panyangyang
 * @LastEditTime: 2025-09-15 10:18:31
 * @Description:
 */
import { axiosInstance } from './request'
import { BASE_AUTO_AGENT_URL } from '@/utils/common'

//创建智能体任务
export function createAgentTask(data) {
  return axiosInstance.post(`${BASE_AUTO_AGENT_URL}/tasks`, data)
}

// 查询智能体任务状态
export function queryAgentTaskStatus(taskId) {
  return axiosInstance.get(`${BASE_AUTO_AGENT_URL}/tasks/${taskId}`)
}

// 终止智能体任务
export function stopAgentTask(taskId) {
  return axiosInstance.post(`${BASE_AUTO_AGENT_URL}/tasks/${taskId}/stop`)
}

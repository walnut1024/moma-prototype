import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'

// 智能体详情
export function queryAgentDetail(id) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agents/${id}/detail`)
}

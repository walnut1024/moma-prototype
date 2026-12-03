import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'

// 接口返回示例：
// {
//     "acked": false,   // 是否已确认
//     "ack": 0,         // 确认状态（0未确认，1已确认）
//     "ackTime": null   // 确认时间（未确认时为null）
// }
export function queryDataSetNotify() {
  return axiosInstance.get(`${BASE_WORKS_URL}/sys-reminders/DATASET_USING_PAID_MODEL`)
}

export function updateDataSetNotify() {
  return axiosInstance.post(`${BASE_WORKS_URL}/sys-reminders/DATASET_USING_PAID_MODEL?ack=1`)
}

import { axiosInstance } from '@/api/request'
import { BASE_MODEL_URL } from '@/utils/common'

// 项目空间内开通/关闭模型（预览环境由 tenant-preview/market.js 处理并写入 workspaceState.enabled）
export function toggleProjectModel(data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/model-square/model-enable`, data)
}

import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'

/**
 * 获取对象存储地域列表
 * @returns
 */
export function queryEosAreaList() {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/eos/pool`)
}

/**
 * 查询桶列表
 * @param {*} poolId
 * @returns
 */
export function queryEosBuckets(poolId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/eos/buckets`, null, {
    headers: {
      eos_pool_id: poolId
    }
  })
}

export function queryEosFiles(poolId, params) {
  return axiosInstance.post(
    `${BASE_WORKS_URL}/datasets/eos/files?zone=${params.zone}&bucketName=${params.bucketName}&prefix=${params.prefix}`,
    null,
    {
      headers: {
        eos_pool_id: poolId
      }
    }
  )
}

// 批量创建文档
export function createEosDocument(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/batch/eos`, data)
}

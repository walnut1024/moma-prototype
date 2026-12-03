import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'

export function queryTokenizerModels() {
  return axiosInstance.get(`${BASE_WORKS_URL}/tokenizer`)
}

export function queryTokenizerResult(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/tokenizer`, data)
}

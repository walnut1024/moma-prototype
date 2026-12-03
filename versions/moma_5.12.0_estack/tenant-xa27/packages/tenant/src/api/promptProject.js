import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'

// 查询提示词模版列表
export function queryPromptTemplateList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/prompt/template/list`, data)
}

export function queryPromptStoreTemplateList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/prompt-store/template/list`, data)
}

// 检查提示词模版名称是否已经存在（创建时）
export function checkCreateTemplateName(templateName) {
  return axiosInstance.get(`${BASE_WORKS_URL}/prompt/template/name-exists?templateName=${templateName}`)
}

// 检查提示词模版名称是否已经存在（编辑时）
export function checkEditTemplateName(templateId, templateName) {
  return axiosInstance.get(`${BASE_WORKS_URL}/prompt/template/${templateId}/name-exists?templateName=${templateName}`)
}

// 浏览提示词模版
export function viewPromptTemplate(templateId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/prompt/template/${templateId}/view`)
}

// 创建提示词模版
export function createPromptTemplate(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/prompt/template`, data)
}

// 更新提示词模版
export function editPromptTemplate(templateId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/prompt/template/${templateId}`, data)
}

// 删除提示词模版
export function deletePromptTemplate(templateId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/prompt/template/${templateId}`)
}

// 查询提示词模版详情
export function queryPromptTemplateDetails(templateId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/prompt/template/${templateId}`)
}

// 查询提示词模版详情
export function queryPromptStoreTemplateDetails(templateId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/prompt-store/template/${templateId}`)
}

// 创建副本
export function copyPromptTemplate(templateId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/prompt/template/${templateId}/copy`)
}

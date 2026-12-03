import { useAppConfig } from '@/utils/appConfig'
import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'
import useConfigStore from '@/store/modules/config'
import useUserStore from '@/store/modules/user'

// 获取知识库列表
export function queryKnowledgeList(data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/query?privileged=${!!isEisEnvAdmin}`, data)
}

// 删除知识库
export function deleteKnowledge(datasetId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/datasets/${datasetId}`)
}

// 创建知识库
export function createKnowledge(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets`, data)
}

// 检查知识库名称是否存在  创建时
export function checkKnowledgeExist4create(datasetName) {
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets/name-exists?datasetName=${datasetName}`)
}

// 检查知识库名称是否存在  编辑时
export function checkKnowledgeExist4edit(datasetId, datasetName) {
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets/${datasetId}/name-exists?datasetName=${datasetName}`)
}

// 修改知识库
export function updateKnowledge(datasetId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/datasets/${datasetId}`, data)
}

// 获取知识库详情
export function queryKnowledgeInfo(datasetId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets/${datasetId}`)
}

// 获取文档列表
export function queryDocumentList(datasetId, data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/query?privileged=${!!isEisEnvAdmin}`, data)
}

// 获取多模态列表
export function queryImageList(datasetId, data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents-multimodal/query?privileged=${!!isEisEnvAdmin}`, data)
}

// 获取文档详情
export function queryDocumentInfo(datasetId, documentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}`)
}

// 获取文档详情 多模态
export function queryImageDocumentInfo(datasetId, documentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets/${datasetId}/documents-multimodal/${documentId}`)
}

// 删除文档
export function deleteDocument(datasetId, documentId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}`)
}

// 删除图片文档
export function deleteImageDocument(datasetId, documentId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/datasets/${datasetId}/documents-multimodal/${documentId}`)
}

// 批量创建文档
export function createDocument(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/batch`, data)
}

// 批量创建多模态文档
export function createImageDocument(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents-multimodal/batch`, data)
}

// 批量创建文档
export function createEosDocument(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/batch/eos`, data)
}

// 批量创建图片文档
export function createEosImageDocument(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents-multimodal/batch/eos`, data)
}

// 创建单个文档
export function createSingleDocument(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents`, data)
}

// 修改文档
export function updateDocument(datasetId, documentId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}`, data)
}

// 启用文档
export function enableDocument(datasetId, documentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/enable`)
}

// 禁用文档
export function disableDocument(datasetId, documentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/disable`)
}

// 上传文档
export function uploadDocument(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/upload`, data)
}

// 获取分段列表
export function querySegmentList(datasetId, documentId, data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/segments/query?privileged=${!!isEisEnvAdmin}`, data)
}

// 删除分段
export function deleteSegment(datasetId, documentId, segmentId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/segments/${segmentId}`)
}

// 创建分段
export function createSegment(datasetId, documentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/segments`, data)
}

// 修改分段
export function updateSegment(datasetId, documentId, segmentId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/segments/${segmentId}`, data)
}

// 启用分段
export function enableSegment(datasetId, documentId, segmentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/segments/${segmentId}/enable`)
}

// 禁用分段
export function disableSegment(datasetId, documentId, segmentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/segments/${segmentId}/disable`)
}

// 列出全部知识库
export function queryAllDatasets(doAs) {
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets${doAs ? `?doAs=${doAs}` : ''}`)
}

// 从文件批量创建分段
export function createSegmentsBatch(datasetId, documentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/segments/batch`, data)
}

// 修改知识库检索配置
export function updateDatasetConfig(datasetId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/datasets/${datasetId}/retrieval-config`, data)
}

// 召回测试
export function hitTest(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/hit-testing`, data)
}

// 召回测试列表
export function queryHitTestList(datasetId, data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/hit-testing/queries?privileged=${!!isEisEnvAdmin}`, data)
}

// 预览文档
export function previewDocument(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/preview`, data)
}

// 修改文档的索引设置
export function updateDocumentConfig(datasetId, documentId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/index-config`, data)
}

// 修改多模态图片的描述
export function updateImageDoc(datasetId, documentId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/datasets/${datasetId}/documents-multimodal/${documentId}/description`, data)
}

// 查询用户已经存在的知识库数量
export function queryExistKnowledgeCount() {
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets/dataset-size`)
}

// 重试导入文档
export function retryImportDocument(datasetId, documentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}`)
}

// 查询关联模块
export function queryAssociatedModules(datasetId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/check-refs/${datasetId}`)
}

// 查询模块列表
export function queryKnowledgeModuleList(modelDomain, currentPoolId) {
  if (!currentPoolId) {
    // 默认支持华东苏州
    currentPoolId = 'CIDC-RP-25'
  }
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets/model-list?model_domain=${modelDomain}`, {
    headers: {
      'current-pool-id': currentPoolId
    }
  })
}

// 测试ES资源连接
export function testESResource(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/es/connect`, data)
}

// 批量删除
export function batchDeleteDocuments(datasetId, data) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/batch`, { data })
}

// 批量启用
export function batchEnableDocuments(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/enable/batch`, data)
}

// 批量停用
export function batchDisableDocuments(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/disable/batch`, data)
}

export function viewDoc(datasetId, documentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/view`, {
    responseType: 'blob'
  })
}

export function viewFilterFile(datasetID, fileID) {
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets/${datasetID}/files/${fileID}/view`, {
    responseType: 'blob'
  })
}

export function viewDocDown(datasetId, documentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets/${datasetId}/documents/${documentId}/view-download`, {
    responseType: 'blob'
  })
}

export function viewImageDoc(datasetId, documentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/datasets/${datasetId}/documents-multimodal/${documentId}/view-imagedoc`, {
    responseType: 'blob'
  })
}

export function queryESClusterList() {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/es/clusters`)
}

export function queryESClusterIP(id) {
  return axiosInstance.post(`${BASE_WORKS_URL}/datasets/es/clusters/ip?esId=${id}`)
}

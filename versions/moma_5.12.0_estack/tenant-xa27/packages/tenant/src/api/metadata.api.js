import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'

/**
 * 获取系统元数据列表
 * @param {string|number} datasetId - 数据集ID
 * @returns {Promise<any>} Promise对象，解析为系统元数据列表
 */
export function getSystemMetadata(datasetId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}/metadata-list`, { metadataType: 'SYSTEM' })
}

/**
 * 获取自定义元数据列表
 * @param {string|number} datasetId - 数据集ID
 * @returns {Promise<any>} Promise对象，解析为自定义元数据列表
 */
export function getCustomMetadata(datasetId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}/metadata-list`, { metadataType: 'CUSTOM' })
}

/**
 * 新增自定义元数据
 * @param {string|number} datasetId - 数据集ID
 * @param {Object} data - 元数据内容
 * @returns {Promise<any>} Promise对象，解析为创建结果
 */
export function createCustomMetadata(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}`, data)
}

// 查询元数据绑定
/**
 * 查询指定元数据在数据集下的绑定详情
 * @param {string|number} datasetId - 数据集ID
 * @param {string|number} metadataId - 元数据ID
 * @returns {Promise<any>} Promise对象，解析为绑定详情
 */
export function queryMetadataBinding(datasetId, metadataId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}/${metadataId}`)
}

/**
 * 删除自定义元数据
 * @param {string|number} datasetId - 数据集ID
 * @param {string|number} metadataId - 元数据ID
 * @returns {Promise<any>} Promise对象，解析为删除结果
 */
export function deleteCustomMetadata(datasetId, metadataId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}/${metadataId}`)
}

// 查询批量绑定
/**
 * 批量查询文档的元数据绑定信息
 *
 * @param {string|number} datasetId - 数据集ID
 * @param {Object} data - 请求参数对象，格式如下：
 *   {
 *     documentIdList: [ // 需要查询的文档ID列表
 *       "string"
 *     ]
 *   }
 * @returns {Promise<Array>} 返回Promise，解析后为元数据绑定信息数组，格式如下：
 * [
 *   {
 *     metadataId: "string",           // 元数据ID
 *     metadataName: "string",         // 元数据名称
 *     metadataDataType: "string",     // 元数据类型
 *     metadataValues: [               // 每个文档的元数据值
 *       {
 *         selectAll: true,            // 是否全选
 *         docId: "string",            // 文档ID
 *         metadataValue: "string"     // 元数据值
 *       }
 *     ]
 *   }
 * ]
 *
 * 示例用法：
 * queryBatchBinding(123, { documentIdList: ['doc1', 'doc2'] }).then(res => { ... })
 */
export function queryBatchBinding(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}/binding-record-batch`, data)
}

/**
 * 开启系统元数据
 * @param {string|number} datasetId - 数据集ID
 * @returns {Promise<any>} Promise对象，解析为开启结果
 */
export function openSystemMetadata(datasetId) {
  return axiosInstance.put(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}/on-off?metadataOpen=true`)
}

/**
 * 关闭系统元数据
 * @param {string|number} datasetId - 数据集ID
 * @returns {Promise<any>} Promise对象，解析为关闭结果
 */
export function closeSystemMetadata(datasetId) {
  return axiosInstance.put(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}/on-off?metadataOpen=false`)
}

//查询文档元数据绑定
/**
 * 查询单个文档的元数据绑定记录
 * @param {string|number} datasetId - 数据集ID
 * @param {string|number} documentId - 文档ID
 * @returns {Promise<any>} Promise对象，解析为绑定记录
 */
export function queryDocumentMetadataBinding(datasetId, documentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}/${documentId}/binding-record`)
}

// 单个文档关联元数据
/**
 * 为单个文档绑定元数据
 * @param {string|number} datasetId - 数据集ID
 * @param {string|number} documentId - 文档ID
 * @param {Object} data - 绑定参数
 * @returns {Promise<any>} Promise对象，解析为绑定结果
 */
export function bindDocumentMetadata(datasetId, documentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}/${documentId}/metadata-bind`, data)
}

// 文档批量关联元数据
/**
 * 批量为文档绑定元数据
 * @param {string|number} datasetId - 数据集ID
 * @param {Object} data - 批量绑定参数
 * @returns {Promise<any>} Promise对象，解析为批量绑定结果
 */
export function bindDocumentMetadataBatch(datasetId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}/metadata-bind-batch`, data)
}

// 检测元数据名称是否已经存在
export function checkMetadataNameExists(datasetId, metadataName) {
  return axiosInstance.get(`${BASE_WORKS_URL}/dataset-metadata/${datasetId}/name-exists?metadataName=${metadataName}`)
}

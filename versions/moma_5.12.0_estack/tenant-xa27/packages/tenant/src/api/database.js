import { useAppConfig } from '@/utils/appConfig'
import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'
import useConfigStore from '@/store/modules/config'
import useUserStore from '@/store/modules/user'

// 获取知识库列表
export function queryDatabaseList(data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/database/query?privileged=${!!isEisEnvAdmin}`, data)
}

// 创建上传数据库
export function createUploadDatabase(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/database/file/create`, data)
}

// 创建直连数据库
export function createDirectDatabase(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/database/direct/create`, data)
}

// 编辑上传数据库
export function putFileDatabase(databaseId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/database/file/${databaseId}`, data)
}

// 删除上传数据库
export function deleteFileDatabase(databaseId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/database/file/${databaseId}`)
}

// 编辑直连数据库
export function updateDatabase(databaseId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/database/direct/${databaseId}/update`, data)
}

// 删除直连数据库
export function deleteDirectDatabase(databaseId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/database/direct/${databaseId}`)
}

// 检查数据库名称是否存在  创建时
export function checkDatabaseExistCreate(databaseName) {
  return axiosInstance.get(`${BASE_WORKS_URL}/database/name-exists?databaseName=${databaseName}`)
}

// 检查数据库名称是否存在  编辑时
export function checkDatabaseExistEdit(databaseId, databaseName) {
  return axiosInstance.get(`${BASE_WORKS_URL}/database/${databaseId}/name-exists?databaseName=${databaseName}`)
}

// 查询移动云mysql实例列表
export function queryEcloudClusters(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/database/direct/ecloud/clusters?limit=${data.limit}&offset=${data.offset}`)
}

// 查询公网数据库列表
export function queryPublicDatabases(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/database/direct/public/databases/query`, data)
}

// 查询移动云数据库列表
export function queryEcloudDatabases(orderUuid, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/database/direct/ecloud/databases/${orderUuid}?limit=${data.limit}&offset=${data.offset}`)
}

// 查询数据库详情
export function queryDatabaseDetails(databaseId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/database/${databaseId}`)
}

// 获取数据库关联智能体列表
export function queryRelateAgent(databaseId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/database/${databaseId}/relate/agent`)
}

// 获取用户数据库数量
export function queryDatabaseSize(createType) {
  return axiosInstance.get(`${BASE_WORKS_URL}/database/database-size?createType=${createType}`)
}

// 列出全部数据库
export function queryAllDatabase() {
  return axiosInstance.get(`${BASE_WORKS_URL}/database`)
}

// 批量创建表
export function postTableBatch(databaseId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/filetables/${databaseId}/table/batch`, data)
}

export function postTableBatchEOS(databaseId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/filetables/${databaseId}/table/batch/eos`, data)
}

// 连接测试
export function postConnectTest(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/database/connect/test`, data)
}

// 编辑时连接测试
export function postEditConnectTest(databaseId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/database/${databaseId}/connect/test`)
}

// 重试导入文档
export function retryImportDocument(databaseId, documentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/database/${databaseId}/documents/${documentId}`)
}

// query for direct connection database table column details
export function getTableDescribeColumnDetail(databaseId, tableId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/table/direct/${databaseId}/${tableId}/describe-column/detail`, data)
}

// update direct connection database table column data
export function updateTableDescribeColumn(databaseId, tableId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/table/direct/${databaseId}/${tableId}/describe-column`, data)
}

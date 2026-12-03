import { useAppConfig } from '@/utils/appConfig'
import { axiosInstance } from './request'
import { BASE_WORKS_URL } from '@/utils/common'
import useConfigStore from '@/store/modules/config'
import useUserStore from '@/store/modules/user'

/**
 * 根据数据库ID查询数据表列表
 * @param {string} databaseId - 数据库ID
 * @param {Object} data - 查询参数
 * @returns {Promise} 返回查询结果的Promise对象
 */
export function queryDBTableListById(databaseId, data) {
  // 判断是否为EIS环境管理员
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/filetables/${databaseId}/table/query?privileged=${!!isEisEnvAdmin}`, data)
}

/**
 * 根据数据库ID和表ID删除数据表
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @returns {Promise} 返回删除结果的Promise对象
 */
export function deleteDBTableListById(databaseId, tableId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/filetables/${databaseId}/table/${tableId}`)
}

/**
 * 查询数据表的详细信息
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @returns {Promise} 返回详细信息的Promise对象
 */
export function queryDBTableListDetail(databaseId, tableId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/filetables/${databaseId}/table/${tableId}`)
}

/**
 * 更新数据表信息
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @param {Object} data - 更新数据
 * @returns {Promise} 返回更新结果的Promise对象
 */
export function updateDBTableList(databaseId, tableId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/filetables/${databaseId}/table/${tableId}`, data)
}

/**
 * 查询数据表的数据行
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @param {Object} data - 查询参数
 * @returns {Promise} 返回数据行的Promise对象
 */
export function queryDBTableListData(databaseId, tableId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/filetables/${databaseId}/table/${tableId}/detail`, data)
}

/**
 * 获取数据表的AI描述
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @param {string} chineseTableName - 中文表名
 * @returns {Promise} 返回AI描述的Promise对象
 */
export function getDBTableListAIDescribe(databaseId, tableId, chineseTableName) {
  return axiosInstance.get(`${BASE_WORKS_URL}/filetables/${databaseId}/table/${tableId}/AIDescribe?chineseTableName=${chineseTableName}`)
}

/**
 * 启用数据表
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @returns {Promise} 返回启用结果的Promise对象
 */
export function enableDBTableList(databaseId, tableId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/filetables/${databaseId}/table/${tableId}/enable`)
}

/**
 * 禁用数据表
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @returns {Promise} 返回禁用结果的Promise对象
 */
export function disableDBTableList(databaseId, tableId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/filetables/${databaseId}/table/${tableId}/disable`)
}

/**
 * 获取数据表的列信息
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @returns {Promise} 返回列信息的Promise对象
 */
export function getDBTableListColumnInfo(databaseId, tableId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/filetables/${databaseId}/table/${tableId}/column_info`)
}

/**
 * 追加数据到数据表
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @param {string} fileId - 文件ID
 * @returns {Promise} 返回追加结果的Promise对象
 */
export function appendDataTableData(databaseId, tableId, fileId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/filetables/${databaseId}/table/${tableId}/append?fileId=${fileId}`)
}

/**
 * 批量删除数据表
 * @param {string} databaseId - 数据库ID
 * @param {Object} data - 删除参数
 * @returns {Promise} 返回批量删除结果的Promise对象
 */
export function batchDeleteTables(databaseId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/filetables/${databaseId}/table/delete/batch`, data)
}

/**
 * 追加EOS文件到数据表
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @param {Object} data - EOS文件数据
 * @returns {Promise} 返回追加结果的Promise对象
 */
export function appendEOSTableData(databaseId, tableId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/filetables/${databaseId}/table/${tableId}/eos/append`, data)
}

export function retryUploadTable(databaseId, tableId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/filetables/${databaseId}/tables/${tableId}`)
}
/**
 * 查询直连数据库的数据表列表
 * @param {string} databaseId - 数据库ID
 * @param {Object} data - 查询参数
 * @returns {Promise} 返回查询结果的Promise对象
 */
export function queryDirectTableList(databaseId, data) {
  // 判断是否为EIS环境管理员
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/table/${databaseId}/query?privileged=${!!isEisEnvAdmin}`, data)
}

/**
 * 查询直连数据库的数据表详细信息
 * @param {string} tableId - 表ID
 * @param {number} limit - 每页限制数量
 * @param {number} offset - 偏移量
 * @returns {Promise} 返回详细信息的Promise对象
 */
export function queryDirectTableListDetail(tableId, limit, offset) {
  return axiosInstance.post(`${BASE_WORKS_URL}/table/${tableId}/detail?limit=${limit}&offset=${offset}`)
}

export function queryDirectTableListDetailPage(tableId, limit, offset) {
  return axiosInstance.post(`${BASE_WORKS_URL}/table/${tableId}/page-detail?limit=${limit}&offset=${offset}`)
}

/**
 * 获取数据表的描述信息
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @param {Object} data - 描述参数
 * @returns {Promise} 返回描述信息的Promise对象
 */
export function getTableListDescription(databaseId, tableId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/table/${databaseId}/${tableId}/describe`, data)
}

/**
 * 编辑直连数据库的数据表
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @param {Object} data - 编辑数据
 * @returns {Promise} 返回编辑结果的Promise对象
 */
export function editDirectTableList(databaseId, tableId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/table/direct/${databaseId}/${tableId}`, data)
}

/**
 * 启用直连数据库的数据表
 * @param {string} tableId - 表ID
 * @returns {Promise} 返回启用结果的Promise对象
 */
export function enableDirectTableList(tableId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/table/${tableId}/startOrStop?enabled=true`)
}

/**
 * 禁用直连数据库的数据表
 * @param {string} tableId - 表ID
 * @returns {Promise} 返回禁用结果的Promise对象
 */
export function disableDirectTableList(tableId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/table/${tableId}/startOrStop?enabled=false`)
}

/**
 * 刷新直连数据库的数据源
 * @param {string} databaseId - 数据库ID
 * @returns {Promise} 返回刷新结果的Promise对象
 */
export function refreshDirectDatabase(databaseId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/database/${databaseId}/refresh`)
}

/**
 * 根据数据库表查询表字段
 * @param {string} tableId - 表ID
 * @returns {Promise} 返回刷新结果的Promise对象
 */
export function queryTableFields(tableId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/table/${tableId}/columnName`)
}

/**
 * 获取数据表的列信息
 * @param {string} databaseId - 数据库ID
 * @param {string} tableId - 表ID
 * @returns {Promise} 返回列信息的Promise对象
 */
export function getDBTableListColumnName(databaseId, tableId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/filetables/${databaseId}/table/${tableId}/column_name`)
}

import { useAppConfig } from '@/utils/appConfig'
import { axiosInstance } from './request'
import { BASE_WORKS_URL, BASE_A2A_URL } from '@/utils/common'
import useConfigStore from '@/store/modules/config'
import useUserStore from '@/store/modules/user'

// 查询智能体
export function queryAgentList(data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/query?privileged=${!!isEisEnvAdmin}`, data)
}

// 保存智能体
export function saveAgent(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/save`, data)
}

// 发布智能体
export function publishAgent(id) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/${id}/publish`)
}

// 复制智能体
export function copyAgent(id) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/${id}/copy`)
}

// 智能体详情
export function queryAgentDetail(id) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agents/${id}/get`)
}

// 删除智能体
export function deleteAgent(id) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/agents/${id}/delete`)
}

// 检查智能体名称是否存在
export function checkAgentName(agentName, agentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agents/name-exists?name=${agentName}${agentId ? `&id=${agentId}` : ''}`)
}

// 一键生成提示词
export function promptGenerate(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/prompt/generate`, data)
}

// 发布网页分享
export function publishAgentShare(agentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-share/${agentId}/publish`, data)
}

// 分享码失效
export function postCodeInvalid(agentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-share/${agentId}/code-invalid`)
}

// 分享码重新生成
export function postCodeGenerate(agentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-share/${agentId}/code-gen`, data)
}

// 查询网页分享
export function getAgentShare(agentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agent-share/${agentId}`)
}

// 分享码有效期变更
export function postPeriodRenewal(agentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-share/${agentId}/period-renewal`, data)
}

// 查看上下文限制
export function queryAgentContentSize(chatId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/context/size/chat/${chatId}`, data)
}

// 初始化chatId
export function queryInitChatId(agentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/init/agent/${agentId}`)
}

// 删除文件
export function deleteAgentFile(fileId, chatId, agentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/delete/file/${fileId}/chat/${chatId}/agent/${agentId}`)
}

// 分页查询评估任务列表
export function queryAgentEvalList(agentId, data) {
  const isEisEnvAdmin = useAppConfig().platform?.eisEnv && useUserStore().userInfo.hasPrivilege
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-eval/${agentId}/tasks?privileged=${!!isEisEnvAdmin}`, data)
}

// 授权日志采集
export function postAgentLogAuth(agentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-eval/${agentId}/log-auth`, data)
}

// 获取当日评估任务数量统计
export function getAgentLogDaily(agentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agent-eval/${agentId}/daily`)
}

// 获取时间段内的日志数
export function getAgentLogStatistic(agentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-eval/${agentId}/log-statistic`, data)
}

// 查询评测任务结果
export function getAgentEvalResult(taskId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agent-eval/${taskId}/eval-result`)
}

// 创建评测任务
export function postAgentEvalTask(agentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-eval/${agentId}`, data)
}

// 终止评测任务
export function putAgentEvalStop(taskId) {
  return axiosInstance.put(`${BASE_WORKS_URL}/agent-eval/${taskId}/stop`)
}

// 重试评测任务
export function putAgentEvalRetry(taskId) {
  return axiosInstance.put(`${BASE_WORKS_URL}/agent-eval/${taskId}/retry`)
}

// 删除评测任务
export function deleteAgentEval(taskId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/agent-eval/${taskId}`)
}

// 智能体应用查询mcp列表
export function postAgentMcpServers(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/mcp/agent/servers`, data)
}

// 发布A2A、更新A2A
export function postA2aPublish(data) {
  return axiosInstance.post(`${BASE_A2A_URL}/a2a-agent`, data)
}

// 获取A2A列表
export function getA2aPublishStatus(agentId) {
  return axiosInstance.get(`${BASE_A2A_URL}/a2a-agent/${agentId}`)
}

// 关闭A2A
export function deleteA2aPublish(agentId) {
  return axiosInstance.delete(`${BASE_A2A_URL}/a2a-agent/${agentId}`)
}

// 更新智能体黑白名单配置
export function updateBlackWhiteList(agentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-share/${agentId}/acl`, data)
}

// AI创建智能体-单独生成开场白
export function postGeneratePrologue(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/nl2agent/prologue`, data)
}

// AI创建智能体-生成icon
export function postGenerateIcon(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/nl2agent/icon`, data)
}

// AI创建智能体-获取MCP集合
export function postGenerateMcp(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/nl2agent/mcp`, data)
}

// AI创建智能体-获取知识库
export function postGenerateDataset(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/nl2agent/dataset`, data)
}

// AI创建智能体-获取数据库
export function postGenerateDatabase(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/nl2agent/database`, data)
}

// 获取智能体快照详情
export function getAgentSnapDetail(snapId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agents/getAgentSnapshot/${snapId}`)
}

// 获取智能体快照列表
export function getAgentSnapList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/queryAgentVersionList`, data)
}

// 发布时保存快照
export function saveAgentSnapshot(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/saveAgentSnapshot`, data)
}

// 查询音色列表
export function getVoiceList() {
  return axiosInstance.get(`${BASE_WORKS_URL}/audio/getVoiceList`)
}

// 获取音色文件
export function getVoiceFile(voiceId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/audio/getVoiceStream/${voiceId}`, {
    responseType: 'blob'
  })
}

// 上架智能体api
export function postApiPublish(agentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/${agentId}/api-publish`)
}

// 下架智能体api
export function postApiUnPublish(agentId) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/${agentId}/api-unpublish`)
}

// 获取知识库召回图片
export function getRetrievalImg(url) {
  return axiosInstance.get(`${BASE_WORKS_URL}${url}`, { responseType: 'blob' })
}

// 根据图片ID获取图片blob
export function getImageBlobById(imageFileId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agents/${imageFileId}/image`, { responseType: 'blob' })
}

// 上传智能体背景图获取背景图ID
export function uploadBgImg(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agents/upload/backgroundImages`, data)
}

// 获取调式详情对话列表
export function getDialogueList(agentId, startAt, endAt, status) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agent-traces/list?agentId=${agentId}&startAt=${startAt}&endAt=${endAt}&status=${status}`)
}

// 根据id获取调对话详情
export function getDialogueDetailsById(traceId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agent-traces/${traceId}`)
}

// 查看长期记忆列表
export function queryMemoryList(agentId) {
  return axiosInstance.get(`${BASE_WORKS_URL}/agents/mem/${agentId}/list`)
}

// 删除某个记忆内容
export function deleteSingleMemory(memId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/agents/mem/delete/${memId}`)
}

// 修改某个记忆内容
export function putEditMemory(agentId, data) {
  return axiosInstance.put(`${BASE_WORKS_URL}/agents/mem/${agentId}/update`, data)
}

// 清空所有记忆内容
export function deleteClearMemory(agentId) {
  return axiosInstance.delete(`${BASE_WORKS_URL}/agents/mem/${agentId}/clear`)
}

// 查询知识库元数据列表
export function getMetaDataList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/dataset-metadata/queryMetadataList`, data)
}

// 获取调用日志列表
export function getCallLogList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-traces/logs/list`, data)
}

// 下载调用日志列表
export function exportCallLogList(data) {
  return axiosInstance.get(
    `${BASE_WORKS_URL}/agent-traces/logs/export/${data.agentId}?startTime=${data.startTime}&endTime=${data.endTime}&callSources=${data.callSources}&status=${data.status}&keyword=${data.keyword}`,
    {
      responseType: 'blob',
      timeout: 5 * 60 * 1000
    }
  )
}

// 智能体渠道批量上架
export function batchPublishChannel(agentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-channel/${agentId}/publish`, data)
}

// 智能体渠道批量下架
export function batchUnpublishChannel(agentId, data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-channel/${agentId}/unpublish`, data)
}

// 发布记录列表
export function getPublishRecordList(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/agent-channel/publish-records`, data)
}

// 智能体分析-概览指标
export function getAnalysisOverview(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/statistic/overview`, data)
}

// 智能体分析-智能体调用
export function getAnalysisAgentCall(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/statistic/callStats`, data)
}

// 智能体分析-用户分析
export function getAnalysisUser(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/statistic/userAnalysis`, data)
}

// 智能体分析-渠道分析
export function getAnalysisChannel(data) {
  return axiosInstance.post(`${BASE_WORKS_URL}/statistic/channelAnalysis`, data)
}

// 查询所有已发布的智能体
export function getAllPublishedAgents(data) {
  const params = { ...data }
  return axiosInstance.get(`${BASE_WORKS_URL}/agents/api-published/list`, { params })
}

// 用户是否配置了多智能体白名单
export function getMultiAgentWhite() {
  return axiosInstance.get(`${BASE_WORKS_URL}/sys-acls/MULTI_AGENT_WHITELIST/inspect`)
}

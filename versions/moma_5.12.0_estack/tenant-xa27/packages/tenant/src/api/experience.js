import { useAppConfig } from '@/utils/appConfig'
import { axiosInstance } from './request'
import { BASE_EXP_URL, BASE_MODEL_URL } from '@/utils/common'

const config = useAppConfig()

// 创建会话session
export function createSession(data) {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center`, data)
}

// 终止推理生成
export function stopSession(sessionId, inferenceId, messageId) {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/${sessionId}/${encodeURIComponent(inferenceId)}/${messageId}/stop`)
}

// 查询用户全部会话列表
export function querySessionList(keywords, domainType) {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/session/list/all`, { keywords, domainType })
}
// 查询用户图片理解全部会话列表
export function queryImageSessionList(keywords, domainType, domainSubType) {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/video/history`, { keywords, domainType, domainSubType })
}

// 查询用户会话历史消息列表
export function queryHistoryMessages(sessionId) {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/history-messages?sessionId=${sessionId}`)
}

// 删除历史记录
export function deleteSession(sessionId) {
  return axiosInstance.delete(`${BASE_EXP_URL}/experience-center/${sessionId}/delete-session`)
}

// 清空会话内消息
export function deleteMessage(sessionId) {
  return axiosInstance.delete(`${BASE_EXP_URL}/experience-center/delete-messages?sessionId=${sessionId}`)
}

// 清空过去30天的历史记录
export function clearHistorySessions(domainType, domainSubType) {
  if (domainType && domainSubType) {
    return axiosInstance.delete(`${BASE_EXP_URL}/experience-center/clear-sessions-by-domain/${domainType}/${domainSubType}`)
  }
  return axiosInstance.delete(`${BASE_EXP_URL}/experience-center/clear-sessions`)
}

// 重命名会话
export function renameSession(sessionId, sessionLabel) {
  const params = new URLSearchParams()
  params.append('sessionLabel', sessionLabel)
  return axiosInstance.put(`${BASE_EXP_URL}/experience-center/${sessionId}/rename?${params.toString()}`)
}

// 查询推理token剩余量
export function queryTokenRemain() {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/base-model/remain`)
}

// 获取API调用信息(智算侧接口)
export function queryApiKey() {
  return axiosInstance.get(`${BASE_MODEL_URL}/inference-web/experience/infer-apikey`)
}

// 查询语音活动体验信息
export function queryAudioExperienceStatus() {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/audio/exp-status`)
}

// 开始免费语音体验
export function initAudioExperience() {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/audio/init`)
}

// 查询体验信息，是否开始免费体验 是否过期
export function queryExperienceStatus() {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/exp-status`)
}

// 开始免费体验
export function initExperience() {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/init`)
}

// 体验结束，不再提醒
export function closeForbiddenRemind() {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/exp-remind`)
}

// 查询是否开启api调用功能入口
export function queryIsEnableApiCall() {
  return axiosInstance.get(`${BASE_MODEL_URL}/inference-web/enable-infer-apikey`)
}

// 重置APIkey
export function resetApikey() {
  return axiosInstance.put(`${BASE_MODEL_URL}/inference-web/experience/infer-apikey`)
}

// 删除上传文件
export function deleteUploadFile(documentId) {
  return axiosInstance.put(`${BASE_EXP_URL}/experience-center/file-extract/delete/${documentId}`)
}

// 上下文长度判断
export function checkContextLength(inferenceId, attachments) {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/document/preCheck/${encodeURIComponent(inferenceId)}`, attachments)
}

// 关闭session
export function closeSession() {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/document/close`)
}

// 查询视频任务状态
export function fetchVideoTaskStatus(taskId) {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/video/generate/task/${taskId}`)
}

export function fetchTextVideoTaskStatus(taskId) {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/vision/video/generate/by-text/task/${taskId}`)
}

// 查询图片任务状态
export function fetchImageTaskStatus(taskId) {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/vision/image/generate/task/${taskId}`)
}

// token计算器支持列表
export function queryTokenizerModels() {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/chat/tokenizer`)
}

export function queryTokenizerResult(data) {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/chat/tokenizer`, data)
}

// 查询音频历史对话
export function queryAudioSessionList(keywords, asrType) {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/audio/history`, { keywords, asrType })
}

// 重命名音频会话
export function renameAudioSession(sessionId, text) {
  return axiosInstance.put(`${BASE_EXP_URL}/experience-center/audio/history/update?sessionId=${sessionId}`, { sessionId, text })
}

// 删除音频历史记录
export function deleteAudioSession(sessionId) {
  return axiosInstance.delete(`${BASE_EXP_URL}/experience-center/audio/history/delete?sessionId=${sessionId}`)
}

// 删除语音合成单个历史
export function deleteAudioGenerationSession(sessionId) {
  return axiosInstance.delete(`${BASE_EXP_URL}/experience-center/audio/history/delete-session?sessionId=${sessionId}`)
}

// 删除音频历史记录
export function deleteAllAudioSession(asrType) {
  return axiosInstance.delete(`${BASE_EXP_URL}/experience-center/audio/history/deleteAll?asrType=${asrType}`)
}

// 获取音色素材列表
export function getAudioexamples(age, gender, scene) {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/audio/audioExamples?age=${age}&gender=${gender}&scene=${scene}`)
}
//获取音色预览流
export function getExampleAudio(timbreId) {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/audio/example/stream/${timbreId}`)
}
//音频合成接口
export function generateAudio(data) {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/audio/generate`, data)
}
//获取语音合成结果
export function getAudioStatus(taskId) {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/audio/generate/task/${taskId}`)
}
//获取语音合成历史
export function getAudioGenerateHistory(keywords, domainType, domainSubType) {
  return axiosInstance.post(`${BASE_EXP_URL}/experience-center/audio/generate/history`, { keywords, domainType, domainSubType })
}
//下载音频文件
export function downloadAudio(fileId) {
  return axiosInstance.get(`${BASE_EXP_URL}/experience-center/audio/stream/attachment/${fileId}`)
}
// apiKey列表查询（统一走 apikey-manager v2 契约，与 api/apiKey.js 同源）
export { queryApiKeyList } from './apiKey'

// 热选模型
export function queryHotModel(poolId, data) {
  return axiosInstance.post(`${BASE_MODEL_URL}/model-square/query-hot?poolId=${poolId}`, data)
}

// 浏览器下载音频方法
export function clickDownloadAudio(blobUrl, fileName) {
  try {
    const downloadLink = document.createElement('a')
    downloadLink.href = blobUrl
    downloadLink.download = fileName
    document.body.appendChild(downloadLink)
    downloadLink.click()
    document.body.removeChild(downloadLink)
    URL.revokeObjectURL(blobUrl)
  } catch (error) {
    console.error('音频下载失败:', error)
  }
}

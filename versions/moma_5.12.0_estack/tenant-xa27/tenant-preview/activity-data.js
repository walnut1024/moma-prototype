// 预览用量/日志共用的模拟数据：模型维度、账户、历史调用与全文样例。
// 聚合逻辑保留在 activity.js，此文件只放数据，便于各模块会话各自维护。
import { accountUsers, beijingDayStart, dayMs, projects } from '@workspace/demo'

export const hour = 3600000
export const now = Date.now()
export const models = [
  ['DeepSeek-R1','TEXT','TEXT'], ['Qwen2.5-72B-Instruct','TEXT','TEXT'], ['Kimi-K3','MULTIMODEL','TEXT'],
  ['Agnes-Image-2.5-Flash','VISION','IMAGE_OUTPUT'], ['HappyHorse-1.0-Video-Edit','VISION','VIDEO_DURATION'],
  ['SenseVoice','SPEECH','AUDIO_COMPREHENSION'], ['CosyVoice','SPEECH','AUDIO_GENERATION_TEXT'], ['BGE-M3','VECTOR','VECTOR'],
  ['BGE-Reranker-V2-M3','RERANK','RERANK'], ['Qwen3-Omni-Flash','VISION','VISION_TOKENS']
]
export const accounts = accountUsers.map(({ id, name }) => ({ id, username: name }))
export const calls = Array.from({length: 60*24*4 + 10}, (_, i) => {
  const [model, domainType, subType] = models[i % models.length]
  const startTime = now - (i < 10 ? (i+1)*60000 : (i-9)*hour/4)
  const provider = i % 3 === 0 ? 'ZHENZE' : 'CMSS'
  const callCode = i % 37 === 0 ? 429 : i % 53 === 0 ? 503 : 200
  const promptTokens = callCode === 200 ? 640 + (i*31)%3500 : 0
  const completionTokens = callCode === 200 ? 205 + (i*17)%870 : 0
  const online = i % 4 === 0
  const projectId = (Math.floor(i / 4) + i % models.length) % 3 === 0 ? 'support' : 'default'
  const userId = accounts[(i + Math.floor(i / models.length)) % accounts.length].id
  const supportsCache = domainType === 'TEXT' || domainType === 'MULTIMODEL' || subType === 'VISION_TOKENS'
  const cachedInputTokens = supportsCache ? Math.floor(promptTokens * (i % 5) / 12) : null
  return { projectId, userId, requestId: 'xa-demo-' + String(i+1).padStart(5,'0'), startTime, provider, displayName: provider==='CMSS'?'移动云-MoMA':'移动云-震泽',
    model, domainType, subType, invokeType: online?1:2, ramId: userId, apiKey:online?'experience':'example',
    apiKeyName:online?'在线体验':'应用联调示例', callCode, callStatus:callCode===200?'success':callCode===429?'clientError':'serverError',
    promptTokens, completionTokens, cachedInputTokens, totalTokens:promptTokens+completionTokens, firstTokenCostTime:callCode===200?110+i%130:-1, totalCostTime:450+i%795,
    imageCount:subType==='IMAGE_OUTPUT'?1:0, videoSeconds:subType==='VIDEO_DURATION'?5:0, audioSeconds:domainType==='SPEECH'?12:0,
    durationSeconds:domainType==='SPEECH'?12:subType==='VIDEO_DURATION'?5:0, characters:subType==='AUDIO_GENERATION_TEXT'?116:0 }
})

// 让项目内默认的「今天」按模型有多条趋势线，列表和趋势共用这些调用记录。
const today = beijingDayStart(now)
const currentHour = Math.floor((now - today) / hour)
const sampleTimes = [
  ...Array.from({ length: Math.min(currentHour + 1, 8) }, (_, index) => today + (currentHour - index) * hour),
  ...Array.from({ length: 6 }, (_, index) => today - (index + 1) * dayMs + 15 * hour)
]
const projectTextModels = [
  ['Kimi-K3', 'CMSS', '移动云-MoMA'],
  ['DeepSeek-R1', 'CMSS', '移动云-MoMA'],
  ['Qwen2.5-72B-Instruct', 'ZHENZE', '移动云-震泽']
]
export const projectUsageCalls = projects.flatMap((project, projectIndex) => {
  const users = new Set(['account-admin', project.ownerId, ...project.members.map(member => member.id)])
  return [...users].flatMap((userId, userIndex) => sampleTimes.flatMap((startTime, timeIndex) =>
    projectTextModels.map(([model, provider, displayName], modelIndex) => {
      const promptTokens = 1500 + modelIndex * 340 + ((timeIndex + 3) * (modelIndex + 2) * 593 + projectIndex * 271 + userIndex * 193) % 4100
      const completionTokens = 400 + (timeIndex * (modelIndex + 1) * 129 + modelIndex * 307) % 1700
      return {
        projectId: project.id, userId, ramId: userId, startTime, model, provider, displayName,
        requestId: `xa-project-usage-${project.id}-${userId}-${timeIndex}-${modelIndex}`,
        domainType: 'TEXT', subType: 'TEXT', invokeType: 1, apiKey: 'experience', apiKeyName: '在线体验',
        callCode: 200, callStatus: 'success', promptTokens, completionTokens,
        totalTokens: promptTokens + completionTokens, cachedInputTokens: Math.floor(promptTokens * 0.3),
        firstTokenCostTime: 140 + modelIndex * 35, totalCostTime: 560 + timeIndex * 29
      }
    })))
})

// Full-text examples are attached only to the log list response and use the same access checks as recorded calls.
export const demoCallContent = {
  'xa-demo-00002': {
    input: '把这条消息改成上线通知：检索功能周三发版，16:00 开始验证。',
    output: '检索功能计划于周三上线。16:00 开始验证，请相关同事留意通知并反馈验证结果。'
  },
  'xa-demo-00003': {
    systemPrompt: '按问题、发生时间和排查建议整理工单。',
    input: '客户可以登录，但无法导出报表。问题从今天 09:30 开始。',
    output: '问题：账号可正常登录，报表导出失败。\n发生时间：今天 09:30。\n排查建议：检查导出接口的错误码与任务队列。'
  },
  'xa-demo-00011': {
    input: '给出一份按项目核对 API 调用量的检查清单。',
    output: '1. 确认当前项目及统计时间范围。\n2. 按 API Key 与模型核对调用量。\n3. 对照调用日志查看失败记录。'
  }
}
export const personalStorageKey = 'moma-xa-2.5-personal-calls'
export const personalOnlineCalls = JSON.parse(sessionStorage.getItem(personalStorageKey) || '[]')
export const personalCalls = calls.filter((_, index) => index % 7 === 0).map(call => ({
  ...call, projectId: '', userId: 'personal', ramId: 'personal',
  apiKeyName: call.apiKey === 'experience' ? '在线体验' : '个人应用示例'
}))

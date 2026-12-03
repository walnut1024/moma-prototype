import { dayMs, redact } from './format.js'
import { modelLimit, models, modelName, normalizeTextParameters } from './models.js'
import { keyStatus } from './keys.js'
import { canManage, projects, projectRole } from './projects.js'
import { LOG_RETENTION_DAYS, budgetStopLimit, monthSpent } from './budget.js'

const tokenPattern = /[A-Za-z]+|[0-9]+|[^\s]/gu
const tokensIn = text => (text.match(tokenPattern) || []).length

export function projectRecords(state, project, records) {
  return projectRole(state, project) ? records.filter(record => record.projectId === project.id) : []
}

export function canReadContent(state, project, record) {
  return Boolean(state.identity && project?.canManage && record.projectId === project.id &&
    (Object.hasOwn(record, 'prompt') || Object.hasOwn(record, 'reply')))
}

export function recordAudit(state, projectId, action, detail = '') {
  state.audit.unshift({
    id: crypto.randomUUID(), projectId, actorId: state.actorId || 'account-admin',
    action, detail: redact(String(detail)), at: Date.now()
  })
}

export function sampleUsageFields(index, input) {
  return {
    userId: ['account-admin', 'project-admin', 'developer'][index % 3],
    cachedInputTokens: index % 3 === 0 ? 0 : Math.floor(input * (index % 3 === 1 ? 0.45 : 0.25))
  }
}

export function previousDemoRecords(anchor) {
  return [7, 8, 10, 11, 13].map((ago, index) => ({
    ...anchor,
    id: 'demo-previous-' + (index + 1),
    at: anchor.at - ago * dayMs,
    ...sampleUsageFields(index, [100, 86, 140, 132, 125][index]),
    input: [100, 86, 140, 132, 125][index],
    output: [90, 78, 174, 113, 147][index],
    cost: [0.0025, 0.0019, 0.0033, 0.0027, 0.0031][index]
  }))
}

export function pruneContent(records, now = Date.now()) {
  for (const record of records) {
    if (record.content && record.at < now - LOG_RETENTION_DAYS * dayMs) delete record.content
  }
}

const SUBSCRIPTION_MODEL_PATTERN = /kimi-?k3/i
// 计费渠道：订阅实例抵扣套内额度，其余按量计费。日志按后端 billingChannel 区分，缺失时按模型名兜底。
export function usageChannel(record) {
  if (record?.billingChannel === 'subscription' || record?.billingChannel === 'credit') return record.billingChannel
  return SUBSCRIPTION_MODEL_PATTERN.test(String(record?.modelId || record?.model || '')) ? 'subscription' : 'credit'
}

export function metrics(records) {
  const successful = records.filter(item => item.status === 'success')
  const rejected = records.filter(item => item.status === 'rejected').length
  const requests = records.length - rejected
  const cacheMeasured = successful.filter(item => Number.isFinite(item.cachedInputTokens))
  const cachedInputTokens = cacheMeasured.reduce((total, item) => total + item.cachedInputTokens, 0)
  const measuredInput = cacheMeasured.reduce((total, item) => total + item.input, 0)
  return {
    requests,
    rejected,
    tokens: successful.reduce((total, item) => total + item.input + item.output, 0),
    cost: successful.reduce((total, item) => total + item.cost, 0),
    rate: requests ? successful.length / requests : null,
    cachedInputTokens,
    cacheRate: measuredInput > 0 ? cachedInputTokens / measuredInput : null
  }
}

export async function simulate(state, { projectId, mode, keyId, secret, modelId, prompt, parameters }) {
  let key
  if (mode === 'api') {
    if (secret) {
      const digest = await fingerprint(secret)
      key = state.keys.find(item => item.digest === digest)
    } else {
      key = state.keys.find(item => item.id === keyId && item.projectId === projectId)
    }
    if (!key) return { error: '模拟 API Key 无效。请使用本原型创建的 API Key。' }
  }

  const owner = key?.projectId || projectId
  const project = (state.projects || projects).find(item => item.id === owner)
  const now = Date.now()
  const sampleReply = modelId === 'kimi-k3'
    ? '您好，已收到您的问题。请提供订单号或具体情况，我会帮您核对并给出处理建议。'
    : '已收到您的输入。我可以先梳理问题和关键信息，再给出可执行的处理步骤。'
  const { systemPrompt, ...generation } = normalizeTextParameters(parameters)
  const replyTokens = [...sampleReply.matchAll(tokenPattern)]
  const lastToken = replyTokens[generation.max_tokens - 1]
  const reply = lastToken ? sampleReply.slice(0, lastToken.index + lastToken[0].length) : sampleReply
  const proposedInput = tokensIn(prompt) + tokensIn(systemPrompt)
  const proposedOutput = Math.min(replyTokens.length, generation.max_tokens)
  const proposedCost = proposedInput * 12 + proposedOutput * 24
  const error = admissionError(state, project, key, modelId, proposedInput + proposedOutput, proposedCost, now)
  const input = error ? 0 : proposedInput
  const output = error ? 0 : proposedOutput
  const record = {
    id: 'req-' + crypto.randomUUID().slice(0, 8), projectId: owner, modelId,
    source: mode === 'api' ? 'API 调用' : '在线体验', keyId: key?.id || '',
    keyName: key ? redact(key.name) : '系统托管 API Key', at: now, input, output,
    userId: state.actorId || 'account-admin', cachedInputTokens: 0, generation,
    cost: error ? 0 : proposedCost / 1000000,
    status: error ? 'rejected' : 'success', error, duration: error ? 0 : 580 + output * 9
  }
  if (project?.captureContent) {
    record.content = {
      input: redact(prompt),
      ...(systemPrompt ? { systemPrompt: redact(systemPrompt) } : {}),
      output: redact(error || reply)
    }
  }
  // 在异步调用方接收结果前计入当前请求，避免并发提交各自读取旧用量。
  state.records.unshift(record)
  return { record, reply: error ? '' : reply, error }
}

async function fingerprint(secret) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

function admissionError(state, project, key, modelId, proposedTokens, proposedCost, now) {
  if (!project || project.deletedAt) return '项目不存在或已删除。'
  if (!key && !projectRole(state, project)) return '当前成员没有发起在线体验的权限。'
  const status = key && keyStatus(key, now)
  if (status && status !== '生效中') return '该 API Key' + status + '。'
  const model = models.find(item => item.id === modelId)
  if (!model || !state.enabled[project.id]?.includes(modelId)) return '该项目尚未开通 ' + modelName(modelId) + '。'

  if (project.budget.enabled && project.budget.hardStop) {
    const limit = budgetStopLimit(project.budget)
    const spent = monthSpent(state, project.id, now)
    if (spent >= limit) return '项目已达到月预算的超限阈值，调用已暂停。'
    if (spent + proposedCost > limit) return '本次调用预计超过项目月预算的超限阈值。'
  }
  const recent = state.records.filter(record => record.projectId === project.id &&
    record.status === 'success' && record.at > now - 60000 && record.at <= now)
  if (key?.rpm || key?.tpm) {
    const keyRecords = recent.filter(record => record.keyId === key.id)
    if (key.rpm && keyRecords.length + 1 > key.rpm) return '已达到该 API Key 的 RPM 限制，请稍后重试。'
    const keyTokens = keyRecords.reduce((total, record) => total + record.input + record.output, 0)
    if (key.tpm && keyTokens + proposedTokens > key.tpm) return '本次调用将超过该 API Key 的 TPM 限制。'
  }

  const { rpm, tpm } = modelLimit(project, model)
  const modelRecords = recent.filter(record => record.modelId === modelId)
  if (rpm > 0 && modelRecords.length + 1 > rpm) return '已达到该模型的 RPM 限制，请稍后重试。'
  const tokens = modelRecords.reduce((total, record) => total + record.input + record.output, 0)
  if (tpm > 0 && tokens + proposedTokens > tpm) return '本次调用将超过该模型的 TPM 限制。'
  return ''
}

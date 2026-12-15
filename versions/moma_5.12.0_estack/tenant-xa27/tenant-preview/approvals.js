import { shallowRef } from 'vue'
import { tenantSamples, tenantSnapshot } from './live.js'
import { withApprovalRecords } from './sample-events.mjs'

const BASE = '/api/v1/tenant/approvals'
export const tenantApprovals = shallowRef(null)
export const approvalPrompt = shallowRef(null)
export const approvalsChanged = 'moma5120-tenant-approvals-change'

export async function approvalRequest(body, { signal } = {}) {
  if (String(body?.id).startsWith('sample-approval-')) throw Error('此记录仅供查看')
  const response = await fetch(BASE, {
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-MoMA-Request': '1' }, body: JSON.stringify(body) })
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    throw Object.assign(new Error(data?.error?.message || '暂时无法连接审批服务'), {
      status: response.status, code: data?.error?.code
    })
  }
  if (body || data.records?.length !== 0) return data
  return withApprovalRecords(data, tenantSamples()?.workspace, tenantSnapshot().workspace?.sampleProjects)
}

export function tenantApprovalApplies(ruleId, projectId, keyId) {
  const dashboard = tenantApprovals.value
  const available = dashboard?.available?.find(rule => rule.id === ruleId)
  if (!available) return false
  const rule = dashboard.rules?.find(rule => rule.id === ruleId) || available
  if (!Object.hasOwn(rule, 'projectId')) return false
  return rule.enabled !== false && (!rule.projectId || rule.projectId === projectId) &&
    (!rule.keyId || rule.keyId === keyId)
}

export const limitIncreased = (current, next) => current != null && (next == null || next > current)

export const notifyApprovalChange = () => window.dispatchEvent(new CustomEvent(approvalsChanged))

export function closeApprovalPrompt(reason) {
  const current = approvalPrompt.value
  if (!current) return
  approvalPrompt.value = null
  current.resolve(reason)
}

export async function runApprovalCommand(send) {
  let result
  try {
    result = await send()
  } catch (error) {
    if (error.code !== 'APPROVAL_REQUIRED') throw error
    if (approvalPrompt.value) throw Error('请先完成当前审批确认')
    const reason = await new Promise(resolve => {
      approvalPrompt.value = { ...error.details, resolve }
    })
    if (!reason) return { cancelled: true }
    result = await send(reason)
  }
  if (result.approval) notifyApprovalChange()
  return result
}

export const approvalStatuses = {
  pending: ['待审批', 'warning'],
  approved: ['已通过', 'success'],
  rejected: ['已驳回', 'error'],
  withdrawn: ['已撤回', 'default'],
  terminated: ['已终止', 'default']
}

export const executionStatuses = {
  none: ['未执行', 'default'],
  ready: ['待生效', 'primary'],
  running: ['生效中', 'primary'],
  applied: ['已生效', 'success'],
  failed: ['生效失败', 'error'],
  conflict: ['版本冲突', 'error'],
  cancelled: ['执行已取消', 'default']
}

const fieldNames = {
  limit: 'Token 额度', tpm: 'TPM', rpm: 'RPM', dailyBatchLimit: '每日批处理 Token 限额', period: '重置周期',
  enabled: '启用', config: '配置', modelId: '模型 ID', modelIds: '模型', models: '模型', fallbackModel: '默认模型',
  name: '名称', scope: '范围', expiresAt: '有效期', keyId: 'API Key ID', notes: '说明', description: '描述',
  serviceId: '模型服务 ID', authorized: '已授权', projectId: '项目 ID', callId: '调用 ID', budgetYuan: '预算（元）',
  members: '成员', routes: '路由', keyIds: 'API Key', version: '版本'
}

export function diffRows(before, after) {
  const rows = []
  function visit(previous, current, path) {
    if (JSON.stringify(previous) === JSON.stringify(current)) return
    const isPlain = value => value && typeof value === 'object' && !Array.isArray(value)
    if (isPlain(previous) || isPlain(current)) {
      for (const key of new Set([...Object.keys(previous ?? {}), ...Object.keys(current ?? {})])) {
        visit(previous?.[key], current?.[key], [...path, fieldNames[key] || key])
      }
      return
    }
    rows.push({ field: path.join(' / ') || '变更内容', before: diffValue(previous), after: diffValue(current) })
  }
  visit(before, after, [])
  return rows
}

function diffValue(value) {
  if (value == null || value === '') return '—'
  if (Array.isArray(value)) {
    return value.length ? value.map(item => typeof item === 'object' && item != null
      ? Object.entries(item).map(([key, field]) => (fieldNames[key] || key) + ' ' + diffValue(field)).join(' · ')
      : diffValue(item)).join('、') : '无'
  }
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'number') return new Intl.NumberFormat('zh-CN').format(value)
  return String(value)
}

export function approvalTime(value) {
  if (value == null || value === '') return '—'
  const date = new Date(value)
  return Number.isNaN(+date) ? '—' : new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).format(date)
}

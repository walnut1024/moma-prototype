import { PROJECT_ADMIN, PROJECT_MEMBER, projectServiceEnabled } from '../../src/project-access.mjs'
import { activeProjectSpendBudget } from '../../src/project-token-budget.mjs'

const MILLION = 1_000_000
const memberRole = role => role === PROJECT_ADMIN ? 'admin' : role === PROJECT_MEMBER ? 'member' : null

export function workspaceSnapshot(data, previousProject = '') {
  const { identity, profile, canManage, canCreateProject, projectMembers, projectServices, report } = data
  if (!identity?.tenantId || !identity.userId || !Number.isSafeInteger(data.revision)) throw Error('租户会话信息无效')
  const activeProjects = data.projects.filter(row => row.status !== '已删除')
  const actorMembership = Object.values(projectMembers).flat().find(row => row.self)
  const actorId = actorMembership?.id || identity.userId
  const defaultProject = activeProjects.find(row => row.isDefault || row.id === identity.defaultProjectId) || activeProjects[0]
  const modelsById = new Map([...(report?.models || []), ...data.models].map(row => [row.id, row]))
  const serviceModels = new Map()
  for (const row of projectServices) {
    const id = row.serviceModelId || row.modelKey
    if (!id || serviceModels.has(id)) continue
    serviceModels.set(id, { ...modelsById.get(id), ...row, id, domain: row.type, name: row.name })
  }
  const assigned = {}, enabled = {}
  const planSummary = plan => ({
    id:plan.id, name:plan.product?.name || plan.name || plan.id, total:plan.entitlement,
    remain:Number.isFinite(plan.used) && plan.entitlement > 0 ? Math.max(0, plan.entitlement - plan.used) : null, expiryTime:plan.expiresAt
  })
  const projects = activeProjects.map(row => {
    const budget = activeProjectSpendBudget(row)
    const members = (projectMembers[row.id] || []).map(item => ({ ...item, role: memberRole(item.role) }))
    const ownerMember = (data.organization?.members || []).find(item => item.userId === row.ownerId && item.status === '已加入') ||
      (row.ownerId === identity.userId ? members.find(item => item.self) : undefined)
    const allowed = new Set((row.modelPermissions || []).map(rule => rule.modelId))
    const usable = projectServices.filter(item => projectServiceEnabled(row, item)).map(item => item.serviceModelId || item.modelKey)
    assigned[row.id] = [...new Set([...allowed, ...projectServices.map(item => item.serviceModelId || item.modelKey)].filter(Boolean))]
    enabled[row.id] = row.status === '正常' ? [...new Set(usable)] : []
    return { ...row,
      role: canManage ? 'account' : memberRole(row.role), ownerMemberId: ownerMember?.id,
      members: members.filter(item => item.role), candidateMembers: members,
      isDefault: Boolean(row.isDefault || row.id === identity.defaultProjectId || (identity.spaceId === 'personal' && row.id === defaultProject?.id)),
      createdAt: Date.parse(row.createdAt), captureContent: row.retainContent === true,
      limits: Object.fromEntries((row.modelPermissions || []).map(rule => [rule.modelId, { rpm: rule.rpm ?? null, tpm: rule.tpm ?? null }])),
      budget: { enabled: Boolean(budget?.amountMicros), amount: budget ? budget.amountMicros / MILLION : 0,
        stopAt: budget?.warnAt ?? 80, hardStop: budget?.stop === true },
      tokenPlans: data.plans.filter(plan => plan.projectId === row.id).map(planSummary)
    }
  })
  const keys = data.keys.map(row => ({ ...row, at: Date.parse(row.createdAt), createdBy: row.ownerId,
    masked: row.secretPreview, active: row.status === '有效', tpm: row.tpmLimit, rpm: row.qpmLimit,
    expiresAt: row.expiresAt ? Date.parse(row.expiresAt) : null,
    budgetYuan: row.budgetMicros == null ? null : row.budgetMicros / MILLION }))
  const keysById = new Map((data.sampleActivity ? report.keys : data.logKeys).map(row => [row.id, row]))
  const requests = new Map(data.requests.map(row => [row.requestId, row]))
  const records = (report?.records || []).map(row => {
    const request = requests.get(row.requestId)
    const usage = row.usage || {}
    const charge = row.charge?.currency === 'CNY' && Number.isFinite(row.charge.micros) ? row.charge.micros / MILLION : null
    return { ...row, at: Date.parse(row.createdAt), source: request?.source, keyName: keysById.get(row.keyId)?.name,
      userId: request?.actorUserId, status: row.httpStatus >= 200 && row.httpStatus < 300 ? 'success'
        : [401, 403, 429].includes(row.httpStatus) ? 'rejected' : 'failed',
      input: usage.input, output: usage.output, cachedInputTokens: usage.cached,
      duration: request?.durationMs, cost: charge,
      billingChannel: row.billingType === 'Token Plan' ? 'subscription' : 'credit',
      ...(request?.requestBody !== undefined && { prompt: request.requestBody }),
      ...(request?.responseBody !== undefined && { reply: request.responseBody }) }
  })
  const activeSelection = projects.find(row => row.id === previousProject && row.status === '正常')
  return { ...data, identity, profile, actorId, isTenantAdmin: identity.spaceId !== 'personal' && canManage,
    canCreateProject, lastProject: activeSelection?.id || projects.find(row => row.isDefault && row.status === '正常')?.id ||
      projects.find(row => row.status === '正常')?.id || '',
    projectModels: [...serviceModels.values()], projectModelNames: new Map([...modelsById, ...serviceModels].map(([id, row]) => [id, row.name])),
    projects, keys, records, enabled, assigned, tenantPlans:data.plans.filter(plan => !plan.projectId).map(planSummary),
    audit: (data.projectAudits || []).map(row => ({ ...row, at: Date.parse(row.createdAt), detail: row.objectId })) }
}

export function projectDetailsInput(project, details) {
  return { name: project.name, description: project.description, retainContent: project.retainContent === true,
    amount: project.spendBudget?.amountMicros == null ? '' : String(project.spendBudget.amountMicros / MILLION),
    warnAt: project.spendBudget?.warnAt ?? 80, stop: project.spendBudget?.stop === true, ...details }
}

export function recentBusinessKeys(keys, projectId) {
  if (!projectId) return []
  return keys.filter(key => key.projectId === projectId && !key.deletedAt &&
    key.kind !== 'experience' && !key.subscriptionId && key.billingType !== 'Token Plan')
    .sort((a,b) => b.at - a.at).slice(0,3)
}

export function projectKeyInput(row) {
  return { id: row.id, name: row.name, desc: row.description, enabled: row.active,
    models: row.modelIds ?? [], ips: row.ipAllowlist || [], quotaType: row.quotaType, quotaLimit: row.quotaLimit,
    budgetMicros: row.budgetYuan == null ? null : Math.round(row.budgetYuan * MILLION), planBudgetTokens: row.planBudgetTokens,
    qpmLimit: row.rpm, tpmLimit: row.tpm, expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
    secretPreview: row.masked, credentialVersion: row.credentialVersion, credentialDigest: row.credentialDigest }
}

export function modelTrend(records, buckets, metric, nameFor) {
  const starts = new Map(buckets.map((bucket, index) => [bucket.start, index]))
  const day = 86_400_000
  const offset = 8 * 3_600_000
  const groups = new Map()
  for (const row of records) {
    if (row.status !== 'success' || !row.modelId) continue
    const index = starts.get(Math.floor((row.at + offset) / day) * day - offset)
    if (index === undefined) continue
    const amount = metric === 'cost' ? row.cost : Number.isFinite(row.input) || Number.isFinite(row.output)
      ? (row.input || 0) + (row.output || 0) : null
    if (!Number.isFinite(amount)) continue
    if (!groups.has(row.modelId)) groups.set(row.modelId, Array(buckets.length).fill(null))
    const group = groups.get(row.modelId)
    group[index] = (group[index] || 0) + amount
  }
  return Array.from(groups, ([id, data]) => ({ name: nameFor(id), data }))
}

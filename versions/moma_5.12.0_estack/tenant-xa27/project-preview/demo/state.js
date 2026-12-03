import { dayMs } from './format.js'
import { projects, projectWithDefaults } from './projects.js'
import { migrateKey } from './keys.js'
import { previousDemoRecords, pruneContent, sampleUsageFields } from './records.js'

const storageKey = 'moma-xa-project-prototype-2.5'
const quotaSampleVersion = 1
const previousPlanIds = new Set(['default-tp-1', 'default-tp-2', 'support-tp-1'])
const previousEmptyProjects = new Set(['smart-service-pilot', 'internal-tools'])

function seedState() {
  const now = Date.now()
  const models = ['glm-5.2', 'kimi-k3']
  const users = ['account-admin', 'project-admin', 'developer']
  const records = []
  let seq = 0
  for (let ago = 6; ago >= 0; ago--) {
    const perDay = 4 + (ago % 3)
    for (let slot = 0; slot < perDay; slot++) {
      seq += 1
      const modelId = seq % 3 === 0 ? models[1] : models[0]
      const projectId = seq % 4 === 0 ? 'support' : 'default'
      const credit = modelId === 'glm-5.2'
      const input = 120 + (seq * 37) % 380
      const output = 90 + (seq * 53) % 320
      const cachedInputTokens = Math.floor(input * (0.25 + (seq % 4) * 0.05))
      records.push({
        id: 'demo-record-' + seq,
        projectId, modelId, source: '在线体验',
        keyId: credit ? 'key-demo-prod' : '',
        keyName: credit ? '生产环境 API Key' : '系统托管 API Key',
        userId: users[seq % users.length],
        at: now - ago * dayMs + slot * 3600 * 1000,
        input, output, cachedInputTokens,
        cost: credit ? Number(((input * 8 + output * 18) / 1e6).toFixed(6)) : 0,
        billingChannel: credit ? 'credit' : 'subscription',
        status: seq % 11 === 0 ? 'rejected' : 'success',
        error: '', duration: 700 + (seq * 91) % 1500
      })
    }
  }
  const enabled = { default: ['glm-5.2', 'kimi-k3'], support: ['glm-5.2'] }
  return {
    projects: projects.map(projectWithDefaults), quotaSampleVersion, actorId: 'account-admin', audit: [],
    lastProject: 'default',
    enabled,
    assigned: Object.fromEntries(Object.entries(enabled).map(([id, modelIds]) => [id, [...modelIds]])),
    keys: [
      {
        id: 'key-demo-prod', name: '生产环境 API Key', description: '默认项目生产环境 API 接入',
        projectId: 'default', createdBy: 'account-admin', secret: 'demo-xa-••••a1b2c3',
        masked: 'demo-xa-••••a1b2c3', digest: '', at: now - 5 * dayMs, active: true,
        status: 'active', disabledAt: null, expiresAt: now + 180 * dayMs,
        rpm: 600, tpm: 200000, budgetYuan: 500, deletedAt: null
      },
      {
        id: 'key-demo-staging', name: '联调测试 API Key', description: '默认项目联调与回归测试',
        projectId: 'default', createdBy: 'developer', secret: 'demo-xa-••••d4e5f6',
        masked: 'demo-xa-••••d4e5f6', digest: '', at: now - 12 * dayMs, active: false,
        status: 'disabled', disabledAt: now - 2 * dayMs, expiresAt: null,
        rpm: null, tpm: null, budgetYuan: null, deletedAt: null
      },
      {
        id: 'key-demo-support-prod', name: '客服生产 API Key', description: '客服生产环境 API 接入',
        projectId: 'support', createdBy: 'project-admin', secret: 'demo-xa-••••1a2b3c',
        masked: 'demo-xa-••••1a2b3c', digest: '', at: now - 8 * dayMs, active: true,
        status: 'active', disabledAt: null, expiresAt: now + 90 * dayMs,
        rpm: 300, tpm: 120000, budgetYuan: 300, deletedAt: null
      },
      {
        id: 'key-demo-support-test', name: '客服联调 API Key', description: '客服联调与验收测试',
        projectId: 'support', createdBy: 'developer', secret: 'demo-xa-••••7d8e9f',
        masked: 'demo-xa-••••7d8e9f', digest: '', at: now - 15 * dayMs, active: false,
        status: 'disabled', disabledAt: now - 6 * dayMs, expiresAt: now + 30 * dayMs,
        rpm: null, tpm: null, budgetYuan: 50, deletedAt: null
      }
    ],
    records: [...records, ...previousDemoRecords(records[0])]
  }
}

function loadProjects(prior, defaults) {
  if (!prior.projects) return defaults
  if (prior.quotaSampleVersion === quotaSampleVersion) return prior.projects.map(projectWithDefaults)

  // 已保存的会话只补入新增套餐，保留用户原有的分配和项目修改。
  const samplePlans = new Map(defaults.map(project => [project.id, project.tokenPlans]))
  const usedProjects = new Set([
    ...(prior.audit || []), ...(prior.keys || []), ...(prior.records || [])
  ].map(entry => entry.projectId))
  usedProjects.add(prior.lastProject)
  return prior.projects
    .filter(project => !previousEmptyProjects.has(project.id) || usedProjects.has(project.id) ||
      project.deletedAt || project.tokenPlans?.length || prior.enabled?.[project.id]?.length || prior.assigned?.[project.id]?.length)
    .map(project => {
      if (!project.tokenPlans || project.deletedAt) return projectWithDefaults(project)
      const assigned = new Set(project.tokenPlans.map(plan => plan.id))
      const extras = (samplePlans.get(project.id) || [])
        .filter(plan => !previousPlanIds.has(plan.id) && !assigned.has(plan.id))
      return projectWithDefaults({ ...project, tokenPlans: [...project.tokenPlans, ...extras] })
    })
}

export function load() {
  try {
    const defaults = seedState()
    const prior = JSON.parse(sessionStorage.getItem(storageKey))
    if (!prior) return defaults
    const state = {
      ...defaults,
      ...prior,
      quotaSampleVersion,
      projects: loadProjects(prior, defaults.projects),
      keys: (prior.keys || []).map(migrateKey)
    }
    const anchor = state.records.find(record => record.id === 'demo-history-1')
    if (anchor && !state.records.some(record => record.id === 'demo-previous-1')) {
      state.records.push(...previousDemoRecords(anchor))
    }
    for (const record of state.records) {
      const sample = /^demo-(?:history|previous)-(\d+)$/.exec(record.id)
      if (sample && !record.userId) Object.assign(record, sampleUsageFields(Number(sample[1]) - 1, record.input))
    }
    // 迁移：旧数据只有 enabled，没有租户侧 assigned；以 enabled 深拷贝兜底，并保证 assigned 覆盖全部已启用模型。
    const priorAssigned = prior.assigned && typeof prior.assigned === 'object' ? prior.assigned : null
    if (!state.enabled || typeof state.enabled !== 'object') state.enabled = { ...defaults.enabled }
    state.assigned = {}
    const projectIds = new Set([
      ...state.projects.map(project => project.id),
      ...Object.keys(state.enabled),
      ...Object.keys(priorAssigned || {})
    ])
    for (const projectId of projectIds) {
      const enabledIds = Array.isArray(state.enabled[projectId]) ? state.enabled[projectId] : []
      const assignedIds = Array.isArray(priorAssigned?.[projectId]) ? priorAssigned[projectId] : []
      state.enabled[projectId] = [...new Set(enabledIds)]
      state.assigned[projectId] = [...new Set([...assignedIds, ...enabledIds])]
    }
    pruneContent(state.records)
    return state
  } catch {
    return seedState()
  }
}

export function save(state) {
  pruneContent(state.records)
  sessionStorage.setItem(storageKey, JSON.stringify(state))
}

export const DEFAULT_BUDGET_THRESHOLD = 80

export const accountUsers = [
  { id: 'account-admin', name: '租户管理员（演示）' },
  { id: 'project-admin', name: '项目管理员（演示）' },
  { id: 'developer', name: '张晨（演示）' },
  { id: 'viewer', name: '林晓（演示）' }
]

const sampleMembers = [
  { id: 'developer', role: 'member' },
  { id: 'viewer', role: 'member' }
]

const projectPlanSamples = {
  default: [
    { id: 'default-tp-1', name: '通用模型包', total: 1000000, remain: 680000, expiryTime: '2027-01-18' },
    { id: 'default-tp-2', name: '联调模型包', total: 500000, remain: 410000, expiryTime: '2027-02-12' },
    { id: 'default-tp-3', name: '长文本推理包', total: 1500000, remain: 1320000, expiryTime: '2027-03-21' },
    { id: 'default-tp-4', name: '批处理扩展包', total: 2000000, remain: 260000, expiryTime: '2027-04-15' }
  ],
  support: [
    { id: 'support-tp-1', name: '客服模型包', total: 1500000, remain: 1200000, expiryTime: '2027-03-09' },
    { id: 'support-tp-2', name: '会话摘要包', total: 500000, remain: 41000, expiryTime: '2027-01-30' },
    { id: 'support-tp-3', name: '知识问答包', total: 2500000, remain: 1490000, expiryTime: '2027-04-22' },
    { id: 'support-tp-4', name: '高峰备用包', total: 1000000, remain: 1000000, expiryTime: '2027-06-30' }
  ],
  'data-labeling': [
    { id: 'data-labeling-tp-1', name: '文本标注包', total: 2000000, remain: 930000, expiryTime: '2027-02-18' },
    { id: 'data-labeling-tp-2', name: '语料清洗包', total: 1500000, remain: 670000, expiryTime: '2027-03-12' },
    { id: 'data-labeling-tp-3', name: '标签质检包', total: 900000, remain: 189000, expiryTime: '2027-04-08' },
    { id: 'data-labeling-tp-4', name: '批量审核包', total: 1000000, remain: 0, expiryTime: '2027-05-19' }
  ],
  'algorithm-validation': [
    { id: 'algorithm-validation-tp-1', name: '模型评测包', total: 4000000, remain: 2880000, expiryTime: '2027-01-27' },
    { id: 'algorithm-validation-tp-2', name: '推理压测包', total: 3000000, remain: 340000, expiryTime: '2027-03-14' },
    { id: 'algorithm-validation-tp-3', name: '效果回归包', total: 1200000, remain: 994000, expiryTime: '2027-05-06' },
    { id: 'algorithm-validation-tp-4', name: '多轮验证包', total: 800000, remain: 304000, expiryTime: '2027-06-25' }
  ],
  'knowledge-base': [
    { id: 'knowledge-base-tp-1', name: '文档向量化包', total: 5000000, remain: 3510000, expiryTime: '2027-02-05' },
    { id: 'knowledge-base-tp-2', name: '检索问答包', total: 3000000, remain: 2460000, expiryTime: '2027-03-25' },
    { id: 'knowledge-base-tp-3', name: '索引更新包', total: 1500000, remain: 632000, expiryTime: '2027-05-16' },
    { id: 'knowledge-base-tp-4', name: '知识库联调包', total: 750000, remain: 128000, expiryTime: '2027-06-12' }
  ]
}

export const projects = [
  { id: 'default', name: '默认项目空间', description: '用于通用模型体验与联调。', isDefault: true,
    ownerId: 'account-admin', members: [{ id: 'project-admin', role: 'admin' }, ...sampleMembers], createdAt: Date.parse('2026-11-01T09:00:00+08:00') },
  { id: 'support', name: '客服生产', description: '用于客服问答和生产 API 接入。', isDefault: false,
    ownerId: 'project-admin', members: sampleMembers, createdAt: Date.parse('2026-11-01T14:00:00+08:00') },
  { id: 'data-labeling', name: '数据标注空间', description: '承载训练语料的标注任务与质检流转。', isDefault: false,
    ownerId: 'account-admin', members: [], createdAt: Date.parse('2026-11-05T10:00:00+08:00') },
  { id: 'algorithm-validation', name: '算法验证空间', description: '用于新模型上线前的算法对比与效果验证。', isDefault: false,
    ownerId: 'account-admin', members: [], createdAt: Date.parse('2026-11-09T15:30:00+08:00') },
  { id: 'knowledge-base', name: '知识库检索', description: '支撑内部文档向量化与检索问答测试。', isDefault: false,
    ownerId: 'account-admin', members: [], createdAt: Date.parse('2026-11-14T09:20:00+08:00') }
].map(projectWithDefaults)

export function projectWithDefaults(project) {
  const budget = project.budget || {}
  const amount = budget.amount ?? 0
  const enabled = budget.enabled ?? amount > 0
  return {
    ...project,
    name: project.isDefault && project.name === '默认项目' ? '默认项目空间' : project.name,
    ownerId: project.ownerId || 'account-admin',
    deletedAt: project.deletedAt ?? null,
    members: (project.members || []).map(member => ({ ...member, role: member.role === 'admin' ? 'admin' : 'member' })),
    budget: {
      enabled, amount: enabled ? amount : 0,
      hardStop: enabled && budget.hardStop === true,
      stopAt: budget.stopAt ?? budget.warnAt ?? DEFAULT_BUDGET_THRESHOLD
    },
    tokenPlans: project.tokenPlans ?? projectPlanSamples[project.id] ?? [],
    limits: Object.fromEntries(Object.entries(project.limits || {}).map(([id, limit]) => [id, { ...limit }])),
    captureContent: project.captureContent === true
  }
}

export function projectRole(state, project) {
  return state.identity && project?.role ? project.role : ''
}

export function canManage(state, project) {
  return Boolean(state.identity && project?.canEdit === true)
}

export function accessibleProjects(state) {
  return state.projects.filter(project => projectRole(state, project))
}

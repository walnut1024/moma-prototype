import { projectServiceEnabled } from '../../src/project-access.mjs'
import { beijingDayStart } from '../project-preview/demo/format.js'

export function requireWritableWorkspace(workspace) {
  if (workspace?.sample === true) throw Error('此记录仅供查看')
}

export const isReadOnlyHistory = id => typeof id === 'string' && id.startsWith('sample-session-')

function conversations(workspace, projects) {
  const services = new Map(workspace.projectServices.filter(service =>
    service.callable && ['text', 'multimodal'].includes(service.type)).map(service => [service.id, service]))
  const byId = new Map(projects.map(project => [project.id, project]))
  return workspace.requests.flatMap(row => {
    if (row.source !== '在线体验' || row.httpStatus !== 200 || row.actorUserId !== workspace.identity.userId ||
        row.tenantId !== workspace.identity.tenantId || !row.requestId || !row.requestBody || !row.responseBody) return []
    const project = byId.get(row.projectId)
    const service = services.get(row.serviceId)
    if (!project || !service || !projectServiceEnabled(project, service)) return []
    return [{
      id: 'sample-session-' + row.requestId, readOnly: true, projectId: project.id, modelName: service.name, title: row.requestBody,
      messages: [{ id: row.requestId, requestId: row.requestId, createdAt: row.createdAt, callId: service.callId,
        question: row.requestBody, answer: row.responseBody, images: [] }]
    }]
  })
}

export function withApprovalRecords(data, workspace, sampleProjects = false) {
  const identity = workspace?.identity
  if (workspace?.sample !== true || !identity?.userId || !identity.tenantId || !identity.spaceId || identity.spaceId === 'personal' ||
      data.actor?.id !== identity.userId || !Array.isArray(data.records) || data.records.length ||
      !(data.canManage || data.canViewAll || data.available?.length)) return data
  const actor = data.actor
  const projects = workspace.projects.filter(project => project.status === '正常' &&
    (!project.tenantId || project.tenantId === identity.tenantId) &&
    ((sampleProjects && data.canManage) || data.projects?.some(row => row.id === project.id)))
  const project = projects.find(row => row.canManage) || projects[0]
  if (!project) return data
  const member = workspace.projectMembers[project.id]?.find(row =>
    row.userId && row.userId !== actor.id && row.role && !['停用', '已停用', '待加入'].includes(row.status))
  if (!member) return data
  const colleague = { id: member.userId, name: member.name }
  const records = []
  const hour = 3600000
  const midnight = beijingDayStart(workspace.asOf ?? Date.now())
  function request(id, rule, applicant, reason, before, after, status, execution, ago) {
    const mine = applicant === actor
    const reviewer = mine ? colleague : actor
    const submitted = midnight - ago * hour
    const history = [{ action: 'submit', actorName: applicant.name, at: submitted }]
    if (status === 'approved') history.push({ action: 'approve', actorName: reviewer.name, at: submitted + hour })
    if (execution === 'applied') history.push({ action: 'applied', actorName: applicant.name, at: submitted + 2 * hour })
    records.push({
      id: 'sample-approval-' + id, readOnly: true, number: 'SP-' + id, title: rule.title, ruleTitle: rule.title, ruleId: rule.id,
      scope: 'tenant', tenantId: identity.tenantId, tenantName: identity.tenantName, projectId: project.id,
      target: project.name, reason, before, after, approvalStatus: status, executionStatus: execution, stage: 'tenant',
      mine, applicantId: applicant.id, applicantName: applicant.name, createdAt: submitted, updatedAt: history.at(-1).at,
      nodes: [{ ruleId: rule.id, title: rule.title, side: 'tenant', status, approverNames: [reviewer.name] }], history,
      handled: !mine && status === 'approved', sampleReview: !mine && status === 'pending' ? 'pending'
        : mine && execution === 'ready' ? 'execute' : null
    })
  }
  const budget = { id: 'project-budget', title: '项目预算上调' }
  const models = { id: 'project-models', title: '项目模型开通' }
  request('1004', budget, colleague, '新增夜间文档处理任务，申请提高每日批处理限额。',
    { dailyBatchLimit: 1000000 }, { dailyBatchLimit: 2000000 }, 'pending', 'none', 8)
  request('1003', budget, actor, '知识库扩容后，需增加月度 Token 额度。',
    { limit: 5000000 }, { limit: 8000000 }, 'approved', 'ready', 13)
  const service = workspace.projectServices.find(item => item.callable && projectServiceEnabled(project, item))
  if (service) request('1002', models, colleague, '在项目中开通模型服务，用于文档摘要。',
    { models: [] }, { models: [service.name] }, 'approved', 'applied', 33)
  return { ...data, records }
}

export function sampleEvents(path, workspace) {
  if (workspace?.sample !== true || !workspace.identity?.userId || !workspace.identity.tenantId) return
  if (path === 'announcements') return {
    accountId: workspace.identity.userId,
    announcements: [
      { id: 'sample-usage', title: '用量统计支持按模型查看', body: '在「用量统计」中选择模型和时间范围，可查看每日调用量和 Token 用量。' },
      { id: 'sample-history', title: '查看历史对话', body: '进入在线体验后，可在历史对话中按标题或模型名称查找之前的问答。' }
    ]
  }
  const projects = workspace.projects.filter(row => row.status === '正常' &&
    (!row.tenantId || row.tenantId === workspace.identity.tenantId))
  if (path === 'conversations') return { conversations: conversations(workspace, projects) }
}

import { PROJECT_ADMIN, PROJECT_MEMBER } from '../../src/project-access.mjs'
import { buildSampleOffers } from './sample-offers.mjs'
import { buildSampleActivity } from './sample-activity.mjs'
import { beijingDayStart, dayMs } from '../project-preview/demo/format.js'

const teams = ['客户体验部', '法务合规部', '研发中心']
const examples = [
  { id:'prj-support', name:'电商售后助手', description:'售后咨询、退换货指引和工单摘要', label:'在线客服', limit:12, rpm:240, isDefault:true },
  { id:'prj-contracts', name:'合同审阅', description:'核对履约条款和付款节点，生成版本差异摘要', label:'合同解析', limit:8, rpm:120 },
  { id:'prj-knowledge', name:'产品知识库', description:'检索产品文档，生成带来源的操作指引', label:'文档检索', limit:6, rpm:90 },
]
const coworkers = [['陆嘉宁', 0], ['唐明远', 1], ['沈知行', 2], ['梁小雨', 0], ['周桐', 1], ['陈露', 2]]

// Reuse the signed-in identity and visible project boundaries, never actual keys, orders or usage.
export function buildSampleTenant(actual, now = Date.now()) {
  const identity = { ...actual.identity }
  const { tenantId, userId } = identity
  const personal = identity.spaceId === 'personal'
  const internal = Boolean(actual.internal)
  const canManage = !personal && actual.canManage === true
  const mapped = actual.projects.length > 0
  const stamp = (ago,offset = 0) => new Date(beijingDayStart(now) - ago * dayMs +
    (540 + Math.abs(ago * 37 + offset * 71) % 495) * 60_000).toISOString()
  const profile = { id:userId, name:actual.profile?.name || identity.name, account:actual.profile?.account, type:personal ? '个人' : '企业',
    realNameCertification:{ status:actual.profile?.realNameCertification?.status } }
  const name = identity.tenantName || profile.name
  const departments = [{ sample:true, id:tenantId, name, parentId:null }, ...teams.map((name,index) => ({
    sample:true, id:'dept-' + index, name, parentId:tenantId,
  }))]
  const actor = actual.organization?.members?.find(row => row.userId === userId)
  const people = [[identity.name || profile.name, 2], ...(personal ? [] : coworkers)]
  const members = people.map(([name,team],index) => ({
    sample:true, id:index === 0 ? actor?.id || userId : 'member-' + index,
    userId:index === 0 ? userId : 'usr-' + index, self:index === 0, name, tenantId,
    status:'已加入', role:index === 0 ? actor?.role || (canManage ? '企业管理员' : '普通成员') : '普通成员',
    departmentId:departments[team+1].id, departmentName:teams[team],
  }))
  const user = members[0]
  const workspace = {
    sample:true, asOf:now, identity, profile, internal, revision:1,
    canManage, canManageOrganization:!personal && actual.canManageOrganization === true, canCreateProject:false,
    organization:{ name, departments, members }, projects:[], projectMembers:{}, keys:[], projectAudits:[],
  }
  const specs = mapped ? actual.projects.filter(row => row.status !== '已删除' && (!row.tenantId || row.tenantId === tenantId))
    : personal ? examples.slice(0,1) : examples
  if (!mapped) identity.defaultProjectId = specs[0].id
  for (const [index,source] of specs.entries()) {
    const { id, name, description, status = '正常' } = source
    const group = index % examples.length
    const { limit,rpm } = examples[group]
    const manager = source.canManage ?? (source.role ? source.role === PROJECT_ADMIN : canManage || personal)
    const role = source.role || (manager ? PROJECT_ADMIN : PROJECT_MEMBER)
    const owner = personal || (manager && index === 0) ? user : members[group+1]
    workspace.projects.push({
      sample:true, id, name, description, status, tenantId, ownerId:owner.userId,
      isDefault:source.isDefault ?? id === identity.defaultProjectId,
      organizationId:departments[group+1].id, createdAt:stamp(146 - group*27),
      canManage:manager, canEdit:false, role, retainContent:manager && source.retainContent !== false,
      ...(manager && { tokenBudget:{ limit:limit * 1_000_000, period:'month', rpm, tpm:rpm*1500,
        dailyBatchLimit:1_000_000 } }),
    })
    workspace.projectMembers[id] = members.filter(member =>
      member.self || member.departmentId === departments[group+1].id || member === members[3]
    ).map(member => ({ ...member, role:member.self ? role : member === owner ? PROJECT_ADMIN : PROJECT_MEMBER }))
  }
  const { catalogue, ...offers } = buildSampleOffers(workspace, now)
  Object.assign(workspace,offers)
  const callable = workspace.projectServices.filter(service => service.callable)
  for (const [index,project] of workspace.projects.entries()) {
    if (project.status !== '正常') continue
    const { label:title,rpm } = examples[index % examples.length]
    const label = mapped ? project.name : title
    const plan = workspace.plans.find(item => item.projectId === project.id)
    project.modelPermissions = callable.map(({id},i) => ({
      modelId:id, ...(project.canManage && {rpm:rpm + i*10, tpm:rpm*1500})
    }))
    for (const [slot,suffix] of ['生产环境','离线任务','旧版接入','套餐专用'].entries()) {
      const usePlan = slot === 3
      if (usePlan && !plan) continue
      const token = (0xa412 + index*0x1561 + slot*0xb3).toString(16)
      workspace.keys.push({
        sample:true, id:'key-' + project.id + '-' + slot, name:label + '（' + suffix + '）', description:project.description,
        ownerId:user.userId, projectId:project.id, tenantId, secretPreview:'sk-••••••••' + token,
        createdAt:stamp([83,68,87,19][slot],index), expiresAt:usePlan ? plan.expiresAt : stamp(-[93,46,12][slot],index),
        status:slot === 2 ? '已停用' : '有效', billingType:usePlan ? 'Token Plan' : '按量付费',
        qpmLimit:rpm/(slot+1), tpmLimit:rpm*1200/(slot+1),
        ...(usePlan ? { subscriptionId:plan.id, planBudgetTokens:plan.entitlement, modelIds:plan.modelIds }
          : { modelIds:slot === 1 ? callable.slice(1,3).map(row => row.id) : null }),
      })
    }
  }
  workspace.logKeys = workspace.keys.map(({id,name,projectId,billingType,secretPreview}) =>
    ({ sample:true,id,name,projectId,billingType,secretPreview,kind:'business' }))
  Object.assign(workspace,buildSampleActivity(workspace, now))
  workspace.logKeys.forEach((key,index) => {
    if (key.kind !== 'experience') return
    key.createdAt = stamp(63,index)
    key.ownerId = identity.userId
    key.secretPreview = 'sk-••••••••' + (0x23b4+index*0x13a).toString(16)
  })
  if (!internal) workspace.accountBalance = personal ? 263.58 : 8642.37
  catalogue.tenant.name = name
  catalogue.spaces = [{ sample:true, id:tenantId, name, role:user.role, type:profile.type }]
  catalogue.callExampleCardIds = catalogue.cards.map(row => row.card_id)
  return { workspace, catalogue }
}

import { projectServiceEnabled } from '../../src/project-access.mjs'
import { projectBudgetStart } from '../../src/project-token-budget.mjs'
import { beijingDayStart, beijingOffsetMs, dayMs } from '../project-preview/demo/format.js'

const hour = 3_600_000
const planBilling = 'Token Plan'
const hourlyLoad = [1,0,0,0,0,0,0,1,2,4,5,4,1,2,4,5,4,3,1,2,2,1,1,0]
const conversations = [
  [
    ['订单还在备货，怎么修改收货地址？', '请在订单详情中选择「修改地址」，确认修改后再提交。如果已经发货，请联系商家核实能否拦截。'],
    ['两件商品分开发货，在哪里查看第二个包裹？', '打开订单详情里的物流信息，切换到「包裹 2」即可查看配送进度。'],
    ['退货寄出后，怎么查看退款进度？', '在售后记录中打开退货申请，查看商家签收时间和原支付渠道的退款状态。'],
  ],
  [
    ['请提取本次交付的验收条件。', '供应方需提交交付清单和测试报告，双方在五个工作日内完成书面验收。'],
    ['请对比两版合同的付款节点。', '新版将第二笔款项的支付节点由交付当日改为验收通过后十个工作日内。'],
    ['把合同里的待确认事项整理为清单。', '待确认事项包括附件版本、验收负责人和续约通知期限。'],
  ],
  [
    ['如何在知识库里找到最新的操作手册？', '用产品名称和版本号搜索，在文档类型中选择操作手册，再按更新时间排序。'],
    ['请整理会议纪要中的行动项。', '产品组周三前更新需求清单，研发组周五前提交接口说明，下周一集中评审。'],
    ['如何避免搜索到已经失效的文档？', '将搜索范围设为已发布，并在生效日期筛选中选择当前有效。'],
  ],
]

function usageCharge(service, usage) {
  const rate = unit => service.salePrices?.find(price => price.currency === 'CNY' && price.unit === unit)?.amount
  const input = rate('million_input_tokens'), output = rate('million_output_tokens')
  if (![input, output].every(Number.isSafeInteger)) return null
  return { currency: 'CNY', micros: Math.round((usage.input * input + usage.output * output) / 1_000_000) }
}

function monthlyBills(records, projects) {
  const totals = new Map()
  for (const { billPeriod, charge, projectId } of records) {
    if (!billPeriod) continue
    if (!totals.has(billPeriod)) totals.set(billPeriod, new Map())
    const byProject = totals.get(billPeriod)
    byProject.set(projectId, (byProject.get(projectId) || 0) + charge.micros)
  }
  return [...totals].map(([period, sums]) => {
    const amountMicros = [...sums.values()].reduce((a,b) => a + b, 0)
    const projectBreakdown = projects.filter(row => sums.has(row.id)).map(row => ({
      projectId: row.id, projectName: row.name, amountMicros: sums.get(row.id),
    }))
    return { sample: true, id: 'bill-' + period, billNo: 'BILL-' + period.replace('-', ''), period, status: '待出账',
      amount: Math.round(amountMicros / 10000) / 100, amountMicros, projectBreakdown, unassignedMicros: 0 }
  })
}

// Generate the same calls on every read, including across a Beijing day boundary.
export function buildSampleActivity(workspace, now) {
  const { identity, projects, projectServices, models, keys, internal, canManage } = workspace
  const requests = [], records = [], projectBudgets = {}
  const logKeys = [...workspace.logKeys]
  const plans = workspace.plans.map(plan => ({ ...plan, used: 0 }))
  const keyUsage = new Map()
  const today = beijingDayStart(now)
  projects.forEach((project, index) => {
    if (project.status !== '正常') return
    const projectId = project.id
    const services = projectServices.filter(row => row.callable && ['text','multimodal'].includes(row.type) && projectServiceEnabled(project, row))
    if (!services.length) return
    const projectKeys = keys.filter(row => row.projectId === projectId && row.status === '有效')
    const experience = { sample: true, id: 'experience:' + projectId, name: '在线体验', projectId, billingType: '按量付费', kind: 'experience' }
    const topic = project.name.includes('合同') ? 1 : /客服|售后/.test(project.name) ? 0 : 2
    const budget = { spent: 0, unpriced: 0, tokens: 0 }
    const since = projectBudgetStart(project.tokenBudget?.period, now)
    let hasExperience = false
    for (let day = today - 59 * dayMs; day <= today; day += dayMs) {
      const local = new Date(day + beijingOffsetMs)
      const weekend = [0,6].includes(local.getUTCDay())
      let seed = Math.floor(day / dayMs) * 7919 + 199 * index
      const random = limit => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return Math.floor(seed / 4294967296 * limit)
      }
      const scale = (weekend ? 0.52 : 1) * (80 + random(45)) / (100 + 37 * index)
      for (const [h, weight] of hourlyLoad.entries()) {
        const count = Math.round(weight * scale + random(100) / 100)
        for (let i = 0; i < count; i++) {
          const at = day + h * hour + Math.floor((i + random(100) / 100) * hour / count)
          if (at > now || at < Date.parse(project.createdAt)) continue
          const available = projectKeys.filter(key => !(at < Date.parse(key.createdAt) || at >= Date.parse(key.expiresAt)))
          const key = !available.length || random(6) === 0 ? experience : available[random(available.length)]
          const plan = key.billingType === planBilling && plans.find(row => row.id === key.subscriptionId)
          if (key.billingType === planBilling && (!plan || plan.projectId && plan.projectId !== projectId ||
            at < Date.parse(plan.createdAt) || at >= Date.parse(plan.expiresAt))) continue
          const allowed = services.filter(row => (!key.modelIds?.length || key.modelIds.includes(row.id)) && (!plan || plan.modelIds.includes(row.id)))
          if (!allowed.length) continue
          const service = allowed[random(allowed.length)]
          const status = random(100)
          const httpStatus = status < 2 ? 429 : status === 2 ? 503 : 200
          const success = httpStatus === 200
          const input = 120 + random(2200 + topic * 1200), output = 36 + random(610)
          const cached = random(4) ? Math.floor(random(input) / 64) * 64 : 0
          const usage = success ? { input, output, cached, cacheRead: cached, cacheWrite: input - cached } : {}
          const charge = success && !internal && !plan ? usageCharge(service, usage) : null
          const createdAt = new Date(at).toISOString()
          const requestId = 'req-' + at.toString(36) + '-' + index + '-' + i
          const owner = workspace.projectMembers[projectId]?.find(member => member.id === key.ownerId)
          const userId = key === experience ? identity.userId : owner?.userId || key.ownerId
          const common = { sample: true, id: requestId, requestId, tenantId: identity.tenantId, projectId, keyId: key.id, userId,
            modelId: service.id, publicModelId: service.callId, modelType: service.type, createdAt, httpStatus, billingType: key.billingType }
          const reportRow = { ...common, usage, usageConfirmed: success, charge }
          if (success && plan) {
            const tokens = input + output
            const used = (keyUsage.get(key.id) || 0) + tokens
            if (used > (key.planBudgetTokens ?? Infinity) || plan.used + tokens > plan.entitlement) continue
            keyUsage.set(key.id, used)
            plan.used += tokens
            reportRow.planTokens = tokens
          }
          if (charge && (canManage || identity.spaceId === 'personal')) reportRow.billPeriod = local.toISOString().slice(0,7)
          if (charge) budget.spent += charge.micros
          else if (success && !plan) budget.unpriced++
          if (success && at >= since) budget.tokens += input + output
          const online = key === experience
          if (online) hasExperience = true
          const request = { ...common, serviceId: service.id, actorUserId: userId,
            source: online ? '在线体验' : 'API 调用', purpose: 'customer', stream: online || random(2) === 0,
            ...(plan && { subscriptionId: plan.id }),
            usage: success ? { prompt_tokens: input, completion_tokens: output, total_tokens: input + output, cached_input_tokens: cached } : {},
          }
          if (success) {
            request.ttftMs = 105 + random(520)
            request.durationMs = request.ttftMs + output * (9 + random(16))
            if (project.retainContent && project.canManage && day >= today - 6 * dayMs && (online || at % 8 === 0)) {
              const [question, answer] = conversations[topic][at % conversations[topic].length]
              request.requestBody = question
              request.responseBody = answer
            }
          } else {
            request.durationMs = httpStatus === 429 ? 12 : 1650
            request.error = httpStatus === 429 ? '请求过于频繁，请稍后重试' : '服务暂时不可用，请稍后重试'
          }
          requests.push(request)
          records.push(reportRow)
        }
      }
    }
    if (hasExperience && !logKeys.some(row => row.id === experience.id)) logKeys.push(experience)
    if (project.canManage) projectBudgets[projectId] = budget
  })
  const newest = (a,b) => b.createdAt.localeCompare(a.createdAt)
  requests.sort(newest)
  records.sort(newest)
  const shown = new Set()
  for (const row of requests) {
    if (!row.requestBody) continue
    const key = [row.projectId, row.source, row.requestBody].join('/')
    if (shown.has(key)) {
      delete row.requestBody
      delete row.responseBody
    }
    shown.add(key)
  }
  const report = { sample: true, asOf: new Date(now).toISOString(), models, records, bills: monthlyBills(records, projects),
    keys: logKeys.map(({id,name,projectId,billingType}) => ({sample:true,id,name,projectId,billingType})) }
  return { requests, report, logKeys, plans, projectBudgets }
}

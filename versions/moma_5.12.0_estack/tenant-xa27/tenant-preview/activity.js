import { beijingDate, dashboardDays } from '@workspace/dashboardDates'
import { activityProjects, isEnterprise } from '@workspace/workspaceNavigation'
import { usageValue } from '../../src/admin-v2/usage-analysis.js'
import { tenantUsageMeter, usageDimensionRows } from '../../src/tenant-usage-report.mjs'
import { currentWorkspace, marketRequest, tenantSnapshot } from './live.js'
import { selectedProject } from './market.js'
import { sampleRankingRows } from './ranking-samples.mjs'

const minute = 60000
const hour = 60 * minute
const day = 24 * hour
const domainFor = type => ({text:'TEXT',multimodal:'TEXT',vision:'VISION',image:'VISION',video:'VISION',speech:'SPEECH',audio:'SPEECH',
  embedding:'VECTOR',rerank:'RERANK'}[type])
const statusFor = code => code >= 200 && code < 300 ? 'success' : code >= 500 ? 'serverError' : code >= 400 ? 'clientError' : undefined
const costs = rows => rows.reduce((amount, row) => row.cost == null ? amount : (amount ?? 0) + row.cost, null)
const date = value => /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(value + 'T00:00:00+08:00') :
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2})?$/.test(value)
    ? Date.parse(value.replace(' ', 'T') + '+08:00') : new Date(value).getTime()

function records(workspace) {
  if (!workspace) return []
  const modelById = new Map((workspace.sampleActivity ? workspace.report.models : workspace.models || []).map(row => [row.id, row]))
  const keyById = new Map((workspace.sampleActivity ? workspace.report.keys : workspace.logKeys || []).map(row => [row.id, row]))
  const projectIds = isEnterprise.value ? new Set(activityProjects.value.map(row=>row.id)) : null
  const report = new Map((workspace.report?.records || []).map(row => [row.requestId, row]))
  const serviceById = new Map((workspace.activityServices || workspace.services || []).map(row => [row.id, row]))
  return (workspace.requests || []).filter(row => !projectIds || projectIds.has(row.projectId)).map(row => {
    const model = modelById.get(row.modelId)
    const service = serviceById.get(row.serviceId)
    const usage = row.usage || {}
    const usageRow = report.get(row.requestId)
    const callStatus = statusFor(row.httpStatus)
    const domainType = domainFor(model?.type || usageRow?.modelType)
    const invokeType = row.keyId?.startsWith('experience:') || row.source === '在线体验' ? 1 : 2
    const charge = usageRow?.charge
    return {
      requestId: row.requestId, startTime: Date.parse(row.createdAt), projectId: row.projectId,
      model: model?.name || row.publicModelId, inferenceId: service?.callId || model?.modelId || row.publicModelId,
      domainType, subType: domainType, provider: service?.providerId, displayName: service?.providerName,
      invokeType, apiKey: row.keyId, apiKeyName: keyById.get(row.keyId)?.name,
      callCode: row.httpStatus, callStatus, promptTokens: usage.prompt_tokens ?? usage.input_tokens,
      completionTokens: usage.completion_tokens ?? usage.output_tokens,
      totalTokens: usage.total_tokens, cachedInputTokens: usage.cached_input_tokens ?? usage.cached_tokens ?? usage.prompt_tokens_details?.cached_tokens,
      imageCount: usage.images, videoSeconds: usage.video_seconds ?? (model?.type === 'video' ? usage.seconds : undefined),
      audioSeconds: usage.audio_seconds ?? (['speech','audio'].includes(model?.type) ? usage.seconds : undefined), characters: usage.characters,
      cost: charge?.currency === 'CNY' && Number.isFinite(charge.micros) ? charge.micros / 1e6 : null,
      firstTokenCostTime: row.ttftMs, totalCostTime: row.durationMs,
      ...(row.requestBody != null || row.responseBody != null ? { content: { input: row.requestBody, output: row.responseBody } } : {})
    }
  }).filter(row => Number.isFinite(row.startTime)).sort((a,b)=>b.startTime-a.startTime)
}

export function personalOverviewRecords() {
  return records(tenantSnapshot().workspace).map(row => ({
    id: row.requestId, at: row.startTime, modelId: row.inferenceId, model: row.model, keyId: row.apiKey, keyName: row.apiKeyName,
    source: row.invokeType === 1 ? '在线体验' : 'API 调用',
    status: row.callStatus === 'success' ? 'success' : row.callCode === 429 ? 'rejected' : 'failed',
    input: row.promptTokens, output: row.completionTokens, cachedInputTokens: row.cachedInputTokens, cost: row.cost
  }))
}

export function homeSmartRouteCount(project) {
  return (tenantSnapshot().workspace?.routes || []).filter(row=>!project || row.projectId===project.id).length
}

export function accountDailyCosts(_type, days) {
  const rows = records(tenantSnapshot().workspace)
  return new Map(dashboardDays(days).map(key => [key, costs(rows.filter(row=>beijingDate(row.startTime)===key))]))
}

function selectedRows(rows, params, range) {
  const today = Date.parse(beijingDate(Date.now()) + 'T00:00:00+08:00')
  const past = {today:0,yesterday:1,'7d':6,'30d':29}[params.timePreset]
  const [from,to] = range || (past == null
    ? [date(params.beginTime || params.beginDate || 0), date(params.endTime || params.endDate || Date.now()) + 1]
    : [today - past * day, params.timePreset === 'yesterday' ? today : today + day])
  const included = (selected, value) => !selected?.length || (Array.isArray(selected) ? selected.includes(value) : selected === value)
  return rows.filter(row => row.startTime >= from && row.startTime < to &&
    included(params.provider, row.provider) && included(params.domainTypes || params.domainType, row.domainType) &&
    (included(params.inferenceId || params.modelName, row.model) || included(params.inferenceId || params.modelName,row.inferenceId)) &&
    included(params.subType,row.subType) && included(params.apiKey,row.apiKey) && included(params.requestId,row.requestId) &&
    included(params.callStatus,row.callStatus) && (!params.ramIds?.length) &&
    (!Number(params.invokeType) || Number(params.invokeType) === row.invokeType))
}

function groups(rows, getKey) {
  const result = new Map()
  for (const row of rows) {
    const key = getKey(row)
    if (!result.has(key)) result.set(key, [])
    result.get(key).push(row)
  }
  return result
}

function totals(rows) {
  const successCalls = rows.filter(row=>row.callStatus==='success').length
  const failedCalls = rows.filter(row=>['clientError','serverError'].includes(row.callStatus)).length
  const metered = rows.filter(row=>Number.isFinite(row.totalTokens))
  const cacheRows = rows.filter(row=>Number.isFinite(row.cachedInputTokens) && Number.isFinite(row.promptTokens))
  const cacheTotal = cacheRows.reduce((sum,row) => sum+row.promptTokens,0)
  const values = Object.fromEntries(['totalTokens','promptTokens','completionTokens','imageCount','videoSeconds','audioSeconds','characters']
    .map(key => [key,rows.reduce((sum,row)=>Number.isFinite(row[key]) ? (sum ?? 0)+row[key] : sum,null)]))
  return { totalCalls: rows.length, successCalls, failedCalls, modelCount: new Set(rows.map(row=>row.model).filter(Boolean)).size,
    ...values, cost: costs(rows), avgTokensPerRequest: metered.length ? values.totalTokens/metered.length : null,
    failedRate: rows.length ? (100*failedCalls/rows.length).toFixed(2)+'%' : null,
    successRate: rows.length ? successCalls/rows.length : null,
    cacheHitRate: cacheTotal ? cacheRows.reduce((sum,row)=>sum+row.cachedInputTokens,0)/cacheTotal : null }
}

function trend(rows, unit) {
  const end = unit === 'MINUTE' ? 16 : unit === 'HOUR' ? 13 : 10
  return [...groups(rows,row=>new Date(row.startTime+8*hour).toISOString().slice(0,end).replace('T',' '))]
    .sort(([a],[b])=>a.localeCompare(b)).map(([stamp, calls])=>({ x: stamp, y: totals(calls) }))
}

async function planKeyUsage(kind, keyId, params) {
  const state = await currentWorkspace()
  const projectId = selectedProject(state)?.id
  const key = state.keys?.find(row => row.id === keyId && row.projectId === projectId && row.billingType === 'Token Plan')
  if (!projectId || !key?.subscriptionId || !state.plans?.some(row => row.id === key.subscriptionId)) {
    throw Error('当前账号无法查看该套餐 API Key 的用量')
  }
  const scope = { projectId, keyId, billing: 'Token Plan' }
  const requestIds = new Set((state.requests || []).filter(row => row.keyId === keyId &&
    row.projectId === projectId && row.subscriptionId === key.subscriptionId && row.billingType === scope.billing)
    .map(row => row.requestId || row.id))
  const models = new Map((state.sampleActivity ? state.report.models : state.models || []).map(row => [row.id, row]))
  const now = Date.now()
  const today = beijingDate(now)
  let from = date(params.startDate || today)
  let to = date(params.endDate || today) + day
  if (kind === 'daily-trend') {
    const range = Number(params.range)
    from = date(today) - (([1, 7, 30].includes(range) ? range : 1) - 1) * day
  } else if (kind === 'minute-trend') {
    from = params.startTime ? date(params.startTime) : Math.floor(now / hour) * hour
    to = params.endTime ? date(params.endTime) + minute : now + 1
  }
  const fields = ['totalTokens', 'inputTokens', 'outputTokens', 'adjustedTotalTokens']
  const rows = usageDimensionRows(state.report?.records || [], scope)
    .filter(row => requestIds.has(row.requestId || row.id) && date(row.createdAt) >= from && date(row.createdAt) < to)
    .map(row => {
      const model = models.get(row.modelId) || { type: row.modelType }
      const meter = tenantUsageMeter(model, row)
      const usage = usageValue(row, meter.fields)
      const hasTokenUsage = meter.unit === 'Token' && row.usageConfirmed !== false
      const domain = domainFor(model.type)
      return {
        modelId: row.modelId, modelName: model.name || row.publicModelId, modelType: ({ RERANK: 'SORT', SPEECH: 'VOICE' })[domain] || domain,
        at: date(row.createdAt), totalTokens: hasTokenUsage && usage.complete ? usage.total : null,
        inputTokens: hasTokenUsage ? usage.input ?? null : null, outputTokens: hasTokenUsage ? usage.output ?? null : null,
        adjustedTotalTokens: Number.isSafeInteger(row.planTokens) && row.planTokens >= 0 ? row.planTokens : null
      }
    })
  const sums = items => Object.fromEntries(fields.map(field => [field,
    items.reduce((sum,row) => Number.isFinite(row[field]) ? (sum ?? 0) + row[field] : sum, null)]))
  if (kind === 'model-usage') {
    return [...groups(rows.filter(row => !params.modelTypes?.length || params.modelTypes.includes(row.modelType)), row => row.modelId).values()]
      .map(items => ({ modelName:items[0].modelName, modelType:items[0].modelType, ...sums(items) }))
  }
  const byMinute = kind === 'minute-trend'
  const trendFields = byMinute ? ['totalTokens', 'inputTokens', 'outputTokens'] : ['totalTokens', 'adjustedTotalTokens']
  return [...groups(rows, row => byMinute ? new Date(row.at + 8 * hour).toISOString().slice(0, 16).replace('T', ' ') : beijingDate(row.at))]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([stamp, items]) => ({ [byMinute ? 'time' : 'date']:stamp, ...sums(items) }))
    .filter(row => trendFields.some(field => row[field] !== null))
}

function page(rows, params) {
  const size = params.pageSize || 20
  const start = ((params.pageNo || 1)-1)*size
  return rows.slice(start,start+size)
}

function requestSuccessRate(rows) {
  if (!rows?.length || rows.some(row => row.successes == null || row.calls == null)) return null
  const calls = rows.reduce((total, row) => total + row.calls, 0)
  return calls > 0 ? rows.reduce((total, row) => total + row.successes, 0) * 100 / calls : null
}

async function publicRankings(path, params) {
  const { rows } = await marketRequest('ranking')
  const now = Date.now()
  const last = Date.parse(beijingDate(now) + 'T00:00:00+08:00')
  const period = params.period
  const days = {today:1,week:7,month:30}[period] || 7
  const sample = rows.length === 0 && path.includes('/model-rankings/tokens/')
  const scope = sample
    ? sampleRankingRows(dashboardDays(days, now), Math.floor((now - last) / hour) + 1, period === 'today')
    : rows.filter(row=>Date.parse(row.day+'T00:00:00+08:00') >= last-(days-1)*day)
  if (path.endsWith('/trend')) {
    const trendRows = [...groups(scope,row=>row.hour || row.day)].map(([stamp,items])=>({
      date: stamp, modelBreakdown: items.map(row=>({modelName:row.name,totalTokens:row.tokens,
        ...(sample && {sampleLogo:row.sampleLogo})}))
    }))
    if (sample) return {
      sample: true,
      weekDayTrend: period !== 'today' && period !== 'month' ? trendRows : [],
      monthDayTrend: period === 'month' ? trendRows : [],
      hourlyTrend: period === 'today' ? trendRows : [],
    }
    return { weekDayTrend: trendRows, monthDayTrend: trendRows, hourlyTrend: [] }
  }
  if (path.includes('/prices/')) return []
  // The public feed is daily. Only the hourly sample contains intraday observations.
  const hourly = sample && period === 'today'
  const dates = hourly ? [...new Set(scope.map(row => row.hour))] : dashboardDays(days, now)
  const firstDay = scope.reduce((first, row) => row.day < first ? row.day : first, beijingDate(now))
  const trendDates = !sample && period === 'month' ? dates.filter(date => date >= firstDay) : dates
  const values = [...groups(scope,row=>row.id).values()].map(items=>{
    const sum = field => items.reduce((total,row)=>total + Number(row[field] || 0),0)
    const calls=sum('calls')
    const buckets = groups(items, row => hourly ? row.hour : row.day)
    return { modelName: items[0].name, providerName: items[0].maker, totalTokens: sum('tokens'),
      ...(sample && {sampleLogo:items[0].sampleLogo}),
      performanceLatency: calls ? sum('duration')/calls : null, successRate: requestSuccessRate(items),
      successTrend: { dates: trendDates, data: trendDates.map(date => requestSuccessRate(buckets.get(date))) } }
  })
  if (path.includes('/performance/')) return values.sort((a,b)=>a.performanceLatency-b.performanceLatency)
  if (path.includes('/stability/')) return values.sort((a,b)=>b.successRate-a.successRate)
  const list = values.sort((a,b)=>b.totalTokens-a.totalTokens)
  return sample ? { list, sample:true } : list
}

export async function activity(path, params) {
  const planUsage = /\/token-plan\/usage\/(daily-trend|minute-trend|model-usage)\/([^/]+)$/.exec(path)
  if (planUsage) return planKeyUsage(planUsage[1], decodeURIComponent(planUsage[2]), params)
  if (path.includes('/model-rankings/')) return publicRankings(path,params)
  if (path.includes('/finance/balance/')) return {result:{accountBalance:tenantSnapshot().workspace?.accountBalance ?? null,balanceUnit:'CNY'}}
  if (!/\/(?:inference-usages|api-call-records|smart-routing-usages|finance\/bill)\//.test(path) && !path.endsWith('/usage-trend')) return
  const leaf=path.split('/').pop()
  const state=await currentWorkspace()
  const source=records(state)
  const rows=selectedRows(source,params)
  if (leaf==='ramUsers') return []
  if (leaf==='apiKeys') {
    const list=(state.sampleActivity ? state.report.keys : state.logKeys || []).filter(row=>row.name?.includes(params.name || ''))
      .map(row=>({id:row.id,name:row.name,apiKey:row.id}))
    return {list,total:list.length}
  }
  if (leaf==='weekly') return dashboardDays(7).map(key=>({x:key,y:totals(source.filter(row=>beijingDate(row.startTime)===key))}))
  if (leaf==='summary') {
    const month=params.billMonth || beijingDate(Date.now()).slice(0,7)
    return {result:{summaryDiscount:costs(source.filter(row=>beijingDate(row.startTime).startsWith(month)))}}
  }
  if (path.includes('/api-call-records/')) {
    if (leaf==='export') {
      const xlsx=await import('preview-xlsx')
      const book=xlsx.utils.book_new()
      xlsx.utils.book_append_sheet(book,xlsx.utils.json_to_sheet(rows.map(({content:_body,...row})=>row)),'调用日志')
      return xlsx.write(book,{type:'array',bookType:'xlsx'})
    }
    return {body:{data:page(rows,params),total:rows.length}}
  }
  if (leaf==='statistics' || leaf==='observeStatistics') {
    const buckets=trend(rows,params.granularity)
    return {...totals(rows), previous:null, snapshotAt:Date.now(),feeTrend:buckets.map(({x,y})=>({label:x,cost:y.cost}))}
  }
  if (['statisticsList','observeStatisticsList'].includes(leaf)) {
    const grouped=[...groups(rows,row=>[row.inferenceId,row.provider].join('/')).values()].map(items=>{
      const row=items[0]
      return {...totals(items),inferenceId:row.inferenceId,inferenceName:row.model,provider:row.provider,
        providerName:row.displayName,domainType:row.domainType,subType:row.subType}
    })
    return {dataRows:page(grouped,params),totalSize:grouped.length}
  }
  if (leaf==='usage-trend') {
    const axis=trend(rows,params.granularity).map(row=>row.x)
    const breakdown=params.allModels ? [rows] : [...groups(rows,row=>[row.inferenceId,row.provider].join('/')).values()]
    return {result:{timeAxis:axis,series:breakdown.filter(items=>items.length).map(items=>{
      const buckets=new Map(trend(items,params.granularity).map(({x,y})=>[x,y]))
      return {modelName:params.allModels?'全部模型':items[0].model,provider:items[0].displayName,
        points:axis.map(stamp=>buckets.get(stamp)||totals([]))}
    })}}
  }
  if (path.includes('/smart-routing-usages/')) {
    return leaf==='modelCallStatistics' ? [] : leaf==='cost-saving'
      ? {totalCostSaving:null,totalCallCount:null,modelCostDetails:[]} : {overview:totals([]),trends:[]}
  }
  return {overview:totals(rows),trends:trend(rows,leaf==='by-hour'?'HOUR':'DAY')}
}

import { maskApiKey } from '../../src/api-key-utils.mjs'
import { orderPriceRows } from '../../src/service-directory.mjs'
import { isTenantMarketplaceRoute } from '../../src/tenant-xa27-navigation.mjs'
import { router } from '@/router'
import { activity } from './activity.js'
import { marketData, selectedProject, domainFor } from './market.js'
import { currentWorkspace, marketCommand, tenantSamples, tenantSnapshot } from './live.js'
import { requireWritableWorkspace } from './sample-events.mjs'
import { projectSessionResponse } from './projectExperience.js'
import { routeResponse } from './routes.js'

const localOrigin = 'https://moma.invalid'
const tokenSlices = value => (value || '').match(/[A-Za-z]+|[0-9]+|[^\s]|\s+/gu) || []
const keyRow = row => ({
  ...(row.sample && {sample:true}),
  id: row.id, name: row.name, description: row.description, secretPreview: maskApiKey(row.secretPreview),
  apiKey: '', createdTime: row.createdAt, createBy: row.ownerId, status: row.kind === 'experience' || row.status === '有效' ? 'active' : 'disabled',
  type: row.kind === 'experience' ? 'experience' : 'business', projectId: row.projectId
})
const savedKey = row => ({
  id: row.id, name: row.name, desc: row.description, enabled: row.status === '有效', models: row.modelIds,
  quotaLimit: row.quotaLimit, quotaType: row.quotaType, tpmLimit: row.tpmLimit, qpmLimit: row.qpmLimit,
  budgetMicros: row.budgetMicros, planBudgetTokens: row.planBudgetTokens,
  ips: row.ipAllowlist, expiresAt: row.expiresAt
})

async function generatedKey(name, description, planBudgetTokens) {
  const id=crypto.randomUUID()
  const secret='sk-'+crypto.randomUUID().replaceAll('-','')
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))
  const credentialDigest=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('')
  return { secret, row:{id,name,desc:description,enabled:true,models:null,planBudgetTokens,
    secretPreview:maskApiKey(secret),credentialDigest} }
}

async function keys(method, path, params) {
  if (!/\/(?:apikey-manager\/apikey|quota|token-plan\/apikey)(?:\/|$)/.test(path)) return
  const snapshot = await currentWorkspace()
  const project = selectedProject(snapshot)
  const isPlan = path.includes('/token-plan/apikey')
  const billing = isPlan ? 'Token Plan' : '按量付费'
  const requestedKey=path.endsWith('/state') ? decodeURIComponent(path.split('/').at(-2)) : params.id || params.ids?.[0]
  const subscriptionId=params.instanceId || (isPlan ? snapshot.keys?.find(row=>row.id===requestedKey)?.subscriptionId : undefined)
  const scope = (snapshot.keys || []).filter(row=>row.projectId===project?.id &&
    (row.billingType || '按量付费')===billing && (!isPlan || row.subscriptionId===subscriptionId))
  if (method !== 'get' && !path.endsWith('/list') && !path.endsWith('/export')) {
    requireWritableWorkspace(project)
    if (isPlan) requireWritableWorkspace(snapshot.plans.find(row => row.id === subscriptionId))
    if (!path.endsWith('/apikey-manager/apikey')) requireWritableWorkspace(scope.find(row => row.sample))
  }
  if (path.endsWith('/quota/policies')) return {items:scope.filter(row=>row.tpmLimit || row.qpmLimit)
    .map(row=>({id:row.id,apiKeyName:row.name,createdTime:row.createdAt,quota:{tokensPerMinute:row.tpmLimit,queriesPerMinute:row.qpmLimit}})),
    total:scope.filter(row=>row.tpmLimit || row.qpmLimit).length}
  const save = rows => {
    if (!project?.canEdit) throw Error('当前账号无法修改此项目的 API Key')
    const scopeData = {projectId:project.id,billing,...(isPlan && {subscriptionId})}
    return marketCommand('keys',{...scopeData,rows},{snapshot})
  }
  if (path.endsWith('/rate-limits')) {
    const id=decodeURIComponent(path.split('/').at(-2))
    const key=scope.find(row=>row.id===id)
    if (!key) throw Error('当前账号无法访问该 API Key')
    if (method==='put') await save(scope.map(row=>row.id===id?{...savedKey(row),
      ...(params.tokensPerMinute !== undefined && {tpmLimit:Number(params.tokensPerMinute)||null}),
      ...(params.queriesPerMinute !== undefined && {qpmLimit:Number(params.queriesPerMinute)||null})}:savedKey(row)))
    return {quota:{tokensPerMinute:key.tpmLimit,queriesPerMinute:key.qpmLimit}}
  }
  if (path.endsWith('/apikey-manager/apikey')) {
    if (method==='get') {
      if (params.onlyMainUser !== 'true') return scope.map(keyRow)
      const managed = snapshot.logKeys.filter(row => row.kind === 'experience' && row.projectId === project?.id)
      const time = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'medium'})
      return [...scope, ...managed].map(row => row.sample ? ({
        ...keyRow(row),
        createdTime: time.format(new Date(row.createdAt)),
        createBy: snapshot.projectMembers[row.projectId]?.find(member => member.userId === row.ownerId)?.name || snapshot.identity.name || '—',
      }) : keyRow(row))
    }
    if (method==='post') {
      requireWritableWorkspace(snapshot)
      if (params.type==='experience') throw Error('体验密钥由项目自动管理')
      const {row,secret}=await generatedKey(params.name, params.description)
      await save([...scope.filter(item => !item.sample).map(savedKey),row])
      return {result:true,id:row.id,secret}
    }
  }
  if (method==='delete' && path.includes('/apikey-manager/apikey/')) {
    const id=decodeURIComponent(path.split('/').at(-1))
    if (!scope.some(row=>row.id===id)) throw Error('API Key 不存在或当前账号无权删除')
    await save(scope.filter(row=>row.id!==id).map(savedKey))
    return {result:true}
  }
  if (isPlan) {
    const list = scope.map(row => ({
      ...keyRow(row),status:row.status==='有效' ? 'ACTIVE' : 'INACTIVE',
      maxTokens:row.planBudgetTokens, usedTokens:(snapshot.report?.records || [])
        .filter(item=>item.keyId===row.id && item.billingType==='Token Plan' && Number.isFinite(item.planTokens))
        .reduce((sum,item)=>(sum ?? 0) + item.planTokens,null)
    })).filter(row=>(!params.name || row.name.includes(params.name)) && (!params.status || row.status===params.status))
    if (method==='get' && path.endsWith('/apikey')) return list
    if (path.endsWith('/list')) {
      const pageSize=Number(params.pageSize)||20
      const start=((Number(params.pageNum)||1)-1)*pageSize
      return {list:list.slice(start,start+pageSize),total:list.length}
    }
    if (path.endsWith('/export')) {
      const xlsx=await import('preview-xlsx')
      const book=xlsx.utils.book_new()
      xlsx.utils.book_append_sheet(book,xlsx.utils.json_to_sheet(list.map(({id,name,secretPreview,status,maxTokens,usedTokens})=>({
        id,name,secretPreview,status,maxTokens,usedTokens
      }))),'API Key')
      return xlsx.write(book,{type:'array',bookType:'xlsx'})
    }
    if (path.endsWith('/batch')) {
      requireWritableWorkspace(snapshot)
      const count=Number(params.count)
      if (!Number.isSafeInteger(count) || count<1 || count>20) throw Error('请选择 1–20 个密钥')
      const generated=await Promise.all(Array.from({length:count},(_,index)=>
        generatedKey(count===1 ? params.name : params.name + '-' + (index+1), '', params.maxTokens)))
      await save([...scope.map(savedKey),...generated.map(item=>item.row)])
      return {secrets:generated.map(({row,secret})=>({id:row.id,name:row.name,secret}))}
    }
    const ids=new Set(params.ids || [requestedKey])
    if (!ids.size || [...ids].some(id=>!scope.some(row=>row.id===id))) throw Error('部分 API Key 不存在或不属于所选套餐')
    if (path.endsWith('/batch-delete') || path.endsWith('/state') && params.action==='DELETE') {
      await save(scope.filter(row=>!ids.has(row.id)).map(savedKey))
      return {result:true}
    }
    if (path.endsWith('/modify') || path.endsWith('/state')) {
      await save(scope.map(row=>!ids.has(row.id) ? savedKey(row) : {
        ...savedKey(row),
        ...(path.endsWith('/modify') ? {name:params.name,planBudgetTokens:params.maxTokens} : {enabled:params.action==='ACTIVATE'})
      }))
      return {result:true}
    }
  }
}

async function orders(path, params, state) {
  const live = tenantSnapshot().catalogue
  const catalogue = state.sampleOrders && !live.orders.length ? tenantSamples().catalogue : live
  if (path.endsWith('/studio/query')) {
    const plans = params.chaGroupType === '8'
    const source = plans ? (await currentWorkspace()).planOrders : catalogue?.orders?.length ? catalogue.orders : state.modelOrders
    const rows=(source || []).map(row=>{
      const service=catalogue?.services.find(item=>item.id===(row.offerId || row.serviceId) || (row.callId && item.callId===row.callId))
      const record = plans ? row : state.orders?.find(item => item.id === row.id)
      const ordered = plans ? ['已开通', '生效中'].includes(row.status) : row.stage ? ['formal','gray'].includes(row.stage) : row.status === '生效中'
      const expired = plans && (row.status === '已过期' || Date.parse(row.expiresAt) <= Date.now())
      const status = expired ? 'MONTH_EXPIRED_FROZEN' : ordered ? (plans ? 'MONTH_USING' : 'BILL_USING')
        : row.stage === 'withdrawn' ? 'BILL_EXPIRED' : 'CANCELED'
      const usageAvailable = Number.isSafeInteger(row.entitlement) && Number.isSafeInteger(row.used)
      const remainingResourcePoint = usageAvailable ? Math.max(0, row.entitlement - row.used) : null
      const scenes = orderPriceRows(record?.priceSnapshot ?? (row.sample ? service?.salePrices : null), new Date(row.createdAt).getTime())
        .map((price, index) => ({ sceneId:index, sceneName:price.name, fee:price.amount, currency:price.currency, unit:price.unit }))
      const effectTime = row.createdAt ? new Intl.DateTimeFormat('sv-SE', {
        timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'medium'
      }).format(new Date(row.createdAt)) : '—'
      return { id:row.id,instanceId:row.id,chaGroupId:row.offerId || row.serviceId || row.productId,chaGroupType:plans?'8':'2',
        modelId:service?.modelKey, chaGroupName:service?.name || record?.serviceName || row.product?.name || row.callId,
        packageName:row.product?.name,vendorName:service?.providerName || record?.providerName,domainType:domainFor(service || {}),
        modelSeries:service?.classification?.series,createdAt:row.createdAt,effectTime,orderTime:row.createdAt,startTime:row.createdAt,
        endTime:row.expiresAt,expireTime:row.expiresAt,scenes,ordered,resourceStatus:status,
        ...(plans && { productOrderNum:row.productOrderNum ?? (row.id.startsWith('plan:') ? 1 : null),
          usageAvailable, remainingResourcePoint }) }
    }).filter(row => {
      const keyword = (params.keyword || params.packageName || '').toLowerCase()
      const include = (values, value) => !values?.length || values.includes(value)
      return [row.chaGroupName,row.packageName].some(value=>value?.toLowerCase().includes(keyword)) &&
        include(params.domainTypes,row.domainType) && include(params.modelSeries,row.modelSeries) &&
        include(params.vendorNames,row.vendorName) && include(params.orderedChaGroupStatusList,row.resourceStatus)
    })
    const size=Number(params.pageSize) || 20
    const start=(Math.max(1,Number(params.pageNo)||1)-1)*size
    return {dataRows:rows.slice(start,start+size),totalSize:rows.length}
  }
  if (path.endsWith('/studio/providers')) return [...new Set((catalogue?.services || []).map(row=>row.providerName).filter(Boolean))]
    .map(providerName=>({providerName,displayName:providerName}))
  if (path.endsWith('/studio/user-balance-info')) {
    const balance = state.accountBalance ?? null
    return {result:{balance,accountBalance:balance}}
  }
}

async function respond(method, url, data = {}) {
  const parsed=new URL(url,localOrigin)
  if (parsed.origin !== localOrigin) throw Error('当前环境无法连接外部服务')
  const path=parsed.pathname
  const params={...Object.fromEntries(parsed.searchParams),...(method==='get' ? data?.params : data)}
  const leaf=path.split('/').pop()
  const { workspace, catalogue }=tenantSnapshot()
  const globalMarketplace = isTenantMarketplaceRoute(router.currentRoute.value.name)
  if (!workspace) {
    if (router.currentRoute.value.name === 'modelRanking' && method === 'get' &&
        /^\/maas\/model\/model-rankings\/tokens\/(trend|ranking)$/.test(path)) return activity(path, params)
    if (!globalMarketplace) throw Error('请先登录')
    if (leaf === 'apikey' || leaf === 'projects-common' || path.endsWith('/projects/list/available')) return []
    const result = await marketData(path, params, method, { globalMarketplace })
    if (result !== undefined) return result
    throw Error('请先登录')
  }

  if (path.includes('/experience-center')) {
    const response=await projectSessionResponse(method,path,params)
    if (response !== undefined) return response
  }
  if (path.endsWith('/experience-center/document/close')) return null
  if (path.endsWith('/inference-web/enable-infer-apikey')) return {result:true}
  if (path.endsWith('/inference-web/experience/infer-apikey')) return {result:null}
  if (path.endsWith('/reminder/status')) return {apiChange:true}
  if (path.endsWith('/reminder/set-reminded')) return null
  if (leaf==='tokenizer') {
    if (method==='get') return {result:[...new Set((catalogue?.services || []).map(row=>row.name).filter(Boolean))]}
    const slices=tokenSlices(params.text || params.content)
    return {result:{tokens:slices,tokenCount:slices.length,charCount:Array.from(params.text || params.content || '').length}}
  }

  if (path.endsWith('/subject/user-info') || path.endsWith('/studio/user-login-info') || leaf==='currentUserInfo') {
    const {identity,profile}=workspace
    return {id:identity.userId,username:profile?.name || identity.name,tenantId:identity.tenantId,userStatus:'1',isCustomer:true}
  }
  if (leaf==='projects-common' || path.endsWith('/projects/list/available')) return workspace.projects
    .filter(row=>row.status==='正常').map(row=>({id:row.id,projectId:row.id,projectName:row.name,name:row.name,isDefault:row.isDefault===true}))
  if (leaf==='pool-infos' || leaf==='consume-pools') return []
  if (leaf==='default-pool') return {poolId:'moma'}
  if (leaf==='resource-ordered' || path.includes('/orders/') && leaf==='status') {
    return {status:workspace.internal || workspace.orders?.length ? '2' : '0'}
  }
  if (leaf==='apikey' && !path.includes('/apikey-manager/') && !path.includes('/token-plan/')) {
    if (globalMarketplace) return []
    return (workspace.keys || []).filter(row=>row.projectId===selectedProject(workspace)?.id).map(keyRow)
  }

  for (const resolve of [
    () => globalMarketplace ? undefined : keys(method,path,params),
    () => routeResponse(method,path,params),
    () => activity(path,params),
    () => marketData(path,params,method,{globalMarketplace}),
    () => orders(path,params,workspace)
  ]) {
    const result=await resolve()
    if (result !== undefined) return result
  }
  throw Error('暂不支持此操作')
}

export const axiosInstance=Object.fromEntries(['get','post','put','patch','delete'].map(method=>[method,(url,data)=>respond(method,url,data)]))

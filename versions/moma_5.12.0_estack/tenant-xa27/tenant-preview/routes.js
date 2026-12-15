import { activeTenantVersion, autoStrategies } from '../../src/tenant-routing.mjs'
import { projectServiceEnabled } from '../../src/project-access.mjs'
import { experienceTasks } from '../../src/service-directory.mjs'
import { currentCatalogue, currentWorkspace, marketCommand, tenantSamples } from './live.js'
import { selectedProject } from './market.js'

export async function routeResponse(method, path, params) {
  if (!path.includes('/smart-route/') && !path.includes('/smart-route-config/') && !path.endsWith('/smart-routing') &&
      !path.endsWith('/SMART_ROUTING_WHITELIST/inspect')) return
  const workspace = await currentWorkspace()
  const project = selectedProject(workspace)
  const routes = (workspace.routes || []).filter(row => row.projectId === project?.id)
  if (path.endsWith('/SMART_ROUTING_WHITELIST/inspect')) return { result: Boolean(project) }
  const leaf = path.split('/').pop()
  const catalogue = await currentCatalogue(project?.id)
  const displayNames = new Map(workspace.sampleRoutes ? tenantSamples().catalogue.services.map(row => [row.modelKey,row.name]) : [])
  const options = new Map()
  for (const row of catalogue.services) {
    if (row.sample || row.independentService || !experienceTasks(row).includes('text') || !row.modelKey) continue
    const subscribed = Boolean(project && row.callable && projectServiceEnabled(project,row))
    if (!options.has(row.modelKey) || subscribed) {
      options.set(row.modelKey,{ modelName: row.name, inferenceId: row.modelKey, subscribed })
    }
  }
  const names = ids => (ids || []).map(key=>options.get(key)?.modelName || displayNames.get(key)).filter(Boolean)
  const findId = value => [...options.values()].find(row=>row.inferenceId === value || row.modelName === value)?.inferenceId
  const routeRecord = row => {
    const version=activeTenantVersion(row)
    return {id:row.id,name:version?.config.label || row.name,endpoint:row.callId,enabled:row.enabled?1:0,
      strategy:version?.config.sort==='price'?'COST_EFFICIENT':'BALANCED',
      alternativeModels:names(version?.config.models),createdAt:row.versions?.[0]?.at,projectId:row.projectId}
  }
  const presets=routes.filter(item=>item.kind==='preset')
  if (leaf==='smart-routing') return [...options.values()]
  if (leaf==='config-list') {
    const rows=presets.filter(row=>row.name.includes(params.searchKey || '')).map(routeRecord)
    const size=Number(params.pageSize) || 20
    const start=(Math.max(1,Number(params.pageNo)||1)-1)*size
    return {data:rows.slice(start,start+size),total:rows.length}
  }
  if (path.includes('/config-detail/')) {
    const row=presets.find(item=>item.id===leaf)
    if (!row) throw Error('模型预设不存在或当前账号无权访问')
    return {data:routeRecord(row)}
  }
  if (leaf==='check-duplicate-name') return {data:presets.some(row=>!row.sample && row.name===params.name)}
  const callId=autoStrategies.find(row=>row.callId===params.strategy || row.callId===params.callId)?.callId || 'moma/auto'
  const auto=routes.find(item=>item.kind==='auto' && item.callId===callId)
  if (leaf==='current-config') {
    const config=auto?.draft || activeTenantVersion(auto)?.config
    return config ? {alternativeModels:names(config.models),defaultModel:names([config.fallbackModel])[0]} : null
  }
  if (!project) throw Error('请先选择项目')
  if (workspace.sampleRoutes && (method === 'delete' || ['save-config','update-config'].includes(leaf))) {
    throw Error('当前路由仅供查看')
  }
  if (leaf==='save-config' && method==='post') {
    const models=[...new Set((params.alternativeModels || []).map(findId).filter(Boolean))]
    const result=await marketCommand('routes',{action:'publish',kind:'auto',projectId:project.id,callId,
      ...(auto && {id:auto.id}), config:{models,providers:[],sort:'default',fallbackModel:findId(params.defaultModel),
        costTier:activeTenantVersion(auto)?.config?.costTier || 'medium',
        preventOverrides:activeTenantVersion(auto)?.config?.preventOverrides ?? false}}, {snapshot:workspace})
    return {success:!result.cancelled,approval:result.approval,cancelled:result.cancelled}
  }
  if (['create-config','update-config'].includes(leaf) && method==='post') {
    if (project.sample || !options.size) throw Error('当前项目没有可配置的模型')
    const current=presets.find(row=>row.id===params.id)
    const existing=activeTenantVersion(current)?.config
    const config={...existing,models:[...new Set((params.alternativeModels || []).map(findId).filter(Boolean))],
      providers:existing?.providers || [],sort:params.strategy==='COST_EFFICIENT'?'price':'default',
      label:existing?.label || '',description:existing?.description || '',systemPrompt:existing?.systemPrompt || '',parameters:existing?.parameters || {}}
    await marketCommand('routes',{action:'publish',kind:'preset',projectId:project.id,
      ...(current ? {id:current.id,callId:current.callId} : {name:params.name}),config}, {snapshot:workspace})
    return {success:true}
  }
  if (leaf==='config' && method==='delete') {
    const current=presets.find(row=>row.callId===params.endpoint)
    if (!current) throw Error('模型预设不存在')
    await marketCommand('routes',{action:'stop',kind:'preset',id:current.id,projectId:project.id,callId:current.callId},{snapshot:workspace})
    return {success:true}
  }
}

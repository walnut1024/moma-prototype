import defaultIcon from '@/assets/img/agent/agentModelDefault.svg?raw'
import { currentWorkspace as selectedWorkspace, isTenantAdmin, isEnterprise } from '@workspace/workspaceNavigation.js'
import { currentCatalogue, currentWorkspace, editionBase, MARKET_CHANGE, marketCommand, tenantBase, tenantSnapshot } from './live.js'
import { customerPriceRows, experienceTasks, marketModels } from '../../src/service-directory.mjs'
import { supportsPublicChatCompletions } from '../../src/admin-v2/service-directory.js'
import { projectServiceEnabled } from '../../src/project-access.mjs'
import { activeTenantVersion, tenantRouteLabel } from '../../src/tenant-routing.mjs'
import { tenantXa27MediaHref } from '../../src/tenant-xa27-navigation.mjs'

const domains = {
  text: 'TEXT', multimodal: 'TEXT', image: 'VISION', video: 'VISION', vision: 'VISION',
  speech: 'SPEECH', audio: 'SPEECH', embedding: 'VECTOR', rerank: 'RERANK'
}
const modalities = { 文本: 'TEXT', 图片: 'IMAGE', 视频: 'VIDEO', 音频: 'AUDIO' }
const experienceSubTypes = {
  text: 'TEXT', image: 'IMAGE_GENERATION_TEXT', video: 'VIDEO_GENERATION_TEXT', voice: 'AUDIO_COMPREHENSION_UPLOAD'
}
const unique = rows => [...new Set(rows.filter(Boolean))]
const dictionary = items => unique(items).map(value => ({ value, label: value, occurrences: items.filter(item => item === value).length }))
const identityFor = service => service.callId
export const domainFor = model => domains[model.type] || 'TEXT'

export function selectedProject(snapshot) {
  return snapshot?.projects.find(project => project.id === selectedWorkspace.value?.id)
    || (!isEnterprise.value ? snapshot?.projects[0] : undefined)
}

const catalogueReads = new Map()
window.addEventListener(MARKET_CHANGE, () => catalogueReads.clear())

function readCatalogue(workspace, projectId) {
  const key = JSON.stringify([workspace?.identity?.key, workspace?.revision, projectId])
  let pending = catalogueReads.get(key)
  if (!pending) {
    pending = currentCatalogue(projectId).finally(() => {
      if (catalogueReads.get(key) === pending) catalogueReads.delete(key)
    })
    catalogueReads.set(key, pending)
  }
  return pending
}

function serviceRow(service) {
  const tasks = experienceTasks(service)
  return {
    id: service.id, modelId: service.serviceModelId, inferenceId: identityFor(service),
    inferenceName: service.name, modelName: service.name,
    modelFamily: service.classification?.series || service.profile?.family || service.providerName,
    poolId: 'moma', providerId: service.providerId, providerName: service.providerName, displayName: service.providerName,
    domainType: domainFor(service), subTypes: tasks.map(task => experienceSubTypes[task]), subscribed: service.callable === true,
    apiEnable: service.callable === true, expSupported: tasks.length > 0,
    publicChatCompletions: Boolean(service.callId) && supportsPublicChatCompletions(service.type),
    chaGroupId: service.id, chaGroupType: 2, orderable: service.canOrder === true, isOrdered: service.ordered === true,
    subscribeRequired: (service.salePrices || []).length > 0, creditSubscribed: service.callable === true,
    apiUrl: '/api/v1/chat/completions', requestUrl: '/api/v1/chat/completions',
    customConfig: { contextSize: service.capabilities?.context, maxTokensToSample: service.capabilities?.output }
  }
}

function modelRow(model, project, linkedExamples) {
  const services = model.services || []
  const tasks = experienceTasks(model)
  const applies = service => !project || projectServiceEnabled(project, service)
  const inputFormats = (model.profile?.inputModalities || []).flatMap(item => modalities[item] || [])
  const outputFormats = (model.profile?.outputModalities || []).flatMap(item => modalities[item] || [])
  const cardId = model.card_id || model.modelKey
  return {
    modelName: model.name || model.modelId, modelId: model.modelKey, modelDesc: model.description || '',
    callExampleCardId: linkedExamples.has(cardId) ? cardId : undefined,
    domainType: domainFor(model), modelLabels: Array.isArray(model.tags) ? model.tags : [], modelFamily: model.classification?.series || model.profile?.family || '',
    subTypes: unique([...tasks, ...services.flatMap(experienceTasks)]).map(task => experienceSubTypes[task]),
    modelParams: model.profile?.parameters, modelAccuracy: model.profile?.precision,
    contextSize: model.capabilities?.context, contextWindow: model.capabilities?.context == null ? null : Math.round(model.capabilities.context / 1024),
    modelDate: model.profile?.releaseDate, heat: model.heat,
    inputFormats, outputFormats, inferenceIds: services.map(serviceRow), modelIds: unique([model.modelKey, ...services.map(row=>row.serviceModelId)]),
    vendorTypes: [],
    providers: services.map(service => ({ ...serviceRow(service), inputFormats, outputFormats })),
    expSupported: tasks.length > 0 || services.some(service => experienceTasks(service).length > 0),
    previewRole: isEnterprise.value ? isTenantAdmin.value ? 'tenant-admin' : project?.canManage ? 'project-admin' : 'member' : 'personal',
    previewProjectId: project?.id || '',
    previewEnabled: services.some(service => service.callable && applies(service)),
    subscribed: services.some(service => service.callable && applies(service)),
    subscribeRequired: services.some(service => (service.salePrices || []).length > 0),
    apiSupported: services.some(service => service.callable), functionCallSupported: model.capabilities?.tools,
    webSearchSupported: model.capabilities?.webSearch
  }
}

export function homeAvailableModelCount(project) {
  const snapshot = tenantSnapshot()
  const modelAccess = snapshot.workspace?.projects.find(row => row.id === project?.id)
  return (snapshot.catalogue?.services || []).filter(service => service.callable &&
    (!project || modelAccess && projectServiceEnabled(modelAccess, service))).length
}

function filters(rows, params) {
  const keyword = params.keyword?.trim().toLowerCase()
  const subset = (selected, value) => !selected?.length || selected.includes(value)
  const intersects = (selected, values) => !selected?.length || values.some(value => selected.includes(value))
  return rows.filter(row =>
    (!keyword || [row.modelName, row.modelDesc, row.modelFamily, ...row.providers.map(item=>item.providerName)].some(item => item?.toLowerCase().includes(keyword))) &&
    subset(params.domainTypes, row.domainType) && subset(params.modelFamilies, row.modelFamily) &&
    subset(params.modelParams, row.modelParams) && intersects(params.labels, row.modelLabels) &&
    intersects(params.inputFormats, row.inputFormats) && intersects(params.outputFormats, row.outputFormats) &&
    intersects(params.providerNames, row.providers.map(item => item.providerName)) &&
    (params.subscribeRequired == null || row.subscribeRequired === params.subscribeRequired) &&
    (!params.contextSizeMin || row.contextSize >= params.contextSizeMin) &&
    (!params.contextSizeMax || row.contextSize <= params.contextSizeMax) &&
    ['apiSupported','expSupported','functionCallSupported','webSearchSupported'].every(key => params[key] == null || Boolean(row[key]) === params[key]))
}

function sorted(rows, params) {
  if (params.heatSortOrder) return rows.sort((a, b) => (params.heatSortOrder === 'ASC' ? 1 : -1) * ((a.heat || 0) - (b.heat || 0)))
  if (params.modelDateSortOrder) return rows.sort((a, b) => (params.modelDateSortOrder === 'ASC' ? 1 : -1) * (String(a.modelDate || '').localeCompare(String(b.modelDate || ''))))
  return rows
}

export function serviceRows(catalogue, workspace, project = selectedProject(workspace)) {
  const linkedExamples = new Set(catalogue.callExampleCardIds)
  return { project, services: catalogue.services || [],
    rows: marketModels(catalogue.services || [], 'all', catalogue.cards || []).map(row => modelRow(row, project, linkedExamples)) }
}

export function textModels(catalogue, workspace, params = {}, project = selectedProject(workspace)) {
  const { services } = serviceRows(catalogue, workspace, project)
  if (!project || (params.domainType && params.domainType !== 'TEXT')) return {}
  const filter = params.keyword?.trim().toLowerCase()
  const models = services.filter(service => service.callable && projectServiceEnabled(project, service) &&
    experienceTasks(service).includes('text') && (!filter || service.name.toLowerCase().includes(filter)))
    .reduce((groups, service) => {
      const model = serviceRow(service)
      const group = groups[model.modelFamily] ||= {}
      ;(group[model.modelName] ||= []).push(model)
      return groups
    }, {})
  for (const route of workspace.routes || []) {
    if (route.projectId !== project.id || !route.enabled || !activeTenantVersion(route)) continue
    const name = tenantRouteLabel(route)
    if (filter && !name?.toLowerCase().includes(filter)) continue
    const items = models['智能路由'] ||= {}
    items[name] = [{ id:route.id, modelId:route.callId, inferenceId:route.callId, inferenceName:name,modelName:name,
      modelFamily:'智能路由',providerName:'MoMA',poolId:'moma',domainType:'TEXT',subTypes:['TEXT'],subscribed:true,
      customConfig:{} }]
  }
  return models
}

export async function marketData(path, params, method) {
  if (!/\/(?:model-square|model-detail|inferences|models\/base|models\/offer|providers)(?:\/|$)/.test(path)) return
  const leaf = decodeURIComponent(path.split('/').pop())
  if (leaf === 'icon') return new Blob([defaultIcon], { type: 'image/svg+xml' })
  const modelEnable = leaf === 'model-enable'
  const workspace = modelEnable ? await currentWorkspace() : tenantSnapshot().workspace
  const project = selectedProject(workspace) || null
  const readOnlyPost = method === 'post' && /\/(?:model-square\/(?:query|query-hot)|models\/offer\/query|inferences\/.+\/by-family(?:\/pools)?)$/.test(path)
  const state = await (!modelEnable && (method === 'get' || readOnlyPost)
    ? readCatalogue(workspace, project?.id) : currentCatalogue(project?.id))
  const { rows, services } = serviceRows(state, workspace, project)
  const matched = name => rows.find(row => row.modelId === name) || rows.find(row => row.modelName === name)
  if (path.includes('/inferences/')) {
    if (path.endsWith('/by-family/pools') || path.endsWith('/by-family')) return textModels(state, workspace, params, project)
    return services.map(serviceRow)
  }
  if (path.includes('/models/base')) return matched(leaf) || rows
  if (leaf === 'offer' || path.endsWith('/models/offer/query')) {
    const id = params.chaGroupId || params.modelId || params.inferenceId
    const service = id ? services.find(item => [item.id,item.callId].includes(id))
      : services.find(item => item.name === params.modelName && item.providerName === params.vendor)
    return { scenes: customerPriceRows(service?.salePrices || []).map(row => ({ sceneName: row.name, fee: row.amount, unit: row.unit })),
      modelLimit: { contextWindow: service?.capabilities?.context } }
  }
  if (path.includes('/model-detail/')) {
    if (leaf === 'model-providers') return { dataRows: matched(params.modelName)?.providers || [] }
    if (leaf === 'model-call') return { result: { hours: [], providersAvg7h: [] } }
    if (leaf === 'model-bill') return { result: [] }
    return
  }
  if (leaf === 'query' || leaf === 'query-hot') {
    const matches = sorted(filters(rows, params), params)
    const size = Number(params.pageSize) || 20
    const start = (Math.max(1, Number(params.pageNo) || 1)-1)*size
    return { dataRows: matches.slice(start, start + size), totalSize: matches.length }
  }
  if (leaf === 'model-formats') return { inputFormats: unique(rows.flatMap(row => row.inputFormats)), outputFormats: unique(rows.flatMap(row => row.outputFormats)) }
  if (['model-providers','providers'].includes(leaf)) {
    return [...new Map(services.filter(row => row.providerName).map(row => [row.providerName,
      { providerName: row.providerName, displayName: row.providerName }])).values()]
  }
  const field = { 'model-families': 'modelFamily', 'model-params': 'modelParams', 'domain-types': 'domainType',
    'model-accuracies': 'modelAccuracy' }[leaf]
  if (field) return dictionary(rows.map(row => row[field]))
  if (leaf === 'model-labels') return dictionary(rows.flatMap(row => row.modelLabels))
  if (leaf === 'dict-tunes' || leaf === 'model-funcs') return []
  if (leaf === 'ids') return matched(decodeURIComponent(path.split('/').at(-2)))?.inferenceIds || []
  if (leaf === 'model-enable' && method === 'post') {
    const row = matched(params.modelName)
    if (!project?.canEdit || !row) throw Error('无权限操作项目模型')
    const modelIds = row.inferenceIds.map(item => item.modelId)
    const currentPermissions = project.modelPermissions || [...new Set(services
      .filter(item => item.callable && projectServiceEnabled(project,item)).map(item=>item.serviceModelId))].map(modelId=>({ modelId }))
    const keep = currentPermissions.filter(item => !modelIds.includes(item.modelId))
    const add = params.enabled === true ? row.inferenceIds
      .filter(item => item.subscribed).map(item => project.modelPermissions?.find(rule => rule.modelId === item.modelId) || { modelId: item.modelId }) : []
    await marketCommand('projectUpdate', { projectId: project.id, type: 'models', input: [...keep, ...add] }, { snapshot: workspace })
    return { result: true, enabled: Boolean(params.enabled), projectId: project.id }
  }
  if (path.includes('/model-square/')) {
    const model = matched(leaf)
    if (!model) throw Error('模型不存在或当前账号无权查看')
    return model
  }
}

export function orderOfferRows(catalogue) {
  return (catalogue.services || []).filter(service => service.canOrder || service.ordered).map(service => ({
    chaGroupId: service.id, chaGroupName: service.name, providerName: service.providerName,
    domainType: domainFor(service), isOrdered: service.ordered,
    scenes: customerPriceRows(service.salePrices || []).map(row => ({ sceneName: row.name, fee: row.amount, unit: row.unit }))
  }))
}

export function modelExperienceHref(model, { enableSearch } = {}) {
  const { catalogue, workspace } = tenantSnapshot()
  const project = selectedProject(workspace)
  if (!project) return null
  const candidates = model.inferenceIds?.length ? model.inferenceIds : [model]
  const service = (catalogue?.services || []).find(row => row.callable &&
    projectServiceEnabled(project, row) && experienceTasks(row).length &&
    candidates.some(candidate => {
      const id = candidate.chaGroupId || candidate.id
      return id ? id === row.id : candidate.inferenceId === row.callId
    }))
  if (!service) return null
  const task = experienceTasks(service)[0]
  if (task !== 'text') return tenantXa27MediaHref(editionBase,task,project.id) + '&service=' + encodeURIComponent(service.id)
  const query = new URLSearchParams({inferenceId:service.callId,scope:'project',workspaceId:project.id})
  if (enableSearch) query.set('enableSearch', 'true')
  return tenantBase + '#/console/experienceCenter?' + query
}

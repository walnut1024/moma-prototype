import defaultIcon from '@/assets/img/agent/agentModelDefault.svg?raw'
import { currentWorkspace as selectedWorkspace, isTenantAdmin, isEnterprise } from '@workspace/workspaceNavigation.js'
import { currentCatalogue, MARKET_CHANGE, tenantHref, tenantSamples, tenantSnapshot } from './live.js'
import { customerPriceRows, experienceTasks, marketModels, servicePresentation } from '../../src/service-directory.mjs'
import { modelProfileDraft } from '../../src/admin-v2/model-profile.js'
import { supportsPublicChatCompletions } from '../../src/admin-v2/service-directory.js'
import { projectServiceEnabled } from '../../src/project-access.mjs'
import { activeTenantVersion, tenantRouteLabel } from '../../src/tenant-routing.mjs'
import { tenantXa27MediaHref } from '../../src/tenant-xa27-navigation.mjs'
import { marketSamples } from './market-samples.mjs'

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
    modelFamily: service.classification?.series || service.profile?.family || service.classification?.author || service.profile?.author || service.providerName,
    poolId: 'moma', providerId: service.providerId, providerName: service.providerName, displayName: service.providerName,
    domainType: domainFor(service), subTypes: tasks.map(task => experienceSubTypes[task]), subscribed: service.callable === true,
    apiEnable: service.callable === true, expSupported: tasks.length > 0,
    publicChatCompletions: Boolean(service.callId) && supportsPublicChatCompletions(service.type),
    chaGroupId: service.id, chaGroupType: 2, orderable: service.canOrder === true, isOrdered: service.ordered === true,
    subscribeRequired: (service.salePrices || []).length > 0, creditSubscribed: service.callable === true,
    apiUrl: '/api/v1/chat/completions', requestUrl: '/api/v1/chat/completions',
    customConfig: { contextSize: service.capabilities?.context, maxTokensToSample: service.capabilities?.output ?? (service.sample ? 8192 : undefined) }
  }
}

const supported = value => value === 'supported' ? true : value === 'unsupported' ? false : undefined

function modelRow(model, project, linkedExamples) {
  const services = model.services || []
  const profile = modelProfileDraft(model)
  const tasks = experienceTasks({ ...model, profile })
  const applies = service => !project || projectServiceEnabled(project, service)
  const inputFormats = (profile.inputModalities || []).flatMap(item => modalities[item] || [])
  const outputFormats = (profile.outputModalities || []).flatMap(item => modalities[item] || [])
  const parameterBillions = Number.isFinite(profile.parameters) && profile.parameters > 0 ? profile.parameters : null
  const family = model.classification?.series || profile.family || ''
  const logoName = /^(deepseek|glm|zhipu|qwen|kimi|minimax|doubao|ernie|hunyuan|longcat|wan)(?=[-_.sd]|$)/i
  const logo = [family, model.name, model.modelId].map(value => value?.match(logoName)?.[1].toLowerCase()).find(Boolean)
  const cardId = model.card_id || model.modelKey
  const projects = tenantSnapshot().workspace?.projects || []
  const providers = services.map(service => ({
    ...serviceRow(service), inputFormats, outputFormats, prices: customerPriceRows(service.salePrices || []),
    paused: service.stage === 'paused' || service.salesPaused === true,
    authorized: service.authorized === true,
    publicSale: service.stage === 'formal' && Boolean(service.salePrices?.length),
    callable: service.callable === true,
    apiEnable: service.callable && projects.some(row => row.status === '正常' && projectServiceEnabled(row, service))
  }))
  return {
    modelName: model.name || model.modelId, modelId: model.modelKey, modelDesc: model.description || '', approvalCardId: cardId,
    sampleLogo: model.sampleLogo || (logo === 'glm' ? 'zhipu' : logo),
    kind: model.type, publisher: model.classification?.author || profile.author,
    tasks: unique([...(profile.tasks || []), ...services.flatMap(row => row.profile?.tasks || [])]),
    scenarios: profile.scenarios || [], languages: profile.languages || [], resultTypes: profile.resultTypes || [],
    callExampleCardId: linkedExamples.has(cardId) ? cardId : undefined,
    domainType: domainFor(model), modelLabels: Array.isArray(model.tags) ? model.tags : [], modelFamily: family,
    subTypes: unique([...tasks, ...services.flatMap(experienceTasks)]).map(task => experienceSubTypes[task]),
    parameterBillions, modelParams: parameterBillions ? parameterBillions + 'B' : undefined, modelAccuracy: profile.precision,
    contextSize: model.capabilities?.context, contextWindow: model.capabilities?.context == null ? null : Math.round(model.capabilities.context / 1024),
    modelDate: profile.releaseDate, updatedAt: model.updatedAt || model.updated_at, heat: model.heat,
    outputTokens: model.capabilities?.output, streamingSupported: model.capabilities?.streaming,
    reasoningSupported: supported(profile.reasoning), structuredSupported: supported(profile.structured),
    cacheSupported: supported(profile.cache), batchSupported: supported(profile.batch),
    inputFormats, outputFormats, inferenceIds: providers, modelIds: unique([model.modelKey, ...services.map(row=>row.serviceModelId)]),
    vendorTypes: [],
    providers, preview: model.preview === true,
    expSupported: tasks.length > 0 || services.some(service => experienceTasks(service).length > 0),
    previewRole: isEnterprise.value ? isTenantAdmin.value ? 'tenant-admin' : project?.canManage ? 'project-admin' : 'member' : 'personal',
    previewProjectId: project?.id || '',
    previewEnabled: services.some(service => service.callable && applies(service)),
    subscribed: services.some(service => service.callable && applies(service)),
    subscribeRequired: services.some(service => (service.salePrices || []).length > 0),
    apiSupported: providers.some(row => row.apiEnable), functionCallSupported: model.capabilities?.tools,
    webSearchSupported: model.capabilities?.webSearch
  }
}

function sampleMarketRows(rows, services) {
  const existing = new Set(rows.map(row => row.modelId))
  for (const service of services) if (service.sampleSourceId) existing.add(service.sampleSourceId)
  const samples = marketSamples
    .filter(sample => !existing.has(sample.id))
    .map(sample => ({
      ...modelRow({
        modelKey: sample.id, name: sample.name, type: sample.type, description: sample.description,
        capabilities: { context: sample.context },
        profile: {
          author: sample.provider, tasks: sample.tasks, parameters: sample.parameters,
          inputModalities: sample.inputModalities, outputModalities: sample.outputModalities, releaseDate: sample.publishedAt
        },
      }, null, new Set()),
      sample: true, samplePublisher: sample.provider, sampleSource: sample.source, sampleLogo: sample.logo,
      expSupported: false, apiSupported: false, previewEnabled: false, subscribed: false,
    }))
  return [...rows, ...samples]
}

function relatedModels(model, rows) {
  return rows.filter(row => row.modelId !== model.modelId).map(row => {
    const task = row.tasks.some(value => model.tasks.includes(value))
    const kind = row.kind && row.kind === model.kind
    const output = row.outputFormats.some(value => model.outputFormats.includes(value))
      || row.resultTypes.some(value => model.resultTypes.includes(value))
    const publisher = row.publisher && row.publisher === model.publisher
    return { row, score: (task ? 8 : 0) + (kind ? 4 : 0) + (output ? 2 : 0) + (publisher ? 1 : 0) }
  }).filter(item => item.score).sort((a, b) => b.score - a.score).slice(0, 3)
    .map(({ row: { modelId, modelName, publisher, modelDesc, sampleLogo, sample, kind, modelDate, inputFormats, outputFormats } }) =>
      ({ modelId, modelName, publisher, modelDesc, sampleLogo, sample, kind, modelDate, inputFormats, outputFormats }))
}

function documentationLink(value) {
  if (!value || !URL.canParse(value)) return
  const url = new URL(value)
  if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url.href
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
    (!keyword || [row.modelName, row.modelDesc, row.modelFamily, row.samplePublisher, ...row.providers.map(item=>item.providerName)].some(item => item?.toLowerCase().includes(keyword))) &&
    subset(params.domainTypes, row.domainType) && subset(params.modelFamilies, row.modelFamily) &&
    subset(params.modelParams, row.modelParams) && intersects(params.labels, row.modelLabels) &&
    intersects(params.inputFormats, row.inputFormats) && intersects(params.outputFormats, row.outputFormats) &&
    intersects(params.providerNames, row.providers.map(item => item.providerName)) &&
    (params.subscribeRequired == null || !row.sample && row.subscribeRequired === params.subscribeRequired) &&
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
  const cards = (catalogue.cards || []).map(card => ({ ...card, modelKey: card.model_id || card.card_id }))
  return { project, services: catalogue.services || [],
    rows: marketModels(catalogue.services || [], 'all', cards).map(row => modelRow(row, project, linkedExamples)) }
}

export function textModels(catalogue, workspace, params = {}, project = selectedProject(workspace)) {
  if (project?.status !== '正常' || (params.domainType && params.domainType !== 'TEXT')) return {}
  let services = catalogue.services || []
  const sampleExperience = workspace.sampleExperience === true && (catalogue.sample ||
    !services.some(service => service.callable && experienceTasks(service).includes('text')))
  if (sampleExperience && !catalogue.sample) {
    const samples = tenantSamples()
    const sampleProject = samples.workspace.projects.find(row => row.id === project.id)
      || samples.workspace.projects.find(row => row.isDefault)
    if (sampleProject?.status !== '正常') return {}
    services = samples.catalogue.services
    workspace = samples.workspace
    project = sampleProject
  }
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
    if (route.sample && !sampleExperience) continue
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

export async function marketData(path, params, method, { globalMarketplace = false } = {}) {
  if (!/\/(?:model-square|model-detail|inferences|models\/base|models\/offer|providers)(?:\/|$)/.test(path)) return
  const experienceModels = path.includes('/inferences/') && /\/by-family(?:\/pools)?$/.test(path)
  const readOnlyPost = method === 'post' && (experienceModels || /\/(?:model-square\/(?:query|query-hot)|models\/offer\/query)$/.test(path))
  if (method !== 'get' && !readOnlyPost) return
  const leaf = decodeURIComponent(path.split('/').pop())
  if (leaf === 'icon') {
    const { catalogue } = tenantSnapshot()
    if (catalogue?.sample) {
      const name = decodeURIComponent(path.split('/').at(-2))
      const service = catalogue.services.find(row => row.name === name || row.providerName === name)
      if (service?.sampleLogo) {
        const { marketSampleLogos } = await import('./market-sample-logos.js')
        const logo = marketSampleLogos[service.sampleLogo]
        if (logo) return (await fetch(logo)).blob()
      }
    }
    return new Blob([defaultIcon], { type: 'image/svg+xml' })
  }
  const { workspace } = tenantSnapshot()
  const project = globalMarketplace && !experienceModels ? null : selectedProject(workspace) || null
  const state = await readCatalogue(workspace, project?.id)
  const { rows: catalogueRows, services } = serviceRows(state, workspace, project)
  if (path.includes('/inferences/')) {
    if (experienceModels) return textModels(state, workspace, params, project)
    return services.map(serviceRow)
  }
  const showSamples = globalMarketplace && path.includes('/model-square/') && leaf !== 'query-hot' &&
    (state.sample === true || (state.cards?.length === 0 && state.services?.length === 0))
  const rows = showSamples ? sampleMarketRows(catalogueRows, services) : catalogueRows
  const matched = name => rows.find(row => row.modelId === name) || rows.find(row => row.modelName === name)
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
  if (path.includes('/model-square/')) {
    const model = matched(leaf)
    if (!model) throw Error('模型不存在或当前账号无权查看')
    if (!globalMarketplace) return model
    const source = state.cards?.find(card => (card.card_id || card.model_id) === model.approvalCardId)
      || services.find(service => service.marketVisible !== false && service.modelKey === model.modelId)
    const { detailSections = [], detailDescription = '' } = source ? servicePresentation(source) : {}
    return {
      ...model, detailSections, detailDescription, documentation: documentationLink(source?.profile?.documentation),
      relatedModels: relatedModels(model, rows),
    }
  }
}

export function orderOfferRows(catalogue) {
  return (catalogue.services || []).filter(service => service.canOrder || service.ordered).map(service => ({
    chaGroupId: service.id, chaGroupName: service.name, providerName: service.providerName,
    domainType: domainFor(service), isOrdered: service.ordered,
    scenes: customerPriceRows(service.salePrices || []).map(row => ({ sceneName: row.name, fee: row.amount, unit: row.unit }))
  }))
}

function experienceService(catalogue, project, model) {
  if (model.sample || project?.status !== '正常') return null
  const candidates = model.inferenceIds?.length ? model.inferenceIds : [model]
  return catalogue?.services?.find(row => row.callable &&
    projectServiceEnabled(project, row) && experienceTasks(row).length &&
    candidates.some(candidate => {
      const id = candidate.chaGroupId || candidate.id
      return id ? id === row.id : candidate.inferenceId === row.callId
    }))
}

export function modelExperienceProjects(model) {
  const { catalogue, workspace } = tenantSnapshot()
  return (workspace?.projects || []).filter(project => experienceService(catalogue, project, model))
}

export function modelExperienceHref(model, { projectId, enableSearch } = {}) {
  const { catalogue, workspace } = tenantSnapshot()
  const project = projectId === undefined
    ? selectedProject(workspace) : workspace?.projects.find(row => row.id === projectId)
  const service = experienceService(catalogue, project, model)
  if (!service) return null
  const task = experienceTasks(service)[0]
  if (catalogue.sample && task !== 'text') return null
  if (task !== 'text') return tenantXa27MediaHref(task, project.id) + '&service=' + encodeURIComponent(service.id)
  const query = new URLSearchParams({inferenceId:service.callId,scope:'project',workspaceId:project.id})
  if (enableSearch) query.set('enableSearch', 'true')
  return tenantHref('/console/experienceCenter?' + query)
}

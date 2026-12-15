import { appBase } from '../../src/prototype-ui.mjs'
import { sampleEvents } from './sample-events.mjs'
import { tenantCatalogue, tenantData } from './tenant-data.mjs'

const MARKET_BASE = '/api/v1/market/'
export const MARKET_CHANGE = 'moma5120-market-change'
export const tenantBase = appBase + 'tenant/'

let catalogue = null
let workspace = null
let sourceCatalogue = null
let samples = null

export function tenantHref(hash) {
  return tenantBase + '#' + hash
}

export function tenantSamples() {
  return samples
}

function useWorkspace(data) {
  const same = workspace && workspace.identity.key === data.identity.key && workspace.revision === data.revision
  const view = tenantData(data, sourceCatalogue, same ? samples : null)
  workspace = view.workspace
  catalogue = view.catalogue
  samples = view.samples
  return workspace
}

function checkCommand(body) {
  if (!samples) return
  const { action, data } = body
  const demo = samples.workspace
  if (workspace.projects.some(row => row.sample && row.id === data?.projectId) ||
      (action === 'keys' && (demo.plans.some(row => row.id === data?.subscriptionId) ||
        data?.rows?.some(key => demo.keys.some(row => row.id === key.id)))) ||
      (action === 'subscribe' && data?.items?.some(item => samples.catalogue.packages.some(row => row.id === item.id))) ||
      (action === 'routes' && demo.routes.some(row => row.id === data?.id)) ||
      (action === 'projectUpdate' && data?.type === 'models' && workspace.sampleModels)) {
    throw Error('当前记录仅供查看')
  }
}

export function loginLocation(address = window.location.pathname + window.location.search + window.location.hash) {
  return appBase + '#/auth/login?returnTo=' + encodeURIComponent(address)
}

export async function marketRequest(path, body, { signal, cache } = {}) {
  const hasBody = body !== undefined && body !== null
  const [resource,query] = path.split('?')
  if (hasBody && resource === 'commands') checkCommand(body)
  if (hasBody && resource === 'completions' && (workspace?.sampleExperience ||
      workspace?.routes.some(row => row.sample && row.callId === body.model))) throw Error('当前项目没有可调用的模型')
  if (resource === 'call-example-templates' && catalogue?.sample &&
      catalogue.callExampleCardIds.includes(new URLSearchParams(query).get('card'))) {
    signal?.throwIfAborted()
    const params = new URLSearchParams(query)
    const service = catalogue.services.find(row => row.card_id === params.get('card') && row.id === params.get('service'))
    const protocols = service?.protocols || (service && ['text', 'multimodal'].includes(service.type) ? ['openai'] : [])
    const { callExampleTemplateDefinitions, exampleGatewayFormat } = await import('../../src/admin-v2/call-example-snippets.mjs')
    return { baseUrl:'https://api.example.com/v1', scenarios:callExampleTemplateDefinitions
      .filter(item => protocols.includes(exampleGatewayFormat(item.protocol)?.id))
      .map(({protocol, mode, snippets}) => ({protocol, mode, templates:snippets.filter(row => row.code.trim())})) }
  }
  const response = await fetch(MARKET_BASE + path, {
    credentials: 'same-origin',
    signal,
    cache,
    ...(hasBody && { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-MoMA-Request': '1' }, body: JSON.stringify(body) })
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || data == null) {
    if (response.status === 401) window.location.replace(loginLocation())
    throw Object.assign(new Error(data?.error?.message || '暂时无法连接租户服务'), {
      status: response.status,
      code: data?.error?.code,
      details: data?.error?.details
    })
  }
  if (samples && !hasBody && ['announcements','conversations'].includes(resource) &&
      Array.isArray(data[resource]) && !data[resource].length) {
    const demo = sampleEvents(resource, samples.workspace)
    if (demo) return { ...data, [resource]:demo[resource] }
  }
  return data
}

export async function loadTenant({ allowGuest = false } = {}) {
  let actual
  if (allowGuest) {
    sourceCatalogue = await requestCatalogue()
    actual = sourceCatalogue.account ? await marketRequest('workspace') : null
  } else {
    ;[actual, sourceCatalogue] = await Promise.all([marketRequest('workspace'), requestCatalogue()])
  }
  if (actual) useWorkspace(actual)
  else {
    samples = null
    workspace = null
    catalogue = sourceCatalogue
  }
  return tenantSnapshot()
}

export function tenantSnapshot() {
  return { workspace, catalogue }
}

export function announceMarketChange(action) {
  window.dispatchEvent(new CustomEvent(MARKET_CHANGE, { detail: action }))
}

function requestCatalogue(projectId) {
  const query = new URLSearchParams()
  if (projectId) query.set('project', projectId)
  query.set('includeCallExamples', '1')
  return marketRequest('catalogue?' + query)
}

export async function currentCatalogue(projectId) {
  if (projectId && workspace?.projects.some(row => row.sample && row.id === projectId)) return catalogue
  if (workspace?.identity.spaceId === 'personal' && !sourceCatalogue.projects?.some(row => row.id === projectId)) projectId = undefined
  const data = await requestCatalogue(projectId)
  if (projectId) return tenantCatalogue(data, samples)
  sourceCatalogue = data
  return (catalogue = tenantCatalogue(data, samples))
}

export async function currentWorkspace() {
  return useWorkspace(await marketRequest('workspace'))
}

export async function marketCommand(action, data, { snapshot, operationId = crypto.randomUUID() } = {}) {
  const state = snapshot || await currentWorkspace()
  const { runApprovalCommand } = await import('./approvals.js')
  const result = await runApprovalCommand(approvalReason => marketRequest('commands', {
    approvalReason,
    operationId,
    tenantId: state.identity.tenantId,
    expectedRevision: state.revision,
    action,
    data
  }))
  if (!result.approval && !result.cancelled) announceMarketChange(action)
  return result
}

export async function placeModelOrder(offerIds, snapshot) {
  const state = snapshot || await currentCatalogue()
  if (state.sample) throw Error('当前服务暂不可订购')
  const offers = offerIds.map(id => state.services.find(item => item.id === id && item.canOrder && item.salePriceId))
  if (!offers.length || offers.some(item => !item)) throw Error('模型售价已变化或当前账号无法订购')
  const result = await marketRequest('orders', {
    tenantId: state.tenant.id,
    offerIds,
    salePriceIds: Object.fromEntries(offers.map(item => [item.id, item.salePriceId]))
  })
  announceMarketChange('orders')
  return result
}

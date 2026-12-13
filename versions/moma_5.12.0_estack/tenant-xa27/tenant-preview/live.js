import { appBase } from '../../src/prototype-ui.mjs'
import { runApprovalCommand } from './approvals.js'

const MARKET_BASE = '/api/v1/market/'
export const MARKET_CHANGE = 'moma5120-market-change'
export const tenantBase = appBase + 'tenant/'

let catalogue = null
let workspace = null

export function loginLocation(address = window.location.pathname + window.location.search + window.location.hash) {
  return appBase + '#/auth/login?returnTo=' + encodeURIComponent(address)
}

export async function marketRequest(path, body, { signal, cache } = {}) {
  const hasBody = body !== undefined && body !== null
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
  return data
}

export async function loadTenant({ allowGuest = false } = {}) {
  if (allowGuest) {
    catalogue = await requestCatalogue()
    workspace = catalogue.account ? await marketRequest('workspace') : null
    return { workspace, catalogue }
  }
  const data = await Promise.all([marketRequest('workspace'), requestCatalogue()])
  workspace = data[0]
  catalogue = data[1]
  return { workspace, catalogue }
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
  if (projectId) return requestCatalogue(projectId)
  return (catalogue = await requestCatalogue())
}

export async function currentWorkspace() {
  return (workspace = await marketRequest('workspace'))
}

export async function marketCommand(action, data, { snapshot, operationId = crypto.randomUUID() } = {}) {
  const state = snapshot || await currentWorkspace()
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

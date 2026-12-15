import { buildSampleTenant } from './sample-workspace.mjs'

const empty = rows => Array.isArray(rows) && rows.length === 0
const hasRows = rows => Array.isArray(rows) && rows.length > 0

// Choose the source before search, date ranges and pagination. Keep the server
// session and grants intact even when every list on the screen is empty.
export function tenantData(actual, catalogue, previous, now = Date.now()) {
  const noActivity = empty(actual.requests) && empty(actual.report?.records)
  const noKeys = empty(actual.keys)
  const modelOrders = actual.orders.filter(row => row.marketOrder || row.serviceId || row.offerId)
  const noOrders = empty(modelOrders) && empty(catalogue?.orders)
  const planOrders = [...actual.plans, ...actual.orders.filter(row =>
    (row.packageId || row.billingType === 'plan' || row.billingType === 'coding' || /Plan|预付费|订阅/.test(row.product?.billingMode)) &&
    !actual.plans.some(plan => plan.id === row.id))]
  const noPlans = empty(planOrders)
  const noRoutes = empty(actual.routes)
  const noServices = empty(actual.projectServices)
  const noProjects = empty(actual.projects)
  const initial = actual.systemAdministrator && actual.projects.length === 1 &&
    actual.projects[0].name === '默认项目' && !actual.projects[0].canEdit &&
    !actual.projects[0].tokenBudget && !actual.projects[0].spendBudget && !hasRows(actual.projects[0].modelPermissions) &&
    noActivity && noKeys && noOrders && noPlans && noRoutes && !hasRows(actual.projectAudits) &&
    !hasRows(actual.report?.bills) && !actual.projectServices.some(row => row.authorized || row.ordered)
  const sampleProjects = (noProjects && (actual.canManage || actual.identity.spaceId === 'personal')) || initial
  if (noProjects && !sampleProjects) return {workspace:actual, catalogue, samples:null}
  const projects = sampleProjects ? [] : actual.projects
  const reusable = previous && previous.sourceProjects.length === projects.length &&
    previous.sourceProjects.every((id, index) => id === projects[index].id)
  const samples = reusable ? previous : { ...buildSampleTenant({...actual, projects}, now), sourceProjects:projects.map(row => row.id) }
  const demo = samples.workspace
  const sampleOrganization = actual.canManageOrganization && empty(actual.organization?.members) &&
    !(actual.organization.departments?.length > 1)
  const sampleExperience = ![...actual.projectServices, ...catalogue.services].some(row =>
    row.callable && ['text', 'multimodal'].includes(row.type))
  const workspace = { ...actual, modelOrders, sampleProjects, sampleOrganization, sampleExperience,
    sampleKeys:noKeys, sampleRoutes:noRoutes, sampleModels:noServices, sampleOrders:noOrders, sampleActivity:noActivity }
  if (sampleProjects) {
    workspace.projects = demo.projects
    workspace.projectMembers = demo.projectMembers
  }
  if (sampleOrganization) workspace.organization = demo.organization
  if (noServices) workspace.projectServices = demo.projectServices
  if (noPlans && !actual.internal) workspace.plans = demo.plans
  workspace.planOrders = noPlans ? workspace.plans : planOrders
  if (noRoutes) workspace.routes = demo.routes
  if (noKeys) workspace.keys = demo.keys.filter(key => !key.subscriptionId || noPlans)
  if (noActivity) {
    workspace.activityServices = demo.services
    workspace.requests = demo.requests
    workspace.report = { ...demo.report, bills:hasRows(actual.report.bills) ? actual.report.bills : demo.report.bills }
    if (sampleProjects) workspace.projectBudgets = demo.projectBudgets
    if (!actual.internal && actual.accountBalance == null && !hasRows(actual.report.bills) && noOrders && noPlans) {
      workspace.accountBalance = demo.accountBalance
    }
  }
  if (empty(actual.logKeys) || (noKeys && !actual.logKeys.some(row => row.kind === 'experience'))) {
    workspace.logKeys = [...actual.logKeys, ...demo.logKeys.filter(row => row.kind === 'experience')]
  }
  return {workspace, catalogue:tenantCatalogue(catalogue, samples), samples}
}

export function tenantCatalogue(actual, samples) {
  if (!actual || !samples) return actual
  const market = empty(actual.services) && empty(actual.cards)
  const packages = empty(actual.packages) && !actual.tenant?.internal
  return {
    ...actual,
    ...(market && {sample:true, services:samples.catalogue.services, cards:samples.catalogue.cards,
      callExampleCardIds:samples.catalogue.callExampleCardIds}),
    ...(packages && {packages:samples.catalogue.packages}),
  }
}

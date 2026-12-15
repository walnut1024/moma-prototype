import assert from 'node:assert/strict'
import test from 'node:test'
import { tenantData } from '../tenant-preview/tenant-data.mjs'
import { buildSampleTenant } from '../tenant-preview/sample-workspace.mjs'
import { workspaceSnapshot } from './live-data.mjs'
import { loadTenant, marketRequest, currentCatalogue, currentWorkspace, placeModelOrder, tenantHref } from '../tenant-preview/live.js'

const now = Date.parse('2026-12-14T16:08:00+08:00')
const actual = {
  identity:{ key:'existing-identity', spaceId:'existing-space', tenantId:'existing-space',
    tenantName:'星辉科技', userId:'existing-actor', name:'王成' },
  canManage:true, canManageOrganization:true,
  projects:[{id:'existing-project', name:'默认项目'}],
}

test('mapped samples respect the current identity, per-project permissions and disabled projects', () => {
  const input = {
    ...actual, canManage:false, canManageOrganization:false,
    identity:{...actual.identity, defaultProjectId:'default'},
    profile:{name:'王成',realNameCertification:{status:'已认证'}},
    projects:[
      { id:'review', name:'合同审阅', role:'项目成员', canManage:false, isDefault:false, retainContent:true },
      { id:'default', name:'默认项目', role:'项目管理员', canManage:true, isDefault:true, retainContent:true },
      { id:'private', name:'内部资料', role:'项目管理员', canManage:true, isDefault:false, retainContent:false },
      { id:'paused', name:'旧版客服', role:'项目管理员', canManage:true, isDefault:false, status:'停用' },
      { id:'removed', name:'已删除项目', status:'已删除' },
      { id:'other', name:'其他空间项目', tenantId:'other' },
    ],
    keys:[{id:'existing-key',projectId:'review'}], requests:[{id:'existing-request'}],
  }
  const before = structuredClone(input)
  const {workspace,catalogue} = buildSampleTenant(input,now)
  assert.deepEqual(input,before)
  assert.deepEqual(workspace.identity,input.identity)
  assert.equal(workspace.profile.name,input.profile.name)
  assert.equal(catalogue.tenant.name,input.identity.tenantName)
  assert.equal(workspaceSnapshot(workspace).lastProject,'default')
  assert.equal(workspace.canManage,false)
  assert.equal(workspace.canManageOrganization,false)
  assert.deepEqual(workspace.report.bills,[])
  const metadata = ({id,name,isDefault,role,canManage}) => ({id,name,isDefault,role,canManage})
  assert.deepEqual(workspace.projects.map(metadata),input.projects.slice(0,4).map(metadata))
  assert(workspace.projects.every(row => row.sample && !row.canEdit))
  assert(!workspace.projects[0].tokenBudget && !workspace.projectBudgets.review)
  assert(workspace.requests.some(row => row.requestBody))
  assert(workspace.requests.every(row => (!row.requestBody && !row.responseBody || row.projectId === 'default')
    && row.actorUserId === input.identity.userId && row.id !== 'existing-request'))
  assert(workspace.keys.every(row => row.ownerId === input.identity.userId && row.id !== 'existing-key'))
  for (const rows of [workspace.keys,workspace.logKeys,workspace.requests,workspace.report.records,workspace.plans,workspace.routes]) {
    assert.deepEqual(new Set(rows.map(row => row.projectId)),new Set(['review','default','private']))
    assert(rows.every(row => row.sample))
  }
})

test('personal, enterprise and internal sample projects keep their own usage, roles and billing', () => {
  for (const input of [actual, {...actual,identity:{...actual.identity,spaceId:'personal'}}, {...actual,internal:true}]) {
    const { workspace, catalogue } = buildSampleTenant({...input,projects:[]},now)
    const state = workspaceSnapshot(workspace)
    const personal = input.identity.spaceId === 'personal'
    assert.equal(state.isTenantAdmin, !personal)
    assert.equal(state.projects.length, personal ? 1 : 3)
    assert.equal(state.identity.tenantId, catalogue.tenant.id)
    assert.equal(state.identity.key, input.identity.key)
    assert.equal(state.identity.userId, input.identity.userId)
    assert.equal(state.plans.length, input.internal ? 0 : state.projects.length)
    assert.equal(workspace.report.bills.length > 0, !input.internal)
    assert.equal(catalogue.orders.length, input.internal ? 0 : 4)
    assert(workspace.logKeys.every(key => key.secretPreview.includes('••') && !key.secret))
    for (const rows of [state.projects,state.keys,state.logKeys,state.models,state.services,state.orders,state.plans,state.routes,
      catalogue.cards,catalogue.packages,workspace.report.bills]) {
      assert(rows.every(row => row.sample && !/sample|demo/i.test([row.id,row.callId,row.modelId,row.card_id].join(' '))))
    }
    for (const project of state.projects) {
      assert.equal(project.canEdit,false)
      assert(state.enabled[project.id].length > 0)
      assert(workspace.keys.some(key => key.projectId === project.id))
      assert(workspace.logKeys.some(key => key.projectId === project.id && key.kind === 'experience'))
      assert(workspace.requests.some(row => row.projectId === project.id && row.requestBody))
      assert(workspace.projectBudgets[project.id].tokens > 0)
    }
  }
})

const emptyWorkspace = {
  ...actual, revision:1, keys:[], logKeys:[], projectServices:[], services:[], models:[], orders:[],
  plans:[], routes:[], requests:[], report:{records:[],bills:[]}, organization:{members:[]}, projectMembers:{},
}
const emptyCatalogue = {services:[], cards:[], packages:[], orders:[], account:{id:'original'}}

test('a subscription is never listed as a pay-as-you-go model order', () => {
  const plan = {id:'plan-1', packageId:'monthly', status:'生效中', entitlement:900000, used:123}
  const actual = {...emptyWorkspace,orders:[plan],plans:[plan]}
  const {workspace} = tenantData(actual,emptyCatalogue)
  assert.deepEqual(workspace.plans,[plan])
  assert.deepEqual(workspace.modelOrders,[])
  assert.equal(workspace.sampleOrders,true)
  const snapshot = workspaceSnapshot(workspace)
  assert.equal(snapshot.tenantPlans[0].remain,899877)
  assert.equal(snapshot.projects[0].tokenPlans.length,0)
  const expired = {...plan,status:'已过期'}
  const history = tenantData({...emptyWorkspace,orders:[expired]},emptyCatalogue).workspace
  assert.deepEqual(history.planOrders,[expired])
  assert.deepEqual(history.plans,[])
  const order = {id:'order-1',marketOrder:true,serviceId:'service-1'}
  const mixed = tenantData({...actual,orders:[plan,order]},emptyCatalogue)
  assert.deepEqual(mixed.workspace.modelOrders,[order])
  assert.equal(mixed.workspace.sampleOrders,false)
})

test('empty tenant pages populate on direct entry while real projects, permissions and orders stay intact', async t => {
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  const calls = []
  const actual = structuredClone(emptyWorkspace)
  const catalogue = { ...emptyCatalogue, orders:[{id:'paid'}] }
  globalThis.fetch = async (path, options) => {
    calls.push({path, options})
    return Response.json(path.endsWith('workspace') ? actual : catalogue)
  }
  const {workspace, catalogue:view} = await loadTenant({allowGuest:true})
  assert.deepEqual(workspace.identity, actual.identity)
  assert.deepEqual(workspace.projects, actual.projects)
  assert.equal(workspace.canManage, actual.canManage)
  assert.equal(workspace.sampleOrders, false)
  assert.deepEqual(view.orders, catalogue.orders)
  assert.ok(workspace.requests.length && workspace.keys.length && view.services.length)
  assert.match(tenantHref('/console/experienceCenter'),/tenant\/#\/console\/experienceCenter$/)
  const count = calls.length
  const keys = rows => marketRequest('commands',{action:'keys',data:{rows,projectId:'existing-project'}})
  await assert.rejects(keys([workspace.keys[0]]),/仅供查看/)
  await assert.rejects(placeModelOrder([view.services[0].id],view), /不可订购/)
  await assert.rejects(marketRequest('completions',{model:'abc'}),/没有可调用/)
  assert.equal(calls.length, count)
  await keys([{id:'new-key'}])
  assert.deepEqual(JSON.parse(calls.at(-1).options.body).data.rows,[{id:'new-key'}])
  actual.keys = [{id:'new-key'}]
  actual.requests = [{id:'real-request'}]
  actual.report = {records:[{id:'real-request'}], bills:[{id:'real-bill'}]}
  const updated = await currentWorkspace()
  assert.deepEqual(updated.keys, actual.keys)
  assert.deepEqual(updated.requests, actual.requests)
  assert.deepEqual(updated.report, actual.report)
  assert.ok(updated.routes.length && updated.sampleRoutes)
  assert.deepEqual(await marketRequest('workspace'), actual)
})

test('do not query generated projects, grant access, mask errors or populate a guest session', async t => {
  const originalFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = originalFetch })
  const actual = {...emptyWorkspace, projects:[]}
  let calls = 0
  globalThis.fetch = async path => {
    calls++
    return Response.json(path.endsWith('workspace') ? actual : emptyCatalogue)
  }
  const {workspace,catalogue} = await loadTenant()
  assert.equal(workspace.projects.length,3)
  assert.equal(await currentCatalogue(workspace.projects[0].id),catalogue)
  assert.equal(calls,2)
  actual.canManage = false
  assert.deepEqual((await loadTenant()).workspace,actual)
  globalThis.fetch = async () => Response.json({error:{message:'拒绝访问'}},{status:403})
  await assert.rejects(loadTenant(), /拒绝访问/)
  globalThis.fetch = async () => Response.json({...emptyCatalogue,account:null})
  const guest = await loadTenant({allowGuest:true})
  assert.equal(guest.workspace,null)
  assert.deepEqual(guest.catalogue.services,[])
})

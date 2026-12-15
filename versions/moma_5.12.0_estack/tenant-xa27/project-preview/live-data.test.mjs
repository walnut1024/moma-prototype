import test from 'node:test'
import assert from 'node:assert/strict'
import { modelTrend, projectDetailsInput, projectKeyInput, recentBusinessKeys, workspaceSnapshot } from './live-data.mjs'

const input = {
  identity: { userId: 'user', tenantId: 'tenant', spaceId: 'tenant', key: 'user:tenant' },
  profile: { name: '会员' }, canManage: false, canCreateProject: false, revision: 15,
  projects: [{
    id: 'project', name: '真实项目', status: '正常', role: '项目成员', canManage: false, ownerId: 'owner-user',
    modelPermissions: [{ modelId: 'model' }], createdAt: '2026-12-01T06:00:00Z'
  }, { id: 'deleted', name: '已删除项目', status: '已删除' }],
  projectMembers: { project: [{ id: 'member', name: '会员', role: '项目成员', self: true }] },
  organization: { members: [{ id: 'owner-member', userId: 'owner-user', name: '负责人', status: '已加入' }] },
  models: [{ id: 'model', name: '真实模型' }],
  projectServices: [{ id: 'listing', serviceModelId: 'model', modelKey: 'material', name: '真实模型', type: 'text' }],
  plans: [{ id: 'plan', projectId: 'project', name: '真实套餐', entitlement: 100 }],
  keys: [{ id: 'key', projectId: 'project', ownerId: 'user', name: '仅脱敏', secretPreview: 'sk-v99*****2345',
    status: '有效', createdAt: '2026-12-01T06:00:00Z', modelIds: ['model'], budgetMicros: 95_000_000 }],
  logKeys: [{ id: 'key', name: '仅脱敏' }],
  requests: [{ requestId: 'req', source: '网页端调用', durationMs: 243 }],
  report: { records: [{ id: 'req', requestId: 'req', keyId: 'key', projectId: 'project', modelId: 'model',
    createdAt: '2026-12-01T06:00:00Z', httpStatus: 200, usage: { input: 112, output: 16, cached: 3 },
    charge: { currency: 'CNY', micros: 187_030 } }] }
}

test('attached tenant layout uses authorized workspace records and preserves unknown balances and quotas', () => {
  const view = workspaceSnapshot(input, 'deleted')
  assert.equal(view.actorId, 'member')
  assert.equal(view.isTenantAdmin, false)
  assert.equal(view.lastProject, 'project')
  assert.equal(view.projects.length, 1)
  assert.equal(view.projects[0].role, 'member')
  assert.equal(view.projects[0].ownerMemberId, 'owner-member')
  assert.deepEqual(view.enabled.project, ['model'])
  assert.equal(view.projects[0].tokenPlans[0].remain, null)
  assert.equal(view.keys[0].masked, 'sk-v99*****2345')
  assert.equal(view.records[0].cost, 0.18703)
  assert.equal(view.records[0].cachedInputTokens, 3)
  assert.equal(Object.hasOwn(view.records[0], 'prompt'), false)
  assert.equal(input.projects[0].name, '真实项目')
})

test('project updates preserve durable details and scoped key configuration', () => {
  const view = workspaceSnapshot(input)
  const key = projectKeyInput(view.keys[0])
  assert.equal(key.budgetMicros, 95_000_000)
  assert.deepEqual(key.models, ['model'])
  assert.equal(Object.hasOwn(key, 'secret'), false)
  assert.deepEqual(projectDetailsInput({
    name: '原名称', description: '原描述', retainContent: true, spendBudget: { amountMicros: 1_250_000, warnAt: 90, stop: true }
  }, { name: '新名称' }), { name: '新名称', description: '原描述', retainContent: true, amount: '1.25', warnAt: 90, stop: true })
})

test('trend buckets use only actual successful records and preserve missing days', () => {
  const view = workspaceSnapshot(input)
  const buckets = [
    { start: Date.parse('2026-12-01T00:00:00+08:00') },
    { start: Date.parse('2026-12-02T00:00:00+08:00') }
  ]
  const nameFor = id => view.projectModelNames.get(id)
  assert.deepEqual(modelTrend(view.records, buckets, 'token', nameFor), [{ name: '真实模型', data: [128, null] }])
  assert.deepEqual(modelTrend(view.records, buckets, 'cost', nameFor), [{ name: '真实模型', data: [0.18703, null] }])
  assert.deepEqual(modelTrend([{ ...view.records[0], cost: null }], buckets, 'cost', nameFor), [])
})

test('model details show at most the latest three business keys for the active project', () => {
  const keys = [2,4,3,1].map(at => ({ projectId:'p', at }))
  keys.push({projectId:'other',at:5}, {projectId:'p',at:6,kind:'experience'}, {projectId:'p',at:7,subscriptionId:'plan'},
    {projectId:'p',at:8,billingType:'Token Plan'}, {projectId:'p',at:9,deletedAt:10})
  assert.deepEqual(recentBusinessKeys(keys, 'p').map(key => key.at), [4,3,2])
  assert.deepEqual(recentBusinessKeys(keys, 'other').map(key => key.at), [5])
  assert.deepEqual(recentBusinessKeys(keys, undefined), [])
  assert.equal(keys[0].at, 2)
})

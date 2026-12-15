import assert from 'node:assert/strict'
import test from 'node:test'
import { buildSampleActivity } from '../tenant-preview/sample-activity.mjs'
import { tenantUsageReport, usageReportCSV } from '../../src/tenant-usage-report.mjs'

const now = Date.parse('2026-12-14T19:35:00+08:00')
const project = { id: 'p', name: '合同审阅', status: '正常', canManage: true, retainContent: true }
const models = [{ id: 's', modelId: 'sample-chat', type: 'text' }]
const keys = [
  { id: 'pay', projectId: 'p', billingType: '按量付费', status: '有效' },
  { id: 'plan', projectId: 'p', billingType: 'Token Plan', status: '有效', subscriptionId: 'sub' },
]
const workspace = {
  identity: { tenantId: 'space', userId: 'user' }, canManage: true, projects: [project], projectMembers: { p: [] },
  projectServices: [{ ...models[0], serviceModelId: 's', callId: 'sample-chat', callable: true, salePrices: [
    { unit: 'million_input_tokens', amount: 2_000_000, currency: 'CNY' },
    { unit: 'million_output_tokens', amount: 5_000_000, currency: 'CNY' },
  ] }],
  models, keys, logKeys: keys, plans: [{ id: 'sub', modelIds: ['s'], entitlement: 5_000_000, used: 0 }],
}

test('sample calls, calendar charts, key filtering and exported totals agree', () => {
  const { requests, report, plans, projectBudgets } = buildSampleActivity(workspace, now)
  assert.equal(new Set(requests.map(row => row.requestId)).size, requests.length)
  const dates = requests.map(row => new Date(Date.parse(row.createdAt) + 8 * 3_600_000).toISOString().slice(0,10))
  assert.equal(dates[0], '2026-12-14')
  assert(new Set(dates).size >= 31)
  assert(requests.every(row => Date.parse(row.createdAt) <= now))
  assert(requests.some(row => row.source === '在线体验' && row.requestBody && row.responseBody))
  assert(requests.some(row => row.usage.cached_input_tokens > 0))
  assert(requests.some(row => row.httpStatus === 429))
  assert(requests.some(row => row.httpStatus >= 500))
  let spent = 0, used = 0
  for (const [index, row] of report.records.entries()) {
    const request = requests[index]
    assert.equal(request.requestId, row.requestId)
    if (row.httpStatus !== 200) {
      assert.equal(row.charge, null)
      assert.equal(row.planTokens, undefined)
      continue
    }
    assert.equal(request.usage.total_tokens, row.usage.input + row.usage.output)
    if (row.keyId === 'plan') {
      assert.equal(row.charge, null)
      assert.equal(row.planTokens, request.usage.total_tokens)
      used += row.planTokens
    } else {
      assert.equal(row.charge.micros, row.usage.input * 2 + row.usage.output * 5)
      spent += row.charge.micros
    }
  }
  assert.equal(plans[0].used, used)
  assert.equal(workspace.plans[0].used, 0)
  assert.equal(report.bills.reduce((sum, row) => sum + row.amountMicros, 0), spent)
  assert.equal(projectBudgets.p.spent, spent)
  const scope = { now: new Date(now), models, range: { start: '2026-11-15', end: '2026-12-14' },
    filters: { category: '概览', keyId: 'plan', billing: 'Token Plan' } }
  const trend = tenantUsageReport({ ...scope, records: report.records })
  assert(trend.summary.tokens > 0)
  assert.equal(trend.summary.tokens, trend.summary.planTokens)
  assert.match(usageReportCSV(trend, { ...scope, demo: true }), /sample-chat/)
})

test('sample activity respects Beijing midnight, content visibility and service access', () => {
  const midnight = Date.parse('2026-12-14T00:00:00+08:00')
  const { requests, report } = buildSampleActivity({ ...workspace, internal: true,
    keys: [], plans: [], projects: [{ ...project, retainContent: false }] }, midnight)
  assert(requests.length > 0 && requests.every(row => Date.parse(row.createdAt) <= midnight && !row.requestBody && !row.responseBody))
  assert(report.records.every(row => row.charge === null))
  assert.deepEqual(buildSampleActivity({ ...workspace, projects: [{ ...project, modelPermissions: [] }] }, now).requests, [])
})

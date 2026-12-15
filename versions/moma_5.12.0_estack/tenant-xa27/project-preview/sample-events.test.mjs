import assert from 'node:assert/strict'
import test from 'node:test'
import { approvalRequest } from '../tenant-preview/approvals.js'
import { isReadOnlyHistory, requireWritableWorkspace, sampleEvents, withApprovalRecords } from '../tenant-preview/sample-events.mjs'

const workspace = {
  sample: true, canManage: true,
  identity: { userId: 'owner', name: '周宁', tenantId: 'org', spaceId: 'org', tenantName: '云帆科技' },
  projects: [{ id: 'one', tenantId: 'org', name: '客服', status: '正常', canManage: true }],
  projectMembers: { one: [{ userId: 'other', name: '李青', role: '项目管理员' }] },
  projectServices: [{ id: 'service', serviceModelId: 'service', callId: 'model', name: '文本助手', type: 'text', callable: true }]
}

test('sample notifications stay account scoped and real workspaces receive no sample responses', () => {
  const real = { ...workspace, sample: false }
  for (const path of ['announcements', 'conversations']) assert.equal(sampleEvents(path, real), undefined)
  assert.equal(sampleEvents('announcements', null), undefined)
  const data = sampleEvents('announcements', workspace)
  assert.equal(data.accountId, workspace.identity.userId)
  assert.ok(data.announcements.length && data.announcements.every(item => item.id && item.title && item.body))
  assert.throws(() => requireWritableWorkspace(workspace), /仅供查看/)
  assert.doesNotThrow(() => requireWritableWorkspace(real))
})

test('experience history includes only retained successful text turns for this account and project', () => {
  const turn = { requestId: 'current', source: '在线体验', httpStatus: 200, serviceId: 'service',
    createdAt: '2026-12-14T08:00:00Z', actorUserId: 'owner', tenantId: 'org', projectId: 'one',
    requestBody: '如何修改订单？', responseBody: '打开订单详情，选择修改。' }
  const requests = [turn,
    ...[{ actorUserId: 'other' }, { tenantId: 'other' }, { projectId: 'other' }, { httpStatus: 500 },
      { source: 'API 调用' }, { responseBody: undefined }, { serviceId: 'unknown' }]
      .map((change, index) => ({ ...turn, requestId: String(index), requestBody: '不可见' + index, ...change }))]
  const { conversations } = sampleEvents('conversations', { ...workspace, requests })
  assert.equal(conversations.length, 1)
  assert.ok(conversations[0].readOnly && isReadOnlyHistory(conversations[0].id))
  assert.equal(conversations[0].projectId, turn.projectId)
  assert.equal(isReadOnlyHistory('current'), false)
  const [message] = conversations[0].messages
  assert.equal(message.requestId, turn.requestId)
  assert.equal(message.question, turn.requestBody)
  assert.equal(message.answer, turn.responseBody)
  assert.equal(message.callId, workspace.projectServices[0].callId)
  const projects = [{ ...workspace.projects[0], modelPermissions: [] }]
  assert.deepEqual(sampleEvents('conversations', { ...workspace, projects, requests }).conversations, [])
})

const dashboard = {
  actor: { id: 'owner', name: '周宁' }, canManage: true, canViewAll: true, projects: workspace.projects,
  pendingCount: 0, rules: [{ id: 'project-routing', enabled: true }], available: [], records: [], canRequestModel: false
}

test('only approval records are populated, with read-only progress and no changes to rules or permissions', () => {
  const data = withApprovalRecords(dashboard, workspace)
  assert.deepEqual({ ...data, records: [] }, dashboard)
  assert.equal(data.rules, dashboard.rules)
  assert.equal(data.pendingCount, 0)
  assert.ok(data.records.some(row => row.sampleReview === 'pending'))
  assert.ok(data.records.some(row => row.mine && row.sampleReview === 'execute'))
  assert.ok(data.records.some(row => row.handled))
  for (const row of data.records) {
    assert.equal(row.readOnly, true)
    assert.notDeepEqual(row.before, row.after)
    assert.ok(row.nodes.length && row.history.length)
    assert.notEqual(row.applicantName, row.nodes[0].approverNames[0])
    assert.ok(!row.canApprove && !row.canApply && !row.canWithdraw && !row.canTerminate)
  }
})

test('retain server data for nonempty records, missing grants, another project or a different account', () => {
  const member = { ...dashboard, canManage: false, canViewAll: false, rules: [] }
  for (const data of [member, { ...dashboard, projects: [] }, { ...dashboard, actor: {id: 'another'} },
    { ...dashboard, records: [{id: 'real'}] }, { ...dashboard, records: null }]) {
    assert.equal(withApprovalRecords(data, workspace), data)
  }
  for (const state of [null, { ...workspace, sample: false }, { ...workspace, identity: { ...workspace.identity, spaceId: 'personal' } }]) {
    assert.equal(withApprovalRecords(dashboard, state), dashboard)
  }
  assert.ok(withApprovalRecords({ ...member, available: [{ id:'project-budget' }] }, workspace).records.length)
  assert.ok(withApprovalRecords({ ...dashboard, projects: [] }, workspace, true).records.length)
  assert.equal(withApprovalRecords(member, workspace, true), member)
})

test('approval errors remain visible, read-only decisions never reach fetch and real settings remain editable', async t => {
  const requests = []
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    requests.push(options.method || 'GET')
    return options.method === 'POST' ? Response.json({ saved: true }) :
      Response.json({ error: { message: '无权查看审批' } }, { status: 403 })
  })
  await assert.rejects(approvalRequest(), { status: 403 })
  const { records } = withApprovalRecords(dashboard, workspace)
  await assert.rejects(approvalRequest({ action: 'approve', id: records[0].id }), /仅供查看/)
  assert.deepEqual(await approvalRequest({ action: 'saveRule', ruleId: dashboard.rules[0].id }), { saved: true })
  assert.deepEqual(requests, ['GET', 'POST'])
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { customerPriceRows, experienceTasks, marketModels } from '../../src/service-directory.mjs'
import { projectServiceEnabled } from '../../src/project-access.mjs'
import { activeTenantVersion, autoStrategies } from '../../src/tenant-routing.mjs'
import { buildSampleOffers } from '../tenant-preview/sample-offers.mjs'

const now = Date.parse('2026-12-14T12:00:00+08:00')
const workspace = {
  projects: [{ id: 'a', name: '研发', status: '正常' }, { id: 'b', name: '运营', status: '正常' }],
  identity: { tenantId: 'tenant-001', userId: 'user-001' }, profile: { name: '项目管理员' },
}

test('sample offers connect marketplace cards, order prices, model IDs and plan entitlements', () => {
  const data = buildSampleOffers(workspace, now)
  const { catalogue, services, orders, plans, models } = data
  const groups = marketModels(services, 'all', catalogue.cards.map(card => ({ ...card, modelKey: card.model_id })))
  assert.ok(groups.length && groups.every(group => group.services.length))
  assert.ok(services.some(service => service.canOrder && !service.ordered))
  assert.ok(orders.length && plans.length)
  for (const order of orders) {
    const service = services.find(row => row.id === order.serviceId)
    assert.equal(catalogue.orders.find(row => row.id === order.id).offerId, service.id)
    assert.equal(models.find(row => row.id === service.serviceModelId).modelId, service.callId)
    assert.ok(service.callable && service.ordered)
    const bill = customerPriceRows(order.priceSnapshot, Date.parse(order.createdAt))
    assert.deepEqual(bill, customerPriceRows(service.salePrices, now))
    assert.ok(bill.length && bill.every(item => item.amount > 0 && item.currency === 'CNY'))
  }
  for (const plan of plans) {
    assert.ok(workspace.projects.some(row => row.id === plan.projectId))
    assert.ok(Date.parse(plan.createdAt) <= now && Date.parse(plan.expiresAt) > now)
    const product = catalogue.packages.find(row => row.id === plan.packageId)
    assert.equal(plan.entitlement, product.quota * 10_000)
    assert.deepEqual(plan.modelIds, product.modelIds.map(id => services.find(row => row.modelKey === id).id))
  }
  services[0].salePrices[0].amount = 0
  assert.ok(orders[0].priceSnapshot[0].amount > 0)
  assert.ok(buildSampleOffers(workspace, now).services[0].salePrices[0].amount > 0)
})

test('each active project keeps a current plan and routes when a workspace exceeds the example set', () => {
  const projects = Array.from({length:8}, (_,i) => ({id:'p-' + i, name:'项目' + i, status:'正常'}))
  const { plans, routes } = buildSampleOffers({ ...workspace, projects },now)
  assert.deepEqual(plans.map(row => row.projectId),projects.map(row => row.id))
  assert.equal(new Set(plans.map(row => row.id)).size,projects.length)
  assert(plans.every(row => Date.parse(row.createdAt) <= now && Date.parse(row.expiresAt) > now))
  assert.deepEqual(new Set(routes.map(row => row.projectId)),new Set(projects.map(row => row.id)))
  assert.equal(new Set(routes.map(row => row.id)).size,routes.length)
  assert(!/sample|demo/i.test(JSON.stringify(routes.map(({sample,...route}) => route))))
})

test('presets and automatic routes use enabled text models in each project, including internal workspaces', () => {
  for (const internal of [true, false]) {
    const data = buildSampleOffers({ ...workspace, internal }, now)
    if (internal) {
      assert.deepEqual([data.orders, data.plans, data.catalogue.packages], [[], [], []])
      assert.ok(data.services.every(service => !service.canOrder && !service.salePrices.length))
    }
    for (const project of workspace.projects) {
      const routes = data.routes.filter(row => row.projectId === project.id)
      assert.ok(routes.some(row => row.kind === 'preset'))
      assert.ok(autoStrategies.every(item => routes.some(row => row.callId === item.callId)))
      for (const row of routes) {
        const { models, fallbackModel } = activeTenantVersion(row).config
        if (row.kind === 'auto') assert.ok(models.includes(fallbackModel))
        for (const id of models) {
          const service = data.projectServices.find(item => item.modelKey === id)
          assert.ok(service.callable && projectServiceEnabled(project, service))
          assert.ok(experienceTasks(service).includes('text'))
        }
      }
    }
  }
})

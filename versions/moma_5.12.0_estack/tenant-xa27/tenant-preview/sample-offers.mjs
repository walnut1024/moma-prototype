import { autoStrategies, routeConfiguration } from '../../src/tenant-routing.mjs'
import { marketSamples } from './market-samples.mjs'
import { beijingDayStart } from '../project-preview/demo/format.js'

const DAY = 86_400_000
// Sample retail rates in CNY per million input / output tokens, independent of supplier costs.
const offers = [
  ['glm-5-4', 'GLM', 2, 8, true],
  ['kimi-k3-1-pro', 'Kimi', 3, 9, true],
  ['deepseek-v4-1-flash-1017', 'DeepSeek', 2, 3, true],
  ['qwen4-35b-a3b', 'Qwen', 2.5, 10, true],
  ['ernie-5-5-flash-preview', '文心', 2, 8, false],
  ['minimax-m4', 'MiniMax', 3, 9, false],
]

function sampleServices(internal, now) {
  const effectiveAt = new Date(now - 90 * DAY).toISOString()
  return offers.map(([slug, family, input, output, available], index) => {
    const card = marketSamples.find(row => row.id === 'market-sample-' + slug)
    const id = 'svc-' + slug
    const callId = card.name.toLowerCase().replaceAll(' ', '-')
    const providerId = 'provider-' + card.logo
    const modelKey = 'model-' + slug
    const ordered = !internal && available
    const salePrices = internal ? [] : [input, output].map((rate, i) => ({
      unit: i ? 'million_output_tokens' : 'million_input_tokens',
      amount: rate * 1_000_000, currency: 'CNY', effectiveAt,
    }))
    return {
      sample: true, id, serviceModelId: id, model_service_id: id, callId, call_id: callId, modelId: callId,
      card_id: modelKey, model_id: modelKey, modelKey, canonical_slug: slug,
      name: card.name, type: card.type, description: card.description, sampleLogo: card.logo, sampleSourceId: card.id,
      providerId, provider_id: providerId, providerName: card.provider, provider: card.provider,
      classification: { author: card.provider, series: family }, tags: [...card.tasks],
      profile: {
        author: card.provider, family, releaseDate: card.publishedAt, documentation: card.source,
        detailDescription: card.description, parameters: card.parameters,
        tasks: ['对话', ...card.tasks], inputModalities: [...card.inputModalities], outputModalities: [...card.outputModalities],
      },
      capabilities: { context: card.context, streaming: true, tools: true },
      internal, authorized: internal && available, ordered,
      orderedAt: ordered ? beijingDayStart(now) - (64 - index) * DAY + (571 + index * 85) * 60_000 : null,
      stage: 'formal', canOrder: !internal, callable: available, salePrices,
    }
  })
}

function sampleRoutes({ projects, identity, profile }, services, now) {
  const models = services.filter(row => row.callable).map(row => row.modelKey)
  return projects.flatMap((project,index) => {
    const slot = index % 3
    function route(kind, name, callId, config) {
      const at = new Date(beijingDayStart(now) - (15 + slot * 3 + name.length) * DAY +
        (603 + slot * 29 + name.length * 9) * 60_000).toISOString()
      return {
        sample: true, id: 'route-' + project.id + '-' + name, tenantId: identity.tenantId, projectId: project.id,
        ownerId: identity.userId, kind, name, callId, enabled: true, activeVersion: 1,
        versions: [{ number: 1, at, actor: profile.name, config: routeConfiguration(
          { providers: [], sort: 'default', ...config }, services, kind, true, callId
        ) }],
      }
    }
    return [
      ...autoStrategies.map(({ name, callId, costTier }) => route('auto', name, callId, {
        models: [...models], fallbackModel: models[costTier === 'low' ? 2 : 0], costTier,
      })),
      route('preset', 'customer-support', '@preset/customer-support', {
        models: models.slice(0, 2), label: '售后咨询', description: '根据退换货规则解答商品售后问题。',
        systemPrompt: '先确认订单状态，再说明退换货流程和预计退款时间。', parameters: { temperature: 0.2 },
      }),
      route('preset', 'doc-summary', '@preset/doc-summary', {
        models: models.slice(2), label: '文档摘要', description: '提取文档要点和待办事项。',
        systemPrompt: '提炼核心结论，列出待办事项和负责人。', parameters: { temperature: 0.4 }, sort: 'price',
      }),
    ]
  })
}

function samplePackages(services) {
  return [
    ['token', 'Token Plan 基础版', 39, 1000, false],
    ['team', 'Token Plan 团队版', 129, 5000, false],
    ['coding', 'Coding Plan 专业版', 89, 3000, true],
  ].map(([id, name, price, quota, coding], index) => ({
    sample: true, id: 'pkg-' + id, revision: 1, name, price, quota, coding, displayOrder: index + 1,
    kind: 'subscription', period: 'month', cycles: 1,
    modelIds: services.slice(0, index === 0 ? 3 : 4).map(row => row.modelKey),
  }))
}

export function buildSampleOffers(workspace, now) {
  const { identity, profile, internal = false } = workspace
  const projects = workspace.projects.filter(project => project.status === '正常')
  const { tenantId, userId } = identity
  const services = sampleServices(internal, now)
  const models = services.map(({ id, callId, name, type }) => ({ sample: true, id, modelId: callId, name, type, usageUnit: 'Token' }))
  const orders = services.filter(row => row.ordered).map(row => ({
    sample: true, id: 'order-' + row.id, tenantId, userId, serviceId: row.id, serviceName: row.name, providerName: row.providerName,
    status: '生效中', createdAt: new Date(row.orderedAt).toISOString(), billingType: '按量付费',
    priceSnapshot: row.salePrices.map(price => ({ ...price })),
  }))
  const packages = internal ? [] : samplePackages(services)
  const plans = internal ? [] : projects.map((project, index) => {
    const slot = index % packages.length
    const product = packages[slot]
    const id = 'plan:' + project.id
    const started = beijingDayStart(now) - (21 + slot * 2) * DAY + (595 + slot * 94) * 60_000
    return {
      sample: true, id, orderNo: id, tenantId, userId, projectId: project.id, packageId: product.id, productId: product.id,
      product: { ...product, billingMode: product.coding ? 'Coding Plan' : 'Token Plan' },
      modelIds: services.filter(row => product.modelIds.includes(row.modelKey)).map(row => row.id),
      billingType: product.coding ? 'coding' : 'plan', amount: product.price, status: '生效中',
      entitlement: product.quota * 10_000, quotaUnit: 'Token', used: 0,
      createdAt: new Date(started).toISOString(), expiresAt: new Date(started + 30 * DAY).toISOString(),
    }
  })
  const catalogue = {
    sample: true, tenant: { id: tenantId, name: identity.name, type: profile.type, internal },
    account: { id: userId, name: profile.name }, spaces: [], projects: projects.map(({ id, name }) => ({ sample: true, id, name })),
    services, packages, callExampleCardIds: [],
    cards: services.map(({ card_id, model_id, canonical_slug, name, type, description, sampleLogo, classification, tags, profile, capabilities }) =>
      ({ sample: true, card_id, model_id, canonical_slug, name, type, description, sampleLogo, classification, tags, profile, capabilities, preview: false })),
    orders: orders.map(({ id, serviceId, createdAt }) => ({
      sample: true, id, offerId: serviceId, createdAt: Date.parse(createdAt), stage: 'formal',
      callId: services.find(row => row.id === serviceId).callId,
    })),
  }
  return { catalogue, services, projectServices: services.filter(row => row.callable || row.canOrder),
    models, orders, plans, routes: sampleRoutes({ projects, identity, profile }, services, now) }
}

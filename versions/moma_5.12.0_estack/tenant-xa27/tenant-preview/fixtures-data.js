// 预览 Mock 的共用静态数据：订单、套餐、API Key、配额、智能路由。
// fixtures.js 负责分发逻辑，此文件只放数据，便于各模块会话各自维护。
export const catalog = [['DeepSeek', 'DeepSeek-R1'], ['Qwen', 'Qwen2.5-72B-Instruct']]
const poolId = 'preview-pool'
export const status = { init: true, isCustomer: true, expEnd: false, expireTime: '2027-12-31' }
export const enterpriseKeys = [
  { id: 'experience', name: '在线体验', description: 'zxty' },
  { id: 'example', name: '应用联调示例', description: '本地测试用' }
]
export const personalKeys = [
  { id: 'experience', name: '在线体验', description: 'zxty' },
  { id: 'example', name: '个人应用示例', description: '个人调用测试' }
]
export const personalBusinessKeys = () => personalKeys.filter(key => key.description !== 'zxty')
export const orders = catalog.map(([family, name], i) => ({
  instanceId: 'preview-order-' + i, chaGroupName: name, chaGroupType: '2', domainType: 'TEXT', modelSeries: family,
  ordered: true, resourceStatus: 'BILL_USING', vendorName: '移动云-MoMA', poolId, effectTime: '2026-11-01 09:00:00',
  expireTime: '2027-12-31 23:59:59', scenes: [{ sceneName: '输入 Token', fee: 1 }], feeType: 'BILL'
}))
const planTeams = ['研发团队', '客服团队', '数据分析', '知识库', '运营团队', '开放平台']
export const plans = Array.from({ length: 36 }, (_, i) => ({
  ...orders[0],
  instanceId: 'preview-plan-' + i,
  chaGroupType: '8',
  packageName: planTeams[i % planTeams.length] + ' Token Plan',
  chaGroupName: '团队标准版',
  resourceStatus: 'MONTH_USING',
  remainingResourcePoint: [680000, 260000, 910000, 0, 540000, 1000000][i % planTeams.length],
  totalResourcePoint: 1000000,
  productOrderNum: 'XA-DEMO-' + (i + 1),
  expireTime: '2027-' + String(1 + Math.floor(i / 3)).padStart(2, '0') + '-' + (11 + i % 3) + ' 23:59:59',
  feeType: 'MONTH'
}))
export const personalPlans = [{ ...plans[0], instanceId: 'personal-plan', packageName: '个人基础 Token Plan',
  chaGroupName: '个人基础版', productOrderNum: 'XA-PERSONAL-1', remainingResourcePoint: 170000, totalResourcePoint: 200000 }]
export const enterpriseQuotas = new Map([['example', { tokensPerMinute:60000, tokensPerDay:250000 }]])
export const personalQuotas = new Map()
const makeRoutes = names => names.map((name,i)=>({ id:'route-'+i, endpoint:'preview-route-'+i, name,
  strategy:i?'COST_EFFICIENT':'BALANCED', createdAt:'2026-11-01T09:00:00', enabled:1, alternativeModels:catalog.map(m=>m[1]) }))
export const enterpriseRoutes = makeRoutes(['通用问答', '文档摘要'])
export const personalRoutes = makeRoutes(['个人通用问答'])

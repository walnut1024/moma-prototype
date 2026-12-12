<template>
  <div class="home-overview">
    <section class="home-project" :aria-label="project?.name || $t('menu.welcome')">
      <HomeAccount :project="project" :records="ownRecords" :show-cost="canSeeMoney"
        :budget="canSeeMoney ? budget : null" @edit-budget="budgetOpen = true" />
      <e-modal v-if="project && canSeeMoney" v-model="budgetOpen" title="编辑项目预算"
        :width="520" :mask-closable="false" class-name="workspace-overlay workspace-ui" transfer footer-hide>
        <ProjectBudget v-if="budgetOpen" :project="project" :state="state" :show-heading="false" @saved="budgetOpen = false" />
      </e-modal>
      <UsageMetrics :records="periods.recent" :previous-records="periods.previous" :period="periodLabel"
        :show-cost="canSeeMoney" :resources="resources" @navigate="$emit('navigate', $event)">
        <template #period><HomePeriodSwitch v-model="metricDays" label="指标总览统计周期" /></template>
      </UsageMetrics>
      <e-alert v-if="budget?.stopped || budget?.reached" :type="budget.stopped ? 'error' : 'warning'" show-icon>
        {{ budget.stopped ? '项目已达到月预算的超限阈值，调用已停止。' : budget.spent > budget.amount ? '项目已超出月预算。' : '项目已达到月预算。' }}
        本月已用 {{ money(budget.spent) }} / {{ money(budget.amount) }}
      </e-alert>

      <div class="home-ranking-grid">
        <section v-for="item in rankings" :key="item.metric" class="xa-list" :aria-labelledby="headingId('home-ranking-' + item.metric)">
          <div class="home-card-heading">
            <h3 :id="headingId('home-ranking-' + item.metric)">{{ item.title }} <span class="rank-top-count">Top 5</span></h3>
            <div class="home-ranking-controls">
              <div class="home-rank-switch" role="group" :aria-label="item.title + '维度'">
                <button type="button" :aria-pressed="item.byModel" @click="rankBy[item.metric] = 'model'">按模型</button>
                <button type="button" :aria-pressed="!item.byModel" @click="rankBy[item.metric] = 'key'">按 API Key</button>
              </div>
              <HomePeriodSwitch v-model="rankingDays[item.metric]" :label="item.title + '统计周期'" />
            </div>
          </div>
          <div v-if="item.rows.length" class="home-table-scroll">
            <table class="home-table home-ranking-table" :aria-labelledby="headingId('home-ranking-' + item.metric)">
              <thead><tr>
                <th scope="col">排名</th><th scope="col">{{ item.byModel ? '模型' : 'API Key名称' }}</th>
                <th scope="col" class="numeric">{{ item.amountLabel }}</th><th scope="col" class="ranking-share-column">占比</th>
              </tr></thead>
              <tbody>
                <tr v-for="(row, index) in item.rows" :key="row.id">
                  <td class="rank-position">{{ index + 1 }}</td>
                  <td><e-button type="text" @click="$emit('navigate', 'usage', item.byModel ? { model: row.id } : { key: row.id })">{{ row.name }}</e-button></td>
                  <td class="numeric">{{ item.metric === 'cost' ? money(row.amount) : number(row.amount) }}</td>
                  <td>
                    <div class="rank-share" :title="(project ? '占当前项目近 ' : '占近 ') + rankingDays[item.metric] + ' 天的 ' + row.shareText">
                      <progress aria-hidden="true" :value="row.share" max="1"></progress>
                      <small>{{ row.shareText }}</small>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="table-empty">{{ item.empty }}</p>
        </section>
      </div>

      <section class="xa-list" :aria-labelledby="headingId('home-calls-title')">
        <div class="home-card-heading">
          <h3 :id="headingId('home-calls-title')">最近调用</h3>
          <e-button type="text" @click="$emit('navigate', 'logs')">查看全部日志</e-button>
        </div>
        <div v-if="ownRecords.length" class="home-table-scroll">
          <table class="home-table" :aria-labelledby="headingId('home-calls-title')">
            <thead><tr>
              <th scope="col">调用时间</th><th scope="col">模型</th><th scope="col">调用来源</th><th scope="col">状态</th>
              <th scope="col" class="numeric">Token</th><th v-if="canSeeMoney" scope="col" class="numeric">费用</th><th scope="col">操作</th>
            </tr></thead>
            <tbody>
              <tr v-for="row in ownRecords.slice(0, 5)" :key="row.id">
                <td class="numeric-time">{{ time(row.at) }}</td>
                <td>{{ modelName(row.modelId) }}</td>
                <td>{{ row.source }}</td>
                <td><e-tag :color="row.status === 'success' ? 'success' : row.status === 'failed' ? 'error' : 'warning'" dark>{{ row.status === 'success' ? '成功' : row.status === 'failed' ? '失败' : '已拒绝' }}</e-tag></td>
                <td class="numeric">{{ number((row.input || 0) + (row.output || 0)) }}</td>
                <td v-if="canSeeMoney" class="numeric">{{ money(row.cost) }}</td>
                <td><e-button type="text" @click="$emit('navigate', 'logs', { request: row.id })">详情</e-button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="table-empty">暂无调用记录</p>
      </section>
    </section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import HomeAccount from './HomeAccount.vue'
import HomePeriodSwitch from './HomePeriodSwitch.vue'
import ProjectBudget from './ProjectBudget.vue'
import UsageMetrics from './UsageMetrics.vue'
import { beijingDayStart, budgetSummary, dayMs, money, number, time } from './demo'
import { workspaceModelName as modelName, workspaceState } from './workspaceNavigation'

const props = defineProps({ records: Array, project: Object, state: Object, embedded: Boolean })
defineEmits(['navigate'])
// 个人客户和租户管理员可查看费用，项目管理员与成员只看 Token 与预算状态。
const canSeeMoney = computed(() => !workspaceState.value.internal && (!props.project || props.state?.isTenantAdmin === true))
const headingId = id => props.embedded ? id + '-management' : id
const metricDays = ref(7)
const rankingDays = ref({ requests: 7, cost: 7 })
const ownRecords = computed(() => props.records || [])
const periods = computed(() => {
  const today = beijingDayStart(Date.now())
  const start = today - (metricDays.value - 1) * dayMs
  return {
    recent: ownRecords.value.filter(item => item.at >= start && item.at < today + dayMs),
    previous: ownRecords.value.filter(item => item.at >= start - metricDays.value * dayMs && item.at < start)
  }
})
const periodLabel = computed(() => '对比前 ' + metricDays.value + ' 天 · 北京时间')
const budget = computed(() => props.project ? budgetSummary(props.state, props.project) : null)
const budgetOpen = ref(false)
const resources = computed(() => [
  { action: props.project ? 'models' : 'call', label: '可用模型', icon: 'tokens', count: (workspaceState.value.enabled[props.project?.id || workspaceState.value.lastProject] || []).length },
  { action: 'routes', label: '智能路由策略', icon: 'requests',
    count: (workspaceState.value.routes || []).filter(row => row.projectId === (props.project?.id || workspaceState.value.lastProject)).length },
  {
    action: 'keys', label: '业务 API Key', icon: 'subscription',
    count: workspaceState.value.keys.filter(key => key.projectId === (props.project?.id || workspaceState.value.lastProject)).length
  }
])
const rankBy = ref({ requests: 'model', cost: 'model' })
const shareFormat = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 })

function rankRecords(metric, byModel, days) {
  const rows = new Map()
  const today = beijingDayStart(Date.now())
  const start = today - (days - 1) * dayMs
  let total = 0
  for (const record of ownRecords.value) {
    if (record.at < start || record.at >= today + dayMs) continue
    const amount = metric === 'cost'
      ? (record.status === 'success' ? record.cost : 0)
      : (record.status !== 'rejected' ? 1 : 0)
    if (!(amount > 0)) continue
    const id = byModel ? record.modelId : record.keyId || 'managed'
    const name = byModel ? modelName(id) : props.state?.keys.find(key => key.id === id)?.name || record.keyName
    const row = rows.get(id) || { id, name, amount: 0 }
    row.amount += amount
    total += amount
    rows.set(id, row)
  }
  return [...rows.values()].sort((a, b) => b.amount - a.amount).slice(0, 5).map(row => {
    const share = row.amount / total
    return { ...row, share, shareText: shareFormat.format(share) }
  })
}

const rankingCards = [
  { metric: 'requests', title: '调用量排行', amountLabel: '请求数', empty: '暂无调用记录' },
  { metric: 'cost', title: '费用排行', amountLabel: '费用', empty: '暂无产生费用的调用' }
]
const rankings = computed(() => rankingCards
  .filter(card => canSeeMoney.value || card.metric !== 'cost')
  .map(card => {
    const byModel = rankBy.value[card.metric] === 'model'
    return { ...card, byModel, rows: rankRecords(card.metric, byModel, rankingDays.value[card.metric]) }
  }))
</script>

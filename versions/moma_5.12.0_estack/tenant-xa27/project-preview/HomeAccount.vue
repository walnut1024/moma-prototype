<template>
  <section class="home-account" :aria-label="project ? '项目费用、用量与套餐' : '账户费用、用量与订阅'">
    <div class="welcome-banner">
      <h1 v-if="project">{{ $t('nav.modelData') }}</h1>
      <h1 v-else>{{ $t('welcome.greeting') }} <span class="highlight">{{ $t('welcome.workbench') }}</span></h1>
      <HomeToolbar v-if="!project">
        <template #balance>
          <div class="account-balance" :class="{ 'balance-low': accountBalance < 100 }">
            <img :src="accountBalance >= 100 ? freeBalanceIcon1 : freeBalanceIcon2" alt="" />
            <div>
              <span>{{ $t('welcome.accountBalance') }}</span>
              <strong>{{ accountBalance == null ? '—' : accountBalance.toFixed(2) + balanceUnitLabel }}</strong>
            </div>
          </div>
        </template>
      </HomeToolbar>
    </div>
    <div class="account-cards">
      <section v-if="showCost" class="xa-list cost-card" aria-labelledby="home-month-cost">
        <div class="home-cost-overview" :class="{ 'home-cost-overview--budget': budget }">
          <div>
            <div class="home-card-heading">
              <h2 id="home-month-cost" class="welcome-card-title">{{ $t('welcome.monthlyFee') }}</h2>
            </div>
            <p class="cost-label">{{ $t('welcome.monthEstimate', { month: currentMonth }) }}</p>
            <div class="cost-value">{{ monthCost }}</div>
          </div>
          <section v-if="budget" class="home-budget-summary" aria-labelledby="home-budget-title">
            <div class="home-budget-heading">
              <h3 id="home-budget-title" class="welcome-card-title">项目预算</h3>
              <ProjectBudgetStatus :budget="budget" />
              <e-button type="text" class="home-budget-edit" @click="$emit('edit-budget')">编辑预算</e-button>
            </div>
            <dl class="home-budget-values">
              <div><dt>本月已用</dt><dd>{{ money(budget.spent) }}</dd></div>
              <div><dt>月预算</dt><dd>{{ budget.enabled ? money(budget.amount) : '不限额' }}</dd></div>
            </dl>
          </section>
        </div>
        <div class="home-trend-heading">
          <span>费用趋势</span>
          <HomePeriodSwitch v-model="costDays" label="费用趋势统计周期" />
        </div>
        <div class="home-trend-chart" role="img" :aria-label="costChartLabel">
          <Echart :options="costOptions" />
        </div>
      </section>

      <section class="xa-list usage-card" aria-labelledby="home-payg-usage">
        <div class="home-card-heading">
          <h2 id="home-payg-usage" class="welcome-card-title">{{ $t('welcome.payAsYouGoUsage') }}</h2>
          <button type="button" class="welcome-detail" @click="goToModelMonitor">{{ $t('welcome.viewDetail') }}</button>
        </div>
        <p class="usage-label">文本模型近 {{ usageDays }} 天 Token 消耗量</p>
        <div class="usage-number">{{ tokenTotalText }}</div>
        <div class="home-trend-heading">
          <span>用量趋势</span>
          <HomePeriodSwitch v-model="usageDays" label="用量趋势统计周期" />
        </div>
        <div class="home-trend-chart" role="img" :aria-label="usageChartLabel">
          <Echart :options="usageOptions" />
        </div>
      </section>
    </div>

    <section class="xa-list home-analysis-card" aria-labelledby="home-model-trend-title">
      <div class="home-card-heading">
        <h2 id="home-model-trend-title" class="welcome-card-title">模型趋势与 Token 组成</h2>
        <div class="home-analysis-controls">
          <div class="home-analysis-switch" role="group" aria-label="统计维度">
            <button v-for="dim in analysisDims" :key="dim.value" type="button"
              :aria-pressed="analysisDimension === dim.value" @click="analysisDimension = dim.value">{{ dim.label }}</button>
          </div>
          <div v-if="canSeeMoney" class="home-analysis-switch" role="group" aria-label="趋势指标">
            <button type="button" :aria-pressed="analysisMode === 'token'" @click="analysisMode = 'token'">Token</button>
            <button type="button" :aria-pressed="analysisMode === 'cost'" @click="analysisMode = 'cost'">费用</button>
          </div>
          <HomePeriodSwitch v-model="usageDays" label="分析统计周期" />
          <ModelTrendPicker v-if="showModelTrendSample" v-model="selectedTrendModels" :models="modelTrendSeries" />
        </div>
      </div>
      <p class="analysis-caption">
        近 {{ usageDays }} 天 · 仅统计本人数据 · 缓存命中从输入中拆出
      </p>
      <template v-if="analysisGroups.length">
        <div ref="analysisChart" class="home-analysis-chart">
          <p v-if="showModelTrendSample && !selectedModelSeries.length" class="analysis-selection-empty">{{ t('modelTrend.empty') }}</p>
          <Echart v-else :options="analysisOptions" />
        </div>
        <div class="composition-head">
          <span>Token 组成</span>
          <span class="composition-legend">
            <i class="composition-dot composition-dot--input"></i>输入
            <i class="composition-dot composition-dot--cached"></i>缓存命中
            <i class="composition-dot composition-dot--output"></i>输出
          </span>
        </div>
        <ul class="composition-list">
          <li v-for="row in compositionRows" :key="row.id">
            <div class="composition-line">
              <span class="composition-name" :title="row.name">{{ row.name }}</span>
              <span class="composition-value">{{ formatTokenNum(row.tokens) }} Token{{ canSeeMoney ? ' · ' + money(row.cost) : '' }}</span>
            </div>
            <div class="composition-bar" role="img" :aria-label="row.name + ' 输入 ' + formatTokenNum(row.input) + '，缓存命中 ' + formatTokenNum(row.cached) + '，输出 ' + formatTokenNum(row.output)">
              <i class="composition-seg composition-seg--input" :style="{ width: row.widths.input + '%' }"></i>
              <i class="composition-seg composition-seg--cached" :style="{ width: row.widths.cached + '%' }"></i>
              <i class="composition-seg composition-seg--output" :style="{ width: row.widths.output + '%' }"></i>
            </div>
            <div class="composition-meta">
              <span>输入 {{ formatTokenNum(row.input) }}</span>
              <span>缓存命中 {{ formatTokenNum(row.cached) }}</span>
              <span>输出 {{ formatTokenNum(row.output) }}</span>
            </div>
          </li>
        </ul>
      </template>
      <p v-else class="analysis-empty">近 {{ usageDays }} 天暂无用量数据。</p>
    </section>

    <section class="xa-list home-analysis-card home-cache-card" aria-labelledby="home-cache-title">
      <div class="home-card-heading">
        <h2 id="home-cache-title" class="welcome-card-title">Prompt 缓存分析</h2>
        <span class="analysis-range">近 {{ usageDays }} 天</span>
      </div>
      <div v-if="cacheHasData" class="cache-content">
        <div>
          <div class="cache-metrics">
            <div class="cache-metric">
              <span>缓存命中 Token</span>
              <strong>{{ number(cacheSummary.cachedInputTokens) }}</strong>
            </div>
            <div class="cache-metric">
              <span>缓存命中率</span>
              <strong>{{ cacheRateText }}</strong>
            </div>
            <div v-if="canSeeMoney && cacheSavings !== null" class="cache-metric">
              <span>节省估算</span>
              <strong>{{ money(cacheSavings) }}</strong>
            </div>
          </div>
          <p class="cache-note">{{ canSeeMoney
            ? '节省估算 = 命中 Token × 记录单价，无单价记录不计入。'
            : '费用估算仅租户管理员与个人客户可见。' }}</p>
        </div>
        <div class="cache-top">
          <h3>按模型命中 Top 5</h3>
          <div v-for="(row, index) in cacheTopModels" :key="row.id" class="cache-row">
            <span class="cache-index">{{ index + 1 }}</span>
            <div class="cache-main">
              <div class="cache-line">
                <span class="cache-name" :title="row.name">{{ row.name }}</span>
                <span class="cache-amount">{{ number(row.cached) }}</span>
              </div>
              <div class="cache-bar"><i :style="{ width: row.share * 100 + '%' }"></i></div>
            </div>
            <span class="cache-rate">{{ row.rateText }}</span>
          </div>
        </div>
      </div>
      <p v-else class="analysis-empty">暂无缓存统计</p>
    </section>

    <section v-if="!project" class="xa-list" aria-labelledby="home-token-plan-title">
      <div class="home-card-heading">
        <div class="plan-heading">
          <h3 id="home-token-plan-title">{{ project ? '项目 Token Plan' : $t('welcome.myTokenPlan') }}</h3>
          <span v-if="tokenPlans.length" class="plan-count">{{ tokenPlans.length }}</span>
        </div>
        <div v-if="!project" class="home-plan-actions">
          <e-button type="text" @click="goToOrderTokenPlan">{{ $t('welcome.orderTokenPlan') }} <e-icon type="skip" aria-hidden="true" /></e-button>
          <e-button type="text" @click="goToTokenPlan">{{ $t('welcome.viewMore') }}</e-button>
        </div>
      </div>
      <ul v-if="visiblePlans.length" class="plan-list">
        <li v-for="plan in visiblePlans" :key="plan.id" class="plan-row">
          <span class="plan-name" :title="plan.name">{{ plan.name }}</span>
          <span class="plan-quota">
            {{ $t('welcome.remain') }} <strong>{{ formatTokenNum(plan.remain) }}</strong> / {{ formatTokenNum(plan.total) }}
          </span>
          <progress class="plan-bar" :value="getPlanPercent(plan)" max="100" :aria-label="plan.name + ' ' + $t('welcome.remain')" />
          <span class="plan-expiry">{{ $t('welcome.expiryTime') }} {{ plan.expiryTime || '—' }}</span>
        </li>
      </ul>
      <p v-else class="plan-empty">{{ project ? '当前项目暂无套餐' : $t('welcome.noData') }}</p>
    </section>
  </section>
</template>

<script setup>
import { onMounted, ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import store from '@/store'
import { useAppConfig } from '@/utils/appConfig'
import { pageUrl } from '@moma/shared'
import Echart from '@/views/console/components/Echarts'
import { lineSeries } from '@prototype/line-series.mjs'
import ModelTrendPicker from '@/views/console/components/ModelTrendPicker.vue'
import ProjectBudgetStatus from './ProjectBudgetStatus.vue'
import { rankModelTrendSeries, selectModelTrendSeries } from '@/utils/modelTrendSelection'
import { queryAccountBalance } from '@/api/statisticsCenter'
import freeBalanceIcon1 from '@/assets/img/free-balance1.png'
import freeBalanceIcon2 from '@/assets/img/free-balance2.png'
import HomeToolbar from './HomeToolbar.vue'
import HomePeriodSwitch from './HomePeriodSwitch.vue'
import { modelTrend } from './live-data.mjs'
import { beijingDate, dashboardDays } from './dashboardDates'
import { beijingDayStart, dayMs, metrics, money, number } from './demo'
import { isEnterprise, workspaceLocation, workspaceModelName as modelName, workspaceState } from './workspaceNavigation'

const props = defineProps({ project: Object, records: { type: Array, default: () => [] }, showCost: { type: Boolean, default: true }, budget: Object })
defineEmits(['edit-budget'])

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const userStore = store.userStore
const config = useAppConfig()
const costDays = ref(7)
const usageDays = ref(7)
const analysisChart = ref(null)
const today = beijingDate(Date.now())
const currentBillMonth = today.slice(0, 7)
const currentMonth = Number(today.slice(5, 7))
const accountBalance = ref(null)
const balanceUnit = ref('')
const balanceUnitLabel = computed(() =>
  balanceUnit.value === 'CLOUD_BEAN' ? t('welcome.cloudBean') : t('welcome.yuan')
)
// 金额仅租户管理员与个人客户可见，项目管理员与普通成员只看 Token。
const canSeeMoney = computed(() => props.showCost || !isEnterprise.value)
const analysisDims = [
  { value: 'model', label: '模型' },
  { value: 'key', label: 'API Key' }
]
const analysisDimension = ref('model')
const analysisMode = ref('token')
const percentage = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 })
const scopedCalls = computed(() => {
  const records = props.project ? props.records : workspaceState.value.records
  return records.filter(record => record.status === 'success' && record.at <= Date.now())
})
const billFormat = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const formatCost = value => props.project ? money(value) : '¥ ' + billFormat.format(value)
const monthCost = computed(() => {
  const costs = scopedCalls.value.filter(record => beijingDate(record.at).startsWith(currentBillMonth) && Number.isFinite(record.cost))
  return costs.length ? formatCost(costs.reduce((sum, record) => sum + record.cost, 0)) : '—'
})
const plot = computed(() => {
  const dates = dashboardDays(7)
  const totals = new Map(dates.map(date => [date, { date, cost: null, tokens: 0 }]))
  for (const record of scopedCalls.value) {
    const point = totals.get(beijingDate(record.at))
    if (!point) continue
    if (Number.isFinite(record.cost)) point.cost = (point.cost || 0) + record.cost
    point.tokens += (record.input || 0) + (record.output || 0)
  }
  return [...totals.values()]
})
const usagePoints = computed(() => plot.value.slice(-usageDays.value))
const tokenTotalText = computed(() => formatTokenNum(usagePoints.value.reduce((sum, point) => sum + point.tokens, 0)))
const costChartLabel = computed(() => (props.project ? '项目费用' : '账户费用') + '趋势 · 近 ' + costDays.value + ' 天')
const usageChartLabel = computed(() => '文本模型按量计费用量 · 近 ' + usageDays.value + ' 天')

const analysisRecords = computed(() => {
  const start = beijingDayStart(Date.now()) - (usageDays.value - 1) * dayMs
  return scopedCalls.value.filter(record => record.at >= start)
})

const analysisBuckets = computed(() => {
  const today = beijingDayStart(Date.now())
  return Array.from({ length: usageDays.value }, (_, index) => {
    const start = today - (usageDays.value - 1 - index) * dayMs
    const date = new Date(start + 8 * 3600 * 1000)
    return { start, label: (date.getUTCMonth() + 1) + '/' + date.getUTCDate() }
  })
})

function analysisMeta(record) {
  if (analysisDimension.value === 'key') {
    const id = record.keyId || 'managed'
    const projectKey = props.project ? workspaceState.value.keys.find(key => key.id === id) : null
    return { id, name: projectKey?.name || record.keyName || '系统托管 API Key' }
  }
  return { id: record.modelId || 'unknown', name: modelName(record.modelId) }
}

const analysisGroups = computed(() => {
  const rows = new Map()
  for (const record of analysisRecords.value) {
    const meta = analysisMeta(record)
    let row = rows.get(meta.id)
    if (!row) {
      row = {
        id: meta.id, name: meta.name, tokens: 0, input: 0, output: 0, cached: 0, cost: 0,
        dailyTokens: new Map(), dailyCost: new Map()
      }
      rows.set(meta.id, row)
    }
    const tokens = (record.input || 0) + (record.output || 0)
    const cost = record.cost || 0
    row.tokens += tokens
    row.input += record.input || 0
    row.output += record.output || 0
    row.cached += Number.isFinite(record.cachedInputTokens) ? record.cachedInputTokens : 0
    row.cost += cost
    const day = beijingDayStart(record.at)
    row.dailyTokens.set(day, (row.dailyTokens.get(day) || 0) + tokens)
    row.dailyCost.set(day, (row.dailyCost.get(day) || 0) + cost)
  }
  return [...rows.values()].sort((a, b) => b.tokens - a.tokens)
})

const analysisSeriesRows = computed(() => {
  const groups = analysisGroups.value
  if (groups.length <= 5) return groups
  const other = {
    id: 'other', name: '其他', tokens: 0, input: 0, output: 0, cached: 0, cost: 0,
    dailyTokens: new Map(), dailyCost: new Map()
  }
  for (const row of groups.slice(5)) {
    other.tokens += row.tokens
    other.input += row.input
    other.output += row.output
    other.cached += row.cached
    other.cost += row.cost
    for (const [day, value] of row.dailyTokens) other.dailyTokens.set(day, (other.dailyTokens.get(day) || 0) + value)
    for (const [day, value] of row.dailyCost) other.dailyCost.set(day, (other.dailyCost.get(day) || 0) + value)
  }
  return [...groups.slice(0, 5), other]
})

// 缓存命中本身属于输入 Token，展示时拆成“非缓存输入 + 缓存命中 + 输出”，避免重复计数。
const compositionRows = computed(() => analysisSeriesRows.value.map(row => {
  const cached = Math.min(row.cached, row.input)
  const input = Math.max(0, row.input - cached)
  const total = input + cached + row.output
  return {
    id: row.id, name: row.name, tokens: row.tokens, cost: row.cost,
    input, cached, output: row.output,
    widths: {
      input: total ? (input / total) * 100 : 0,
      cached: total ? (cached / total) * 100 : 0,
      output: total ? (row.output / total) * 100 : 0
    }
  }
}))

const palette = ['#1a6aff', '#6455df', '#12a05c', '#d98200', '#e34d59', '#7d7e87']
const showModelTrendSample = computed(() => analysisDimension.value === 'model' && analysisGroups.value.length > 0)
const selectedTrendModels = ref(null)
const analysisValueMode = computed(() => canSeeMoney.value && analysisMode.value === 'cost' ? 'cost' : 'token')
const modelTrendSeries = computed(() => rankModelTrendSeries(modelTrend(analysisRecords.value, analysisBuckets.value, analysisValueMode.value, modelName)))
const selectedModelSeries = computed(() => selectModelTrendSeries(modelTrendSeries.value, selectedTrendModels.value))

function positionAnalysisTooltip([pointerX, pointerY], _params, _tooltip, _target, { contentSize: [width, height] }) {
  const { left, top } = analysisChart.value.getBoundingClientRect()
  const viewport = document.documentElement
  const gap = 12
  const x = left + pointerX
  const y = top + pointerY
  const maxX = viewport.clientWidth - width - gap
  const maxY = viewport.clientHeight - height - gap
  const besidePointer = x + gap <= maxX ? x + gap : x - width - gap
  return [Math.max(gap, Math.min(besidePointer, maxX)) - left, Math.max(gap, Math.min(y, maxY)) - top]
}

const analysisOptions = computed(() => {
  const mode = analysisValueMode.value
  const days = analysisBuckets.value
  const series = showModelTrendSample.value
    ? selectedModelSeries.value
    : analysisSeriesRows.value.map(row => ({
      name: row.name,
      data: days.map(day => mode === 'cost'
        ? Number((row.dailyCost.get(day.start) || 0).toFixed(6))
        : (row.dailyTokens.get(day.start) || 0))
    }))
  return {
    animation: false,
    grid: { top: 28, right: 12, bottom: 8, left: 8, containLabel: true },
    tooltip: {
      trigger: 'axis',
      appendTo: 'body',
      enterable: true,
      transitionDuration: 0,
      position: positionAnalysisTooltip,
      extraCssText: 'box-sizing: border-box; max-height: calc(100dvh - 24px); max-width: calc(100vw - 24px); overflow: auto;',
      valueFormatter: mode === 'cost' ? value => formatCost(value) : value => number(value) + ' Token'
    },
    legend: { top: 0, right: 0, type: 'scroll', itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12, color: '#666c78' } },
    xAxis: {
      type: 'category',
      data: days.map(day => day.label),
      axisLine: { lineStyle: { color: '#e1e5ee' } },
      axisTick: { show: false },
      axisLabel: { color: '#7d7e87', fontSize: 11 }
    },
    yAxis: {
      type: 'value',
      axisLabel: { show: false },
      splitLine: { lineStyle: { color: '#eef0f4', type: 'dashed' } }
    },
    series: series.map(({ color, ...row }, index) => {
      const itemStyle = { color: color || palette[index % palette.length] }
      return {
        ...row,
        type: 'bar',
        stack: 'total',
        itemStyle,
        emphasis: { itemStyle },
        barMaxWidth: 18
      }
    })
  }
})

const cacheSummary = computed(() => metrics(analysisRecords.value))
const cacheRateText = computed(() => cacheSummary.value.cacheRate === null ? '—' : percentage.format(cacheSummary.value.cacheRate))
const cacheHasData = computed(() => cacheSummary.value.cacheRate !== null && cacheSummary.value.cachedInputTokens > 0)

const cacheTopModels = computed(() => {
  const rows = new Map()
  for (const record of analysisRecords.value) {
    if (!Number.isFinite(record.cachedInputTokens)) continue
    const id = record.modelId || 'unknown'
    const row = rows.get(id) || { id, name: modelName(id), cached: 0, input: 0 }
    row.cached += record.cachedInputTokens
    row.input += record.input || 0
    rows.set(id, row)
  }
  const total = [...rows.values()].reduce((sum, row) => sum + row.cached, 0)
  return [...rows.values()]
    .filter(row => row.cached > 0)
    .sort((a, b) => b.cached - a.cached)
    .slice(0, 5)
    .map(row => ({
      ...row,
      share: total ? row.cached / total : 0,
      rateText: row.input > 0 ? percentage.format(row.cached / row.input) : '—'
    }))
})

// 节省估算仅在费用可见时计算；记录无单价（cost 为 0）时不计入，全部无单价则不展示。
const cacheSavings = computed(() => {
  if (!canSeeMoney.value) return null
  let total = 0
  let priced = false
  for (const record of analysisRecords.value) {
    if (!Number.isFinite(record.cachedInputTokens) || !record.cachedInputTokens) continue
    const tokens = (record.input || 0) + (record.output || 0)
    if (!(record.cost > 0) || !(tokens > 0)) continue
    total += record.cachedInputTokens * (record.cost / tokens)
    priced = true
  }
  return priced && total > 0 ? total : null
})

const fetchAccountBalance = () => {
  const tenantId = userStore.tenantId || ''
  if (!tenantId) return
  queryAccountBalance(tenantId)
    .then((res) => {
      accountBalance.value = Number.isFinite(res?.result?.accountBalance) ? res.result.accountBalance : null
      balanceUnit.value = res?.result?.balanceUnit ?? ''
    })
    .catch(() => {
      accountBalance.value = null
      balanceUnit.value = ''
    })
}
const chartOptions = (points, name, field, color, valueFormatter) => ({
  animation: false,
  grid: { top: 14, right: 20, bottom: 12, left: 20, containLabel: true },
  tooltip: { trigger: 'axis', valueFormatter },
  xAxis: {
    type: 'category', boundaryGap: false, data: points.map(point => point.date.slice(5)),
    axisLine: { lineStyle: { color: '#e1e5ee' } }, axisTick: { show: false },
    axisLabel: { color: '#7d7e87', fontSize: 12 }
  },
  yAxis: {
    type: 'value', min: 0, axisLabel: { show: false },
    splitLine: { lineStyle: { color: '#e1e5ee', type: 'dashed' } }
  },
  series: [{
    ...lineSeries, name, data: points.map(point => point[field]),
    lineStyle: { width: 2, color }, itemStyle: { color }, areaStyle: { opacity: 0.08, color }
  }]
})
const costOptions = computed(() => chartOptions(plot.value.slice(-costDays.value), '费用', 'cost', '#6455df', formatCost))
const usageOptions = computed(() => chartOptions(usagePoints.value, 'Token 用量', 'tokens', '#1a6aff', value => number(value) + ' Token'))

const tokenPlans = computed(() => props.project?.tokenPlans || packagePlans.value)
const packagePlans = computed(() => (workspaceState.value.plans || []).map(plan => ({
  id: plan.id, name: plan.product?.name || plan.name || plan.id, total: plan.entitlement,
  remain: Number.isFinite(plan.used) && plan.entitlement > 0 ? Math.max(0, plan.entitlement - plan.used) : null, expiryTime: plan.expiresAt
})))
const visiblePlans = computed(() => {
  const sorted = [...tokenPlans.value].sort((a, b) => (a.expiryTime || '9999').localeCompare(b.expiryTime || '9999'))
  return props.project ? sorted : sorted.slice(0, 6)
})
const getPlanPercent = (plan) => plan.total > 0 ? Math.max(0, Math.min(100, (plan.remain / plan.total) * 100)) : 0
const formatTokenNum = (num) => {
  if (!Number.isFinite(num)) return '—'
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M'
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K'
  return String(num)
}
const goToModelMonitor = () => {
  router.push(props.project ? workspaceLocation('usage', props.project.id) : { name: 'statisticsList' })
}

const goToTokenPlan = () => {
  router.push({ name: 'orderManageList', query: { outerTab: 'modelSubscribe' } })
}
const goToOrderTokenPlan = () => {
  // 优先当前资源池查询 Token Plan 规格，硬编码呼池 CIDC-RP-48 在私有云环境查不到规格
  const targetPoolId = route.query.poolId || sessionStorage.getItem('pool_id') || ''
  const queryPoolId = targetPoolId || 'CIDC-RP-48'
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=tokenPlanTeam&feeType=month&poolId=${queryPoolId}`, '_blank')
}

onMounted(() => {
  if (props.project) return
  fetchAccountBalance()
})
</script>

<style scoped lang="scss">
.welcome-banner,
.account-balance,
.plan-heading {
  display: flex;
  align-items: center;
}

.welcome-banner {
  justify-content: space-between;
  min-height: 48px;
  gap: 12px 20px;
  flex-wrap: wrap;

  h1 { margin: 0; font-size: 28px; font-weight: 600; line-height: 38px; color: #031129; }
}

.highlight {
  padding: 0 2px;
  background: linear-gradient(to right, #1a6aff, #981cf8);
  background-clip: text;
  color: transparent;
  font-weight: 700;
}

.account-balance {
  justify-content: center;
  gap: 12px;
  padding: 8px 16px 8px 8px;
  border-radius: 16px;
  background: var(--workspace-panel);
  color: #4d0da1;
  font-size: 16px;
  font-weight: 600;
  white-space: nowrap;

  img { width: 32px; height: 32px; }
  strong { margin-left: 5px; font-variant-numeric: tabular-nums; }
  &.balance-low { color: var(--workspace-text); }
  &.balance-low strong { color: var(--workspace-error); }
}

.account-cards {
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  gap: var(--home-card-gap);
}

.account-cards > :only-child { grid-column: 1 / -1; }

.welcome-card-title {
  margin: 0;
  color: #031129;
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.cost-card,
.usage-card { min-height: 266px; }

.cost-label,
.usage-label { margin: 12px 0 8px; }

.cost-label,
.usage-label,
.home-budget-values dt { color: var(--workspace-muted); font-size: 14px; line-height: 20px; }

.cost-value,
.usage-number,
.home-budget-values dd {
  color: #031129;
  font-size: var(--xa-metric-size);
  line-height: var(--xa-metric-leading);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}


.cost-card,
.usage-card {
  display: flex;
  flex-direction: column;

  .home-card-heading { margin-bottom: 0; }
}

.welcome-detail {
  min-height: 32px;
  padding: 0 16px;
  border: 1px solid #dcdfe6;
  border-radius: 16px;
  color: var(--workspace-text);
  background: var(--workspace-panel);
  font: inherit;
  cursor: pointer;

  &:hover { background: #f6f7fb; }
}

.home-trend-heading {
  display: flex; justify-content: space-between; align-items: center; gap: 8px;
  color: #666c78; font-size: 12px; line-height: 18px; margin-top: 12px;
}
.home-trend-heading :deep(.home-period-switch button) {
  min-height: 22px; padding: 1px 7px; font-size: 12px; line-height: 18px;
}
.home-trend-chart { flex: 1 0 112px; height: 112px; margin-top: 12px; }

.home-analysis-card { min-width: 0; }
.home-analysis-card .home-card-heading { margin-bottom: 0; }

.home-analysis-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.home-analysis-switch {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border-radius: 4px;
  background: #f2f4f9;

  button {
    height: 24px;
    padding: 0 8px;
    border: 0;
    border-radius: 3px;
    background: transparent;
    color: #666c78;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;

    &[aria-pressed='true'] { background: #fff; color: #1a6aff; font-weight: 500; }
  }
}

.cost-card { container: cost-card / inline-size; }
.home-cost-overview--budget {
  display: grid;
  grid-template-columns: minmax(0, .8fr) minmax(0, 1.2fr);
  gap: 24px;
  align-items: start;
}
.home-budget-summary { min-width: 0; }
.home-budget-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  min-height: 32px;

  .home-budget-edit { margin-inline-start: auto; min-height: var(--haloe-height-sm, 28px); }
}
.home-budget-values {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin: 12px 0 0;

  dt { margin-bottom: 8px; }
  dd { margin: 0; overflow-wrap: anywhere; }
}
@container cost-card (max-width: 430px) {
  .home-cost-overview--budget { grid-template-columns: minmax(0, 1fr); gap: 16px; }
}

.analysis-caption,
.analysis-range { margin: 8px 0 0; color: #8586a7; font-size: 12px; line-height: 18px; }
.analysis-range { margin: 0; white-space: nowrap; }

.home-analysis-chart { height: 170px; min-width: 0; margin-top: 8px; }
.analysis-selection-empty { display: grid; place-items: center; height: 100%; margin: 0; color: #7d7e87; font-size: 13px; text-align: center; }

.composition-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
  color: #666c78;
  font-size: 12px;
}

.composition-legend { display: inline-flex; align-items: center; gap: 10px; color: #7d7e87; }
.composition-dot { width: 8px; height: 8px; border-radius: 2px; display: inline-block; margin-right: 4px; }

.composition-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;

  li { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
}

.composition-line { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; min-width: 0; }
.composition-name { min-width: 0; overflow: hidden; color: #1f1f21; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.composition-value { flex: 0 0 auto; color: #666c78; font-size: 12px; font-variant-numeric: tabular-nums; }
.composition-bar { display: flex; height: 5px; border-radius: 999px; overflow: hidden; background: #f0f2f7; }
.composition-seg { display: block; height: 100%; }
.composition-dot--input, .composition-seg--input { background: #1a6aff; }
.composition-dot--cached, .composition-seg--cached { background: #168e8b; }
.composition-dot--output, .composition-seg--output { background: #9868c9; }
.composition-meta { display: flex; flex-wrap: wrap; gap: 4px 12px; color: #8586a7; font-size: 11px; font-variant-numeric: tabular-nums; }

.cache-content { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 24px; margin-top: 12px; }
.cache-metrics { display: flex; flex-wrap: wrap; gap: 12px; }
.cache-metric {
  flex: 1 1 104px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;

  span { color: #666c78; font-size: 12px; }
  strong { color: #031129; font-size: 20px; font-weight: 600; line-height: 26px; font-variant-numeric: tabular-nums; }
}

.cache-top { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.cache-top h3 { margin: 0; color: #666c78; font-size: 12px; font-weight: 500; }
.cache-row { display: flex; align-items: center; gap: 8px; min-width: 0; }
.cache-index { width: 16px; flex: 0 0 auto; text-align: center; color: #a0a3ad; font-size: 12px; }
.cache-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
.cache-line { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; min-width: 0; }
.cache-name { min-width: 0; overflow: hidden; color: #1f1f21; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.cache-amount { flex: 0 0 auto; color: #1f1f21; font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; }
.cache-bar { height: 5px; border-radius: 999px; overflow: hidden; background: #f0f2f7; }
.cache-bar i { display: block; height: 100%; border-radius: inherit; background: #1a6aff; }
.cache-rate { flex: 0 0 auto; width: 44px; text-align: right; color: #8586a7; font-size: 11px; font-variant-numeric: tabular-nums; }
.cache-note { margin: 10px 0 0; color: #8586a7; font-size: 11px; line-height: 16px; }

.analysis-empty {
  margin: 16px 0 0;
  padding: 26px 12px;
  border: 1px dashed #e1e5ee;
  border-radius: 10px;
  color: #8586a7;
  font-size: 13px;
  text-align: center;
}

.plan-heading { gap: 8px; }
.home-plan-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px 16px; }
.home-plan-actions :deep(.haloe-btn-text:hover) { color: var(--workspace-link); }

.plan-count {
  padding: 1px 7px;
  border-radius: 10px;
  background: #f0f3f8;
  color: #505b70;
  font-size: 12px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}

.plan-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 24px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.plan-row { min-width: 0; display: grid; gap: 6px; }

.plan-name {
  min-width: 0;
  overflow: hidden;
  color: var(--workspace-text);
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  line-height: 20px;
}

.plan-quota,
.plan-expiry { color: #666c78; font-size: 12px; line-height: 18px; font-variant-numeric: tabular-nums; }

.plan-quota strong { color: var(--workspace-text); font-weight: 600; }
.plan-bar { margin-bottom: 2px; }

.plan-empty { margin: 20px 0; text-align: center; color: #666c78; }

@container (max-width: 810px) {
  .plan-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@container (max-width: 700px) {
  .account-cards,
  .cache-content { grid-template-columns: minmax(0, 1fr); }
  .cost-card { min-height: 0; }
}

@container (max-width: 550px) {
  .plan-list { grid-template-columns: minmax(0, 1fr); }
}
</style>

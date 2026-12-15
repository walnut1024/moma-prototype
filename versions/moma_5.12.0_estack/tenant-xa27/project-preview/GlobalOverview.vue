<template>
  <div class="global-overview">
    <section class="go-hero">
      <header class="go-head">
        <div class="go-head__main">
          <h1 class="go-title">你好 <span class="go-title__accent">{{ state.identity?.name }}</span></h1>
          <p class="go-sub">
            {{ scopeText }}
            <span v-if="updatedAt"> · 更新于 {{ updatedAt }}</span>
          </p>
        </div>
        <div class="go-head__actions">
          <ProjectActivityScope v-if="isEnterprise" />
          <e-button :loading="loading" @click="loadAccountData">刷新</e-button>
        </div>
      </header>

      <section v-if="canSeeMoney" class="go-funds" aria-label="账户资金">
        <div v-if="balance !== null" class="go-fund go-fund--lead">
          <span class="go-fund__label">账户余额</span>
          <strong class="go-fund__value">{{ balanceText }}</strong>
          <span class="go-fund__note">{{ balanceNote }}</span>
        </div>
        <div class="go-fund">
          <span class="go-fund__label">本月费用</span>
          <strong class="go-fund__value">{{ money(monthCost) }}</strong>
          <span class="go-fund__note">按北京时间自然月累计</span>
        </div>
      </section>
    </section>

    <section v-if="isEnterprise" class="go-spaces" aria-labelledby="go-projects-title">
      <div class="go-section__head">
        <div>
          <h2 id="go-projects-title" class="go-section__title">项目空间 <span class="go-count">{{ projectCards.length }}</span></h2>
          <p class="go-section__desc">本月用量按项目汇总，费用仅租户管理员可见。</p>
        </div>
        <div class="go-space-tools">
          <e-input v-model="projectSearch" suffix="search" clearable placeholder="搜索项目空间名称" aria-label="搜索项目空间名称" />
          <e-button v-if="state.canCreateProject" type="primary" icon="add" aria-label="新建项目" @click="cardActions.openProjectForm()">新建项目</e-button>
        </div>
      </div>
      <div v-if="visibleProjects.length" id="go-project-grid" class="go-project-grid">
        <article v-for="item in visibleProjects" :key="item.id" class="go-project" :data-theme="item.theme">
          <div class="space-main" @click="enterProject(item.id)">
            <div class="space-cover">
              <div class="space-title-row">
                <button type="button" class="space-name" :aria-label="'进入' + item.name">
                  <span class="space-name__label">{{ item.name }}</span>
                  <span class="space-chevron" aria-hidden="true"></span>
                </button>
                <span v-if="item.isDefault" class="go-tag">默认</span>
                <span v-if="item.budgetLabel !== '正常'" class="space-status" :data-tone="item.budgetTone">{{ item.budgetLabel }}</span>
              </div>
              <p class="go-project__desc" :title="item.description">{{ item.description || '暂无项目描述' }}</p>
            </div>
            <div class="space-body">
              <dl class="go-project__stats">
                <div><dt>本月 Token</dt><dd>{{ maskToken(item.tokens) }}</dd></div>
                <div><dt>本月调用</dt><dd>{{ number(item.requests) }}</dd></div>
                <div><dt>{{ canSeeMoney ? '本月费用' : '可用模型' }}</dt><dd>{{ canSeeMoney ? money(item.cost) : item.modelCount + ' 个' }}</dd></div>
              </dl>
            </div>
          </div>
          <footer class="space-footer">
            <div class="space-foot-tools">
              <button class="space-action" type="button" @click="openWorkspaceManagement('settings', item.id)">详情</button>
              <button v-if="canPlaceOrder" class="space-action" type="button" @click="router.push({ name: 'workspaceOrder', params: { workspaceId: item.id } })">{{ $t('orderManage.orderNow') }}</button>
              <button v-if="!item.sample && isTenantAdmin && !item.isDefault" class="space-action space-action--delete" type="button" @click="cardActions.askDelete(item.id)">删除项目</button>
            </div>
          </footer>
        </article>
      </div>
      <p v-else class="go-empty">{{ projectSearch.trim() ? '暂无符合条件的项目。' : '暂无可访问的项目空间。' }}</p>
      <button v-if="matchingProjects.length > 3" type="button" class="space-expand" :aria-expanded="expanded" aria-controls="go-project-grid" @click="toggleProjects">
        {{ expanded ? '收起' : '查看全部 ' + matchingProjects.length + ' 个项目空间' }} <OverviewIcon kind="down" width="13" height="13" />
      </button>
      <WorkspaceManagement ref="cardActions" mode="card-actions" :state="state" @navigate="cardNavigate" />
    </section>
    <section v-else class="personal-workspace">
      <h2 class="go-section__title">个人工作空间</h2>
      <button type="button" class="space-enter" @click="router.push({ name: 'modelSquareList' })">进入空间 <OverviewIcon kind="forward" width="13" height="13" /></button>
    </section>
    <section class="go-card go-plans" aria-labelledby="go-plans-title">
      <div class="go-card__head">
        <h2 id="go-plans-title" class="go-section__title">Token Plan 额度 <span class="go-count">{{ tokenPlanCount }}</span></h2>
        <span class="go-card__meta">仅统计额度，不含金额</span>
      </div>
      <div v-if="visiblePlanGroups.length" id="go-plan-groups" class="go-plan-groups">
        <div v-for="group in visiblePlanGroups" :key="group.id" class="go-plan-group">
          <div class="go-plan-group__head">
            <span class="go-plan-group__name" :title="group.name">{{ group.name }}</span>
            <span class="go-plan-group__meta">{{ group.plans.length }} 个套餐</span>
          </div>
          <div v-for="plan in group.plans" :key="plan.id" class="go-plan">
            <OverviewIcon kind="plan" class="go-plan__icon" />
            <div class="go-plan__head">
              <span class="go-plan__name" :title="plan.name">{{ plan.name }}</span>
              <span v-if="plan.expiryTime" class="go-plan__expiry">{{ time(Date.parse(plan.expiryTime)) }} 到期</span>
            </div>
            <div class="go-plan__track" role="img" :aria-label="'剩余 ' + plan.percent + '%'">
              <i :style="{ width: plan.percent + '%' }"></i>
            </div>
            <div class="go-plan__foot">
              <span>剩余 {{ number(plan.remain) }} / 总额 {{ number(plan.total) }}</span>
              <strong>{{ plan.percent }}%</strong>
            </div>
          </div>
        </div>
      </div>
      <p v-else class="go-empty">暂无可用的 Token Plan</p>
      <button v-if="additionalPlanGroupCount" type="button" class="space-expand go-plan-expand"
        :aria-expanded="planGroupsExpanded" aria-controls="go-plan-groups" @click="planGroupsExpanded = !planGroupsExpanded">
        {{ planGroupsExpanded ? '收起' : '展开其余 ' + additionalPlanGroupCount + ' 个项目' }}
        <OverviewIcon kind="down" width="13" height="13" />
      </button>
    </section>

    <div class="go-period-bar">
      <span>以下排行、模型趋势与缓存数据按所选周期统计</span>
      <div class="home-period-switch" role="group" aria-label="统计周期">
        <button v-for="item in ranges" :key="item.value" type="button"
          :aria-pressed="range === item.value" @click="range = item.value">{{ item.label }}</button>
      </div>
    </div>

    <section class="go-card" aria-labelledby="go-rank-title">
      <div class="go-card__head">
        <h2 id="go-rank-title" class="go-section__title"><OverviewIcon kind="distribution" />调用量与费用排行 <span class="go-count">Top 5</span></h2>
        <div class="go-card__controls">
          <div class="home-rank-switch" role="group" aria-label="排行指标">
            <button type="button" :aria-pressed="rankValueMode === 'requests'" @click="rankMetric = 'requests'">调用量</button>
            <button v-if="canSeeMoney" type="button" :aria-pressed="rankValueMode === 'cost'" @click="rankMetric = 'cost'">费用</button>
          </div>
          <div class="home-rank-switch" role="group" aria-label="排行维度">
            <button v-for="dim in dims" :key="dim.value" type="button"
              :aria-pressed="dimension === dim.value" @click="dimension = dim.value">{{ dim.label }}</button>
          </div>
        </div>
      </div>
      <div v-if="rankRows.length" class="go-rank-list">
        <div v-for="(row, index) in rankRows" :key="row.id" class="go-rank-row" :style="{ '--rank-ink': palette[index] }">
          <span class="go-rank-index">{{ index + 1 }}</span>
          <div class="go-rank-main">
            <div class="go-rank-line">
              <span class="go-rank-name" :title="row.name">{{ row.name }}</span>
              <span class="go-rank-amount">{{ rankValueMode === 'cost' ? money(row.amount) : number(row.amount) }}</span>
            </div>
            <div class="go-rank-bar"><i :style="{ width: row.share * 100 + '%' }"></i></div>
          </div>
          <span class="go-rank-share">{{ row.shareText }}</span>
        </div>
      </div>
      <p v-else class="go-empty">{{ rankValueMode === 'cost' ? '当前周期暂无产生费用的调用。' : '当前周期暂无调用记录。' }}</p>
    </section>

    <div class="go-analytics">
      <section class="go-card go-trend-card" aria-labelledby="go-model-trend-title">
        <div class="go-card__head">
          <h2 id="go-model-trend-title" class="go-section__title"><OverviewIcon kind="trend" />模型趋势与 Token 组成</h2>
          <div class="go-card__controls">
            <div v-if="canSeeMoney" class="home-rank-switch" role="group" aria-label="趋势指标">
              <button type="button" :aria-pressed="analysisMode === 'token'" @click="analysisMode = 'token'">Token</button>
              <button type="button" :aria-pressed="analysisMode === 'cost'" @click="analysisMode = 'cost'">费用</button>
            </div>
            <ModelTrendPicker v-if="showModelTrendSample" v-model="selectedTrendModels" :models="modelTrendSeries" />
          </div>
        </div>
        <p class="go-card__desc">
          {{ periodText }} · 按模型统计 · 缓存命中从输入中拆出，按记录字段统计
          <span v-if="updatedAt"> · 更新于 {{ updatedAt }}</span>
        </p>
        <template v-if="analysisGroups.length">
          <div class="go-chart go-chart--analysis">
            <p v-if="showModelTrendSample && !selectedModelSeries.length" class="go-trend-empty">{{ $t('modelTrend.empty') }}</p>
            <Echart v-else :options="analysisOptions" />
          </div>
          <div class="go-composition-head">
            <span>Token 组成</span>
            <span class="go-composition-legend">
              <i class="go-dot go-dot--input"></i>输入
              <i class="go-dot go-dot--cached"></i>缓存命中
              <i class="go-dot go-dot--output"></i>输出
            </span>
          </div>
          <ul class="go-composition">
            <li v-for="row in compositionRows" :key="row.id">
              <div class="go-composition__line">
                <span class="go-composition__name" :title="row.name">{{ row.name }}</span>
                <span class="go-composition__value">{{ maskToken(row.tokens) }} Token{{ canSeeMoney ? ' · ' + money(row.cost) : '' }}</span>
              </div>
              <div class="go-composition__bar" role="img" :aria-label="row.name + ' 输入 ' + maskToken(row.input) + '，缓存命中 ' + maskToken(row.cached) + '，输出 ' + maskToken(row.output)">
                <i class="go-seg go-seg--input" :style="{ width: row.widths.input + '%' }"></i>
                <i class="go-seg go-seg--cached" :style="{ width: row.widths.cached + '%' }"></i>
                <i class="go-seg go-seg--output" :style="{ width: row.widths.output + '%' }"></i>
              </div>
              <div class="go-composition__meta">
                <span>输入 {{ maskToken(row.input) }}</span>
                <span>缓存命中 {{ maskToken(row.cached) }}</span>
                <span>输出 {{ maskToken(row.output) }}</span>
              </div>
            </li>
          </ul>
        </template>
        <p v-else class="go-empty">{{ periodText }}暂无用量数据。</p>
      </section>

      <section class="go-card go-cache-card" aria-labelledby="go-cache-title">
        <div class="go-card__head">
          <h2 id="go-cache-title" class="go-section__title"><OverviewIcon kind="distribution" />Prompt 缓存分析</h2>
          <span class="go-card__meta">{{ periodText }}</span>
        </div>
        <template v-if="cacheHasData">
          <div class="go-cache-metrics">
            <div class="go-cache-metric">
              <span>缓存命中 Token</span>
              <strong>{{ number(cacheSummary.cachedInputTokens) }}</strong>
            </div>
            <div class="go-cache-metric">
              <span>缓存命中率</span>
              <strong>{{ percentage.format(cacheSummary.cacheRate) }}</strong>
            </div>
            <div v-if="canSeeMoney && cacheSavings !== null" class="go-cache-metric">
              <span>节省估算</span>
              <strong>{{ money(cacheSavings) }}</strong>
            </div>
          </div>
          <div class="go-cache-top">
            <h3 class="go-cache-top__title">按模型命中 Top 5</h3>
            <div v-for="(row, index) in cacheTopModels" :key="row.id" class="go-cache-row" :style="{ '--rank-ink': palette[index] }">
              <span class="go-rank-index">{{ index + 1 }}</span>
              <div class="go-rank-main">
                <div class="go-rank-line">
                  <span class="go-rank-name" :title="row.name">{{ row.name }}</span>
                  <span class="go-rank-amount">{{ number(row.cached) }}</span>
                </div>
                <div class="go-rank-bar"><i :style="{ width: row.share * 100 + '%' }"></i></div>
              </div>
              <span class="go-rank-share">{{ row.rateText }}</span>
            </div>
          </div>
          <p class="go-cache-note">{{ canSeeMoney
            ? '节省估算 = 命中 Token × 记录单价，无单价记录不计入。'
            : '费用估算仅租户管理员与个人客户可见。' }}</p>
        </template>
        <p v-else class="go-empty">暂无缓存统计</p>
      </section>
    </div>

  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import WorkspaceManagement from './WorkspaceManagement.vue'
import ProjectActivityScope from './ProjectActivityScope.vue'
import OverviewIcon from './OverviewIcon.vue'
import Echart from '@/views/console/components/Echarts'
import { lineSeries } from '@prototype/line-series.mjs'
import ModelTrendPicker from '@/views/console/components/ModelTrendPicker.vue'
import { rankModelTrendSeries, selectModelTrendSeries } from '@/utils/modelTrendSelection'
import store from '@/store'
import { queryAccountBalance } from '@/api/statisticsCenter'
import { beijingDayStart, budgetSummary, dayMs, metrics, money, number, time } from './demo'
import { projectBudgetStatus } from './demo/budget'
import { modelTrend } from './live-data.mjs'
import { availableWorkspaces, canPlaceOrder, enterWorkspace, filteredProjects, openWorkspaceManagement, goProjectNav, isEnterprise, isTenantAdmin, projectFilterLabel,
  workspaceModelName as modelName, workspaceState } from './workspaceNavigation'

const router = useRouter()
const state = workspaceState
const ranges = [
  { value: 'month', label: '本月' },
  { value: '30', label: '近 30 天' },
  { value: '7', label: '近 7 天' }
]
const dims = [
  { value: 'model', label: '模型' },
  { value: 'key', label: 'API Key' },
  { value: 'project', label: '项目' }
]
const range = ref('month')
const dimension = ref('model')
const rankMetric = ref('requests')
const analysisMode = ref('token')
const expanded = ref(false)
const projectSearch = ref('')
const cardActions = ref(null)
const loading = ref(false)
const balance = ref(null)
const balanceUnit = ref('')
const updatedAt = ref('')

const canSeeMoney = computed(() => !state.value.internal && (isTenantAdmin.value || !isEnterprise.value))
const rankValueMode = computed(() => canSeeMoney.value ? rankMetric.value : 'requests')
const scopeProjects = computed(() => new Set(filteredProjects.value.map(project => project.id)))
const scopeText = computed(() => {
  if (!isEnterprise.value) return '个人账户'
  return projectFilterLabel.value
})
const periodText = computed(() => ranges.find(item => item.value === range.value)?.label || '本月')

const records = computed(() => (state.value.records || []).filter(record =>
  !isEnterprise.value || scopeProjects.value.has(record.projectId)))

function beijingMonthStart(now = Date.now()) {
  const date = new Date(now + 8 * 3600 * 1000)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) - 8 * 3600 * 1000
}

const periodStart = computed(() => {
  if (range.value === 'month') return beijingMonthStart()
  const today = beijingDayStart(Date.now())
  return today - (Number(range.value) - 1) * dayMs
})

const periodRecords = computed(() => records.value.filter(record => record.at >= periodStart.value && record.at <= Date.now()))
const monthRecords = computed(() => records.value.filter(record => record.at >= beijingMonthStart() && record.at <= Date.now()))

const monthCost = computed(() => monthRecords.value.reduce((sum, record) =>
  record.status === 'success' ? sum + (record.cost || 0) : sum, 0))
const percentage = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 })

// 缓存口径与 UsageMetrics 保持一致：仅统计成功且带 cachedInputTokens 的记录。
const cacheSummary = computed(() => metrics(periodRecords.value))
const cacheHasData = computed(() => cacheSummary.value.cacheRate !== null && cacheSummary.value.cachedInputTokens > 0)

const analysisBuckets = computed(() => {
  const today = beijingDayStart(Date.now())
  const days = range.value === 'month'
    ? Math.floor((today - beijingMonthStart()) / dayMs) + 1
    : Number(range.value)
  return Array.from({ length: days }, (_, index) => {
    const start = today - (days - 1 - index) * dayMs
    const date = new Date(start + 8 * 3600 * 1000)
    return { start, label: (date.getUTCMonth() + 1) + '/' + date.getUTCDate() }
  })
})

const analysisGroups = computed(() => {
  const rows = new Map()
  for (const record of periodRecords.value) {
    if (record.status !== 'success') continue
    const id = record.modelId || 'unknown'
    let row = rows.get(id)
    if (!row) {
      row = {
        id, name: modelName(id), tokens: 0, input: 0, output: 0, cached: 0, cost: 0
      }
      rows.set(id, row)
    }
    const tokens = (record.input || 0) + (record.output || 0)
    const cost = record.cost || 0
    row.tokens += tokens
    row.input += record.input || 0
    row.output += record.output || 0
    row.cached += Number.isFinite(record.cachedInputTokens) ? record.cachedInputTokens : 0
    row.cost += cost
  }
  return [...rows.values()].sort((a, b) => b.tokens - a.tokens)
})

const analysisSeriesRows = computed(() => {
  const groups = analysisGroups.value
  if (groups.length <= 5) return groups
  const other = {
    id: 'other', name: '其他', tokens: 0, input: 0, output: 0, cached: 0, cost: 0
  }
  for (const row of groups.slice(5)) {
    other.tokens += row.tokens
    other.input += row.input
    other.output += row.output
    other.cached += row.cached
    other.cost += row.cost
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

const primaryBlue = '#1A6AFF'
const palette = [primaryBlue, '#138782', '#8357c3', '#ba701e', '#bf577d', '#47839e']
const showModelTrendSample = computed(() => analysisGroups.value.length > 0)
const selectedTrendModels = ref(null)
const analysisValueMode = computed(() => canSeeMoney.value && analysisMode.value === 'cost' ? 'cost' : 'token')
const modelTrendSeries = computed(() => rankModelTrendSeries(modelTrend(periodRecords.value, analysisBuckets.value, analysisValueMode.value, modelName)))
const selectedModelSeries = computed(() => selectModelTrendSeries(modelTrendSeries.value, selectedTrendModels.value))
const analysisOptions = computed(() => {
  const mode = analysisValueMode.value
  const days = analysisBuckets.value
  const series = selectedModelSeries.value
  return {
    animation: false,
    color: palette,
    grid: { top: 28, right: 16, bottom: 8, left: 8, containLabel: true },
    tooltip: {
      trigger: 'axis', confine: true, enterable: true, extraCssText: 'max-height: 150px; overflow: auto;',
      valueFormatter: mode === 'cost' ? value => money(value) : value => number(value) + ' Token'
    },
    legend: { top: 0, right: 0, type: 'scroll', icon: 'roundRect', itemWidth: 16, itemHeight: 3, textStyle: { fontSize: 12, color: '#666c78' } },
    xAxis: {
      type: 'category', boundaryGap: false,
      data: days.map(day => day.label),
      axisLine: { lineStyle: { color: '#e1e5ee' } },
      axisTick: { show: false },
      axisLabel: { color: '#7d7e87', fontSize: 11 }
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        color: '#7d7e87', fontSize: 11,
        formatter: mode === 'cost'
          ? value => '¥' + Number(value).toFixed(3)
          : value => value >= 1000000 ? (value / 1000000).toFixed(1) + 'M' : value >= 1000 ? (value / 1000).toFixed(0) + 'K' : value
      },
      splitLine: { lineStyle: { color: '#eef0f4', type: 'dashed' } }
    },
    series: series.map(({ color, ...row }) => ({
      ...row,
      ...lineSeries,
      lineStyle: { width: 2 },
      itemStyle: color ? { color } : undefined,
      stack: 'total',
      areaStyle: { opacity: 0.14 }
    }))
  }
})

const cacheTopModels = computed(() => {
  const rows = new Map()
  for (const record of periodRecords.value) {
    if (record.status !== 'success' || !Number.isFinite(record.cachedInputTokens)) continue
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
  for (const record of periodRecords.value) {
    if (record.status !== 'success' || !Number.isFinite(record.cachedInputTokens) || !record.cachedInputTokens) continue
    const tokens = (record.input || 0) + (record.output || 0)
    if (!(record.cost > 0) || !(tokens > 0)) continue
    total += record.cachedInputTokens * (record.cost / tokens)
    priced = true
  }
  return priced && total > 0 ? total : null
})

const balanceText = computed(() => {
  if (balance.value === null) return '—'
  return balance.value.toFixed(2) + (balanceUnit.value === 'CLOUD_BEAN' ? ' 云豆' : ' 元')
})
const balanceNote = computed(() => isEnterprise.value ? '租户账户可用余额' : '个人账户可用余额')

const projectCards = computed(() => filteredProjects.value.map(project => {
  const monthItems = monthRecords.value.filter(record => record.projectId === project.id)
  const summary = budgetSummary(state.value, project)
  const tokens = state.value.projectBudgets?.[project.id]?.tokens
  const tokenLimit = project.tokenBudget?.limit
  const tokenExhausted = Number.isFinite(tokens) && tokenLimit > 0 && tokens >= tokenLimit
  const percent = summary.enabled && summary.amount > 0
    ? Math.min(100, Math.round((summary.spent / summary.amount) * 100)) : 0
  const inactive = project.status !== '正常'
  const tone = inactive || tokenExhausted || summary.stopped ? 'stopped' : summary.reached ? 'reached' : percent >= summary.stopAt ? 'warning' : 'normal'
  const label = inactive ? project.status : tokenExhausted ? '已达 Token 额度'
    : summary.stopped || summary.reached ? projectBudgetStatus(summary).label : percent >= summary.stopAt ? '接近阈值' : '正常'
  return {
    ...project,
    theme: availableWorkspaces.value.findIndex(item => item.id === project.id) % 3,
    tokens: monthItems.reduce((sum, record) => sum + (record.input || 0) + (record.output || 0), 0),
    requests: monthItems.filter(record => record.status !== 'rejected').length,
    cost: monthItems.reduce((sum, record) => record.status === 'success' ? sum + (record.cost || 0) : sum, 0),
    modelCount: (state.value.enabled?.[project.id] || []).length,
    budgetTone: tone,
    budgetLabel: label
  }
}))

const matchingProjects = computed(() => projectCards.value.filter(project =>
  project.name.toLowerCase().includes(projectSearch.value.trim().toLowerCase())))
const visibleProjects = computed(() => expanded.value ? matchingProjects.value : matchingProjects.value.slice(0, 3))

function cardNavigate(view, query, id) {
  if (view === 'settings') openWorkspaceManagement(view, id, query)
  if (view === 'keys') enterWorkspace(router, id, view, { scope: 'project' })
}

const tokenPlanGroups = computed(() => [
  { id:'tenant', name:'当前租户', tokenPlans:state.value.tenantPlans }, ...filteredProjects.value
]
  .map(project => ({
    id: project.id,
    name: project.name,
    plans: (project.tokenPlans || []).map(plan => {
      const total = Number(plan.total) || 0
      const remain = Number(plan.remain) || 0
      const [prefix, ...nameParts] = plan.name.split(' · ')
      const hasProjectPrefix = prefix === project.name || (project.isDefault && prefix === '默认项目')
      return {
        ...plan,
        name: hasProjectPrefix && nameParts.length ? nameParts.join(' · ') : plan.name,
        total,
        remain,
        percent: total > 0 ? Math.max(0, Math.min(100, Math.round((remain / total) * 100))) : 0
      }
    })
  }))
  .filter(group => group.plans.length))

const tokenPlanCount = computed(() => tokenPlanGroups.value.reduce((sum, group) => sum + group.plans.length, 0))
const planGroupPreviewLimit = 3
const planGroupsExpanded = ref(false)
const visiblePlanGroups = computed(() => planGroupsExpanded.value
  ? tokenPlanGroups.value
  : tokenPlanGroups.value.slice(0, planGroupPreviewLimit))
const additionalPlanGroupCount = computed(() => Math.max(0, tokenPlanGroups.value.length - planGroupPreviewLimit))

watch(filteredProjects, () => {
  planGroupsExpanded.value = false
})

function toggleProjects() {
  expanded.value = !expanded.value
}

function rank(dimensionValue, metric) {
  const rows = new Map()
  let total = 0
  for (const record of periodRecords.value) {
    if (record.status === 'rejected') continue
    const amount = metric === 'cost'
      ? (record.status === 'success' ? (record.cost || 0) : 0)
      : 1
    if (!(amount > 0)) continue
    let id
    let name
    if (dimensionValue === 'model') {
      id = record.modelId
      name = modelName(record.modelId)
    } else if (dimensionValue === 'key') {
      id = record.keyId || 'managed'
      name = state.value.keys.find(key => key.id === id)?.name || record.keyName || '系统托管 API Key'
    } else {
      id = record.projectId
      name = state.value.projects.find(project => project.id === id)?.name || id
    }
    const row = rows.get(id) || { id, name, amount: 0 }
    row.amount += amount
    total += amount
    rows.set(id, row)
  }
  const formatter = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 })
  return [...rows.values()].sort((a, b) => b.amount - a.amount).slice(0, 5).map(row => ({
    ...row,
    share: total ? row.amount / total : 0,
    shareText: formatter.format(total ? row.amount / total : 0)
  }))
}

const rankRows = computed(() => rank(dimension.value, rankValueMode.value))

const maskToken = value => {
  if (value >= 1000000) return (value / 1000000).toFixed(1) + 'M'
  if (value >= 1000) return (value / 1000).toFixed(1) + 'K'
  return String(value || 0)
}

function loadAccountData() {
  updatedAt.value = time(Date.now())
  if (!canSeeMoney.value) return Promise.resolve()
  const tenantId = store.userStore.tenantId || ''
  if (!tenantId) return Promise.resolve()
  loading.value = true
  return queryAccountBalance(tenantId)
    .then(res => {
      balance.value = Number.isFinite(res?.result?.accountBalance) ? res.result.accountBalance : null
      balanceUnit.value = res?.result?.balanceUnit || ''
    })
    .catch(() => { balance.value = null; balanceUnit.value = '' })
    .finally(() => {
      loading.value = false
      updatedAt.value = time(Date.now())
    })
}

function enterProject(id) {
  goProjectNav(router, id)
}

onMounted(loadAccountData)
</script>

<style scoped>
.global-overview {
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: var(--workspace-text, #1f1f21);
}

.go-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.go-title { margin: 0; font-size: 28px; line-height: 38px; font-weight: 600; color: #031129; }
.go-sub { margin: 4px 0 0; font-size: 12px; line-height: 18px; color: #7d7e87; }
.go-head__actions { display: flex; align-items: center; gap: 8px; }


.go-funds {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px;
  padding: 24px; border-radius: 16px; background: #fff;
}
.go-fund { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.go-fund + .go-fund { border-left: 1px solid #eef0f4; padding-left: 20px; }
.go-fund__label { font-size: 12px; color: #666c78; }
.go-fund__value { font-size: 24px; line-height: 32px; font-weight: 600; color: #031129; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.go-fund--lead .go-fund__value { color: #1a6aff; }
.go-fund__note { font-size: 12px; color: #7d7e87; }


.go-section__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.go-section__title { margin: 0; display: flex; align-items: center; gap: 8px; font-size: 16px; line-height: 24px; font-weight: 600; color: #031129; }
.go-section__desc { margin: 4px 0 0; font-size: 12px; color: #7d7e87; }
.go-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: #f2f4f9; color: #666c78; font-size: 12px; font-weight: 400; }

.go-project-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.go-projects-toggle { min-width: 132px; text-align: center; }
.go-project {
  display: flex; flex-direction: column; gap: 12px; padding: 16px 18px;
  background: #fff; border: 1px solid #eef0f4; border-radius: 8px; cursor: pointer;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.go-project:hover, .go-project:focus-visible { border-color: #c9d9ff; box-shadow: 0 4px 14px rgba(31, 31, 33, .06); outline: none; }
.go-project__head { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
.go-project__avatar { width: 34px; height: 34px; flex: 0 0 auto; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; background: rgba(26, 106, 255, .08); color: #1a6aff; font-size: 14px; font-weight: 600; }
.go-project__identity { flex: 1 1 auto; min-width: 0; }
.go-project__title-line { display: flex; align-items: center; gap: 6px; min-width: 0; flex-wrap: wrap; }
.go-project__title { font-size: 14px; font-weight: 600; color: #001129; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.go-project__meta { margin: 3px 0 0; font-size: 12px; color: #7d7e87; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.go-project__desc { margin: 0; font-size: 12px; line-height: 18px; color: #666c78; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 36px; }
.go-project__stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0; padding: 10px 0; border-block: 1px solid #eef0f4; }
.go-project__stats div { min-width: 0; }
.go-project__stats dt { font-size: 12px; color: #7d7e87; }
.go-project__stats dd { margin: 3px 0 0; font-size: 12px; font-weight: 500; color: #1f1f21; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.go-status { display: inline-flex; align-items: center; height: 20px; padding: 0 6px; border-radius: 999px; font-size: 12px; white-space: nowrap; }
.go-status--normal { background: #e8f7ef; color: #12a05c; }
.go-status--warning { background: #fff5e6; color: #d98200; }
.go-status--reached { background: #ffefef; color: #e34d59; }
.go-status--stopped { background: #f2f4f9; color: #7d7e87; }
.go-tag { display: inline-flex; align-items: center; height: 20px; padding: 0 6px; border-radius: 4px; background: #f2f4f9; color: #666c78; font-size: 12px; }

.go-analytics { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 20px; }
.go-card { display: flex; flex-direction: column; gap: 16px; padding: 24px; background: #fff; border-radius: 16px; min-width: 0; }
.go-card__head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.go-card__meta { font-size: 12px; color: #7d7e87; }
.go-card__desc { margin: 0; font-size: 12px; line-height: 18px; color: #7d7e87; }
.go-card__controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.go-chart { height: 240px; min-width: 0; }
.go-chart--analysis { height: 220px; }
.go-trend-empty { display: grid; place-items: center; height: 100%; margin: 0; color: #7d7e87; font-size: 13px; text-align: center; }

.go-rank-list { display: flex; flex-direction: column; gap: 10px; }
.go-rank-row { display: flex; align-items: center; gap: 8px; min-width: 0; }
.go-rank-index {
  display: grid; place-items: center; flex: none; width: 23px; height: 23px; border-radius: 50%;
  color: var(--rank-ink); background: color-mix(in srgb, var(--rank-ink) 10%, white);
  font-size: 12px; font-weight: 650; font-variant-numeric: tabular-nums;
}
.go-rank-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
.go-rank-line { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; min-width: 0; }
.go-rank-name { font-size: 13px; color: #1f1f21; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.go-rank-amount { flex: 0 0 auto; font-size: 13px; font-weight: 500; color: #1f1f21; font-variant-numeric: tabular-nums; }
.go-rank-bar { height: 5px; border-radius: 999px; background: #f0f2f7; overflow: hidden; }
.go-rank-bar i { display: block; height: 100%; border-radius: inherit; background: var(--rank-ink); }
.go-rank-share { flex: 0 0 auto; width: 44px; text-align: right; font-size: 12px; color: #7d7e87; font-variant-numeric: tabular-nums; }
.go-empty { margin: 0; padding: 26px 12px; text-align: center; font-size: 13px; color: #7d7e87; border: 1px dashed #e1e5ee; border-radius: 8px; }

.go-composition-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 12px; color: #666c78; }
.go-composition-legend { display: inline-flex; align-items: center; gap: 10px; color: #7d7e87; }
.go-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 4px; }
.go-dot--input, .go-seg--input { background: #1A6AFF; }
.go-dot--cached { background: #168e8b; }
.go-dot--output { background: #9868c9; }
.go-composition { display: flex; flex-direction: column; gap: 12px; margin: 0; padding: 0; list-style: none; }
.go-composition li { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.go-composition__line { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; min-width: 0; }
.go-composition__name { min-width: 0; font-size: 13px; color: #1f1f21; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.go-composition__value { flex: 0 0 auto; font-size: 12px; color: #666c78; font-variant-numeric: tabular-nums; }
.go-composition__bar { display: flex; height: 8px; border-radius: 999px; overflow: hidden; background: #f0f2f7; }
.go-seg { display: block; height: 100%; }
.go-seg--cached { background: #168e8b; }
.go-seg--output { background: #9868c9; }
.go-composition__meta { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 12px; color: #7d7e87; font-variant-numeric: tabular-nums; }

.go-cache-metrics { display: flex; flex-wrap: wrap; gap: 12px; }
.go-cache-metric { flex: 1 1 120px; min-width: 0; display: flex; flex-direction: column; gap: 4px; padding: 12px 14px; border-radius: 8px; background: #f2f5f9; }
.go-cache-metric span { font-size: 12px; color: #666c78; }
.go-cache-metric strong { font-size: 20px; line-height: 26px; font-weight: 600; color: #031129; font-variant-numeric: tabular-nums; }
.go-cache-top { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.go-cache-top__title { margin: 0; font-size: 12px; font-weight: 500; color: #666c78; }
.go-cache-row { display: flex; align-items: center; gap: 8px; min-width: 0; }
.go-cache-note { margin: 0; font-size: 12px; line-height: 16px; color: #7d7e87; }

.go-plans { gap: 14px; }
.go-plan-expand { align-self: center; }
.go-plan-groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr)); gap: 20px 36px; }
.go-plan-group { display: flex; flex-direction: column; min-width: 0; }
.go-plan-group__head { display: flex; align-items: baseline; gap: 8px; min-width: 0; padding-bottom: 9px; border-bottom: 1px solid #e9edf3; }
.go-plan-group__name { font-size: 13px; font-weight: 600; color: #031129; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.go-plan-group__meta { flex: 0 0 auto; font-size: 12px; color: #7d7e87; }
.go-plan {
  display: grid; grid-template-columns: 32px minmax(0, 1fr); gap: 5px 12px; min-width: 0; padding: 12px 0 4px;
}
.go-plan > :not(.go-plan__icon) { grid-column: 2; }
.go-plan__icon { grid-column: 1; grid-row: 1 / span 3; align-self: center; box-sizing: border-box; width: 32px; height: 32px; padding: 6px; border-radius: 11px; background: #ecf2ff; color: #426fc2; }
.go-plan__head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; min-width: 0; }
.go-plan__name { font-size: 13px; font-weight: 550; color: var(--workspace-text, #1f1f21); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.go-plan__expiry { flex: 0 0 auto; font-size: 12px; color: #7d7e87; }
.go-plan__track { height: 5px; border-radius: 999px; background: #f0f2f7; overflow: hidden; }
.go-plan__track i { display: block; height: 100%; border-radius: inherit; background: #1a6aff; }
.go-plan__foot { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 12px; color: #666c78; font-variant-numeric: tabular-nums; }
.go-plan__foot strong { font-weight: 500; color: #1a6aff; }

@media (max-width: 1120px) {
  .go-project-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .go-analytics { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 860px) {
  .go-funds, .go-project-grid, .go-plan-groups { grid-template-columns: minmax(0, 1fr); }
  .go-fund + .go-fund { border-left: 0; padding-left: 0; border-top: 1px solid #eef0f4; padding-top: 10px; }
}
</style>

<style scoped src="./global-home.css"></style>

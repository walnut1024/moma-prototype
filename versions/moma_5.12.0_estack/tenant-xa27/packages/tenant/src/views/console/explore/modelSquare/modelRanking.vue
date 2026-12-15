<template>
  <main class="ranking-page">
    <section
      class="ranking-board"
      :style="{ backgroundImage: `url(${rankBgSvg})` }"
    >
      <header class="hero">
        <h1>
          {{ $t('explore.modelSquare.rankingModel') }}<span>{{ $t('explore.modelSquare.rankingTitleSuffix') }}</span
          ><em
            ><img
              :src="topTitleSvg"
              class="title-trophy"
              alt=""
          /></em>
        </h1>
      </header>

      <div class="metric-switch">
        <button v-for="metric in ['usage','stability']" :key="metric" :aria-pressed="currentMetric===metric" @click="currentMetric=metric">
          {{ $t('explore.modelSquare.'+metric+'Tab') }}
        </button>
      </div>
      <section
        class="chart-section"
        :aria-label="chartTitle"
      >
        <div class="section-title rank-chart-heading">
          <img
            :src="tokenRankSvg"
            class="title-icon"
            alt=""
          />
          <strong>{{ chartTitle }}</strong>
          <small v-if="!stability">{{ $t(periodDescription) }}</small>
          <small v-else-if="!chartLoading && availableTrendModels.length">{{ stabilityPeriod }}</small>
          <div class="rank-chart-controls">
            <ModelTrendPicker v-if="!chartLoading && availableTrendModels.length" v-model="selectedTrendModels[currentMetric]" :models="availableTrendModels" />
            <e-select v-model="activePeriod" style="width: 90px">
              <e-option v-for="item in periodOptions" :key="item.value" :value="item.value">{{ item.label }}</e-option>
            </e-select>
          </div>
        </div>
        <div class="chart-wrap">
          <Echart
            v-if="!chartLoading && selectedTrendSeries.length"
            height="224px"
            :options="chartOptions"
          />
          <span v-if="!chartLoading && noContinuousRates" class="sparse-trend">{{ $t('explore.modelSquare.stabilitySparse') }}</span>
          <div
            v-if="chartLoading"
            class="state-placeholder chart-loading"
          >
            <e-spin size="large"></e-spin>
          </div>
          <div
            v-if="!chartLoading && !selectedTrendSeries.length"
            class="state-placeholder chart-empty"
          >
            <img
              v-if="!availableTrendModels.length"
              :src="noDataSvg"
              class="no-data-img"
              alt=""
            />
            <span>{{ $t(!availableTrendModels.length ? 'common.noData' : stability ? 'explore.modelSquare.stabilityEmpty' : 'modelTrend.empty') }}</span>
          </div>
        </div>
      </section>

      <section
        class="rank-section"
        :aria-label="rankTitle"
      >
        <div class="rank-header">
          <div class="section-title">
            <img
              :src="hotModelSvg"
              class="title-icon"
              alt=""
            />
            <strong>{{ rankTitle }}</strong>
            <small>{{ $t(stability ? 'explore.modelSquare.stabilityDescription' : 'explore.modelSquare.rankingUsageRankDesc') }}</small>
            <e-tooltip v-if="!stability"
              :content="$t('explore.modelSquare.rankingUsageCallout')"
              placement="top"
              class="hint-tooltip"
            >
              <span class="hint">?</span>
            </e-tooltip>
          </div>
        </div>

        <div
          v-if="rankLoading"
          class="state-placeholder rank-loading"
        >
          <e-spin size="large"></e-spin>
        </div>
        <div
          v-else-if="rankError"
          class="state-placeholder rank-error"
        >
          <p>{{ rankError }}</p>
          <button
            type="button"
            class="retry-btn"
            @click="fetchRankingList"
          >
            {{ $t('common.retry') }}
          </button>
        </div>
        <div
          v-else-if="!rankings.length"
          class="state-placeholder rank-empty"
        >
          <img
            :src="noDataSvg"
            class="no-data-img"
            alt=""
          />
          <span>{{ $t('common.noData') }}</span>
        </div>
        <div
          v-else
          class="rank-list"
        >
          <article
            v-for="model in visibleRankings"
            :key="model.rank"
            class="rank-item"
          >
            <div
              class="rank-medal"
              :class="`rank-${model.rank}`"
            >
              <img
                v-if="model.rank === 1"
                :src="topOneSvg"
                class="rank-badge"
                alt="1"
              />
              <img
                v-else-if="model.rank === 2"
                :src="topTwoSvg"
                class="rank-badge"
                alt="2"
              />
              <img
                v-else-if="model.rank === 3"
                :src="topThreeSvg"
                class="rank-badge"
                alt="3"
              />
              <template v-else>{{ model.rank }}</template>
            </div>
            <div class="model-logo">
              <img v-if="model.sampleLogo" :src="model.sampleLogo" alt="" />
              <template v-else>{{ model.logo }}</template>
            </div>
            <div class="model-info">
              <strong>{{ model.name }}</strong>
              <span>by {{ model.vendor }}</span>
            </div>
            <div class="rank-value usage-value">
              <strong>{{ stability ? model.successRate.toFixed(2)+'%' : formatTokenCount(model.usage) }}</strong>
              <span
                v-if="!stability && model.growthRate != null"
                :class="model.usageTrend"
              >
                <i></i>
                {{ Math.abs(model.growthRate) }}%
              </span>
            </div>
          </article>
        </div>

        <button
          v-if="rankings.length > 10"
          type="button"
          class="more-btn"
          :aria-label="$t('explore.modelSquare.rankingTitle')"
          @click="togglePage"
        >
          <span :class="{ flip: showSecondPage }"></span>
        </button>
      </section>
    </section>
  </main>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import Echart from '@/views/console/components/Echarts'
import ModelTrendPicker from '@/views/console/components/ModelTrendPicker.vue'
import { rankModelTrendSeries, selectModelTrendSeries } from '@/utils/modelTrendSelection'
import { queryTokenRanking, queryTokenTrend } from '@/api/modelSquare'
import { marketSampleLogos } from '@preview/market-sample-logos.js'
import { lineSeries } from '@prototype/line-series.mjs'
import rankBgSvg from '@/assets/img/smartRoute/rankbg.svg'
import topOneSvg from '@/assets/img/smartRoute/topone.svg'
import topTwoSvg from '@/assets/img/smartRoute/toptwo.svg'
import topThreeSvg from '@/assets/img/smartRoute/topthree.svg'
import noDataSvg from '@/assets/img/smartRoute/noData.svg'
import topTitleSvg from '@/assets/img/smartRoute/toptitle.svg'
import tokenRankSvg from '@/assets/img/smartRoute/tokenrank.svg'
import hotModelSvg from '@/assets/img/smartRoute/hotmodel.svg'

const activePeriod = ref('week')

const { t } = useI18n()

const periodDescriptions = {
  today: 'explore.modelSquare.rankingUsageDescToday',
  week: 'explore.modelSquare.rankingUsageDescWeek',
  month: 'explore.modelSquare.rankingUsageDescMonth'
}
const periodDescription = computed(() => periodDescriptions[activePeriod.value] || periodDescriptions.week)

const periodOptions = computed(() => [
  { label: t('explore.modelSquare.rankingPeriodToday'), value: 'today' },
  { label: t('explore.modelSquare.rankingPeriodWeek'), value: 'week' },
  { label: t('explore.modelSquare.rankingPeriodMonth'), value: 'month' }
])

// 排行列表数据
const currentMetric = ref('usage')
const stability = computed(() => currentMetric.value === 'stability')
const chartTitle = computed(() => t(stability.value ? 'explore.modelSquare.stabilityTrend' : 'explore.modelSquare.rankingUsageChartTitle'))
const rankTitle = computed(() => t(stability.value ? 'explore.modelSquare.stabilityTitle' : 'explore.modelSquare.rankingUsageRankTitle'))
const usageRows = ref([])
const rankings = computed(() => stability.value
  ? usageRows.value.filter(row => Number.isFinite(row.successRate))
      .sort((a,b) => b.successRate - a.successRate).map((row,index) => ({...row,rank:index+1}))
  : usageRows.value)
const rankLoading = ref(false)
const rankError = ref('')
const showSecondPage = ref(false)

const togglePage = () => {
  showSecondPage.value = !showSecondPage.value
}

// 图表数据
const chartData = ref(null)
const usageLoading = ref(false)
const chartLoading = computed(() => stability.value ? rankLoading.value : usageLoading.value)
const selectedTrendModels = ref({ usage: null, stability: null })
const stabilityDates = computed(() => rankings.value[0]?.successTrend?.dates || [])
const stabilityPeriod = computed(() => {
  const dates = stabilityDates.value
  if (activePeriod.value === 'today') {
    return t(dates[0]?.includes(':') ? 'explore.modelSquare.stabilityHourly' : 'explore.modelSquare.stabilityToday')
  }
  return dates.length > 1 ? dates[0] + ' – ' + dates.at(-1) : dates[0]
})

const visibleRankings = computed(() => {
  if (showSecondPage.value) return rankings.value.slice(10, 20)
  return rankings.value.slice(0, 10)
})

const hasDataShape = (payload) => {
  if (!payload || typeof payload !== 'object') return false
  return Boolean(
    Array.isArray(payload.list) ||
    Array.isArray(payload.dataRows) ||
    Array.isArray(payload.records) ||
    Array.isArray(payload.rows) ||
    Array.isArray(payload.items) ||
    Array.isArray(payload.rankingList) ||
    Array.isArray(payload.series) ||
    Array.isArray(payload.seriesList) ||
    Array.isArray(payload.dataSeries) ||
    Array.isArray(payload.dates) ||
    Array.isArray(payload.xAxis) ||
    Array.isArray(payload.xAxisData) ||
    Array.isArray(payload.labels)
  )
}

const getPayload = (res) => {
  let payload = res
  for (let i = 0; i < 4; i += 1) {
    if (Array.isArray(payload) || hasDataShape(payload)) return payload
    const nextPayload = payload?.data ?? payload?.result ?? payload?.payload
    if (!nextPayload || nextPayload === payload) return payload
    payload = nextPayload
  }
  return payload
}

const getListFromPayload = (payload) => {
  if (Array.isArray(payload)) return payload
  return payload?.list || payload?.dataRows || payload?.records || payload?.rows || payload?.items || payload?.rankingList || []
}

const getLogoText = (name = '') => {
  const text = String(name).replace(/[^a-zA-Z0-9]/g, '')
  return (text.slice(0, 1) || '').toUpperCase()
}

const normalizeRankingList = (payload) => {
  const list = getListFromPayload(payload)
  if (!list.length) return []

  return list.map((item, index) => {
    const name = item.name || item.modelName || item.model || item.chaGroupName || ''
    const growthRate = item.growthRate ?? item.performanceRatio ?? item.ratio ?? item.changeRate
    const sampleLogo = payload.sample === true && Object.hasOwn(marketSampleLogos, item.sampleLogo)
      ? marketSampleLogos[item.sampleLogo]
      : ''

    return {
      rank: item.rank || item.ranking || item.index || index + 1,
      logo: item.logo || item.logoText || getLogoText(name),
      sampleLogo,
      name,
      vendor: item.vendor || item.providerName || item.provider || '',
      usage: item.usage ?? item.tokenUsage ?? item.totalTokens ?? item.totalToken ?? item.value,
      successRate: item.successRate,
      successTrend: item.successTrend,
      growthRate,
      usageTrend:
        item.performanceTrend ||
        item.trend ||
        (growthRate > 0 ? 'up' : growthRate < 0 ? 'down' : '')
    }
  })
}

const normalizeChartData = (payload) => {
  // 按当前周期选择后端返回的列表字段（后端 v2 多维度：today→hourlyTrend, week→weekDayTrend, month→monthDayTrend；非法值兜底近12周→weeklyTrend）
  const period = activePeriod.value
  const trendList =
    period === 'today'
      ? payload?.hourlyTrend || []
      : period === 'week'
        ? payload?.weekDayTrend || []
        : period === 'month'
          ? payload?.monthDayTrend || []
          : payload?.weeklyTrend || []
  if (Array.isArray(trendList) && trendList.length) {
    const dates = trendList.map((w) => w.date)
    const modelNames = [...new Set(trendList.flatMap((w) => (w.modelBreakdown || []).map((m) => m.modelName)))]
    const series = modelNames.map((name) => ({
      name,
      data: trendList.map((w) => {
        const model = (w.modelBreakdown || []).find((m) => m.modelName === name)
        return model?.totalTokens || 0
      })
    }))
    const hasSeriesData = series.some((s) => Array.isArray(s.data) && s.data.some((v) => Number(v) > 0))
    if (!dates.length || !hasSeriesData) return null
    return { dates, series, colors: payload.colors }
  }

  // 兼容旧格式：{ dates: [...], series: [{ name, data }] }
  const chartPayload = payload?.chartData || payload?.chart || payload
  const chart = Array.isArray(chartPayload) ? { series: chartPayload } : chartPayload || {}
  const series = chart.series || chart.seriesList || chart.dataSeries || []
  const normalizedSeries = Array.isArray(series)
    ? series.map((item, index) => (Array.isArray(item) ? { name: `${t('explore.modelSquare.rankingModelPrefix')}${index + 1}`, data: item } : item))
    : []
  const dates = chart.dates || chart.xAxis || chart.xAxisData || chart.labels || chart.dateList || chart.categories || []
  const hasSeriesData = normalizedSeries.some((item) => Array.isArray(item?.data) && item.data.some((value) => Number(value) > 0))

  if (!dates.length || !hasSeriesData) return null

  return {
    ...chart,
    dates,
    series: normalizedSeries
  }
}

let rankRequest = 0
const fetchRankingList = async () => {
  const request = ++rankRequest
  rankLoading.value = true
  rankError.value = ''
  try {
    const payload = getPayload(await queryTokenRanking(activePeriod.value))
    if (request !== rankRequest) return
    usageRows.value = normalizeRankingList(payload)
  } catch {
    if (request === rankRequest) usageRows.value = []
  } finally {
    if (request === rankRequest) rankLoading.value = false
  }
}

let chartRequest = 0
const fetchChartData = async () => {
  const request = ++chartRequest
  usageLoading.value = true
  try {
    const payload = getPayload(await queryTokenTrend(activePeriod.value))
    if (request !== chartRequest) return
    chartData.value = normalizeChartData(payload)
  } catch {
    if (request === chartRequest) chartData.value = null
  } finally {
    if (request === chartRequest) usageLoading.value = false
  }
}

watch(currentMetric, () => { showSecondPage.value = false })
watch(activePeriod, () => {
  showSecondPage.value = false
  fetchRankingList()
  fetchChartData()
}, { immediate: true })

const formatTokenCount = (value) => {
  if (value == null) return '--'
  const num = Number(value)
  if (num >= 1e12) return `${(num / 1e12).toFixed(1)}T Tokens`
  if (num >= 1e9) return `${(num / 1e9).toFixed(1)}B Tokens`
  if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M Tokens`
  if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K Tokens`
  return `${num.toFixed(0)} Tokens`
}

const seriesColors = ['#4f8bff', '#ffb347', '#ff7fa5', '#66dac1', '#8d9dff', '#f6a4e9', '#8add6d']
const stabilityColors = ['#306aff', '#079d89', '#ef9325', '#8c61db', '#e25b88', '#2090c7', '#88a52c', '#c76539', '#516397']
const availableTrendModels = computed(() => {
  if (stability.value) {
    // Keep the ranking's request-weighted order. Summing bucket percentages would favour longer histories.
    return rankings.value.filter(row => row.successTrend?.data.some(Number.isFinite)).map((row, index) => ({
      name: row.name, data: row.successTrend.data, color: stabilityColors[index % stabilityColors.length]
    }))
  }
  const colors = chartData.value?.colors?.length ? chartData.value.colors : seriesColors
  const series = (chartData.value?.series || []).map((row, index) => ({ ...row, color: colors[index % colors.length] }))
  return rankModelTrendSeries(series)
})
const selectedTrendSeries = computed(() => selectModelTrendSeries(availableTrendModels.value, selectedTrendModels.value[currentMetric.value]))
const noContinuousRates = computed(() => stability.value && selectedTrendSeries.value.length > 0 &&
  !selectedTrendSeries.value.some(({ data }) => data.some((value, i) => Number.isFinite(value) && Number.isFinite(data[i - 1]))))

const chartOptions = computed(() => {
  const series = selectedTrendSeries.value
  const legend = {
    type: 'scroll',
    top: 0,
    left: 50,
    right: 26,
    itemWidth: 8,
    itemHeight: 8,
    itemGap: 24,
    textStyle: { color: '#5e5e65', fontSize: 12 }
  }
  if (stability.value) {
    const dates = stabilityDates.value
    return {
      legend: { ...legend, icon: 'roundRect', itemWidth: 16, itemHeight: 3 },
      grid: { top: 42, right: 24, bottom: 26, left: 48 },
      tooltip: {
        trigger: 'axis', confine: true, order: 'valueDesc',
        valueFormatter: value => Number.isFinite(value) ? value.toFixed(2) + '%' : '—'
      },
      xAxis: {
        type: 'category', data: dates, boundaryGap: dates.length === 1,
        axisTick: { show: false }, axisLine: { lineStyle: { color: '#8fb2ff' } },
        axisLabel: { color: '#7d879b', fontSize: 11, hideOverlap: true,
          formatter: value => value.length === 10 ? value.slice(5) : value }
      },
      yAxis: {
        type: 'value', max: 100, min: ({ min }) => Math.max(0, Math.floor(min - 0.3)),
        minInterval: 1, axisLabel: { color: '#7d879b', fontSize: 11, formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#d8e3f7', type: 'dashed' } }
      },
      series: series.map(({ name, data, color }) => ({
        ...lineSeries, name, data, connectNulls: false, itemStyle: { color }, emphasis: { focus: 'series' }
      }))
    }
  }
  if (!chartData.value) return {}
  const { dates = [], unit, yName } = chartData.value
  return {
    legend,
    grid: {
      top: 50,
      right: 26,
      bottom: 26,
      left: 50
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      enterable: true,
      backgroundColor: '#fff',
      borderWidth: 1,
      borderColor: '#e5ebf6',
      padding: 12,
      extraCssText: 'box-shadow: 0 8px 24px rgba(0,0,0,0.12); background: #fff;',
      textStyle: {
        color: '#1c2740',
        fontSize: 12
      },
      axisPointer: {
        type: 'shadow',
        shadowStyle: {
          color: 'rgba(78, 122, 255, 0.08)'
        }
      },
      formatter(params) {
        if (!Array.isArray(params) || !params.length) return ''
        const fmtUsage = (v) => {
          const num = Number(v)
          if (num >= 1e12) return `${(num / 1e12).toFixed(1)}T`
          if (num >= 1e9) return `${(num / 1e9).toFixed(1)}B`
          if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`
          if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`
          return `${num.toFixed(0)}`
        }
        // 按数值从大到小排序展示
        const visibleParams = params.filter((p) => Number(p.value) > 0).sort((a, b) => Number(b.value) - Number(a.value))
        if (!visibleParams.length) return ''
        const title = `<div style="font-weight:600;margin-bottom:4px">${params[0].axisValue}</div>`
        const rows = visibleParams
          .map(
            (p) =>
              `<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;line-height:22px">` +
              `<span style="display:flex;align-items:center;gap:4px">` +
              `<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${p.color}"></span>` +
              `${p.seriesName}</span>` +
              `<span style="font-weight:600">${fmtUsage(p.value)}${unit || ''}</span></div>`
          )
          .join('')
        const total = visibleParams.reduce((sum, p) => sum + (Number(p.value) || 0), 0)
        const totalRow =
          `<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;line-height:22px;border-top:1px solid #e5ebf6;margin-top:4px;padding-top:4px">` +
          `<span style="font-weight:600">${t('explore.modelSquare.rankingTotal')}</span>` +
          `<span style="font-weight:600">${fmtUsage(total)}${unit || ''}</span></div>`
        const scrollableRows = `<div style="max-height:160px;overflow-y:auto;padding-right:12px">${rows}</div>`
        return `${title}${scrollableRows}${totalRow}`
      }
    },
    xAxis: {
      type: 'category',
      data: dates,
      axisTick: {
        show: false
      },
      axisLine: {
        lineStyle: {
          color: '#8fb2ff'
        }
      },
      axisLabel: {
        color: '#8a95aa',
        fontSize: 11,
        hideOverlap: true,
        formatter: (value) => {
          // today 维度整点桶标签（如 2026-10-15 09:00）仅显示小时，避免 X 轴拥挤
          return /^\d{4}-\d{2}-\d{2} \d{2}:00$/.test(value) ? `${value.slice(11, 13)}时` : value
        }
      }
    },
    yAxis: {
      type: 'value',
      min: 0,
      name: yName || t('explore.modelSquare.rankingYNameUsage'),
      nameTextStyle: {
        color: '#1f2a44',
        fontSize: 11,
        align: 'left',
        padding: [0, 0, 4, -36]
      },
      axisLabel: {
        color: '#8a95aa',
        formatter: (value) => {
          if (value >= 1e12) return `${(value / 1e12).toFixed(0)}T`
          if (value >= 1e9) return `${(value / 1e9).toFixed(0)}B`
          if (value >= 1e6) return `${(value / 1e6).toFixed(0)}M`
          if (value >= 1e3) return `${(value / 1e3).toFixed(0)}K`
          return value
        }
      },
      splitLine: {
        lineStyle: {
          color: '#d8e3f7',
          type: 'dashed'
        }
      }
    },
    series: series.map((item, index) => ({
      name: item.name,
      type: 'bar',
      stack: 'total',
      barMaxWidth: 24,
      emphasis: {
        focus: 'series'
      },
      itemStyle: {
        color: item.color,
        borderRadius: index === series.length - 1 ? [3, 3, 0, 0] : 0
      },
      data: item.data
    }))
  }
})
</script>

<style scoped lang="scss">
.metric-switch { display:flex; justify-content:center; gap:46px; margin-bottom:36px; }
.metric-switch button { position:relative; padding:0 0 6px; border:0; background:none; color:#303442; font-size:14px; line-height:21px; cursor:pointer; }
.metric-switch button[aria-pressed=true] { color:#1f1f21; font-weight:600; }
.metric-switch button[aria-pressed=true]::after {
  content:''; position:absolute; width:46px; height:3px; left:50%; bottom:0;
  transform:translateX(-50%); border-radius:3px; background:linear-gradient(90deg,#9a32fd,#2366ff);
}
.ranking-page {
  height: 100%;
  overflow: auto;
  padding: var(--xa-card-padding);
  background: var(--xa-page-background);
}

.ranking-board {
  position: relative;
  min-height: 100%;
  padding: 0 108px 34px;
  overflow: hidden;
  background-color: #fff;
  background-size: 100% auto;
  background-position: top center;
  background-repeat: no-repeat;
  border-radius: var(--xa-card-radius);
}

.ranking-board::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 100%;
  background: linear-gradient(to bottom, transparent 15%, #fff 25%);
  pointer-events: none;
}

.ranking-board > * {
  position: relative;
  z-index: 1;
}

.hero {
  position: relative;
  height: 92px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 8px 8px 0 0;
  margin: 0 -108px;
}

.hero h1 {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  color: #061226;
  font-size: 26px;
  line-height: 1.2;
  font-weight: 600;
}

.hero h1 span {
  background: linear-gradient(to right, rgb(26, 106, 255), rgb(152, 28, 248));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.hero h1 em {
  font-style: normal;
}

.title-trophy {
  width: 36px;
  height: 36px;
  object-fit: contain;
  vertical-align: middle;
}

.more-btn {
  border: 0;
  background: none;
  font: inherit;
  cursor: pointer;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #111827;
  min-width: 0;
}

.section-title strong {
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
}

.section-title small {
  color: #9aa3b2;
  font-size: 12px;
  line-height: 18px;
}

.title-icon {
  flex: 0 0 22px;
  width: 22px;
  height: 22px;
  object-fit: contain;
}

.chart-section {
  margin-bottom: 10px;
}

.rank-chart-heading { flex-wrap: wrap; }
.rank-chart-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-inline-start: auto; }

.chart-wrap {
  position: relative;
  height: 224px;
  margin-top: 14px;
}

.sparse-trend {
  position: absolute;
  inset: 42px 24px 26px 48px;
  display: grid;
  place-items: center;
  color: #666c78;
  font-size: 13px;
  pointer-events: none;
}

.rank-section {
  position: relative;
  padding-bottom: 26px;
}

.rank-header {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 18px;
}

.hint {
  display: inline-grid;
  place-items: center;
  width: 14px;
  height: 14px;
  color: #94a0b8;
  border: 1px solid #c9d2e5;
  border-radius: 50%;
  font-size: 10px;
  cursor: help;
}

.rank-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-flow: column;
  grid-template-rows: repeat(5, auto);
  column-gap: 88px;
  row-gap: 15px;
}

.rank-item {
  display: grid;
  grid-template-columns: 30px 24px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  min-height: 44px;
}

.rank-medal {
  display: grid;
  place-items: center;
  width: 30px;
  height: 28px;
  color: #b6c0d8;
  font-size: 22px;
  font-weight: 700;
  font-style: italic;
}

.rank-badge {
  width: 30px;
  height: 28px;
  object-fit: contain;
}

.model-logo {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  color: #2456ff;
  border: 1px solid #edf2ff;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 700;
}

.model-logo img {
  width: 16px;
  height: 16px;
  object-fit: contain;
}

.model-info {
  min-width: 0;
}

.model-info strong {
  display: block;
  overflow: hidden;
  color: #07172f;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
}

.model-info span {
  display: block;
  margin-top: 2px;
  color: #9aa3b2;
  font-size: 10px;
}

.rank-value {
  justify-self: end;
  min-width: 80px;
  text-align: left;
}

.usage-value {
  display: flex;
  flex-direction: column;
  gap: 3px;
  line-height: 1;
}

.usage-value strong {
  color: #061226;
  font-size: 12px;
  font-weight: 600;
}

.usage-value span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #9aa3b2;
  font-size: 11px;
}

.usage-value i {
  position: relative;
  width: 7px;
  height: 9px;
  transform: rotate(28deg);
}

.usage-value i::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 1px;
  width: 2px;
  height: 7px;
  border-radius: 1px;
  background: currentColor;
}

.usage-value i::after {
  content: '';
  position: absolute;
  left: 1px;
  top: 0;
  width: 5px;
  height: 5px;
  border-top: 2px solid currentColor;
  border-left: 2px solid currentColor;
  transform: rotate(45deg);
}

.usage-value .up i {
  color: #18c65a;
}

.usage-value .down i {
  color: #ff4d3d;
  transform: rotate(208deg);
}

.more-btn {
  position: absolute;
  left: 50%;
  bottom: -8px;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border: 1px solid #d6deee;
  border-radius: 50%;
  background: #fff;
  transform: translateX(-50%);
}

.more-btn span {
  width: 7px;
  height: 7px;
  border-right: 1px solid #91a0ba;
  border-bottom: 1px solid #91a0ba;
  transform: rotate(45deg) translateY(-2px);
  transition: transform 0.2s;
}

.more-btn span.flip {
  transform: rotate(-135deg) translateY(-2px);
}

/* 状态占位 */
.state-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #9aa3b2;
  font-size: 14px;
}

.no-data-img {
  width: 120px;
  height: 120px;
  margin-bottom: 8px;
  object-fit: contain;
}

.chart-loading,
.chart-empty {
  position: absolute;
  inset: 0;
}

.rank-loading,
.rank-empty,
.rank-error {
  min-height: 200px;
  padding: 60px 0;
}

.rank-error {
  gap: 12px;
}

.retry-btn {
  margin-top: 8px;
  padding: 4px 16px;
  color: #2563ff;
  border: 1px solid #2563ff;
  border-radius: 4px;
  background: #fff;
  font-size: 12px;
  cursor: pointer;
}

.retry-btn:hover {
  background: #f3f7ff;
}

@media (max-width: 1360px) {
  .ranking-board {
    padding-right: 72px;
    padding-left: 72px;
  }

  .hero {
    margin-right: -72px;
    margin-left: -72px;
  }

  .rank-list {
    column-gap: 54px;
  }
}

@media (max-width: 980px) {
  .ranking-board {
    padding: 0 20px 32px;
  }

  .hero {
    margin-right: -20px;
    margin-left: -20px;
  }

  .rank-header .section-title {
    flex-wrap: wrap;
  }

  .rank-header {
    align-items: stretch;
    flex-direction: column;
  }

  .rank-list {
    grid-template-columns: 1fr;
    grid-auto-flow: row;
    grid-template-rows: auto;
    row-gap: 14px;
  }
}

.hint-tooltip {
  :deep(.haloe-tooltip-inner.haloe-tooltip-inner) {
    white-space: normal;
  }
}
</style>

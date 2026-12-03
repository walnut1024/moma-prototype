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
        <nav
          class="metric-tabs"
          :aria-label="$t('explore.modelSquare.rankingTitle')"
        >
          <button
            v-for="item in metricTabs"
            :key="item.key"
            type="button"
            :class="{ active: activeMetric === item.key }"
            @click="onMetricChange(item.key)"
          >
            {{ item.label }}
          </button>
        </nav>
      </header>

      <section
        v-if="showChart"
        class="chart-section"
        :aria-label="activeMetricInfo.chartTitle"
      >
        <div class="section-title rank-chart-heading">
          <img
            :src="tokenRankSvg"
            class="title-icon"
            alt=""
          />
          <strong>{{ activeMetricInfo.chartTitle }}</strong>
          <small>{{ activeMetricInfo.description }}</small>
          <div class="rank-chart-controls">
            <ModelTrendPicker v-if="!chartLoading && availableTrendModels.length" v-model="selectedTrendModels" :models="availableTrendModels" />
            <e-select v-model="activePeriod" style="width: 90px" @on-change="onPeriodChange">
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
              v-if="!chartData"
              :src="noDataSvg"
              class="no-data-img"
              alt=""
            />
            <span>{{ $t(chartData ? 'modelTrend.empty' : 'common.noData') }}</span>
          </div>
        </div>
      </section>

      <section
        class="rank-section"
        :class="{ 'rank-section-plain': !showChart }"
        :aria-label="activeMetricInfo.rankTitle"
      >
        <div class="rank-header">
          <div class="section-title">
            <img
              :src="hotModelSvg"
              class="title-icon"
              alt=""
            />
            <strong>{{ activeMetricInfo.rankTitle }}</strong>
            <small>{{ activeMetricInfo.rankDescription }}</small>
            <e-tooltip
              v-if="activeMetric === 'usage'"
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
            <div class="model-logo">{{ model.logo }}</div>
            <div class="model-info">
              <a href="javascript:void(0)">{{ model.name }}</a>
              <span>by {{ model.vendor }}</span>
            </div>
            <div
              v-if="activeMetric === 'performance' || activeMetric === 'usage' || activeMetric === 'stability'"
              class="rank-value performance-value"
            >
              <strong>
                <template v-if="activeMetric === 'performance'">{{ formatScore(model.performance) }}</template>
                <template v-else>{{ formatScore(model[activeMetric]) }}</template>
              </strong>
              <span
                v-if="model.performanceRatio !== null && model.performanceRatio !== undefined"
                :class="model.performanceTrend"
              >
                <i></i>
                {{ Math.abs(model.performanceRatio) }}%
              </span>
            </div>
            <strong
              v-else
              class="rank-value"
            >
              {{ formatScore(model[activeMetric]) }}
            </strong>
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
import { queryTokenRanking, queryTokenTrend, queryPerformanceRanking, queryStabilityRanking, queryPriceRanking } from '@/api/modelSquare'
import rankBgSvg from '@/assets/img/smartRoute/rankbg.svg'
import topOneSvg from '@/assets/img/smartRoute/topone.svg'
import topTwoSvg from '@/assets/img/smartRoute/toptwo.svg'
import topThreeSvg from '@/assets/img/smartRoute/topthree.svg'
import noDataSvg from '@/assets/img/smartRoute/noData.svg'
import topTitleSvg from '@/assets/img/smartRoute/toptitle.svg'
import tokenRankSvg from '@/assets/img/smartRoute/tokenrank.svg'
import hotModelSvg from '@/assets/img/smartRoute/hotmodel.svg'

const activeMetric = ref('usage')
const activePeriod = ref('week')

const { t } = useI18n()

const metricTabs = computed(() => [
  {
    key: 'usage',
    label: t('explore.modelSquare.rankingUsageTab'),
    chartTitle: t('explore.modelSquare.rankingUsageChartTitle'),
    rankTitle: t('explore.modelSquare.rankingUsageRankTitle'),
    rankDescription: t('explore.modelSquare.rankingUsageRankDesc'),
    description:
      activePeriod.value === 'today'
        ? t('explore.modelSquare.rankingUsageDescToday')
        : activePeriod.value === 'month'
          ? t('explore.modelSquare.rankingUsageDescMonth')
          : t('explore.modelSquare.rankingUsageDescWeek'),
    unit: ` ${t('explore.modelSquare.rankingBTokens')}`
  },
  // {
  //   key: 'performance',
  //   label: t('explore.modelSquare.rankingPerformanceTab'),
  //   chartTitle: t('explore.modelSquare.rankingPerformanceChartTitle'),
  //   rankTitle: t('explore.modelSquare.rankingPerformanceRankTitle'),
  //   rankDescription: t('explore.modelSquare.rankingPerformanceRankDesc'),
  //   description: t('explore.modelSquare.rankingPerformanceDesc'),
  //   unit: ' token/s'
  // },
  // {
  //   key: 'price',
  //   label: t('explore.modelSquare.rankingPriceTab'),
  //   chartTitle: t('explore.modelSquare.rankingPriceChartTitle'),
  //   rankTitle: t('explore.modelSquare.rankingPriceRankTitle'),
  //   rankDescription: t('explore.modelSquare.rankingPriceRankDesc'),
  //   description: t('explore.modelSquare.rankingPriceDesc'),
  //   unit: ` ${t('explore.modelSquare.rankingPriceTab')}`
  // },
  {
    key: 'stability',
    label: t('explore.modelSquare.rankingStabilityTab'),
    chartTitle: t('explore.modelSquare.rankingStabilityChartTitle'),
    rankTitle: t('explore.modelSquare.rankingStabilityRankTitle'),
    rankDescription: t('explore.modelSquare.rankingStabilityRankDesc'),
    description: t('explore.modelSquare.rankingStabilityDesc'),
    unit: '%'
  }
])

const periodOptions = computed(() => [
  { label: t('explore.modelSquare.rankingPeriodToday'), value: 'today' },
  { label: t('explore.modelSquare.rankingPeriodWeek'), value: 'week' },
  { label: t('explore.modelSquare.rankingPeriodMonth'), value: 'month' }
])

// 排行列表数据
const rankings = ref([])
const rankLoading = ref(false)
const rankError = ref('')
const showSecondPage = ref(false)

const togglePage = () => {
  showSecondPage.value = !showSecondPage.value
}

// 图表数据
const chartData = ref(null)
const chartLoading = ref(false)
const selectedTrendModels = ref(null)

const activeMetricInfo = computed(() => metricTabs.value.find((item) => item.key === activeMetric.value) || metricTabs.value[0])
const showChart = computed(() => activeMetric.value === 'usage')
const visibleRankings = computed(() => {
  if (showSecondPage.value) return rankings.value.slice(10, 20)
  return rankings.value.slice(0, 10)
})

const onPeriodChange = () => {
  showSecondPage.value = false
  fetchRankingList()
  if (activeMetric.value === 'usage') {
    fetchChartData()
  }
}

const onMetricChange = (key) => {
  activeMetric.value = key
  showSecondPage.value = false
  fetchRankingList()
  if (key === 'usage') {
    fetchChartData()
  }
}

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
    const latency = item.performanceLatency ?? item.latency ?? item.firstTokenLatency ?? item.firstTokenTime ?? item.performance
    const growthRate = item.growthRate ?? item.performanceRatio ?? item.ratio ?? item.changeRate

    return {
      ...item,
      rank: item.rank || item.ranking || item.index || index + 1,
      logo: item.logo || item.logoText || getLogoText(name),
      name,
      vendor: item.vendor || item.providerName || item.provider || '',
      usage: item.usage ?? item.tokenUsage ?? item.totalTokens ?? item.totalToken ?? item.value,
      performance: item.performance ?? item.tps ?? latency,
      performanceLatency: latency ?? item.tps,
      performanceRatio: growthRate,
      performanceTrend:
        item.performanceTrend ||
        item.trend ||
        (growthRate !== null && growthRate !== undefined ? (growthRate > 0 ? 'up' : growthRate < 0 ? 'down' : '') : ''),
      price: item.price ?? item.totalPrice ?? item.score ?? item.value,
      stability: item.stability ?? item.successRate ?? item.rate ?? item.value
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
    // usage 指标趋势桶统一取 totalTokens；原判断 !!payload?.weeklyTrend 在后端 v2 多维度下
    // （weeklyTrend 仅非法值兜底近12周时填充）对 today/week/month 恒为 false，会导致 valueKey 取错字段
    const isTokens = activeMetric.value === 'usage'
    const valueKey = isTokens ? 'totalTokens' : payload?.dailyTrend?.[0]?.avgTps !== undefined ? 'tps' : 'successRate'
    const series = modelNames.map((name) => ({
      name,
      data: trendList.map((w) => {
        const model = (w.modelBreakdown || []).find((m) => m.modelName === name)
        const raw = model?.[valueKey] || 0
        // totalTokens 保留原始值，由 formatScore / tooltip / Y轴标签 按实际大小选择 K/M/B/T 单位
        return raw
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

// 获取排行列表
const fetchRankingList = async () => {
  rankLoading.value = true
  rankError.value = ''
  try {
    let res
    switch (activeMetric.value) {
      case 'usage':
        res = await queryTokenRanking(activePeriod.value)
        break
      case 'performance':
        res = await queryPerformanceRanking(activePeriod.value)
        break
      case 'stability':
        res = await queryStabilityRanking(activePeriod.value)
        break
      case 'price':
        res = await queryPriceRanking()
        break
    }
    rankings.value = normalizeRankingList(getPayload(res))
  } catch (e) {
    rankings.value = []
  } finally {
    rankLoading.value = false
  }
}

// 获取图表数据（仅 usage 维度使用 tokens/trend 接口）
const fetchChartData = async () => {
  if (!showChart.value) {
    chartData.value = null
    return
  }
  if (activeMetric.value === 'usage') {
    chartLoading.value = true
    try {
      const res = await queryTokenTrend(activePeriod.value)
      chartData.value = normalizeChartData(getPayload(res))
    } catch (e) {
      chartData.value = null
    } finally {
      chartLoading.value = false
    }
  } else {
    // price 等暂无对应 trend 接口
    chartData.value = null
  }
}

// 初始化加载数据
const fetchData = () => {
  fetchRankingList()
  fetchChartData()
}

fetchData()

const formatScore = (value) => {
  if (value === undefined || value === null) return '--'
  if (activeMetric.value === 'usage') {
    // value 为原始 token 值，按需自动选择 K/M/B/T
    const num = Number(value)
    if (num >= 1e12) return `${(num / 1e12).toFixed(1)}T Tokens`
    if (num >= 1e9) return `${(num / 1e9).toFixed(1)}B Tokens`
    if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M Tokens`
    if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K Tokens`
    return `${num.toFixed(0)} Tokens`
  }
  if (activeMetric.value === 'price') {
    // totalPrice 已是带单位字符串（如 "0.025 元/万token"），直接展示
    return String(value)
  }
  if (activeMetric.value === 'stability') {
    return `${value}%`
  }
  return `${Number(value).toFixed(1)}${activeMetricInfo.value.unit}`
}

const seriesColors = ['#4f8bff', '#ffb347', '#ff7fa5', '#66dac1', '#8d9dff', '#f6a4e9', '#8add6d']
const availableTrendModels = computed(() => {
  const colors = chartData.value?.colors?.length ? chartData.value.colors : seriesColors
  const series = (chartData.value?.series || []).map((row, index) => ({ ...row, color: colors[index % colors.length] }))
  return rankModelTrendSeries(series)
})
const selectedTrendSeries = computed(() => selectModelTrendSeries(availableTrendModels.value, selectedTrendModels.value))

const chartOptions = computed(() => {
  if (!chartData.value) return {}

  const { dates = [], unit, yName } = chartData.value
  const series = selectedTrendSeries.value

  return {
    legend: {
      type: 'scroll',
      top: 0,
      left: 50,
      right: 26,
      itemWidth: 8,
      itemHeight: 8,
      textStyle: { color: '#5e5e65', fontSize: 12 }
    },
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
        const fmtVal = activeMetric.value === 'usage' ? (v) => fmtUsage(v) : (v) => v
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
              `<span style="font-weight:600">${fmtVal(p.value)}${unit || ''}</span></div>`
          )
          .join('')
        const total = visibleParams.reduce((sum, p) => sum + (Number(p.value) || 0), 0)
        const totalRow =
          `<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;line-height:22px;border-top:1px solid #e5ebf6;margin-top:4px;padding-top:4px">` +
          `<span style="font-weight:600">${t('explore.modelSquare.rankingTotal')}</span>` +
          `<span style="font-weight:600">${fmtVal(total)}${unit || ''}</span></div>`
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
        formatter: (value) => {
          // today 维度整点桶标签（如 2026-10-15 09:00）仅显示小时，避免 X 轴拥挤
          return /^\d{4}-\d{2}-\d{2} \d{2}:00$/.test(value) ? `${value.slice(11, 13)}时` : value
        }
      }
    },
    yAxis: {
      type: 'value',
      min: 0,
      name: yName || (activeMetric.value === 'usage' ? t('explore.modelSquare.rankingYNameUsage') : t('explore.modelSquare.rankingYNameOther')),
      nameTextStyle: {
        color: '#1f2a44',
        fontSize: 11,
        align: 'left',
        padding: [0, 0, 4, -36]
      },
      axisLabel: {
        color: '#8a95aa',
        formatter: (value) => {
          if (activeMetric.value === 'usage') {
            if (value >= 1e12) return `${(value / 1e12).toFixed(0)}T`
            if (value >= 1e9) return `${(value / 1e9).toFixed(0)}B`
            if (value >= 1e6) return `${(value / 1e6).toFixed(0)}M`
            if (value >= 1e3) return `${(value / 1e3).toFixed(0)}K`
            return value
          }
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
      barWidth: 24,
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
.ranking-page {
  min-height: 100%;
  overflow: auto;
  padding: var(--xa-card-padding);
  background: var(--xa-page-background);
}

.ranking-board {
  position: relative;
  min-height: calc(100vh - 66px);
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
  height: 142px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 8px 8px 0 0;
  margin: 0 -108px 12px;
}

.hero h1 {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 4px 0 18px;
  color: #061226;
  font-size: clamp(24px, 2.1vw, 34px);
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

.metric-tabs {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 45px;
  align-items: center;
}

.metric-tabs button,
.period-select button,
.more-btn {
  border: 0;
  background: none;
  font: inherit;
  cursor: pointer;
}

.metric-tabs button {
  position: relative;
  height: 32px;
  color: #1b2740;
  font-size: 14px;
  line-height: 32px;
}

.metric-tabs button.active {
  color: #061226;
  font-weight: 600;
}

.metric-tabs button.active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 46px;
  height: 3px;
  border-radius: 2px;
  background: linear-gradient(to right, rgb(152, 28, 248), rgb(26, 106, 255));
  transform: translateX(-50%);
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

.rank-section {
  position: relative;
  padding-bottom: 26px;
}

.rank-section-plain {
  margin-top: 8px;
  padding-bottom: 148px;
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

.rank-section-plain .rank-list {
  column-gap: 104px;
  row-gap: 18px;
  margin-top: 18px;
}

.rank-item {
  display: grid;
  grid-template-columns: 30px 24px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  min-height: 36px;
}

.rank-section:not(.rank-section-plain) .rank-item {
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

.model-info {
  min-width: 0;
}

.model-info a {
  display: block;
  overflow: hidden;
  color: #07172f;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
}

.model-info a:hover {
  color: #2456ff;
}

.model-info span {
  display: block;
  margin-top: 2px;
  color: #9aa3b2;
  font-size: 10px;
}

.rank-item > strong {
  display: block;
  color: #061226;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.rank-value {
  justify-self: end;
  min-width: 80px;
  text-align: left;
}

.performance-value {
  display: flex;
  flex-direction: column;
  gap: 3px;
  line-height: 1;
}

.performance-value strong {
  color: #061226;
  font-size: 12px;
  font-weight: 600;
}

.performance-value span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #9aa3b2;
  font-size: 11px;
}

.performance-value i {
  position: relative;
  width: 7px;
  height: 9px;
  transform: rotate(28deg);
}

.performance-value i::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 1px;
  width: 2px;
  height: 7px;
  border-radius: 1px;
  background: currentColor;
}

.performance-value i::after {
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

.performance-value .up i {
  color: #18c65a;
}

.performance-value .down i {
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
  .ranking-page {
  }

  .ranking-board {
    padding: 0 20px 32px;
  }

  .hero {
    height: auto;
    min-height: 170px;
    margin-right: -20px;
    margin-left: -20px;
    padding: 28px 16px 24px;
    background-size: cover;
  }

  .metric-tabs {
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px 22px;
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
  ::v-deep .haloe-tooltip-inner.haloe-tooltip-inner {
    white-space: normal;
  }
}
</style>

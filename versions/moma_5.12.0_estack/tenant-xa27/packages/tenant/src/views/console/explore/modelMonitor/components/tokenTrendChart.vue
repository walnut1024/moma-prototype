<template>
  <div class="trend-chart">
    <div class="chart-header">
      <div class="chart-title">
        <ChartTitleIcon />
        {{ chartTitle }}
        <span
          v-if="!isEmpty && unitText"
          class="chart-unit"
          >（{{ unitText }}）</span
        >
      </div>
      <div
        v-if="!isEmpty && hintText"
        class="chart-hint"
      >
        {{ hintText }}
      </div>
    </div>
    <div class="chart-body">
      <div
        v-if="isEmpty"
        class="chart-empty"
      >
        <img
          :src="noChartImg"
          class="chart-empty-img"
        />
        <span class="chart-empty-text">{{ t('explore.statisticsCenter.noChartData') }}</span>
      </div>
      <Echarts
        v-else
        :options="chartOptions"
        height="360px"
      />
      <!-- loading 遮罩仅覆盖图表区域，header 不遮罩 -->
      <e-spin
        :show="loading"
        fix
      />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import Echarts from '@/views/console/components/Echarts.vue'
import ChartTitleIcon from '@/views/console/components/ChartTitleIcon.vue'
import { t } from '@/i18n/translate'
import noChartImg from '@/assets/img/noChart.png'
import { usageTrendColors } from './usageTrend.js'

const props = defineProps({
  // 图表标题，由父组件传入
  chartTitle: {
    type: String,
    default: ''
  },
  // 标题后的单位文案（如「百万 Tokens」）：空串时不展示
  unitText: {
    type: String,
    default: ''
  },
  // 右上角提示文案：空串时不展示
  hintText: {
    type: String,
    default: ''
  },
  // 单位缩放比例：原始值除以该值后展示（百万=1000000，千=1000）
  unitScale: {
    type: Number,
    default: 1
  },
  // 横轴时间点与系列数据：由父组件请求 /web/overview/token-trend 后传入
  timePoints: {
    type: Array,
    default: () => []
  },
  seriesList: {
    type: Array,
    default: () => []
  },
  // 加载态：为 true 时以 e-spin 遮罩整个图表卡片
  loading: {
    type: Boolean,
    default: false
  }
})

// 无数据且非加载中时展示缺省图（加载中保留图表区域以承载 spin 遮罩）
const isEmpty = computed(() => !props.loading && !props.timePoints.length)

const formatNumber = (num) => {
  const value = Number(num)
  return Number.isFinite(value) ? value.toLocaleString('en-US') : '--'
}

const chartOptions = computed(() => ({
  color: usageTrendColors,
  grid: {
    top: 50,
    left: 40,
    right: 40,
    bottom: 16,
    containLabel: true
  },
  tooltip: {
    trigger: 'axis',
    // 值后追加单位文案（如「千Tokens」），单位用小号字体展示
    formatter: (params) => {
      const list = Array.isArray(params) ? params : [params]
      const unit = props.unitText ? `<span style="font-size: 10px; color: #8f959e;"> ${props.unitText}</span>` : ''
      const rows = list.map(
        (item) =>
          `<div style="display: flex; justify-content: space-between; gap: 16px; max-width: 600px;">` +
          `<span style="font-size: 12px; color: #1F1F21; word-break: break-all; white-space: normal;">${item.marker} ${item.seriesName}</span>` +
          `<span style="font-size: 12px; color: #1F1F21; white-space: nowrap; flex-shrink: 0;">${formatNumber(item.value)}${unit}</span></div>`
      )
      return `<div style="font-size: 14px; color: #1F1F21; font-weight: 500;">${list[0]?.axisValueLabel || ''}</div>${rows.join('')}`
    }
  },
  // 单条总量折线不展示图例；后续支持多系列（按模型拆分）时置于右侧竖排
  legend: props.hintText
    ? { show: false }
    : {
        // 超出宽度时显示翻页箭头，避免图例过多挤压/遮挡图表
        type: 'scroll',
        top: 0,
        left: 0,
        icon: 'rect',
        itemWidth: 8,
        itemHeight: 8,
        itemGap: 16,
        textStyle: { color: '#5E5E65', fontSize: 12 },
        // 单个图例文字最长 12 字符，超出省略；悬浮显示完整名
        formatter: (name) => (name.length > 50 ? `${name.slice(0, 50)}...` : name),
        pageIconColor: '#1a6aff',
        pageIconInactiveColor: '#cdd3e3',
        pageTextStyle: { color: '#5E5E65' }
      },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: props.timePoints,
    axisLine: { lineStyle: { color: '#CDD3E3' } },
    // 刻度朝坐标轴内侧（向上）展示
    axisTick: { show: true, inside: true, lineStyle: { color: '#CDD3E3' } },
    // 日期显示为 年/月/日；带时间（today 按小时）时，时:分换到第二行
    axisLabel: {
      color: '#5E5E65',
      fontSize: 12,
      lineHeight: 16,
      formatter: (val) => {
        const [date, time] = String(val).split(' ')
        const dateText = date.replace(/-/g, '/')
        return time ? `${dateText}\n${time}` : dateText
      }
    }
  },
  yAxis: {
    type: 'value',
    axisLabel: { color: '#5E5E65', fontSize: 12, formatter: (val) => formatNumber(val) },
    splitLine: { lineStyle: { type: 'dashed', color: '#CDD3E3' } }
  },
  series: props.seriesList.map((item) => ({
    name: item.name,
    type: 'line',
    smooth: 0.2,
    smoothMonotone: 'x',
    // 仅单个数据点时画不出线段，需显示圆点兜底；多点时隐藏圆点保持趋势图干净
    showSymbol: (item.data || []).length <= 1,
    data: (item.data || []).map((value) => Number(((Number(value) || 0) / props.unitScale).toFixed(2)))
  }))
}))
</script>

<style lang="scss" scoped>
.trend-chart {
  border-radius: 8px;
  border: 1px solid #ebebed;
  padding: 20px;
  .chart-body {
    // e-spin fix 以该容器为遮罩范围，仅遮罩图表区域
    position: relative;
  }
  .chart-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 0 12px;

    .chart-title {
      font-size: 14px;
      font-weight: 600;
      color: #0f0f10;

      .chart-unit {
        font-size: 12px;
        font-weight: 400;
        color: #1f1f21;
      }
    }

    .chart-hint {
      font-size: 12px;
      color: #7a8499;
    }
  }

  // 缺省图：与图表区域同高，避免空态/有数据切换时卡片高度跳动
  .chart-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 360px;

    .chart-empty-img {
      width: 120px;
    }

    .chart-empty-text {
      margin-top: 12px;
      color: #8f959e;
      font-size: 14px;
    }
  }
}
</style>

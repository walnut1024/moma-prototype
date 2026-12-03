<template>
  <section
    class="cost-trend"
    :aria-label="t('explore.statisticsCenter.feeTrendTitle')"
  >
    <div class="cost-trend-heading">
      <h3>
        <ChartTitleIcon />
        {{ t('explore.statisticsCenter.feeTrendTitle') }}
      </h3>
      <span class="cost-trend-unit">{{ t('explore.statisticsCenter.feeTrendUnit') }}</span>
    </div>
    <Echart
      v-if="axis.length"
      :options="options"
      height="200px"
      role="img"
      :aria-label="t('explore.statisticsCenter.feeTrendAria')"
    />
    <div
      v-else
      class="cost-trend-empty"
    >
      {{ t('explore.statisticsCenter.feeTrendEmpty') }}
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Echart from '@/views/console/components/Echarts.vue'
import ChartTitleIcon from '@/views/console/components/ChartTitleIcon.vue'
import { usageTrendColors } from './usageTrend.js'

const props = defineProps({
  points: { type: Array, default: () => [] },
  breakdown: { type: Object, default: null }
})
const { t } = useI18n()
const amount = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 6 })
const splitByModel = computed(() => Boolean(props.breakdown?.series.length))
const axis = computed(() => splitByModel.value ? props.breakdown.timePoints : props.points.map(point => point.label))
const series = computed(() => splitByModel.value ? props.breakdown.series : [{
  name: t('explore.statisticsCenter.feeTrendUnit'),
  data: props.points.map(point => point.cost)
}])
const options = computed(() => ({
  animation: false,
  color: splitByModel.value ? usageTrendColors : ['#6455df'],
  grid: { top: splitByModel.value ? 32 : 12, right: 40, bottom: 16, left: 40, containLabel: true },
  legend: {
    show: splitByModel.value,
    type: 'scroll',
    top: 0,
    left: 0,
    icon: 'rect',
    itemWidth: 8,
    itemHeight: 8,
    itemGap: 16,
    textStyle: { color: '#5E5E65', fontSize: 12 }
  },
  tooltip: { trigger: 'axis', valueFormatter: (value) => '¥ ' + amount.format(value) },
  xAxis: {
    type: 'category',
    data: axis.value,
    boundaryGap: false,
    axisLabel: { color: '#5E5E65' },
    axisLine: { lineStyle: { color: '#e1e5ee' } },
    axisTick: { show: false }
  },
  yAxis: { type: 'value', min: 0, splitLine: { lineStyle: { type: 'dashed', color: '#e7e9ef' } } },
  series: series.value.map(({ name, data }) => ({
    name,
    data,
    type: 'line',
    smooth: 0.2,
    smoothMonotone: 'x',
    symbol: 'circle',
    symbolSize: 5,
    lineStyle: { width: 2 },
    areaStyle: splitByModel.value ? undefined : { opacity: 0.08 }
  }))
}))
</script>

<style scoped lang="scss">
.cost-trend {
  min-width: 0;
  padding: 20px;
  border: 1px solid #ebebed;
  border-radius: 8px;
}

.cost-trend-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 0 12px;

  h3 {
    margin: 0;
    color: #0f0f10;
    font-size: 14px;
    font-weight: 600;
  }
}

.cost-trend-unit,
.cost-trend-empty {
  color: #666c78;
}

.cost-trend-unit {
  font-size: 12px;
}

.cost-trend-empty {
  display: grid;
  min-height: 130px;
  place-items: center;
}
</style>

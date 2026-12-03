<template>
  <Echart :options="options"></Echart>
</template>

<script setup>
import Echart from '@/views/console/components/Echarts'
import { computed } from 'vue'

const props = defineProps({
  data: Array,
  color: Array,
  tooltipConfine: {
    type: Boolean,
    default: false
  },
  totalTitle: String,
  unit: {
    type: String,
    default: ''
  }
})
const { t } = useI18n()
const unitText = computed(() => props.unit || t('invokeOverview.unit.count'))

const total = computed(() => {
  return props.data.map((item) => item.value).reduce((acc, cur) => acc + cur, 0)
})

const showItemBorder = computed(() => {
  return props.data.filter((item) => item.value).length !== 1
})

const getLocalString = (value) => {
  return isNaN(value) || value === null ? value : value.toLocaleString()
}

const options = computed(() => {
  return {
    tooltip: {
      trigger: 'item',
      confine: props.tooltipConfine,
      formatter: (params) => {
        return `<div>
            <div>${params.seriesName}</div>
            <div style="display: flex;align-item: center;margin-top: 4px;gap: 4px">
              <span>${params.marker}</span>
              <span>${params.name}：</span>
              <span>${getLocalString(params.value)}${unitText.value}</span>
              <span>${params.percent}%</span>
            </div>
          </div>`
      }
    },
    color: props.color,
    series: [
      {
        name: t('invokeOverview.chart.channelDistribution'),
        type: 'pie',
        center: ['50%', '50%'],
        radius: ['50%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderColor: '#fff',
          borderWidth: showItemBorder.value ? 2 : 0
        },
        label: {
          show: true,
          position: 'center',
          formatter: `{a|${props.totalTitle}(${unitText.value})}\n{b|}\n{c|${getLocalString(total.value)}}`,
          rich: {
            a: {
              fontSize: 14,
              lineHeight: 20,
              color: '#3E3F43',
              padding: [0, 0, 8, 0]
            },
            b: {
              width: 75,
              height: 1,
              backgroundColor: '#CDD3E3'
            },
            c: {
              fontSize: 24,
              color: '#1F1F21',
              fontWeight: 700,
              lineHeight: 32,
              padding: [8, 0, 0, 0]
            }
          }
        },
        labelLine: {
          show: false
        },
        data: props.data
      }
    ]
  }
})
</script>

<style scoped lang="scss"></style>

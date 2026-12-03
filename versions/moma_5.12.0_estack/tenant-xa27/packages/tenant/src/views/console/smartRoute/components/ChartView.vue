<template>
  <div
    v-if="options == null"
    class="empty"
  >
    <img src="@/assets/img/empty-data.svg" />
    <div>{{ $t('smartRoute.common.noData') }}</div>
  </div>
  <Echart
    :options="options"
    ref="EchartRef"
  ></Echart>
</template>

<script setup>
import Echart from '@/views/console/components/Echarts'
import { computed, ref } from 'vue'

const props = defineProps({
  data: Array,
  dataYaxis: Array,
  legend: Array,
  color: Array,
  chartId: String,
  unit: String,
  tooltipUnit: String,
  showSymbol: {
    type: Boolean,
    default: false
  }
})
const EchartRef = ref(null)
const options = computed(() => {
  let lineY = []

  for (let i = 0; i < props.legend.length; i++) {
    let index = i
    if (index > props.color.length - 1) {
      index = props.color.length - 1
    }
    let data = {
      name: props.legend[i],
      type: 'line',
      color: props.color[index],
      smooth: false,
      symbol: 'circle',
      symbolSize: 6,
      showSymbol: props.showSymbol,
      data: props.dataYaxis[index],
      lineStyle: {
        width: 1
      },
      select: {
        selectedMode: false
      }
    }
    lineY.push(data)
  }
  return {
    dataZoom: [
      {
        type: 'slider',
        realtime: true,
        start: 0,
        end: 100,
        height: 20,
        left: '12%',
        right: '13%',
        labelFormatter: (value) => {
          if (props.unit === 'hour') {
            return props.data[value]?.split(' ')[0] + '\n' + (props.data[value]?.split(' ')[1] || '')
          } else {
            return props.data[value]
          }
        }
      }
    ],
    grid: {
      top: `${props.legend.length > 3 ? '18%' : '12%'}`,
      right: '5%',
      bottom: '15%',
      left: '5%',
      containLabel: true
    },
    tooltip: {
      show: true,
      trigger: 'axis',
      formatter: (params) => {
        if (params[0].data !== null) {
          let result = '<div style="font-size: 12px; color: rgb(85, 85, 85);">'
          params.forEach((item) => {
            result +=
              '<span style="display: inline-block; text-align: left;margin-right: 15px;">' +
              item.seriesName +
              '</span>' +
              item.marker +
              item.data +
              props.tooltipUnit +
              '<br />'
          })
          result += '</div>'
          return result
        } else {
          return ''
        }
      }
    },
    legend: {
      show: props.legend.length > 1,
      top: 9,
      right: '40',
      width: '300px',
      icon: 'circle',
      itemHeight: 6,
      itemWidth: 6,
      textStyle: {
        color: '#3E3F43',
        lineHeight: 1,
        fontSize: 12
      }
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      axisLine: {
        show: true,
        lineStyle: {
          color: '#bbb'
        }
      },
      data: props.data,
      axisTick: {
        show: false,
        inside: true,
        alignWithLabel: true
      },
      axisLabel: {
        show: true,
        margin: 9,
        fontSize: 12,
        lineHeight: 18,
        color: '#3E3F43',
        formatter: (value) => {
          if (props.unit === 'hour') {
            return value.split(' ')[0] + '\n' + value.split(' ')[1]
          } else {
            return value
          }
        }
      }
    },
    yAxis: {
      type: 'value',
      name: `(${props.tooltipUnit})`,
      nameTextStyle: {
        align: 'left',
        padding: [0, 0, 0, -30]
      },
      min: 0,
      axisLabel: {
        show: true,
        margin: 12,
        fontSize: 12,
        color: 'rgba(0, 0, 0, 0.65)'
      },
      splitLine: {
        show: true,
        lineStyle: {
          color: '#E9E9E9',
          type: [3, 3],
          dashOffset: 0
        }
      }
    },
    series: lineY
  }
})
const resizeChart = () => {
  if (EchartRef.value) {
    EchartRef.value.resizeChart()
  }
}
defineExpose({
  resizeChart
})
</script>

<style scoped lang="scss">
.empty {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 40px;
  font-size: 20px;
  color: rgb(125, 126, 135);
}
</style>

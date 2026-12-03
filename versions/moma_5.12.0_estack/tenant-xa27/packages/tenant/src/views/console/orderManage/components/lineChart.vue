<template>
  <Echart :options="options"></Echart>
</template>

<script setup>
import Echart from '@/views/console/components/Echarts'
import dayjs from 'dayjs'
import { computed } from 'vue'

const props = defineProps({
  data: Array,
  dataYaxis: Array,
  legend: Array,
  color: Array,
  tooltipUnit: String,
  areaColor: Array
})

const formatTime = (time) => {
  if (typeof time === 'string') {
    if (time?.split(' ')?.length > 1) {
      return dayjs(time).format('HH:mm')
    } else {
      return dayjs(time).format('MM-DD')
    }
  } else {
    return time
  }
}

const options = computed(() => {
  let lineY = []

  for (let i = 0; i < props.legend.length; i++) {
    let data = {
      name: props.legend[i],
      type: 'line',
      color: props.color[i],
      smooth: true,
      smoothMonotone: 'x',
      // showSymbol: false, //显示所有图形。
      data: props.dataYaxis[i],
      // 添加 lineStyle 属性
      lineStyle: {
        width: 2 // 设置线的粗细
      },
      select: {
        selectedMode: false
      },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            {
              offset: 0,
              color: props.areaColor[i][0] // 0% 处的颜色
            },
            {
              offset: 1,
              color: props.areaColor[i][1] // 100% 处的颜色
            }
          ]
        }
      }
    }
    lineY.push(data)
  }

  return {
    grid: {
      top: 20,
      right: 20,
      bottom: 0,
      left: 0,
      containLabel: true
    },
    tooltip: {
      show: true,
      trigger: 'axis',
      valueFormatter: (value) => (isNaN(value) || value === null ? value : value.toLocaleString()) + props.tooltipUnit
    },
    legend: {
      top: 0,
      right: 0,
      textStyle: {
        color: '#1F1F21',
        lineHeight: 1,
        fontSize: 12 // 图例文字大小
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
        show: true,
        inside: true,
        alignWithLabel: true
      },
      axisLabel: {
        show: true,
        fontSize: 12,
        color: '#7D7E87', //X轴文字颜色
        align: 'center',
        formatter: (value) => {
          return formatTime(value)
        }
      }
    },
    yAxis: {
      type: 'value',
      min: 0,
      axisLabel: {
        align: 'right',
        show: true,
        showMaxLabel: true,
        fontSize: 12,
        color: '#7D7E87'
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
</script>

<style scoped lang="scss"></style>

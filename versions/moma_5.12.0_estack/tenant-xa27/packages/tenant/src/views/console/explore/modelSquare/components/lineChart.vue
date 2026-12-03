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
      smooth: false,
      // showSymbol: false, //显示所有图形。
      data: props.dataYaxis[i],
      // 添加 lineStyle 属性
      lineStyle: {
        width: 2 // 设置线的粗细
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
        show: true,
        type: 'slider',
        realtime: true,
        start: 0,
        end: 100,
        left: 40,
        right: 50,
        bottom: 10,
        height: 14,
        labelFormatter: (index) => {
          if (!isNaN(index)) {
            return formatTime(props.data[index])
          }
        }
      }
    ],
    grid: {
      top: 20,
      right: 20,
      bottom: 30,
      left: 0,
      containLabel: true
    },
    tooltip: {
      show: true,
      trigger: 'axis',
      valueFormatter: (value) => (isNaN(value) || value === null ? value : value.toLocaleString()) + props.tooltipUnit
    },
    legend: {
      show: props.legend.length > 1,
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

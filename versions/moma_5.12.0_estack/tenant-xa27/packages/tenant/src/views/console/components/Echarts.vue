<template>
  <div
    :style="{ height: height, width: width }"
    ref="chartRef"
  />
</template>

<script setup>
import echarts from '@/utils/echarts'
import { onMounted, onUnmounted, watch, ref, shallowRef } from 'vue'
const props = defineProps({
  className: {
    type: String,
    default: 'chart'
  },
  id: {
    type: String,
    default: 'chart'
  },
  width: {
    type: String,
    default: '100%'
  },
  height: {
    type: String,
    default: '100%'
  },
  options: {
    type: Object,
    default: () => ({})
  }
})
const chartRef = ref(null)
const charts = shallowRef(null)
let resizeObserver = null

const initChart = () => {
  charts.value = echarts.init(chartRef.value)
  charts.value.setOption(props.options, true)
}

watch(
  () => props.options,
  () => {
    if (charts.value) {
      charts.value.setOption(props.options, true)
    }
  }
)

const resizeChart = () => {
  charts.value.resize()
}

onMounted(() => {
  initChart()
  window.addEventListener('resize', resizeChart)
  // 监听容器自身尺寸变化（Drawer 展开、Tab 切换、全屏切换等场景不会触发 window resize）
  resizeObserver = new ResizeObserver(() => {
    if (charts.value) {
      charts.value.resize()
    }
  })
  if (chartRef.value) {
    resizeObserver.observe(chartRef.value)
  }
})

onUnmounted(() => {
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  charts.value.dispose()
  charts.value = null
  window.removeEventListener('resize', resizeChart)
})
defineExpose({
  charts,
  resizeChart
})
</script>

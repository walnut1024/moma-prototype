<template>
  <div id="cancelQuestionnaire"></div>
</template>
<script setup>
import { ref, onMounted, nextTick, onUnmounted } from 'vue'

const emit = defineEmits(['setValidRes'])

/**
 * getResult的监听回调
 */
const setValidRes = (res) => {
  emit('setValidRes', res)
}

onMounted(() => {
  // 插入退订问卷
  // const script = document.createElement('script')
  // script.setAttribute('type', 'text/javascript')
  // script.setAttribute('defer', 'true')
  // script.setAttribute('src', 'https://ecloud.eos-guangzhou-1.cmecloud.cn/common-statics/basic-dist/cancelQuestionnaire/index.js')
  // script.onload = () => {
  //   if (window.eventBus) {
  //     window.eventBus.$emit('productType', 'MaaS')
  //     window.eventBus.$emit('productName', 'MoMA 模型服务平台')
  //     window.eventBus.$on('getResult', setValidRes)
  //   }
  // }
  // nextTick(() => {
  //   document.getElementById('cancelQuestionnaire').appendChild(script)
  // })
})

onUnmounted(() => {
  // 移除问卷监听
  if (window.eventBus) {
    window.eventBus.$off('getResult', setValidRes)
  }
  const element = document.getElementById('cancelQuestionnaire')
  if (element) {
    element.remove()
  }
})
</script>
<style></style>

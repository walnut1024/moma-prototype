<template>
  <!-- 订购成功页问卷 -->
  <div
    v-loading="resultQuestionnaireLoading"
    class="resultQuestionnaire"
  >
    <div
      v-if="loadError"
      class="error-message"
    >
      {{ $t('orderManage.order.resultQuestionnaire.loadFailedTip') }}
    </div>
    <div id="resultQuestionnaire"></div>
  </div>
</template>

<script setup lang="ts">
import { useAppConfig } from '@/utils/appConfig'
import { ref, onMounted, onUnmounted } from 'vue'
import getHeaderEnv from '@/utils/headerEnv'
import useConfigStore from '@/store/modules/config'
import { MOMA_PRODUCT_NAME } from '@moma/shared'

// 问卷相关参数
const questionNaireTimer = ref<NodeJS.Timeout | null>(null) // 问卷定时器
const resultQuestionnaireLoading = ref(false) // 问卷加载loading
const loadError = ref(false) // 加载错误状态
const env = getHeaderEnv()

// 资源基础URL配置：从 config.json order.questionnaire 读取（cssUrl/jsUrl 完整地址）；
// 未配置则不接入问卷（私有化环境无公有云问卷资源时留空即可）
const questionnaire = useAppConfig()?.order?.questionnaire || {}

// 加载外部资源
const loadExternalResource = (url: string, type: 'css' | 'js'): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (type === 'css') {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = url
      link.onload = () => resolve()
      link.onerror = () => reject(new Error(`CSS加载失败: ${url}`))
      document.head.appendChild(link)
    } else {
      const script = document.createElement('script')
      script.src = url
      script.onload = () => resolve()
      script.onerror = () => reject(new Error(`JS加载失败: ${url}`))
      const container = document.getElementById('resultQuestionnaire')
      if (container) {
        container.appendChild(script)
      } else {
        reject(new Error('找不到容器元素'))
      }
    }
  })
}

// 初始化问卷
const initQuestionnaire = () => {
  // 使用类型断言来访问window.eventBus
  const eventBus = (window as any).eventBus
  if (eventBus && typeof eventBus.$emit === 'function') {
    try {
      eventBus.$emit('productName', useAppConfig()?.branding?.productName || MOMA_PRODUCT_NAME)
      eventBus.$emit('env', env)
      eventBus.$emit('pageType', 'OrderSkipPage')
      eventBus.$emit('productType', 'MaaS')
      resultQuestionnaireLoading.value = false
    } catch (error) {
      console.error('问卷初始化失败:', error)
      loadError.value = true
      resultQuestionnaireLoading.value = false
    }
  } else {
    console.warn('eventBus未找到或$emit方法不存在，问卷可能未正确加载')
    loadError.value = true
    resultQuestionnaireLoading.value = false
  }
}

onMounted(async () => {
  // 未配置问卷资源地址则不接入
  if (!questionnaire.cssUrl || !questionnaire.jsUrl) return
  try {
    // 开始接入订购成功页问卷
    resultQuestionnaireLoading.value = true
    loadError.value = false

    // 并行加载CSS和JS资源
    await Promise.all([loadExternalResource(questionnaire.cssUrl, 'css'), loadExternalResource(questionnaire.jsUrl, 'js')])

    // 等待确保eventBus已初始化
    questionNaireTimer.value = setTimeout(() => {
      initQuestionnaire()
    }, 1000)
  } catch (error) {
    console.error('问卷资源加载失败:', error)
    loadError.value = true
    resultQuestionnaireLoading.value = false
  }
})

onUnmounted(() => {
  // 清理定时器
  if (questionNaireTimer.value) {
    clearTimeout(questionNaireTimer.value)
    questionNaireTimer.value = null
  }

  // 清理动态添加的脚本和样式（可选）
  const scripts = document.querySelectorAll('#resultQuestionnaire script')
  const links = document.querySelectorAll('link[href*="resultQuestionnaire"]')

  scripts.forEach((script) => script.remove())
  links.forEach((link) => link.remove())
})
</script>

<style lang="scss" scoped>
.resultQuestionnaire {
  position: relative;

  .error-message {
    padding: 20px;
    text-align: center;
    color: #f56c6c;
    background-color: #fef0f0;
    border: 1px solid #fbc4c4;
    border-radius: 4px;
    margin-bottom: 16px;
  }
}
</style>

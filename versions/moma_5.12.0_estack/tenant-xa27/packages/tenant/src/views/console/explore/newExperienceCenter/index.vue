<template>
  <div class="right-container">
    <div class="experience-center">
      <div class="model-talk">
        <ModelTalk
          ref="modelTalkRef"
          :session-obj="sessionObj"
          :messages="messages"
          :expericence-disabled="expericenceDisabled"
          :has-init="hasInit"
          :project-experience="projectExperience"
          @updateSessionObj="updateSessionObj"
          @updateMessageList="(childModelIndex, childList, totalCount) => updateMessageList(childModelIndex, childList, totalCount)"
          @updateHistoryList="updateHistoryList"
          @updateDisabledStatus="updateDisabledStatus"
        >
          <template v-if="$slots.toolbar" #toolbar><slot name="toolbar" /></template>
        </ModelTalk>
      </div>
      <ForbiddenReasonModal
        ref="forbiddenModalRef"
        :reason="forbiddenReason"
        @closeReminder="onCloseReminder"
      />
      <loading-circle :is-show-loading="pageLoading" />
    </div>
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { computed, ref, onMounted, watch } from 'vue'
import store from '@/store'
import ModelSelect from './components/modelSelect.vue'
import ModelTalk from './components/modelTalk.vue'
import { useRoute, useRouter } from 'vue-router'
import PoolDefaultPage from '@/views/console/components/poolDefaultPage.vue'
import ApiCallModal from './components/apiCallModal.vue'
import UseInstruction from './components/useInstruction.vue'
import MarketingInstructionModal from './components/marketingInstruction.vue'
import ForbiddenReasonModal from './components/ForbiddenModal.vue'
import FeedBackInfo from '@/views/console/components/feedBackInfo'
import { queryExperienceStatus, closeForbiddenRemind } from '@/api/experience'
import { queryNeedAttach } from '@/api/attachProject.js'
import { queryKnowledgeList } from '@/api/knowledge'
import { useProxy } from '@/utils/vueApis'

defineProps({ projectExperience: Object })
const emit = defineEmits(['busy'])
defineExpose({ hasDraft: () => modelTalkRef.value?.hasDraft() })

const config = useAppConfig()
const route = useRoute()
const proxy = useProxy()
const router = useRouter()
const sessionObj = ref([])
const messages = ref([])
const modelSelectRef = ref(null)
const modelTalkRef = ref(null)
const apiCallModalRef = ref(null)
const useInstructionRef = ref(null)
const disabledStatus = ref(false)
const pageLoading = ref(false)
const hasExpServer = ref(true)
const poolList = computed(() => config.SUPPORT_EXP_POOL)
const expericenceDisabled = ref(false)
const hasInit = ref(false)

const updateServerStatus = (loading, serverStatus) => {
  pageLoading.value = loading
  hasExpServer.value = serverStatus
}

const updateSessionObj = (index, obj) => {
  // 场景1：移除模型操作
  if (index === 'remove' && typeof obj === 'number') {
    const removeIndex = obj
    if (removeIndex >= 0 && removeIndex < sessionObj.value.length) {
      sessionObj.value.splice(removeIndex, 1)

      // 同时调整messages数组
      if (messages.value[removeIndex]) {
        messages.value.splice(removeIndex, 1)
      }
    }
    return
  }

  // 边界校验1：obj必须是合法对象（排除null/非对象）
  if (!obj || typeof obj !== 'object') {
    return
  }

  // 场景2：未传index/索引不合法 → 默认添加到数组末尾
  if (typeof index !== 'number' || index < 0) {
    sessionObj.value.push(obj)
    return
  }

  // 场景3：索引合法 → 分"修改已有"和"添加新项"
  const arrLength = sessionObj.value.length
  if (index < arrLength) {
    // 索引在数组范围内 → 修改已有对象
    sessionObj.value[index] = obj
  } else {
    sessionObj.value.push(obj)
  }
  // console.log('sessionObj.value（修改/添加）', sessionObj.value)
}

// watch(
//   () => sessionObj.value,
//   (newSessionList) => {
//     if (!Array.isArray(newSessionList)) return

//     // 保存原有消息记录（避免直接清空）
//     const oldMessages = [...messages.value]

//     // 初始化新的消息列表：
//     // 1. 原有索引范围内保留历史记录
//     // 2. 新增索引初始化为空数组
//     messages.value = newSessionList.map((_, index) => {
//       // 如果原有记录存在且是数组则保留，否则初始化为空列表
//       return Array.isArray(oldMessages[index]) ? oldMessages[index] : []
//     })
//   },
//   { immediate: true, deep: true }
// )

const updateMessageList = (modelIndex, list, totalCount) => {
  if (modelIndex < 0 || !Array.isArray(list)) {
    return
  }

  // 获取实际的会话数量
  let actualSessionCount = totalCount !== undefined ? totalCount : sessionObj.value.length

  //确保actualSessionCount不为0或负数，至少保持1个会话
  if (actualSessionCount <= 0) {
    actualSessionCount = 1
  }

  // 检查是否需要调整sessionObj的数量来匹配实际的会话数量
  if (actualSessionCount !== sessionObj.value.length) {
    if (actualSessionCount === 1) {
      // 切换到单模型：只保留第一个模型
      const firstModel = sessionObj.value[0]
      sessionObj.value = [firstModel]
      messages.value = [[...list]]

      // 调用子组件的清理方法
      // if (modelTalkRef.value && modelTalkRef.value.clearMultiModelState) {
      //   modelTalkRef.value.clearMultiModelState()
      // }
    } else if (actualSessionCount > sessionObj.value.length) {
      // 需要增加模型：这种情况在多模型历史会话加载时发生
      // 扩展messages数组以匹配新的会话数量
      const currentLength = messages.value.length
      for (let i = currentLength; i < actualSessionCount; i++) {
        messages.value[i] = []
      }
    } else if (actualSessionCount < sessionObj.value.length) {
      // 需要减少模型：截取前N个模型
      sessionObj.value = sessionObj.value.slice(0, actualSessionCount)
      messages.value = messages.value.slice(0, actualSessionCount)
    }
  }

  // 确保messages数组有足够的长度
  while (messages.value.length <= modelIndex) {
    messages.value.push([])
  }

  // 更新指定模型的消息列表
  messages.value[modelIndex] = [...list]

  // 滚动到底部（scrollToBottom 为强制滚动，会同时解除对应容器的滚动锁定）
  if (modelTalkRef.value) {
    modelTalkRef.value.scrollToBottom(modelIndex)
  }
}
const updateHistoryList = (sessionId) => {
  modelSelectRef.value?.refreshHistory(sessionId)
}

// 正在推理时禁用选择模型和点击历史记录
const updateDisabledStatus = (status) => {
  disabledStatus.value = status
  emit('busy', status)
}
const userInfo = store.userStore.userInfo
const getExperienceInfo = () => {
  pageLoading.value = true
  queryExperienceStatus()
    .then(async (res) => {
      if (res?.result) {
        // 勾选弹窗提示用户获取token
        setUserAlertInfo(res.result)
        expericenceDisabled.value = !res?.result?.init
        hasInit.value = res?.result?.init
        // if (res?.result.expEnd) {
        //   proxy.$Message.warning('您的体验资格已过期或剩余token数量不足')
        // }
      }
    })
    .finally(() => {
      pageLoading.value = false
    })
}

const forbiddenModalRef = ref(null)
const feedBackInfoRef = ref(false)
const forbiddenReason = ref(1)

const onCloseReminder = () => {
  closeForbiddenRemind()
    .then((res) => {
      forbiddenModalRef.value.isModalVisible = false
    })
    .finally(() => {
      forbiddenModalRef.value.isModalVisible = false
    })
}
// userInfo.isCustomer
const setUserAlertInfo = (result) => {
  // init为 false
  if (!result?.init) {
    if (result?.isCustomer) {
      marketingModalRef.value.isModalVisible = true
    } else {
      // isCustomer 为 false  知道了
      feedBackInfoRef.value.isModalVisible = true
    }
  }
}

const getMarketingInfo = () => {
  pageLoading.value = true
  queryExperienceStatus()
    .then(async (res) => {
      if (res?.result) {
        // 没有体验，弹窗提醒
        // marketingModalRef.value.isModalVisible = !res?.result?.init
        expericenceDisabled.value = !res?.result?.init
        if (res?.result?.init) {
          // 禁止体验
          if (res.result.expEnd && !res.result.reminded && res.result.isCustomer) {
            forbiddenReason.value = res.result.forbiddenReason
            if (forbiddenReason.value === 1 || forbiddenReason.value === 2) {
              forbiddenModalRef.value.isModalVisible = true
            }
          }
        }
        hasInit.value = res?.result?.init
      }
    })
    .finally(() => {
      pageLoading.value = false
    })
}

const updateExperienceInfo = () => {
  getExperienceInfo()
  modelTalkRef.value.queryToken()
}
const marketingModalRef = ref(null)

const onStartMarkingExp = () => {
  marketingModalRef.value.isModalVisible = false
  getMarketingInfo()
  modelTalkRef.value.queryToken()
}

onMounted(() => {
  getMarketingInfo()
})
</script>

<style scoped lang="scss">
.experience-center {
  height: calc(100dvh - 50px);
  min-height: 616px;
  box-sizing: border-box;
  display: flex;
  position: relative;
  padding: var(--xa-card-padding, 24px);
  overflow: hidden;
  .model-select {
    width: 280px;
    background: #dde8ff;
    box-shadow: 3px 0px 4px 0px rgba(255, 255, 255, 0.37);
    padding: 30px 0;
  }
  .model-talk {
    flex: 1;
    min-width: 0;
    border-radius: var(--xa-card-radius, 16px);
    overflow: hidden;
  }
  .api-call-container {
    position: absolute;
    top: 80px;
    right: 400px;
  }
}
</style>

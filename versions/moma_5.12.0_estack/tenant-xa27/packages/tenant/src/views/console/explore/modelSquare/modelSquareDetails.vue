<template>
  <consoleComp>
    <template #header>
      <e-breadcrumb
        @backBtnClick="goBack"
        :back="true"
      >
        <e-breadcrumbItem to="/console/explore/modelSquare/modelSquareList">{{ $t('explore.modelSquare.title') }}</e-breadcrumbItem>
        <e-breadcrumbItem>{{ route.query.modelName }}</e-breadcrumbItem>
      </e-breadcrumb>
    </template>
    <div class="square-details">
      <e-alert type="info">
        {{ $t('explore.modelSquare.thirdPartyDisclaimer') }}
      </e-alert>
      <ModelBasicInfo
        :model-info="modelInfo"
        @onChangePool="onChangePool"
      />
      <ModelAgreementInfo
        v-if="modelInfo.modelProtocol"
        :model-info="modelInfo"
      />
      <ModelCapabilityInfo
        :model-info="modelInfo"
        :enable-api-call="enableApiCall"
        :token-num="tokenNum"
        :has-init="hasInit"
        :is-exp-end="isExpEnd"
        :has-voice-init="hasVoiceInit"
        :remain-voice-chart="remainVoiceChart"
        :remain-voice-duration="remainVoiceDuration"
        :has-voice-end="hasVoiceEnd"
        @openMarketModal="openMarketModal"
        @openForbiddenModal="openForbiddenModal"
        @onChangePool="onChangePool"
        @onApiCall="onApiCall"
      />
      <ModelPriceInfo
        :cha-group-id="modelInfo.plan"
        :input-price="modelInfo.inputPrice"
        :output-price="modelInfo.outputPrice"
        v-if="modelInfo.subscribeRequired"
      />
      <ModelTokensInfo
        v-if="modelInfo.contextWindow"
        :model-info="modelInfo"
      />
      <ModelTrainInfo
        v-if="modelInfo.tuneSupported"
        :model-info="modelInfo"
        :tune-dict="tuneDict"
        @onChangePool="onChangePool"
      />
      <ModelDeployInfo
        v-if="modelInfo.deploySupported"
        :model-info="modelInfo"
        @onChangePool="onChangePool"
      />
      <ProjectModal
        ref="projectModalRef"
        :type="currentType"
        :all-projects="allProjects"
        :model-id="currentModelId"
        :pool-id="currentPoolId"
      />
      <ModelUsageDeclaration
        v-if="modelInfo.usageDeclaration"
        :usage-declaration="modelInfo.usageDeclaration"
      />
      <loading-circle :is-show-loading="pageLoading" />
    </div>
    <MarketingInstructionModal
      ref="marketingModalRef"
      :new-info-alert="true"
      :is-voice="isVoice"
      @updateExperienceInfo="onStartMarkingExp"
    />
    <ForbiddenReasonModal
      ref="forbiddenModalRef"
      :reason="forbiddenReason"
      @closeReminder="onCloseReminder"
    />
    <FeedBackInfo ref="feedBackInfoRef" />
    <apiMoveModal
      ref="apiMoveModalRef"
      @updateKnown="updateKnown"
    />
    <apiCallDrawer
      ref="apiCallModalRef"
      :is-init="hasInit"
      :token-num="tokenNum"
      :exp-end="isExpEnd"
      :session-obj="sessionObj"
      @goModelToken="onModelToken"
      @updateExpstatus="updateExpstatus"
    />
  </consoleComp>
</template>

<script setup>
import { originUrl, pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import store from '@/store'
import { useRoute, useRouter } from 'vue-router'
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
import ModelBasicInfo from './components/modelBasicInfo.vue'
import ModelTrainInfo from './components/modelTrainInfo.vue'
import ModelDeployInfo from './components/modelDeployInfo.vue'
import ProjectModal from './components/projectModal.vue'
import ModelPriceInfo from './components/modelPriceInfo.vue'
import ModelCapabilityInfo from './components/modelCapabilityInfo.vue'
import ModelTokensInfo from './components/modelTokensInfo.vue'
import ModelAgreementInfo from './components/modelAgreementInfo.vue'
import ModelUsageDeclaration from './components/modelUsageDeclaration.vue'
import MarketingInstructionModal from '../newExperienceCenter/components/marketingInstruction.vue'
import ForbiddenReasonModal from '../newExperienceCenter/components/ForbiddenModal.vue'
import FeedBackInfo from '@/views/console/components/feedBackInfo'
import apiMoveModal from './components/apiMoveModal.vue'
import apiCallDrawer from '../newExperienceCenter/components/apiCallDrawer.vue'
import {
  queryTunesDict,
  queryModelInfo,
  queryAllProject,
  getIcpPlatformStatus,
  queryModelIds,
  setApiReminder,
  queryApiReminder
} from '@/api/modelSquare'
import { useProxy } from '@/utils/vueApis'
import { getContextSizeLabel, getModelParams, getContextSizeKLabel } from '@/utils'
import { useModelToken } from '@/utils/useModelToken'
import { queryIsEnableApiCall, queryTokenRemain, queryExperienceStatus, closeForbiddenRemind, queryAudioExperienceStatus } from '@/api/experience'

const config = useAppConfig()
const proxy = useProxy()
const route = useRoute()
const router = useRouter()
const pageLoading = ref(false)
const currentType = ref('')
const projectModalRef = ref('')
const icpOrderStatus = ref(true)
const currentModelId = ref('')
const currentPoolId = ref('')
const isJiuTianModel = computed(() => route.query.modelName === 'JIUTIAN-75B-Chat')
const enableApiCall = ref(false)
const tokenNum = ref(0)
const hasInit = ref(false)
const isExpEnd = ref(false)
const hasVoiceInit = ref(false)
const hasVoiceEnd = ref(true)
const remainVoiceDuration = ref(0)
const remainVoiceChart = ref(0)
const isVoice = ref(false)
const marketingModalRef = ref(null)
const forbiddenModalRef = ref(null)
const forbiddenReason = ref(1)
const feedBackInfoRef = ref(null)
const apiMoveModalRef = ref(null)
const goBack = () => {
  router.push({ name: 'modelSquareList' })
}
const modelInfo = reactive({
  modelName: '',
  tags: [],
  desc: '',
  updatedTime: '',
  operate: '',
  expSupported: false,
  apiSupported: false,
  deploySupported: false,
  tuneSupported: false,
  inferenceIds: [],
  tuneOptions: {},
  deployOptions: {},
  tunePoolIds: [],
  deployPoolIds: [],
  subscribeRequired: false,
  subscribed: false,
  plan: '',
  modelProtocol: '',
  inputPrice: '',
  outputPrice: '',
  contextWindow: '',
  maxInputTokens: '',
  maxOutputTokens: '',
  tpmLimit: '',
  rpmLimit: '',
  usageDeclaration: '',
  functionCallSupported: false,
  structuredOutputSupported: false,
  webSearchSupported: false
})

const tuneDict = ref([])
const allProjects = ref([])
// const defaultProjectId = computed(() => allProjects.value.find((item) => item.isDefault)?.projectId)

const queryInfo = () => {
  pageLoading.value = true
  queryModelInfo(route.query.modelName, 'GLOBAL')
    .then((res) => {
      Object.assign(modelInfo, {
        ...res,
        tags: [
          { text: res.expSupported ? t('explore.modelSquare.onlineExperience') : '', type: 'recommend' },
          ...res.modelLabels.map((label) => ({ text: label, type: 'type' })),
          { text: res.modelFamily || '', type: 'model-series' },
          { text: res.modelParams?.toUpperCase() || '', type: 'params' },
          { text: res.subscribeRequired ? t('explore.modelSquare.paid') : t('explore.modelSquare.free'), type: 'price' },
          { text: res.modelAccuracy || '', type: 'accuracy', label: t('explore.modelSquare.accuracy') },
          { text: getContextSizeKLabel(res.contextSize) || '', type: 'contentSize', label: t('explore.modelSquare.contextLength') }
        ],
        desc: res.modelDesc,
        updatedTime: res.modelDate,
        operate:
          (res.tuneReady ? t('explore.modelSquare.train') : '') +
          (res.tuneReady && res.deployReady ? '/' : '') +
          (res.deployReady ? t('explore.modelSquare.deploy') : '')
      })
    })
    .finally(() => {
      pageLoading.value = false
    })
}

const sessionObj = ref({})
const apiCallModalRef = ref(null)
const onApiCall = (modelItem) => {
  const selectedService = modelItem.inferenceIds.find(inference =>
    inference.inferenceId && (inference.creditSubscribed || inference.planSubscribed)) || modelItem.inferenceIds[0]
  sessionObj.value = {
    inferenceId: selectedService?.inferenceId,
    publicChatCompletions: selectedService?.publicChatCompletions === true && selectedService.apiEnable === true,
    inferenceName: modelItem.modelName,
    apiExample: modelItem.apiExample,
    subscribeRequired: modelItem.subscribeRequired,
    subscribed: modelItem.subscribed,
    apiExamplePython: modelItem.apiExamplePython,
    apiExampleJava: modelItem.apiExampleJava,
    apiExampleGolang: modelItem.apiExampleGolang,
    apiExampleCurl: modelItem.apiExampleCurl,
    agentSupported: modelItem.agentSupported
  }
  apiCallModalRef.value.apiCallVisible = true
}
const { onModelToken } = useModelToken()
const updateExpstatus = async () => {
  apiCallModalRef.value.apiCallVisible = false
  marketingModalRef.value.isModalVisible = true
}

const onClickFile = (poolId, modelIds) => {
  // icpUrls.file 配置已随 ICP 跨产品跳转收敛移除，未配置时不跳转
  if (!config.order?.icpUrls?.file) return
  getIcpPlatformStatus(poolId).then((res) => {
    if (res.status === '2') {
      queryAllProject(poolId).then((res) => {
        allProjects.value = [...res]
        const defaultProjectId = route.query.projectId || res.find((item) => item.isDefault)?.projectId
        window.open(`${originUrl(config.order?.icpUrls?.file)}?poolId=${poolId}&projectId=${defaultProjectId}&from=maas`, '_blank')
      })
    } else {
      onOpenModal(poolId)
    }
  })
}

const onClickTune = () => {
  if (icpOrderStatus.value) {
    const defaultProjectId = route.query.projectId || res.find((item) => item.isDefault)?.projectId
    if (defaultProjectId) {
      window.open(
        `${originUrl(config.order?.icpUrls?.newTrim)}?poolId=${route.query.poolId}&projectId=${defaultProjectId}&modelId=${route.query.modelId}&from=maas`,
        '_blank'
      )
    } else {
      currentType.value = 'tune'
      projectModalRef.value.projectFormRef.resetFields()
      projectModalRef.value.projectModal = true
    }
  } else {
    window.open(`${pageUrl(config.order?.icpUrls?.dataview)}?poolId=${route.query.poolId}`, '_blank')
  }
}

const onClickDeploy = () => {
  if (icpOrderStatus.value) {
    const defaultProjectId = route.query.projectId || res.find((item) => item.isDefault)?.projectId
    if (defaultProjectId) {
      window.open(
        `${originUrl(config.order?.icpUrls?.newModelInf)}?poolId=${route.query.poolId}&projectId=${defaultProjectId}&modelId=${route.query.modelId}&from=maas`,
        '_blank'
      )
    } else {
      currentType.value = 'deploy'
      projectModalRef.value.projectFormRef.resetFields()
      projectModalRef.value.projectModal = true
    }
  } else {
    window.open(`${pageUrl(config.order?.icpUrls?.dataview)}?poolId=${route.query.poolId}`, '_blank')
  }
}

const onOpenModal = (poolId) => {
  window.parent.postMessage({ isShowMask: true })
  proxy.$Modal.confirm({
    width: 400,
    title: t('explore.modelSquare.notSubscribedIcpTitle'),
    content: t('explore.modelSquare.notSubscribedIcpContent'),
    okText: t('explore.modelSquare.subscribeNow'),
    cancelText: t('common.cancel'),
    onCancel: () => {
      window.parent.postMessage({ isShowMask: false })
    },
    onOk: () => {
      onGoIcpOrder(poolId)
      proxy.$Modal.remove()
      window.parent.postMessage({ isShowMask: false })
    }
  })
}

// 如果是互联网用户跳转营销订购页默认跳呼池，政企跳普通订购，营销期间都跳营销
const onGoIcpOrder = (poolId) => {
  window.open(`${originUrl(config.order?.icpUrls?.orderPool)}?poolId=${poolId}`, '_blank')
}
const currentProjectId = computed(() => {
  return route.query.projectId
})

const toDeployPage = (poolId, modelIds) => {
  getIcpPlatformStatus(poolId).then((res) => {
    if (res.status === '2') {
      queryAllProject(poolId).then((res) => {
        allProjects.value = [...res]
        let defaultProjectId
        // 如果当前的资源池和部署资源池一致，则projectid为url的projectid
        if (poolId == route.query.poolId) {
          defaultProjectId = currentProjectId.value
        } else {
          // 如果不一致，走默认的projectid
          defaultProjectId = res.find((item) => item.isDefault)?.projectId
        }
        if (defaultProjectId) {
          window.open(
            `${originUrl(config.order?.icpUrls?.newModelInf)}?poolId=${poolId}&projectId=${defaultProjectId}&modelId=${modelIds[0]}&from=maas`,
            '_blank'
          )
        } else {
          currentType.value = 'deploy'
          currentModelId.value = modelIds[0] || ''
          currentPoolId.value = poolId
          projectModalRef.value.projectFormRef.resetFields()
          projectModalRef.value.projectModal = true
        }
      })
    } else {
      onOpenModal(poolId)
    }
  })
}

const toTunePage = (poolId, modelIds) => {
  getIcpPlatformStatus(poolId).then((res) => {
    if (res.status === '2') {
      queryAllProject(poolId).then((res) => {
        allProjects.value = [...res]
        let defaultProjectId
        // 如果当前的资源池和部署资源池一致，则projectid为url的projectid
        if (poolId == route.query.poolId) {
          defaultProjectId = currentProjectId.value
        } else {
          // 如果不一致，走默认的projectid
          defaultProjectId = res.find((item) => item.isDefault)?.projectId
        }
        if (defaultProjectId) {
          window.open(
            `${originUrl(config.order?.icpUrls?.newTrim)}?poolId=${poolId}&projectId=${defaultProjectId}&modelId=${modelIds[0]}&from=maas`,
            '_blank'
          )
        } else {
          currentType.value = 'tune'
          currentModelId.value = modelIds[0] || ''
          currentPoolId.value = poolId
          projectModalRef.value.projectFormRef.resetFields()
          projectModalRef.value.projectModal = true
        }
      })
    } else {
      onOpenModal(poolId)
    }
  })
}

const onChangePool = (poolObj, type, item) => {
  if (type === 'deploy') {
    queryModelIds(item.modelName, poolObj.poolId).then((res) => {
      toDeployPage(poolObj.poolId, res)
    })
  }
  if (type === 'tune') {
    queryModelIds(item.modelName, poolObj.poolId).then((res) => {
      toTunePage(poolObj.poolId, res)
    })
  }
  if (type === 'file') {
    queryModelIds(item.modelName, poolObj.poolId).then((res) => {
      onClickFile(poolObj.poolId, res)
    })
  }
}

const getEnableApiCall = () => {
  queryIsEnableApiCall().then((res) => {
    enableApiCall.value = res?.result
  })
}
const getTokenRemain = () => {
  queryTokenRemain().then((res) => {
    tokenNum.value = res?.result
  })
}

const updateKnown = () => {
  setApiReminder('API_CHANGE')
  apiMoveModalRef.value.isModalVisible = false
}

// userInfo.isCustomer
const userInfo = store.userStore.userInfo
const setUserAlertInfo = (result) => {
  // init为 false
  if (!result?.init) {
    if (result?.isCustomer) {
      marketingModalRef.value.isModalVisible = true
      if (result.isNew) {
        marketingModalRef.value.newInfoAlert = true
      } else {
        marketingModalRef.value.regularAlert = true
      }
    } else {
      // isCustomer 为 false  知道了
      feedBackInfoRef.value.isModalVisible = true
    }
  }
}
const openMarketModal = (value) => {
  if (userInfo.isCustomer) {
    isVoice.value = value
    marketingModalRef.value.isModalVisible = true
  } else {
    feedBackInfoRef.value.isModalVisible = true
  }
}
const openForbiddenModal = () => {
  forbiddenModalRef.value.isModalVisible = true
}
const getMarketingInfo = () => {
  queryExperienceStatus()
    .then(async (res) => {
      if (res?.result) {
        isExpEnd.value = res.result.expEnd || false
        hasInit.value = res?.result?.init
        const voiceRes = await queryAudioExperienceStatus()
        hasVoiceInit.value = voiceRes.result?.[0].init
        hasVoiceEnd.value = voiceRes.result?.[0].expEnd || false
        remainVoiceChart.value = voiceRes.result?.find((item) => {
          return item.expType == 'TTS'
        })?.remainCharacters
        remainVoiceDuration.value = voiceRes.result?.find((item) => {
          return item.expType == 'ASR'
        })?.remainDuration

        marketingModalRef.value.newInfoAlert = true
        // 没有体验，弹窗提醒
        if (res?.result?.init) {
          // 禁止体验
          if (res.result.expEnd && !res.result.reminded && res.result.isCustomer) {
            forbiddenReason.value = res.result.forbiddenReason
            if (forbiddenReason.value === 1 || forbiddenReason.value === 2) {
              forbiddenModalRef.value.isModalVisible = true
            }
          }
        }
      }
    })
    .finally(async () => {
      const isRemind = await queryApiReminder()
      if (!isRemind.apiChange) {
        apiMoveModalRef.value.isModalVisible = true
      }
    })
}

const onStartMarkingExp = () => {
  marketingModalRef.value.isModalVisible = false
  getMarketingInfo()
}

const onCloseReminder = () => {
  closeForbiddenRemind()
    .then((res) => {
      forbiddenModalRef.value.isModalVisible = false
    })
    .finally(() => {
      forbiddenModalRef.value.isModalVisible = false
    })
}

onMounted(() => {
  queryTunesDict().then((res) => {
    tuneDict.value = res
  })
  queryInfo()
  getEnableApiCall()
  getTokenRemain()
  getMarketingInfo()
  // queryAllProject(route.query.poolId).then((res) => {
  //   allProjects.value = res
  // })
  // getIcpPlatformStatus(route.query.poolId).then((res) => {
  //   icpOrderStatus.value = res.status === '2'
  // })
})
</script>

<style scoped lang="scss">
.square-details {
  position: relative;
}
:deep(.haloe-alert-info) {
  border: 1px solid rgb(117, 165, 255);
  border-radius: 10px;
  background: rgb(232, 240, 255);
  margin-bottom: 20px;
}
</style>

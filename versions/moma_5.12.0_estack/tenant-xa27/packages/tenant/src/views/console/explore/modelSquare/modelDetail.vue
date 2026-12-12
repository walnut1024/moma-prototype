<template>
  <consoleComp class="market-model-detail">
    <template #header>
      <e-breadcrumb
        @backBtnClick="goBack"
        :back="true"
      >
        <e-breadcrumbItem to="/console/explore/modelSquare/modelSquareList">{{ $t('explore.modelSquare.title') }}</e-breadcrumbItem>
        <e-breadcrumbItem>{{ route.query.modelName }}</e-breadcrumbItem>
      </e-breadcrumb>
    </template>
    <div>
      <div class="model-info xa-surface">
        <div class="model-name-wrap">
          <div class="model-name-left">
            <img
              v-if="detailIconUrl"
              class="model-icon"
              :src="detailIconUrl"
              alt=""
            />
            <span class="model-name-content xa-page-title">{{ modelInfo.modelName }}</span>
            <e-tag v-if="modelInfo.sample">{{ $t('explore.modelSquare.sampleModel') }}</e-tag>
            <div v-else class="model-company">
              <!-- <div class="model-company-name">{{ modelInfo.modelPublisher }}</div> -->
              <e-tooltip
                :content="modelInfo.modelFamily"
                :disabled="!modelFamilyOverflow"
                :max-width="200"
                theme="light"
                placement="top"
                transfer
              >
                <div
                  ref="modelFamilyRef"
                  class="model-company-series"
                  @mouseenter="onSeriesMouseEnter"
                >
                  {{ modelInfo.modelFamily }}
                </div>
              </e-tooltip>
            </div>
          </div>
          <div class="model-name-right">
            <OrganizationModelApproval :model="modelInfo" />
            <e-button
              v-if="!modelInfo.sample && modelInfo.expSupported && enableModelExperience && (!modelInfo.subscribeRequired || modelInfo.subscribed)"
              type="primary"
              no-border
              @click="experienceProjectPicker.open(modelInfo)"
              >{{ $t('workspace.agentApp.card.experienceNow') }}</e-button
            >
          </div>
        </div>
        <div class="model-detail">
          {{ modelInfo.modelDesc }}
        </div>
        <div class="model-config">
          <div
            class="model-config-item"
            v-for="item in modelConfigList"
            :key="item.name"
          >
            <div class="model-config-label">{{ modelInfo.sample && item.key === 'updatedTime'
              ? $t('explore.modelSquare.sampleReleaseDate') : item.name }}</div>
            <div
              v-if="item.key == 'model'"
              class="model-type-icon"
            >
              <img
                :src="modelInputOutputMap[el]"
                v-for="el in item.inputFormats"
                :key="`in-${el}`"
                alt=""
              />
              <img
                :src="modelArrowIcon"
                alt=""
              />
              <img
                :src="modelInputOutputMap[el]"
                v-for="el in item.outputFormats"
                :key="`out-${el}`"
                alt=""
              />
            </div>
            <div
              class="model-params-wrap"
              v-else
            >
              <span class="model-params-value">{{ item.value }}</span>
              <span
                class="model-params-unit"
                v-if="item.unit == '1M'"
                >per 1M</span
              >
              <span
                class="model-params-unit"
                v-if="item.unit == 'K'"
                >K</span
              >
            </div>
          </div>
          <div v-if="modelInfo.sample" class="model-config-item">
            <div class="model-config-label">{{ $t('explore.modelSquare.samplePublisher') }}</div>
            <a class="sample-source" :href="modelInfo.sampleSource" target="_blank" rel="noopener noreferrer">{{ modelInfo.samplePublisher }}</a>
          </div>
        </div>
      </div>
      <div v-if="!modelInfo.sample" class="model-container xa-surface">
        <div class="model-border">
          <div
            class="item-wrap"
            id="model_provider"
          >
            <div class="left-tab"></div>
            <span class="item-name xa-card-title">{{ $t('explore.modelSquare.modelProvider') }}</span>
          </div>
          <div class="provider-table">
            <div
              class="model-provider"
              v-for="item in modelProviderList"
              :key="item.providerId || item.providerName"
            >
              <!-- 收起状态：汇总行 -->
              <div class="provider-row">
                <div class="col-provider provider-cell">
                  <img
                    v-if="providerIdIconObj[item.providerId]"
                    class="provider-icon"
                    :src="providerIdIconObj[item.providerId]"
                    alt=""
                  />
                  <span class="provider-name">{{ getProviderDisplayName(item.providerName, item.displayName) || '--' }}</span>
                </div>
                <div class="col-price-wrap">
                  <div
                    class="col-price"
                    style="min-width: 120px"
                  >
                    <div class="func-item-name">{{ item.priceScenes?.[0]?.sceneName || '--' }}</div>
                    <div style="font-size: 14px; min-width: 120px">
                      <span style="font-size: 16px; color: rgba(62, 63, 67, 1)">￥ {{ item.priceScenes?.[0]?.fee || '--' }}</span> /&nbsp;{{
                        item.priceScenes?.[0]?.unit || '--'
                      }}
                    </div>
                  </div>
                </div>
                <div class="col-operate">
                  <!-- TODO: 是否订购的判断逻辑后续补充，已订购时展示「已订购」（.ordered） -->
                  <span
                    class="order-disabeld"
                    v-if="item.orderType === 'subscribed'"
                    >{{ $t('explore.modelSquare.ordered') }}</span
                  >
                  <span
                    class="order-link"
                    v-else-if="item.orderType === 'unsubscribed' && item.orderable && canPlaceOrder"
                    @click="modelToOrder(item)"
                    >{{ $t('explore.modelSquare.order') }}</span
                  >
                  <span
                    v-else-if="item.orderType === 'unsubscribed'"
                    class="order-disabeld"
                  >{{ $t('status.notOrdered') }}</span>
                  <span
                    class="order-disabeld"
                    v-else
                    >{{ $t('explore.modelSquare.freeModal') }}</span
                  >
                  <span style="color: #7d7e87">{{ $t('explore.modelSquare.priceSceneCount', { count: item.priceScenes?.length ?? 0 }) }}</span>
                  <span
                    style="display: inline-block; width: 4px; height: 4px; border-radius: 50%; background: #7d7e87; vertical-align: middle"
                  ></span>
                  <span
                    class="expand-btn"
                    @click="handleHideOrDisplay(item)"
                  >
                    {{ item.expended ? $t('explore.modelSquare.collapseDetail') : $t('explore.modelSquare.expandDetail') }}
                    <e-icon
                      :type="item.expended ? 'chevron-down' : 'chevron-right'"
                      size="16"
                    >
                    </e-icon>
                  </span>
                </div>
              </div>
              <!-- 展开状态：详情 -->
              <div
                class="provider-detail"
                v-if="item.expended"
              >
                <div class="detail-section limit-section">
                  <div class="section-title xa-card-title">{{ $t('explore.modelSquare.priceList') }}</div>
                  <div class="limit-grid">
                    <div
                      class="func-item"
                      v-for="scene in item.priceScenes"
                      :key="scene.sceneId"
                    >
                      <div class="func-item-name">{{ scene.sceneName }}</div>
                      <div
                        class="func-item-content"
                        style="font-size: 14px"
                      >
                        ￥{{ scene.fee }} /{{ scene.unit }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div
            class="item-wrap api-call"
            id="api_call"
            v-if="modelInfo.apiSupported"
          >
            <div class="left-tab"></div>
            <span class="item-name">{{ $t('explore.modelSquare.apiCall') }}</span>
          </div>
          <apiCallDrawer
            v-if="modelInfo.apiSupported"
            ref="apiCallModalRef"
            :is-init="hasInit"
            :is-signed="hasSigned"
            :token-num="tokenNum"
            :exp-end="isExpEnd"
            :session-obj="sessionObj"
            @goModelToken="onModelToken"
            @updateExpstatus="updateExpstatus"
          />
          <loading-circle :is-show-loading="pageLoading" />
        </div>
      </div>
    </div>
    <ExperienceProjectPicker ref="experienceProjectPicker" />
  </consoleComp>
</template>

<script setup>
import OrganizationModelApproval from '@workspace/OrganizationModelApproval.vue'
import { canPlaceOrder } from '@workspace/workspaceNavigation'
import { marketSampleLogos } from '@preview/market-sample-logos.js'
import store from '@/store'
import { useRoute, useRouter } from 'vue-router'
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import LineChart from './components/lineChart.vue'
import SubTitle from './components/subTitle.vue'
import apiCallDrawer from './components/apiCallDrawer.vue'
import ExperienceProjectPicker from './components/experienceProjectPicker.vue'
const experienceProjectPicker = ref(null)

import modelArrowIcon from '@/assets/img/experience/modelArrow.svg'
import modelTextIcon from '@/assets/img/experience/md-text-icon.svg'
import modelAudioIcon from '@/assets/img/experience/md-audio-icon.svg'
import modelVideoIcon from '@/assets/img/experience/md-video-icon.svg'
import modelImageIcon from '@/assets/img/experience/md-image-icon.svg'
import shareIcon from '@/assets/img/experience/shareIcon.svg'
import funcYesIcon from '@/assets/img/experience/supoortFunc.svg'
import funcNoIcon from '@/assets/img/experience/unSupportFunc.svg'
import { isMomaMode } from '@/utils/mode'

import { keyBy } from 'lodash-es'
import { getContextSizeLabel, getModelParams, getContextSizeKLabel, formatTokenSize } from '@/utils'

const formatContextWindow = (val) => {
  if (val === null || val === undefined || val === '' || val === 0) return '--'
  if (val === null || val === undefined || val === '' || val === 0) return '--'
  const formatted = formatTokenSize(val)
  return formatted || '--'
}
import { useModelToken } from '@/utils/useModelToken'
import { getProviderDisplayName } from '@/utils/common'
import { queryIsEnableApiCall } from '@/api/experience'
import {
  queryModelInfo,
  queryModelCall,
  queryModelProviderPage,
  queryIcon,
  queryProviderIcon,
  queryAllProject,
  queryModelProviderDetail
} from '@/api/modelSquare'
import { modelToOrder } from '@/views/console/explore/modelSquare/components/goToOrder.js'

const { t } = useI18n()
const { config } = store.configStore
const route = useRoute()
const router = useRouter()
const hideStatus = ref(true)
const apiCallModalRef = ref(null)
const tokenNum = ref(0)
const hasInit = ref(false)
const hasSigned = ref(false)
const isExpEnd = ref(false)
const pageLoading = ref(false)
const modelFamilyRef = ref(null)
const modelFamilyOverflow = ref(false)
// 与 modelCard 一致：API调用按钮是否可用（接口控制）
const enableApiCall = ref(false)
// 与 modelCard 一致：在线体验按钮是否可用（配置控制，缺省为开启）
const enableModelExperience = computed(() => {
  const val = config?.openModelExperience
  return val === undefined || val === null ? true : [true, 1, '1', 'true'].includes(val)
})

const onSeriesMouseEnter = () => {
  const el = modelFamilyRef.value
  if (el) modelFamilyOverflow.value = el.scrollWidth > el.clientWidth
}

const modelInputOutputMap = {
  TEXT: modelTextIcon,
  AUDIO: modelAudioIcon,
  VIDEO: modelVideoIcon,
  IMAGE: modelImageIcon
}

const modelConfigList = ref([
  {
    name: t('explore.modelSquare.modality'),
    key: 'model',
    inputFormats: [],
    outputFormats: []
  },
  {
    name: t('explore.modelSquare.contextWindow'),
    key: 'contextwindow',
    unit: 'K',
    value: ''
  },
  {
    name: t('explore.modelSquare.releaseDate'),
    key: 'updatedTime',
    value: ''
  }
])

const modelProviderList = ref([])
const funcLeftList = ref([
  {
    name: t('explore.modelSquare.inputModality'),
    key: 'inputFormats',
    value: null
  },
  {
    name: t('explore.modelSquare.onlineExperience'),
    key: 'expEnable',
    value: null
  },
  {
    name: t('explore.modelSquare.apiCall'),
    key: 'apiEnable',
    value: null
  },
  {
    name: t('explore.modelSquare.webSearch'),
    key: 'webSearchEnable',
    value: null
  }
])
const funcRightList = ref([
  {
    name: t('explore.modelSquare.outputModality'),
    key: 'outputFormats',
    value: null
  },
  {
    name: 'Function Call',
    key: 'functionCallEnable',
    value: null
  },
  {
    name: t('explore.modelSquare.structuredOutput'),
    key: 'structOutEnable',
    value: null
  }
])

const goBack = () => {
  router.push({ name: 'modelSquareList' })
}
const modelInfo = reactive({
  modelName: '',
  tags: [],
  desc: '',
  updatedTime: '',
  operate: '',
  agentSupported: false,
  apiExample: '',
  apiExamplePython: '',
  apiExampleJava: '',
  apiExampleGolang: '',
  apiExampleCurl: '',
  expSupported: false,
  apiSupported: false,
  deploySupported: false,
  domainType: '',
  tuneSupported: false,
  inferenceIds: [],
  tuneOptions: {},
  deployOptions: {},
  tunePoolIds: [],
  deployPoolIds: [],
  subscribeRequired: false,
  subscribed: false,
  subTypes: '',
  requestUrl: '',
  plan: '',
  modelProtocol: '',
  inputPrice: '',
  outputPrice: '',
  contextWindow: 0,
  maxInputTokens: '',
  maxOutputTokens: '',
  tpmLimit: '',
  rpmLimit: '',
  usageDeclaration: '',
  functionCallSupported: false,
  structuredOutputSupported: false,
  webSearchSupported: false
})

const providerIdIconObj = ref({})

const commonXaxis = ref([])
const outputYaxis = ref([])
const latencyYaxis = ref([])
const endToEndYaxis = ref([])
const toolCallYaxis = ref([])
const currentTotalLegend = ref([])
const callInfo = ref(null)
const outputAvgList = ref([])
const latencyAvgList = ref([])
const endToEndAvgList = ref([])
const toolCallAvgList = ref([])

const onClickBtn = (item) => {}

const handleHideOrDisplay = async (item) => {
  item.expended = !item.expended
}

const sessionObj = ref({})
const onApiCall = () => {
  document.getElementById('api_call')?.scrollIntoView({ behavior: 'smooth' })
}

const { onModelToken } = useModelToken()
const updateExpstatus = async () => {
  marketingModalRef.value.isModalVisible = true
}

const modelIconUrl = ref(null)
const detailIconUrl = computed(() => marketSampleLogos[modelInfo.sampleLogo] || modelIconUrl.value)
const getIcon = (modelName) => {
  modelName &&
    queryIcon(modelName).then((res) => {
      modelIconUrl.value = URL.createObjectURL(res)
    })
}

// 服务商图标：同 modelCard 的处理，调接口拿 blob 转 blobUrl
const getProviderIcon = (providerId) => {
  providerId &&
    queryProviderIcon(providerId).then((res) => {
      providerIdIconObj.value[providerId] = URL.createObjectURL(res)
    })
}

const formatEchartsData = (source) => {
  const metrics = ['outputSpeed', 'firstTokenLatency', 'errorRate', 'totalTokens']
  // x轴
  const xAxis = source.map((item) => item.hourTime.substring(5, 16))

  const result = {}

  // 初始化
  metrics.forEach((metric) => {
    result[metric] = {
      data: xAxis,
      legend: [],
      dataYaxis: []
    }
  })

  const providerMap = {}

  source.forEach((item, index) => {
    item.providers.forEach((provider) => {
      if (!providerMap[provider.providerId]) {
        providerMap[provider.providerId] = {
          name: provider.providerName
        }

        metrics.forEach((metric) => {
          providerMap[provider.providerId][metric] = new Array(source.length).fill(null)
        })
      }

      metrics.forEach((metric) => {
        providerMap[provider.providerId][metric][index] = provider[metric]
      })
    })
  })

  Object.values(providerMap).forEach((provider) => {
    metrics.forEach((metric) => {
      result[metric].legend.push(provider.name)
      result[metric].dataYaxis.push(provider[metric])
    })
  })

  return result
}

// 模型调用
const queryCall = (modelName) => {
  queryModelCall(modelName)
    .then((res) => {
      const chartData = formatEchartsData(res.result.hours)

      callInfo.value = chartData

      currentTotalLegend.value = chartData.errorRate.legend
      commonXaxis.value = chartData.errorRate.data

      latencyYaxis.value = chartData.firstTokenLatency.dataYaxis
      outputYaxis.value = chartData.outputSpeed.dataYaxis
      endToEndYaxis.value = chartData.totalTokens.dataYaxis
      toolCallYaxis.value = chartData.errorRate.dataYaxis

      // 服务商对应指标：按 providersAvg7h 分别填充，每个 list 取各自关注的指标
      const providers = res.result?.providersAvg7h || []
      outputAvgList.value = providers.map((p) => ({
        providerName: p.providerName,
        outputSpeed: p.outputSpeed
      }))
      latencyAvgList.value = providers.map((p) => ({
        providerName: p.providerName,
        firstTokenLatency: p.firstTokenLatency
      }))
      endToEndAvgList.value = providers.map((p) => ({
        providerName: p.providerName,
        totalTokens: p.totalTokens
      }))
      toolCallAvgList.value = providers.map((p) => ({
        providerName: p.providerName,
        errorRate: p.errorRate
      }))
    })
    .finally(() => {})
}

// 模型服务商
const queryInfo = () => {
  pageLoading.value = true
  const modelName = route.query.modelId || route.query.modelName
  Promise.all([
    queryModelInfo(modelName, 'GLOBAL'),
    queryModelProviderPage({
      pageIndex: 1,
      pageSize: 100,
      modelName
    })
  ])
    .then(async ([modelInfoRes, providerRes]) => {
      if (!modelInfoRes.sample) getIcon(route.query.modelName)
      Object.assign(modelInfo, {
        ...modelInfoRes,
        tags: [
          { text: modelInfoRes.expSupported ? t('explore.modelSquare.onlineExperience') : '', type: 'recommend' },
          ...modelInfoRes.modelLabels.map((label) => ({ text: label, type: 'type' })),
          { text: modelInfoRes.modelFamily || '', type: 'model-series' },
          { text: modelInfoRes.modelParams?.toUpperCase() || '', type: 'params' },
          ...(!modelInfoRes.sample ? [{ text: t(modelInfoRes.subscribeRequired ? 'explore.modelSquare.paid' : 'explore.modelSquare.free'), type: 'price' }] : []),
          { text: modelInfoRes.modelAccuracy || '', type: 'accuracy', label: t('explore.modelSquare.accuracy') },
          { text: getContextSizeKLabel(modelInfoRes.contextSize) || '', type: 'contentSize', label: t('explore.modelSquare.contextLength') }
        ],
        desc: modelInfoRes.modelDesc,
        updatedTime: modelInfoRes.modelDate,
        operate:
          (modelInfoRes.tuneReady ? t('explore.modelSquare.train') : '') +
          (modelInfoRes.tuneReady && modelInfoRes.deployReady ? '/' : '') +
          (modelInfoRes.deployReady ? t('explore.modelSquare.deploy') : '')
      })
      modelConfigList.value[2].value = modelInfoRes.modelDate
      modelConfigList.value[1].value = modelInfoRes.contextWindow
      modelConfigList.value[0].inputFormats = modelInfoRes.inputFormats
      modelConfigList.value[0].outputFormats = modelInfoRes.outputFormats
      if (!modelConfigList.value[1].value) {
        modelConfigList.value = modelConfigList.value.filter((item) => item.key !== 'contextwindow')
      }
      modelProviderList.value = providerRes.dataRows
      const providerList = []
      for (const item of modelProviderList.value) {
        getProviderIcon(item.providerId)
        item.funcLeftList = JSON.parse(JSON.stringify(funcLeftList.value))
        item.funcRightList = JSON.parse(JSON.stringify(funcRightList.value))

        // 按各自的 key 依次从返回体取值填充（输入/输出模态为数组，其余为布尔）
        item.funcLeftList.forEach((el) => {
          el.value = item[el.key]
        })
        item.funcRightList.forEach((el) => {
          el.value = item[el.key]
        })
        item.orderType = !item.subscribeRequired ? 'free' : item?.isOrdered ? 'subscribed' : 'unsubscribed'
        item.chaGroupId = item.chaGroupId || ''
        item.chaGroupType = item.chaGroupType || ''

        // 默认全部收起
        item.expended = false
        providerList.push({
          serviceId: item.chaGroupId,
          displayName: getProviderDisplayName(item.providerName, item.displayName),
          providerName: item.providerName,
        })
      }
      // 进入页面时为每个服务商预取价格场景，用于收起状态汇总行展示
      await Promise.all(
        modelProviderList.value.map((item) =>
          queryModelProviderDetail({ modelName, vendor: item.providerName, chaGroupId: item.chaGroupId })
            .then((res) => {
              const result = res?.result || res
              item.priceScenes = result?.scenes || []
              item.modelLimit = result?.modelLimit || { contextWindow: null, tpm: null, rpm: null }
            })
            .catch(() => {
              item.priceScenes = []
              item.modelLimit = { contextWindow: null, tpm: null, rpm: null }
            })
        )
      )
      // 页面加载后自动填充 sessionObj，供 inline apiCallDrawer 使用
      sessionObj.value = {
        ...modelInfo,
        inferenceId:
          modelInfo.inferenceIds.find((inference) => inference.creditSubscribed || inference.planSubscribed)?.inferenceId ||
          modelInfo.inferenceIds[0]?.inferenceId,
        inferenceName: modelInfo.modelName,
        apiExample: modelInfo.apiExample,
        subscribeRequired: modelInfo.subscribeRequired,
        subscribed: modelInfo.subscribed,
        apiExamplePython: modelInfo.apiExamplePython,
        apiExampleJava: modelInfo.apiExampleJava,
        apiExampleGolang: modelInfo.apiExampleGolang,
        apiExampleCurl: modelInfo.apiExampleCurl,
        agentSupported: modelInfo.agentSupported,
        domainType: modelInfo.domainType,
        subTypes: modelInfo.subTypes,
        requestUrl: modelInfo.requestUrl,
        providerList
      }
      if (route.query.scrollToApiCall) {
        nextTick(() => {
          document.getElementById('api_call')?.scrollIntoView({ behavior: 'smooth' })
        })
      }
    })
    .finally(() => {
      pageLoading.value = false
    })
}

onMounted(() => {
  queryInfo()
  queryCall(route.query.modelName)
  // queryModelProviderDetail({ modelName: route.query.modelName, poolId: route.query.poolId }).then((res) => {
  //   const result = res?.result || res
  //   if (result) {
  //     priceScenes.value = result.scenes || []
  //     modelLimitData.value = result.modelLimit || { contextWindow: null, tpm: null, rpm: null }
  //   }
  // })
  queryIsEnableApiCall().then((res) => {
    enableApiCall.value = res?.result
  })
})

onUnmounted(() => {
  if (modelIconUrl.value) URL.revokeObjectURL(modelIconUrl.value)
  Object.values(providerIdIconObj.value).forEach((url) => URL.revokeObjectURL(url))
})
</script>

<style scoped lang="scss">
.model-info {
  margin-bottom: var(--xa-card-gap);
}
.sample-source {
  color: #165dff;
  text-decoration: underline;
}
.model-config {
  display: flex;
  column-gap: 12px;
  margin-top: 12px;
}
.model-config-item {
  width: 237px;
  height: 60px;
  border: 1px solid rgba(163, 195, 255, 0.66);
  border-radius: 8px;
  backdrop-filter: blur(9px);
  background: rgba(255, 255, 255, 0.6);
  padding-top: 8px;
  padding-left: 20px;
  .model-config-label {
    color: #979797;
  }
}
.model-company {
  display: flex;
  gap: 10px;
  // e-tooltip 包裹层需有盒模型尺寸，tooltip 才能正确定位
  :deep(.haloe-tooltip-rel) {
    display: inline-block;
    width: 67px;
    max-width: 100%;
    vertical-align: top;
  }
}
.model-company-name {
  border-radius: 4px;
  width: 67px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2px 9px 2px 10px;
  background: linear-gradient(131.35deg, rgba(240, 253, 255, 1), rgba(255, 247, 255, 1) 45%, rgba(255, 217, 202, 1) 100%);
  color: linear-gradient(102.46deg, rgba(46, 45, 69, 1), rgba(32, 31, 47, 1) 47%, rgba(60, 59, 90, 1) 100%);
  font-size: 12px;
  font-weight: 400;
}
.model-company-series {
  border-radius: 4px;
  width: 80px;
  height: 20px;
  line-height: 16px;
  padding: 2px 9px 2px 10px;
  box-sizing: border-box;
  font-size: 12px;
  font-weight: 400;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: center;
  background: linear-gradient(130.36deg, rgba(0, 79.14, 255, 0.1), rgba(0, 255, 246.21, 0.1) 53%, rgba(0, 237.41, 255, 0.1) 100%);
  color: linear-gradient(102.46deg, rgba(46, 45, 69, 1), rgba(32, 31, 47, 1) 47%, rgba(60, 59, 90, 1) 100%);
}
.provider-table {
  border: 1px solid rgba(232, 234, 239, 1);
  border-radius: 8px;
  background: rgba(255, 255, 255, 1);
  overflow: hidden;
}
.provider-row {
  display: flex;
  align-items: center;
  column-gap: 12px;
  padding: 14px 20px;
  width: 100%;
}
.provider-table-header {
  padding: 10px 0 10px 20px;
  background-color: #f6f7fb;
  color: #66748e;
  font-size: 14px;
}
.model-provider {
  border-top: 1px solid rgba(232, 234, 239, 1);
}
.provider-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  .provider-icon {
    width: 20px;
    height: 20px;
  }
  .provider-name {
    color: rgba(31, 31, 33, 1);
    font-size: 16px;
    font-weight: 500;
    min-width: 120px;
  }
}
.col-price-wrap {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  display: flex;
  column-gap: 12px;
  &::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(125, 126, 135, 0.3);
    border-radius: 3px;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
}
.col-price {
  color: rgba(125, 126, 135, 1);
  font-size: 14px;
  width: 100%;
  display: inline-flex;
  justify-content: space-between;
  .func-item-name {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .price-unit-pre {
    font-size: 12px;
    margin-right: 4px;
  }
  .price-unit {
    margin-left: 2px;
    font-size: 12px;
    min-width: 120px;
  }
}
.col-operate {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  font-size: 14px;
  gap: 16px;
  min-width: 260px;
  .order-link {
    color: #1a6aff;
    cursor: pointer;
  }
  .order-disabeld {
    color: #7d7e87;
  }
  .expand-btn {
    display: flex;
    align-items: center;
    gap: 16px;
    color: #7d7e87;
    cursor: pointer;
  }
}
.provider-detail {
  border-top: 1px solid rgba(232, 234, 239, 1);
  padding: 16px 20px 20px;
  .detail-section + .detail-section {
    margin-top: 20px;
  }
  .section-title {
    margin: 0 0 8px 28px;
    color: rgba(31, 31, 33, 1);
    font-size: 16px;
    font-weight: 500;
  }
}
.context-wrap {
  display: flex;
  gap: 40px;
  padding: 0 67px;
  .context-item {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 0;
    border-bottom: 1px solid rgba(232, 234, 239, 1);
    .context-label {
      display: flex;
      align-items: center;
      gap: 4px;
      color: rgba(31, 31, 33, 1);
      font-size: 14px;
    }
    .context-value {
      color: rgba(31, 31, 33, 1);
      font-size: 14px;
      font-weight: 500;
    }
  }
}
.model-container {
  background-color: #fff;
  padding: 0 20px;
  .model-border {
    padding: 20px 0;
    border-top: 1px solid #e8eaef;
  }
}
.left-tab {
  /* 矩形 */
  width: 4px;
  height: 18px;
  background: rgba(26, 106, 255, 1);
  border-radius: 0 2px 2px 0;
  margin-right: 8px;
}

.item-wrap {
  display: flex;
  margin-bottom: 20px;
  align-items: center;
}
.item-name {
  color: rgba(31, 31, 33, 1);
  font-size: 16px;
  font-weight: 500;
}
.api-call {
  margin-top: 32px;
}
.model-name-wrap {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
.model-name-right {
  display: flex;
  align-items: center;
  gap: 12px;
  .haloe-btn {
    width: 116px;
    height: 36px;
    font-size: 14px;
    &:nth-child(odd) {
      background: linear-gradient(to right, #1a6aff, #853bff);
      color: #fff;
    }
    &:nth-child(even) {
      background-color: #eff1f7;
      color: #3e3f43;
    }
  }
}
.model-name-left {
  display: flex;
  align-items: center;
  .model-icon {
    width: auto;
    height: 28px;
    object-fit: contain;
    margin-right: 10px;
    max-width: 100px;
    flex-shrink: 0;
  }
  .update-time {
    color: rgba(125, 126, 135, 1);
    font-size: 12px;
  }
}
.model-name-content {
  color: rgba(31, 31, 33, 1);
  font-style: Bold;
  font-size: 18px;
  font-weight: 700;
  margin-right: 8px;
}
.model-detail {
  color: rgba(31, 31, 33, 0.8);
  font-size: 12px;
  font-weight: 400;
}
.model-api-call {
  max-height: 742px;
  width: 100%;
  border: 1px solid #ccc;
  border-radius: 4px;
  background-color: #fff;
  padding: 20px;
  box-sizing: border-box; // padding 计入宽度，避免撑破父容器
  overflow: auto;
}
.api-call-detail {
  margin-top: 32px;
}
.model-func-wrap {
  display: flex;
  gap: 40px;
  padding: 0 67px;
}
.limit-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0 40px;
  padding: 0 67px;
  .func-item {
    padding-bottom: 8px;
    padding-top: 16px;
    border-bottom: 1px solid rgba(232, 234, 239, 1);
    display: flex;
    justify-content: space-between;
    align-items: center;
    .func-item-name {
      color: rgba(31, 31, 33, 1);
      font-size: 14px;
      font-weight: 400;
      text-overflow: ellipsis;
      overflow: hidden;
      white-space: nowrap;
      align-items: center;
      gap: 4px;
    }
    .func-item-content {
      display: flex;
      gap: 6px;
    }
  }
}
.model-func-col {
  flex: 1;
  .func-item {
    padding-bottom: 8px;
    padding-top: 16px;
    border-bottom: 1px solid rgba(232, 234, 239, 1);
    display: flex;
    justify-content: space-between;
    align-items: center;
    .func-item-name {
      color: rgba(31, 31, 33, 1);
      font-size: 14px;
      font-weight: 400;
    }
    .func-item-content {
      display: flex;
      gap: 6px;
    }
  }
}
.category-wrap {
  border: 1px solid rgba(225, 229, 238, 1);
  border-radius: 16px;
  padding: 20px;
  margin-top: 20px;
}
.charts {
  display: grid;
  /* 两行，每行高度1fr均分；两列，每列宽度1fr均分 */
  grid-template-rows: 1fr 1fr;
  grid-template-columns: 1fr 1fr;
  /* 格子间距 */
  gap: 20px;
  width: 100%;
}
.model-params-wrap {
  padding-top: 4px;
}
.model-params-unit {
  margin-left: 10px;
}
.model-params-value {
  color: rgba(31, 31, 33, 0.8);
  font-size: 14px;
  font-weight: 600;
}
.chart {
  height: 300px;
}
.api-call-header {
  display: flex;
  justify-content: space-between;
}
.copy-icon {
  cursor: pointer;
}
.curl-tab {
  font-size: 16px;
  color: #653bff;
  font-weight: 600;
  border-bottom: 2px solid #653bff;
}
.model-type-icon {
  display: flex;
  gap: 10px;
  margin-top: 10px;
}

.api-call-operate {
  cursor: pointer;
  margin-right: 4px;
}
.provider-avg {
  display: flex;
  justify-content: space-between;
  .call-provider-name {
    color: #3e3f43;
    font-size: 14px;
  }
}
.provider-avg + .provider-avg {
  margin-top: 10px;
}
.call-avg-value {
  color: rgba(62, 63, 67, 1);
  font-size: 14px;
}
.chart-item {
  border: 1px solid #ddd;
  border-radius: 4px;
  padding: 15px;
  &:hover {
    border: 1px solid rgba(51, 125, 255, 1);
    border-radius: 8px;
    box-shadow: 0px 4px 16px 0px rgba(155, 168, 200, 0.5);
  }
}
:deep(.haloe-anchor-link) {
  padding: 8px 20px 8px 16px;
  line-height: 1;
  font-size: 14px;
}

:deep(.haloe-anchor-ink:before) {
  width: 0;
}

:deep(.haloe-anchor-ink-ball) {
  width: 0;
  height: 0;
  border-radius: 50%;
  border: none;
}
:deep(.haloe-anchor-link.haloe-anchor-link-active) {
  border-radius: 4px;
  background: rgba(246, 247, 251, 1);
}
@media (max-width: 700px) {
  .market-model-detail :deep(.haloe-breadcrumb),
  .model-name-content,
  .model-detail,
  .model-config-item,
  .col-price,
  .provider-name {
    overflow-wrap: anywhere;
  }

  .model-name-wrap,
  .model-name-left,
  .model-type-icon,
  .col-price,
  .col-operate {
    flex-wrap: wrap;
    gap: 8px;
  }

  .model-name-left {
    min-inline-size: 0;
  }

  .model-config {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 132px), 1fr));
    gap: 8px;
  }

  .model-config-item {
    width: auto;
    height: auto;
    min-height: 60px;
    padding: 8px 12px;
  }

  .provider-row {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding: 12px;
  }

  .provider-cell .provider-name,
  .col-operate {
    min-inline-size: 0;
  }

  .col-operate {
    justify-content: flex-start;
  }

  .col-price .func-item-name,
  .limit-grid .func-item .func-item-name {
    white-space: normal;
  }

  .provider-detail {
    padding: 12px;
  }

  .provider-detail .section-title {
    margin-inline-start: 0;
  }

  .limit-grid {
    grid-template-columns: minmax(0, 1fr);
    padding-inline: 0;
  }

  .limit-grid .func-item,
  .market-model-detail :deep(.apiCall-inline .model-provider) {
    flex-wrap: wrap;
    gap: 8px;
  }

  .market-model-detail :deep(.apiCall-inline .apiCall-table-body) {
    padding: 12px;
  }

  .market-model-detail :deep(.apiCall-inline .stream-toggle) {
    position: static;
    flex-wrap: wrap;
  }
}
</style>

<style lang="scss">
// 全局：model-company-series tooltip 浮层 transfer 到 body，长串内容需换行避免撑破背景
.haloe-tooltip-light .haloe-tooltip-inner {
  max-width: 200px;
  word-break: break-all;
  white-space: normal;
}
</style>

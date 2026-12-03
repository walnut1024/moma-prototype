<template>
  <e-modal
    v-model="modelSelectModal"
    class-name="model-select-modal"
    width="812"
    @on-cancel="onCancelModal"
    :mask-closable="false"
    :closable="false"
  >
    <div class="header-bg">
      <div class="header-left">
        <!-- <img
          src="@/assets/img/experience/model-select.svg"
          width="45"
        /> -->
        <div class="title">{{ $t('explore.newExperienceCenter.allModelSelectTitle') }}</div>
      </div>
    </div>
    <!-- 隐藏tab项 -->
    <div
      class="tab-wrapper"
      style="display: none"
    >
      <e-tabs
        v-model="currentType"
        @on-click="handleTabClick"
      >
        <template v-for="item in modelTypes">
          <!-- 暂时隐藏智能路由相关功能，后续放开注释 -->
          <e-tab-pane
            v-if="item.value !== 'smartRoute'"
            :key="item.value"
            :name="item.value"
            :label="item.name"
          >
            <div></div>
          </e-tab-pane>
        </template>
      </e-tabs>
    </div>
    <template v-if="currentType === 'smartRoute'">
      <div
        v-if="filteredSmartRouteList.length === 0"
        class="content-empty"
      >
        <img src="@/assets/img/experience/model-empty.svg" />
        {{ $t('explore.newExperienceCenter.allModelSelectNoRouteMatch') }}
      </div>
      <div
        v-else
        class="smart-route-container scroll-wrapper"
      >
        <e-tooltip
          v-for="item in filteredSmartRouteList"
          :key="item.id"
          style="width: 100%"
          :max-width="200"
          placement="top"
          :content="$t('explore.newExperienceCenter.allModelSelectInvalidModelTip')"
          :disabled="item.usable"
          transfer
        >
          <div
            :class="['smart-route-item', { active: item.id === currentSmartRouteId, disabled: !item.usable }]"
            :key="item.id"
            @click="onSelectSmartRoute(item)"
          >
            <e-radio
              label=""
              :model-value="item.id === currentSmartRouteId"
              :disabled="!item.usable"
            >
            </e-radio>
            <img
              v-if="item.usable"
              src="@/assets/img/experience/smart-route-select-icon.svg"
              width="32"
            />
            <div
              v-else
              style="width: 32px; height: 32px; padding: 6px"
            >
              <img
                src="@/assets/img/experience/smart-route.svg"
                width="20"
              />
            </div>
            <div>
              <div class="name">
                <CheckEllipsis
                  :content="item.name || $t('explore.newExperienceCenter.allModelSelectSmartRouteName')"
                  :max-width="200"
                  placement="top"
                  text-color="3e3f43"
                />
              </div>
              <div class="info">
                <div class="strategy">{{ strategyMap[item.strategy] }}</div>
                <div class="models">
                  | {{ $t('explore.newExperienceCenter.allModelSelectTotalModels', { count: item.alternativeModels?.length || 0 }) }}
                </div>
              </div>
            </div>
          </div>
        </e-tooltip>
      </div>
    </template>
    <template v-if="currentType !== 'smartRoute'">
      <div
        v-if="!currentFamily"
        class="content-empty"
      >
        <img src="@/assets/img/experience/model-empty.svg" />
        {{ $t('explore.newExperienceCenter.allModelSelectNoModelMatch') }}
      </div>
      <div
        v-else
        class="content"
      >
        <div class="content-header">
          <div class="header-family">
            <div class="title-header-family">{{ $t('explore.newExperienceCenter.allModelSelectModelFamily') }}</div>
          </div>
          <div class="header-model">
            <div class="title-header-model">{{ $t('explore.newExperienceCenter.allModelSelectModelName') }}</div>
            <div class="search-wrapper">
              <e-input-group>
                <e-input
                  v-model="query"
                  :placeholder="$t('explore.newExperienceCenter.allModelSelectSearchPlaceholder')"
                  :icon="query.length > 0 ? 'close' : 'search'"
                  style="width: 200px"
                  @on-enter="handleSubmit"
                  @on-click="handleClickInput"
                  @on-change="handleSubmit"
                >
                </e-input>
              </e-input-group>
            </div>
          </div>
        </div>
        <div class="content-body">
          <div :class="['model-familiy', 'scroll-wrapper']">
            <div :class="['model-list']">
              <div
                class="model-item"
                v-for="(value, key) in modelList"
                :key="key"
                :class="{ 'selected-family': currentFamily === key }"
                @click="onSelectFamily(key)"
              >
                <div class="model-name">
                  <div class="model-icon">
                    <img
                      :src="Object.values(value)[0]?.familiyIcon"
                      width="24"
                    />
                  </div>
                  <span>{{ key }}</span>
                </div>
              </div>
            </div>
          </div>
          <div :class="['model-filter', 'scroll-wrapper']">
            <div :class="['model-list']">
              <div
                v-for="(resourceList, modelName) in currentModels"
                :key="modelName"
                :class="`model-item  ${resourceList.selected ? 'selected' : ''} ${resourceList.disabled ? 'disabled' : ''}`"
                @click="onSelectModel(modelName, resourceList)"
              >
                <!-- <img
                v-if="!resourceList.items[0].subscribeRequired"
                src="@/assets/img/experience/free-model.svg"
                class="free-model"
              /> -->
                <div
                  class="radio-button"
                  :class="{ checked: resourceList.selected }"
                >
                  <div
                    class="check-mark"
                    v-if="resourceList.selected"
                  ></div>
                </div>
                <div
                  :class="`model-wrapper`"
                  v-if="resourceList.disabled"
                >
                  <e-tooltip
                    :disabled="!resourceList.disabled"
                    transfer
                    transfer-class-name="model-wrapper-tooltip"
                    theme="light"
                    placement="top"
                    max-width="700"
                  >
                    <div class="model-name">{{ resourceList.items[0].inferenceName }}</div>
                    <!-- <div class="model-desc">
                      <span v-if="resourceList.disabled">{{ resourceList.items[0].inferenceDesc || '--' }}</span>
                    </div> -->
                    <template #content>
                      <div
                        class="different-diabled"
                        style="display: flex"
                        v-if="resourceList.disabled_type == 2"
                      >
                        <img
                          style="margin-right: 10px"
                          src="@/assets/img/experience/go-subscribe.svg"
                        />
                        <div>
                          <p style="margin-top: 10px">
                            {{ $t('explore.newExperienceCenter.allModelSelectFreeQuotaUsedPrefix') }}
                            <span
                              style="color: rgb(26, 106, 255); cursor: pointer"
                              @click="goSubscribeLink(resourceList.items[0]?.poolId, resourceList.items[0]?.plan)"
                              >{{ $t('explore.newExperienceCenter.allModelSelectFreeQuotaUsedAction')
                              }}<e-icon
                                type="skip"
                                size="14"
                                color="rgb(26, 106, 255)" /></span
                            >{{ $t('explore.newExperienceCenter.allModelSelectFreeQuotaUsedSuffix') }}
                          </p>
                        </div>
                      </div>
                      <div
                        class="different-diabled"
                        style="display: flex"
                        v-if="resourceList.disabled_type == 1"
                      >
                        <img
                          style="margin-right: 10px; display: inline"
                          src="@/assets/img/experience/go-subscribe.svg"
                        />
                        <div>
                          <p style="margin-top: 10px">
                            {{ $t('explore.newExperienceCenter.allModelSelectFreeExpiredPrefix') }}
                            <span
                              style="color: rgb(26, 106, 255); cursor: pointer"
                              @click="goSubscribeLink(resourceList.items[0]?.poolId, resourceList.items[0]?.plan)"
                              >{{ $t('explore.newExperienceCenter.allModelSelectFreeExpiredAction')
                              }}<e-icon
                                type="skip"
                                size="14"
                                color="rgb(26, 106, 255)" /></span
                            >{{ $t('explore.newExperienceCenter.allModelSelectFreeExpiredSuffix') }}
                          </p>
                        </div>
                      </div>
                      <div
                        class="different-diabled"
                        style="display: flex"
                        v-if="resourceList.disabled_type == 3"
                      >
                        <img
                          style="display: flex; margin-right: 10px; margin-bottom: auto"
                          src="@/assets/img/experience/go-subscribe.svg"
                        />
                        <div v-if="resourceList.pool_list.some((item) => config.order?.subscribeRequiredPoolIds?.includes(item)) || isInnerUser">
                          <p style="margin-bottom: 10px; margin-top: 10px">
                            {{ $t('explore.newExperienceCenter.allModelSelectPaidModelPrefix') }}
                            <span style="color: rgb(242, 160, 5)">{{ $t('explore.newExperienceCenter.allModelSelectPaidModelLabel') }}</span>
                            ,<!-- 付费模型的免费体验额度选项：config.features?.freeQuotaTip 控制显示（默认关闭，配置 true 放开） --><span
                              v-if="freeQuotaTipEnabled"
                              >{{ $t('explore.newExperienceCenter.allModelSelectPaidModelUsePrefix') }}</span
                            >
                            <span
                              style="color: rgb(26, 106, 255); cursor: pointer"
                              @click="goSubscribeLink(resourceList.items[0]?.poolId, resourceList.items[0]?.plan)"
                              >{{ $t('explore.newExperienceCenter.allModelSelectPaidModelAction')
                              }}<e-icon
                                type="skip"
                                size="14"
                                color="rgb(26, 106, 255)" /></span
                            >{{ $t('explore.newExperienceCenter.allModelSelectPaidModelUseSuffix') }}
                          </p>
                        </div>
                        <div v-else>
                          <p>
                            {{ $t('explore.newExperienceCenter.allModelSelectPaidModelPrefix') }}
                            <span style="color: rgb(242, 160, 5)">{{ $t('explore.newExperienceCenter.allModelSelectPaidModelLabel') }}</span
                            ><!-- 付费模型的免费体验额度选项：config.features?.freeQuotaTip 控制显示（默认关闭，配置 true 放开） --><span
                              v-if="freeQuotaTipEnabled"
                              >{{ $t('explore.newExperienceCenter.allModelSelectPaidModelSuffixRest')
                              }}{{ quotaText(resourceList.items[0]?.domainType, resourceList.items[0]?.subTypes) }}</span
                            >
                          </p>
                          <!-- 付费模型的免费体验额度选项：config.features?.freeQuotaTip 控制显示（默认关闭，配置 true 放开） -->
                          <p v-if="freeQuotaTipEnabled">
                            {{ $t('explore.newExperienceCenter.allModelSelectPaidModelMarketing')
                            }}{{ unitText(resourceList.items[0]?.domainType, resourceList.items[0]?.subTypes)
                            }}{{ $t('explore.newExperienceCenter.allModelSelectOrPayDirectly') }}
                          </p>
                          <p>
                            <span
                              style="color: rgb(26, 106, 255); cursor: pointer; margin-right: 20px"
                              @click="goSubscribeLink(resourceList.items[0]?.poolId, resourceList.items[0]?.plan)"
                              >{{ $t('explore.newExperienceCenter.allModelSelectGoPurchase') }}</span
                            >
                          </p>
                        </div>
                      </div>
                      <div
                        class="different-diabled"
                        style="display: flex"
                        v-if="resourceList.disabled_type == 4"
                      >
                        <img
                          style="margin-right: 10px"
                          src="@/assets/img/experience/go-subscribe.svg"
                        />
                        <div>
                          <p style="margin-top: 10px">{{ $t('explore.newExperienceCenter.allModelSelectInnerLoopTip') }}</p>
                        </div>
                      </div>
                      <div
                        class="different-diabled"
                        style="display: flex"
                        v-if="resourceList.disabled_type == 5"
                      >
                        模型不可用
                      </div>
                    </template>
                  </e-tooltip>
                </div>
                <div
                  class="model-wrapper"
                  v-else
                >
                  <div class="model-wrapper">
                    <div class="model-name">{{ resourceList.items[0].inferenceName }}</div>
                    <div class="model-desc">
                      <div>
                        <CheckEllipsis
                          :content="resourceList.items[0].inferenceDesc"
                          :max-width="310"
                          :is-light="true"
                          placement="right"
                          text-color="3e3f43"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div>
                  <!-- <PoolPop
                    :btn-text="getBtnText(resourceList)"
                    v-if="!resourceList.disabled"
                    :disabled="resourceList.disabled"
                    :model-list="resourceList.items"
                    :support-pool="resourceList.pool_list"
                    @onChangePool="(poolObj) => onChangePool(poolObj)"
                  /> -->
                  <div
                    class="no-order-info"
                    v-if="resourceList.disabled"
                  >
                    {{ $t('explore.newExperienceCenter.allModelSelectNotOrdered') }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
    <div class="selected-name"></div>
    <template #footer>
      <div
        v-if="currentType === 'smartRoute' && smartRouteMenuEnabled"
        class="smart-route-link"
        @click="onGoSmartRoute"
      >
        {{ $t('explore.newExperienceCenter.allModelSelectGoToSmartRoute') }}
        <e-icon
          type="skip"
          size="14"
        ></e-icon>
      </div>
      <e-button
        type="default"
        @click="onCancelModal"
        >{{ $t('common.cancel') }}</e-button
      >
      <e-button
        type="primary"
        @click="onModalOk"
      >
        {{ $t('common.confirm') }}
      </e-button>
    </template>
  </e-modal>
</template>

<script setup>
import { originUrl, pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref, watch, defineProps, defineEmits, computed, onMounted } from 'vue'
import { useProxy } from '@/utils/vueApis'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import PoolPop from './poolPop.vue'
import store from '@/store'
import { useRoute } from 'vue-router'
import { debounce } from 'lodash-es'

const { t } = useI18n()
const route = useRoute()
import { isConfigEnabled } from '@/utils/common'

const config = useAppConfig()
// 付费模型提示中的免费体验额度选项显示开关：config.features?.freeQuotaTip（默认关闭，配置 true 放开显示）
const freeQuotaTipEnabled = isConfigEnabled(config, 'freeQuotaTip')
// 智能路由功能开关：与菜单 featureKey 同源（config.features?.smartRoute，默认开启），关闭时隐藏弹窗内路由相关入口
const smartRouteMenuEnabled = isConfigEnabled(config, 'smartRoute', true)
const { userInfo } = store.userStore
const proxy = useProxy()
const modelSelectModal = ref(false)
const isInnerUser = computed(() => {
  return userInfo?.isInnerUser === true
})
const props = defineProps({
  modelList: Object,
  isInit: Boolean,
  isSigned: Boolean,
  defaultPoolId: String,
  domainType: String,
  subType: String,
  isSmartRoute: Boolean,
  hasSmartRoute: Boolean,
  isExpEnd: Boolean,
  tokenNum: Number,
  sessionObj: Array
})
const hasSmartRouteTab = ref(false)
const modelTypes = computed(() => {
  const types = [
    {
      name: t('explore.newExperienceCenter.allModelSelectModelTypesText'),
      value: 'TEXT'
    }
  ]
  if (hasSmartRouteTab.value) {
    types.push({
      name: t('explore.newExperienceCenter.allModelSelectSmartRouteName'),
      value: 'smartRoute'
    })
  }
  return types
})
const validTypes = ['TEXT', 'smartRoute']
const currentType = ref(props.isSmartRoute ? 'smartRoute' : validTypes.includes(props.domainType) ? props.domainType : 'TEXT')
const query = ref('')
const selectedModel = ref('')
const selectedModelObj = ref()
const selectedModelFamily = ref('')
const emit = defineEmits(['cancelModal', 'selectModel', 'selectSmartRoute', 'updateFilter', 'updateExpstatus', 'changePool', 'updatedSelectModel'])
const isSelect = ref(false)
const currentModels = ref({})
const currentFamily = ref('')
const onSelectFamily = (item) => {
  currentFamily.value = item
  currentModels.value = props.modelList[currentFamily.value]
}
const quotaText = (domainType, subTypes) => {
  let text = t('explore.newExperienceCenter.allModelSelectFreeQuotaTokens25M')
  if (domainType === 'SPEECH' && subTypes[0].startsWith('AUDIO_COMPREHENSION')) {
    text = t('explore.newExperienceCenter.allModelSelectFreeQuotaHours20')
  } else if (domainType === 'SPEECH' && subTypes[0] === 'AUDIO_GENERATION_TEXT') {
    text = t('explore.newExperienceCenter.allModelSelectFreeQuotaChars20K')
  }
  return text
}
const unitText = (domainType, subTypes) => {
  let text = t('explore.newExperienceCenter.allModelSelectUnitTokens')
  if (domainType === 'SPEECH' && subTypes[0].startsWith('AUDIO_COMPREHENSION')) {
    text = t('explore.newExperienceCenter.allModelSelectUnitHours')
  } else if (domainType === 'SPEECH' && subTypes[0] === 'AUDIO_GENERATION_TEXT') {
    text = t('explore.newExperienceCenter.allModelSelectUnitChars')
  }
  return text
}

const getBtnText = (resourceList) => {
  // 用computed包裹，追踪resourceList.items的变化
  return computed(() => {
    const items = resourceList.items
    if (!items || items.length === 0) return ''

    // 查找当前选中的item（响应式追踪selected变化）
    const selectedItem = items.find((item) => item.selected === true)
    // 若有选中项则用其poolName，否则用第一个item的poolName

    return selectedItem ? selectedItem.poolName : items[0].poolName
  })
}
const onCancelModal = () => {
  window.parent.postMessage({ isShowMask: false })
  emit('cancelModal')
}
const submitModel = () => {
  if (selectedModelObj.value && selectedModelObj.value.domainType === 'smartRoute') {
    emit('selectSmartRoute', selectedModelObj.value)
    return
  } else if (
    selectedModelObj.value &&
    (selectedModelObj.value.domainType !== props.domainType || !selectedModelObj.value.subTypes.includes(props.subType))
  ) {
    onGoExp(selectedModelObj.value)
    return
  } else {
    window.parent.postMessage({ isShowMask: false })
    emit('selectModel', selectedModel.value)
  }
}
const onModalOk = () => {
  if (isSelect.value) {
    submitModel()
  } else {
    proxy.$Message.info(t('explore.newExperienceCenter.selectAtLeastOne'))
    return
  }
}

const onGoExp = (item) => {
  const inferenceId = item.inferenceId
  const inferenceName = item.modelName
  const defaultProjectId = route.query.projectId
  const poolId = route.query.poolId
  let url = `${originUrl(config.textExperience)}console/experienceCenter?inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}`
  if (item.domainType == 'SPEECH') {
    if (item.subTypes.length > 0 && item.subTypes.includes('AUDIO_GENERATION_TEXT')) {
      url = `${originUrl(config.textExperience)}console/speechModel?type=agt&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else if (item.subTypes.length > 0 && item.subTypes.includes('AUDIO_COMPREHENSION_REALTIME')) {
      url = `${originUrl(config.textExperience)}console/speechModel?type=realtime&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else if (item.subTypes.length > 0 && item.subTypes.includes('AUDIO_COMPREHENSION_UPLOAD')) {
      url = `${originUrl(config.textExperience)}console/speechModel?type=upload&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else {
      url = `${originUrl(config.textExperience)}console/speechModel?inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    }
  } else if (item.domainType == 'VISION') {
    if (item.subTypes.length > 0 && item.subTypes.includes('IMAGE_COMPREHENSION')) {
      url = `${originUrl(config.textExperience)}console/visualModel?type=iu&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else if (item.subTypes.length > 0 && item.subTypes.includes('VIDEO_GENERATION_IMAGE')) {
      url = `${originUrl(config.textExperience)}console/visualModel?type=i2v&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else if (item.subTypes.length > 0 && item.subTypes.includes('VIDEO_GENERATION_TEXT')) {
      url = `${originUrl(config.textExperience)}console/visualModel?type=t2v&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else if (item.subTypes.length > 0 && item.subTypes.includes('IMAGE_GENERATION_TEXT')) {
      url = `${originUrl(config.textExperience)}console/visualModel?type=t2i&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    } else {
      url = `${originUrl(config.textExperience)}console/visualModel?type=iu&inferenceId=${inferenceId}&inferenceName=${inferenceName}&projectId=${defaultProjectId}&poolId=${poolId}&from=maas`
    }
  }
  window.open(url, '_blank')
}
const onSelectModel = (modelName, items) => {
  // 模型组禁用不触发
  if (items.disabled) return
  emit('updatedSelectModel', modelName, items)
  isSelect.value = true
  selectedModel.value = modelName
  selectedModelFamily.value = items.familyKey
  selectedModelObj.value = items?.items.find((model) => model.selected)
}

const handleClickInput = () => {
  if (query.value.length > 0) {
    query.value = ''
  }
  handleSubmit()
}

const handleSubmit = debounce(() => {
  if (currentType.value === 'smartRoute') {
    // 路由列表通过 computed 在前端筛选，无需调用接口
    return
  } else {
    emit('updateFilter', query.value, selectedModel.value, currentType.value)
  }
}, 400)

const handleTabClick = () => {
  // 路由逻辑单独处理
  if (currentType.value === 'smartRoute') {
    getSmartRouteList()
  } else {
    selectedModel.value = ''
    emit('updateFilter', query.value, selectedModel.value, currentType.value)
  }
}

const goSubscribeLink = (poolId, chaGroupId) => {
  // 模型数据未带 poolId 时回退 sessionStorage 中保存的当前资源池；不重开 tab
  const targetPoolId = poolId || sessionStorage.getItem('pool_id') || ''
  const poolIdQuery = targetPoolId ? `&poolId=${targetPoolId}` : ''
  const chaGroupIdQuery = chaGroupId ? `&chaGroupId=${chaGroupId}` : ''
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService${chaGroupIdQuery}${poolIdQuery}`, '_self')
}

const onChangePool = (poolObj) => {
  emit('changePool', poolObj)
}
const onExprience = () => {
  emit('updateExpstatus')
}
const strategyMap = computed(() => ({
  EFFECTIVE: t('explore.newExperienceCenter.allModelSelectStrategyEffective'),
  COST_EFFICIENT: t('explore.newExperienceCenter.allModelSelectStrategyCostEfficient'),
  BALANCED: t('explore.newExperienceCenter.allModelSelectStrategyBalanced')
}))
const currentSmartRouteId = ref('')
const smartRouteList = ref([])
// 通过 computed 根据 query 在前端筛选智能路由，避免每次搜索都调用接口
const filteredSmartRouteList = computed(() => {
  const keyword = query.value?.trim().toLowerCase()
  if (!keyword) return smartRouteList.value
  return smartRouteList.value.filter((item) => item.name?.toLowerCase().includes(keyword))
})
// 智能路由列表接口（/smart-route/List）已下线，待切换新接口后恢复调用
const getSmartRouteList = () => {
  // getSmartRouteExperienceList().then((res) => {
  //   const list = Array.isArray(res) ? res : res?.result || res?.data || []
  //   smartRouteList.value =
  //     list.map((item) => ({
  //       ...item,
  //       usable: item.usable ? item.usable : props.isInit && !props.isExpEnd && props.tokenNum > 0
  //     })) || []
  //   if (currentSmartRouteId.value) {
  //     const selectedObj = smartRouteList.value.find((item) => item.id === currentSmartRouteId.value)
  //     if (selectedObj) {
  //       onSelectSmartRoute(selectedObj)
  //     }
  //   }
  // })
}
const onSelectSmartRoute = (item) => {
  if (!item.usable) {
    return
  }
  isSelect.value = true
  currentSmartRouteId.value = item.id
  selectedModelObj.value = {
    ...item,
    domainType: 'smartRoute',
    subTypes: ['TEXT']
  }
}

const onGoSmartRoute = () => {
  window.open(`${pageUrl('/console/smartRoute/smartRouteList')}?poolId=${route.query.poolId}&from=maas`, '_blank')
}

onMounted(() => {
  if (props.hasSmartRoute) {
    hasSmartRouteTab.value = true
    getSmartRouteList()
  }
})
watch(
  selectedModel,
  (newModel) => {
    if (newModel) {
      isSelect.value = true
    } else isSelect.value = false
  },
  { immediate: true, deep: true }
)
watch(modelSelectModal, (newVal) => {
  if (newVal) {
    const domainType = props.isSmartRoute ? 'smartRoute' : props.domainType
    if (domainType !== currentType.value) {
      currentType.value = domainType
      handleTabClick()
    }
    // 打开弹窗时选中当前路由
    if (props.isSmartRoute) {
      const id = props.sessionObj?.[0]?.inferenceId || ''
      if (id) {
        // 智能路由：从智能路由列表中查找并选中
        const selectedObj = smartRouteList.value.find((item) => item.id === id)
        if (selectedObj) {
          onSelectSmartRoute(selectedObj)
        }
      }
    }
  } else {
    // 关闭弹窗时清除搜索内容
    if (query.value) {
      query.value = ''
      handleSubmit()
    }
  }
})

defineExpose({ modelSelectModal, currentFamily, currentModels, currentType, selectedModel, selectedModelFamily, isSelect })
</script>
<style lang="scss">
.model-select-modal {
  .haloe-modal-header {
    padding-left: 20px;
    border: none;
    background: none;
  }
  .haloe-modal-footer {
    border: none;
    padding: 0 32px 20px 0;
    .haloe-btn {
      height: 36px;
      padding: 0 20px;
      font-size: 14px;
    }
    button + button {
      margin-left: 12px;
    }
  }
  .haloe-modal-body {
    padding: 52px 16px 0 16px;
  }
}
</style>

<style scoped lang="scss">
.header-bg {
  z-index: 0;
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 200px;
  padding: 20px 32px;
  border-radius: 8px;
  background: url('@/assets/img/experience/select-model-header.svg');
  background-repeat: no-repeat;
  display: flex;
  align-items: center;
  justify-content: space-between;
  .header-left {
    display: flex;
    align-items: center;
    gap: 15px;
    margin-top: -135px;
  }
  .title {
    margin-right: 15px;
    font-size: 16px;
    font-weight: 500;
    color: rgb(15, 15, 16);
  }
}
.title-resource {
  position: relative;
  align-items: center;
  margin: 0 16px;
  border-radius: 8px;
  font-size: 12px;
  color: rgb(97, 111, 140);
  padding: 8px 15px;
  margin-bottom: 10px;
  min-width: 130px;
}
.scroll-wrapper {
  &::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }

  /* 设置滚动条轨道的样式 */
  &::-webkit-scrollbar-track {
    background: #fff;
    border-radius: 5px;
  }

  /* 设置滚动条的样式 */
  &::-webkit-scrollbar-thumb {
    background: rgb(176, 187, 211);
    border-radius: 2px;
  }

  /* 滚动条鼠标悬停时样式 */
  &::-webkit-scrollbar-thumb:hover {
    background: #999;
  }
}
.system-info {
  position: relative;
  display: flex;
  align-items: center;
  margin: 0 auto;
  gap: 10px;
  width: 98%;
  border-radius: 8px;
  background-color: rgb(231, 239, 255);
  border: 1px solid rgb(255, 255, 255);
  font-size: 14px;
  color: rgb(31, 31, 33);
  padding: 5px 15px;
  margin-bottom: 10px;
}
.content-empty {
  margin: 0 16px;
  height: 350px;
  display: flex;
  flex-direction: column;
  align-items: center;
  border-radius: 8px;
  border: 1px solid rgb(233, 235, 239);
  font-size: 12px;
  color: #7d7e87;
  img {
    margin-top: 32px;
    width: 284px;
  }
}
.smart-route-link {
  position: fixed;
  color: #1a6aff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}
.content {
  position: relative;
  display: flex;
  flex-direction: column;
  margin: 0 16px;
  max-height: 350px;
  min-height: 300px;
  border-radius: 8px;
  border-bottom: 1px solid rgb(233, 235, 239);
  .content-header {
    display: flex;
    align-items: flex-end;
    margin-bottom: 8px;
    line-height: 18px;
    .header-family {
      flex: 1;
      padding: 0px 20px 0 0;
    }
    .header-model {
      flex: 3.2;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      padding: 0px 0px 0px 20px;
    }
  }
  .content-body {
    display: flex;
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
  .model-familiy {
    padding: 8px 16px 12px 0;
    flex: 1;
    min-width: 0;
    border-right: 1px solid rgb(233, 235, 239);
    overflow: auto;
    .model-list {
      display: flex;
      flex-direction: column;
      gap: 9px;
      .model-item {
        cursor: pointer;
        display: flex;
        align-items: center;
        padding: 0 14px;
        border-radius: 8px;
        background-color: #fff;
        height: 42px;
        &:hover {
          background: rgba(220, 232, 255, 0.4);
        }
        .model-name {
          display: flex;
          align-items: center;
          gap: 15px;
          font-weight: 500;
          font-size: 14px;
          .model-icon {
            display: flex;
            align-items: center;
          }
        }
        &.selected-family {
          .model-name {
            color: #1a6aff;
          }
          background:
            linear-gradient(rgb(241, 246, 255), rgb(241, 246, 255)) padding-box,
            linear-gradient(to right, rgb(26, 106, 255), rgb(136, 25, 255)) border-box;
          border: 1px solid transparent;
        }
      }
    }
  }
  .model-filter {
    padding: 8px 0px 12px 20px;
    flex: 3.2;
    min-width: 0;
    overflow: auto;
    .model-list {
      display: flex;
      flex-direction: column;
      gap: 9px;
      .model-item {
        position: relative;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 10px;
        border-radius: 8px;
        background-color: #fff;
        height: 42px;
        &:hover {
          background: rgba(220, 232, 255, 0.4);
        }
        .model-wrapper {
          position: relative;
          width: 100%;
          display: flex;
          flex-direction: column;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          .different-diabled {
            display: flex;
          }
          .model-name {
            gap: 15px;
            font-weight: 500;
            font-size: 14px;
          }
          .model-desc {
            font-weight: 400;
            font-size: 12px;
            width: 510px;
            color: rgb(127, 127, 158);
          }
          :deep(.haloe-tooltip-inner) {
            display: flex;
            border: none !important;
            box-shadow: none !important;
            justify-content: center;
            align-items: center;
            color: rgb(31, 31, 33);
            font-size: 14px;
            line-height: 24px;
            max-width: 856px;
            margin-left: 10px;
            background-color: none !important;
          }
          :deep(.haloe-tooltip-arrow) {
            left: 30px !important;
          }
        }
        .model-pool {
          display: flex;
          align-items: center;
          padding-left: 8px;
          min-width: 112px;
          height: 24px;
          background-color: rgb(246, 249, 255);
          border-radius: 16px;
          color: rgb(26, 106, 255);
          font-size: 12px;
          :deep(.haloe-dropdown-rel) {
            width: 95px;
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
        }
        .free-model {
          z-index: 3500;
          position: absolute;
          width: 40px;
          top: 5px;
          right: -8px;
        }
        &.selected {
          .model-name {
            color: #1a6aff;
          }
          background:
            linear-gradient(rgb(241, 246, 255), rgb(241, 246, 255)) padding-box,
            linear-gradient(to right, rgb(26, 106, 255), rgb(136, 25, 255)) border-box;
          border: 1px solid transparent;
        }
        &.disabled {
          cursor: not-allowed;
          background-color: rgb(245, 245, 246);
          color: rgb(157, 158, 169);
          &:hover {
            background: none;
            background-color: rgb(245, 245, 246);
            color: rgb(157, 158, 169);
          }
        }
        .radio-button {
          min-width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 1px solid #ccc;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .radio-button.checked {
          border-color: #1a6aff;
          background-color: #1a6aff;
        }

        .check-mark {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background-color: white;
        }
        .no-order-info {
          min-width: 115px;
          height: 24px;
          border-radius: 20px;
          background-color: rgba(255, 255, 255);
          color: rgba(157, 158, 169);
          display: flex;
          align-items: center;
          justify-content: center;
        }
      }
    }
  }
  .title-header-family {
    font-size: 14px;
    font-weight: 500;
    color: #1f1f21;
  }
  .title-header-model {
    font-size: 14px;
    font-weight: 500;
    color: #1f1f21;
  }
}
.selected-name {
  color: rgb(31, 31, 33);
  position: relative;
  display: flex;
  align-items: center;
  margin: 0 auto;
  gap: 10px;
  width: 96%;
  margin-top: 20px;
  font-size: 14px;
  font-weight: 500;
}
.tab-wrapper {
  :deep(.haloe-tabs-bar) {
    margin-left: 36px;
    border-bottom: none;
    margin-bottom: 1px;
  }
}
:deep(.haloe-tabs-ink-bar-animated) {
  min-width: 88px;
}
.smart-route-container {
  position: relative;
  margin: 0 16px;
  max-height: 350px;
  overflow: auto;
  border-radius: 8px;
  border: 1px solid rgb(233, 235, 239);
  padding: 20px 32px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin-top: 12px;
  .smart-route-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 10px;
    border: 1px solid #cdd3e3;
    border-radius: 8px;
    background-color: #fff;
    height: 58px;
    .name {
      font-size: 14px;
      font-weight: 500;
      color: #1f1f21;
      width: 140px;
    }
    .info {
      display: flex;
      font-size: 12px;
      color: #7f7f9e;
      .strategy {
        width: 80px;
      }
    }
  }
  .smart-route-item.active {
    border: 1px solid #1a6aff;
    background-color: #e8f0ff;
    .name {
      color: #1a6aff;
    }
  }
  .smart-route-item.disabled {
    .name {
      color: rgb(157, 158, 169);
    }
    cursor: not-allowed;
    background-color: rgb(245, 245, 246);
    color: rgb(157, 158, 169);
    &:hover {
      background: none;
      background-color: rgb(245, 245, 246);
      color: rgb(157, 158, 169);
      border: 1px solid rgb(205, 211, 227);
    }
  }
}
</style>

<template>
  <div
    ref="modelSquareRef"
    class="model-square"
    @scroll="onScroll"
  >
    <div class="model-top">
      <div class="page-content">
        <div class="top-title">
          {{ $t('explore.modelSquare.title') }}
          <span class="gradient-title">{{ $t('explore.modelSquare.exploreModels') }}</span>
          <div
            class="show-guide-wrap"
            @click="handleHideOrDisplay"
          >
            <img
              class="guide-icon"
              :src="hideStatus ? eyeIcon : lookIcon"
              alt=""
            />
            <span>{{ showHideModelTips }}</span>
          </div>
        </div>
        <div
          v-show="!hideStatus"
          class="selected-model-section"
        >
          <selectModelCard :model-list="selectedModelList" />
        </div>
      </div>
    </div>
    <div class="model-wrapper">
      <div class="page-content page-content--wrapper">
        <div class="model-filter">
          <div class="model-title-wrap">
            <span class="model-filter-title">模型筛选</span>
            <img
              class="clear-filter"
              :src="clearIcon"
              alt=""
              srcset=""
              @click="clearModelFilter"
            />
          </div>
          <BaseCollapse
            :default-expand-all="true"
            multiple
            :width="210"
          >
            <BaseCollapseItem
              v-for="group in leftFilterList"
              :key="group.label"
              :name="group.label"
              :title="group.title"
            >
              <template #icon>
                <img
                  v-if="group.icon"
                  :src="group.icon"
                  alt=""
                  class="filter-group-icon"
                />
                <e-icon
                  v-else
                  type="a-setup"
                />
              </template>
              <div class="filter-tag-list">
                <e-tooltip
                  v-for="tag in group.tags"
                  :key="tag.name"
                  :content="tag.name"
                  :disabled="!tag._overflow"
                  :max-width="200"
                  theme="light"
                  placement="top"
                  transfer
                >
                  <div
                    :class="['filter-tag', { 'is-selected': tag.selected }]"
                    @click="onClickTag(tag)"
                    @mouseenter="onTagMouseEnter($event, tag)"
                  >
                    <span class="filter-tag-text">{{ tag.name }}</span>
                  </div>
                </e-tooltip>
              </div>
            </BaseCollapseItem>
          </BaseCollapse>
        </div>
        <div
          ref="modelListRef"
          class="model-list"
        >
          <div class="card-operate">
            <div class="model-num">
              <span>模型&nbsp;{{ pageInfo.totalSize }}个</span>
              <img
                class="refresh-model"
                :src="refreshIcon"
                @click="onRefresh"
                alt=""
                srcset=""
              />
            </div>
            <div>
              <e-dropdown
                trigger="hover"
                placement="bottom-start"
                @on-click="onClickDropdownItem($event)"
                transfer
                style="margin-right: 10px"
              >
                <a
                  href="javascript:void(0)"
                  class="selected-filter"
                >
                  {{ selectedFilterText }}
                  <e-icon type="chevron-down" />
                </a>
                <template #list>
                  <e-dropdown-menu>
                    <e-dropdown-item name="update">最近更新</e-dropdown-item>
                    <e-dropdown-item name="release">最近发布</e-dropdown-item>
                    <e-dropdown-item name="welcome">最受欢迎</e-dropdown-item>
                  </e-dropdown-menu>
                </template>
              </e-dropdown>
              <e-input
                icon="search"
                style="width: 240px; margin-left: 10px; height: 38px"
                size="large"
                v-model="keyword"
                :placeholder="$t('explore.modelSquare.searchModelPlaceholder')"
                @on-enter="onRefresh"
                @on-click="onRefresh"
              >
              </e-input>
            </div>
          </div>
          <div
            :class="['right-content', 'scroll-wrapper']"
            v-if="modelList.length"
          >
            <div
              v-for="(item, index) in modelList"
              class="model-item"
              :key="index"
            >
              <ModelCard
                :model-item="item"
                :enable-api-call="enableApiCall"
                :token-num="tokenNum"
                :has-init="hasInit"
                :has-voice-init="hasVoiceInit"
                :remain-voice-chart="remainVoiceChart"
                :remain-voice-duration="remainVoiceDuration"
                :has-voice-end="hasVoiceEnd"
                :is-exp-end="isExpEnd"
                @openMarketModal="openMarketModal"
                @openForbiddenModal="openForbiddenModal"
                @apiCall="onApiCall(item)"
                @jumpToPage="jumpToPage"
              />
            </div>
          </div>
          <div
            class="model-no-data"
            v-else
          >
            <img
              src="@/assets/img/noDataModel.png"
              alt="noDataModel"
            />
            <p>{{ $t('explore.common.noData') }}</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { onMounted, onBeforeUnmount, reactive, ref, computed, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { getDomainTypeLabel } from '@moma/shared'

const { t } = useI18n()
import ModelCard from './components/modelCard.vue'
import selectModelCard from './components/selectModelCard.vue'
import { queryModelFamilies, queryModelParams, queryModelCardList, queryModelProvider, queryModelFormat } from './mockData'
import { queryIsEnableApiCall, queryTokenRemain, queryExperienceStatus, queryAudioExperienceStatus, queryHotModel } from './mockData/experience'
import { getContextSizeLabel, getModelParams, getContextSizeKLabel } from '@/utils'
import { isLoggedIn, getModelSquareUrl, getLoginUrl } from './utils'
import { useModelToken } from '@/utils/useModelToken'
import BaseCollapse from '@/views/console/components/BaseCollapse.vue'
import BaseCollapseItem from '@/views/console/components/BaseCollapseItem.vue'
import { async } from '@kangc/v-md-editor'
import { useRoute } from 'vue-router'
import clearIcon from '@/assets/img/experience/clear-icon.svg'
import refreshIcon from '@/assets/img/experience/refresh.svg'
import lookIcon from '@/assets/img/modelSquare/look.svg'
import eyeIcon from '@/assets/img/modelSquare/eye.svg'
import modelSeriesIcon from '@/assets/img/experience/modelSeries.svg'
import modelInputIcon from '@/assets/img/experience/modelInput.svg'
import modelOutputIcon from '@/assets/img/experience/modelOutput.svg'
import modelProviderIcon from '@/assets/img/experience/modelProvider.svg'
import modelFuncIcon from '@/assets/img/experience/modelFunc.svg'
import firstBgIcon from '@/assets/img/experience/firstBg.png'
import firstBg2xIcon from '@/assets/img/experience/firstBg2x.png'
import firstBg3xIcon from '@/assets/img/experience/firstBg3x.png'
import secondBgIcon from '@/assets/img/experience/secondBg.png'
import secondBg2xIcon from '@/assets/img/experience/secondBg2x.png'
import secondBg3xIcon from '@/assets/img/experience/secondBg3x.png'
import thirdBgIcon from '@/assets/img/experience/thirdBg.png'
import thirdBg2xIcon from '@/assets/img/experience/thirdBg2x.png'
import thirdBg3xIcon from '@/assets/img/experience/thirdBg3x.png'
import forthBgIcon from '@/assets/img/experience/forthBg.png'
import { getCmecToken } from '@/utils/cookie'
import useConfigStore from '@/store/modules/config'

const route = useRoute()

// 左侧筛选项：icon 传自定义图片资源（SVG import 等），为空时回退到 e-icon a-setup
const leftFilterList = ref([
  {
    title: '模型输入',
    label: 'input',
    icon: modelInputIcon,
    tags: []
  },
  {
    title: '模型输出',
    label: 'output',
    icon: modelOutputIcon,
    tags: []
  },
  {
    title: t('explore.modelSquare.modelSeries'),
    label: 'model-series',
    icon: modelSeriesIcon,
    tags: []
  },
  {
    title: '模型服务商',
    label: 'provider',
    icon: modelProviderIcon,
    tags: []
  },
  {
    title: '模型功能',
    label: 'model-func',
    icon: modelFuncIcon,
    tags: [
      { name: t('explore.modelSquare.onlineExperience'), selected: false, type: 'operate' },
      { name: t('explore.modelSquare.apiCall'), selected: false, type: 'operate' }
      // { name: t('explore.modelSquare.oneClickDeploy'), selected: false, type: 'operate' },
      // { name: t('explore.modelSquare.oneClickTuning'), selected: false, type: 'operate' },
      // { name: 'Function Call', selected: false, type: 'operate' },
      // { name: '结构化输出', selected: false, type: 'operate' },
      // { name: t('explore.modelSquare.webSearch'), selected: false, type: 'operate' }
    ]
  }
])
// 生成类型映射（模型能力维度，与领域类型 domainType 不同源）；领域类型回显走 @moma/shared modelDomain 注册表
const modelTypeGenerateMap = {
  TEXT: '文本生成',
  IMAGE: '图片生成',
  AUDIO: '音频生成',
  VIDEO: '视频生成',
  MULTIMODEL: '多模态生成'
}

// 精选模型背景图：按返回顺序依次使用，超出预设数量则回退到最后一张
const modelBgList = [
  { imgIcon: firstBgIcon, img2x: firstBg2xIcon, img3x: firstBg3xIcon },
  { imgIcon: secondBgIcon, img2x: secondBg2xIcon, img3x: secondBg3xIcon },
  { imgIcon: thirdBgIcon, img2x: thirdBg2xIcon, img3x: thirdBg3xIcon },
  { imgIcon: forthBgIcon, img2x: forthBgIcon, img3x: forthBgIcon } // forthBg 暂无 2x/3x 变体，回退 1x
]
// 精选模型卡片：初始为空，接口返回后按实际数量动态填充
const selectedModelList = ref([])

// ===== 精选模型卡片 =====
// 卡片列表由 selectModelCard 组件渲染（封面图 + 拖拽/步进滚动），此处仅维护数据

const modelSquareRef = ref(null)
const modelListRef = ref(null)
const filterContainer = ref(null)
const selectedFilterList = ref([])
const modelList = ref([])
const modelParamsLabel = reactive({ Label1: [], Label2: [], Label3: [], Label4: [] })
const pageInfo = reactive({
  offset: 1,
  limit: 24,
  totalPage: 0,
  totalSize: 0
})
const hasInit = ref(false)
const hasVoiceInit = ref(false)
const hasVoiceEnd = ref(true)
const remainVoiceDuration = ref(0)
const remainVoiceChart = ref(0)
const isExpEnd = ref(false)
const modelParams = ref(t('explore.modelSquare.all'))
const paramsDropdownList = [t('explore.modelSquare.all'), '<14B', '14B-32B', '33B-72B', '>72B']
const subscribeType = ref(t('explore.modelSquare.all'))
const subscribeDropdownList = [t('explore.modelSquare.all'), t('explore.modelSquare.paid'), t('explore.modelSquare.free')]
const contentSize = ref(t('explore.modelSquare.all'))
const contentSizeDropdownList = [
  t('explore.modelSquare.all'),
  t('explore.modelSquare.below16K'),
  t('explore.modelSquare.between16K64K'),
  t('explore.modelSquare.above64K')
]
const sortType = ref('hot')
const keyword = ref('')
const pageLoading = ref(false)
const modelDateSortOrder = ref('')
const heatSortOrder = ref('')
const enableApiCall = ref(false)
const tokenNum = ref(0)
const showApiHelp = ref(false)
const searchKey = ref('')
const hideStatus = ref(false)
const selectedFilterText = ref('最近更新')

const mediaTypeMap = {
  AUDIO: '音频',
  TEXT: '文本',
  IMAGE: '图片',
  VIDEO: '视频'
}

const onRefresh = () => {
  pageInfo.offset = 1
  pageInfo.limit = 24
  modelList.value = []
  queryList('query')
}

const paramsDropdownListRef = computed(() => {
  const result = [t('explore.modelSquare.all')]
  if (modelParamsLabel.Label1.length > 0) {
    result.push('<14B')
  }
  if (modelParamsLabel.Label2.length > 0) {
    result.push('14B-32B')
  }
  if (modelParamsLabel.Label3.length > 0) {
    result.push('33B-72B')
  }
  if (modelParamsLabel.Label4.length > 0) {
    result.push('>72B')
  }
  return result
})
const showHideModelTips = ref('隐藏精选模型')

const isVoice = ref(false)
const keywordSearched = ref('')
// 判断列表是否有过滤条件，用于展示推荐模型卡片
const isFilter = computed(() => {
  const isSearch = keywordSearched.value
  const isTagFilter = selectedFilterList.value.length > 0
  const isParamsFilter =
    modelParams.value !== t('explore.modelSquare.all') ||
    subscribeType.value !== t('explore.modelSquare.all') ||
    contentSize.value !== t('explore.modelSquare.all')
  return isSearch || isTagFilter || isParamsFilter
})
const sessionObj = ref({})
const apiCallModalRef = ref(null)
const providerList = ref([])
const onApiCall = (modelItem) => {}
const { onModelToken } = useModelToken()
const updateExpstatus = async () => {
  apiCallModalRef.value.apiCallVisible = false
  marketingModalRef.value.isModalVisible = true
}
const onPageChange = (page) => {
  pageInfo.offset = page
  queryList()
}

const onClickTag = (tag) => {
  if (pageLoading.value) return
  leftFilterList.value.map((item) => {
    item.tags.map((t) => {
      // 同时匹配 name 和 type，避免"模型输入"与"模型输出"中同名标签被联动选中
      if (t.name === tag.name && t.type === tag.type) {
        // 如果点击的是当前标签，切换选中状态
        t.selected = !t.selected
      }
      return t
    })
    return item
  })
  // 更新 selectedFilterList
  if (tag.selected) {
    // 如果当前标签被选中，添加到 selectedFilterList
    selectedFilterList.value.push({ ...tag })
  } else {
    // 如果当前标签被取消选中，从 selectedFilterList 中移除（需同时匹配 name 和 type）
    selectedFilterList.value = selectedFilterList.value.filter((s) => !(s.name === tag.name && s.type === tag.type))
  }
  onRefresh()
}
// hover 时检测文本是否溢出，溢出才显示 tooltip
const onTagMouseEnter = (e, tag) => {
  // 文本省略发生在内层 .filter-tag-text 上，需检测它是否溢出
  const inner = e.currentTarget.querySelector('.filter-tag-text') || e.currentTarget
  tag._overflow = inner.scrollWidth > inner.clientWidth
}

// 清除左侧筛选：若已有标签被选中，则清空全部选中状态并刷新
const clearModelFilter = () => {
  if (!selectedFilterList.value.length) return
  leftFilterList.value.forEach((item) => {
    item.tags.forEach((t) => {
      t.selected = false
    })
  })
  selectedFilterList.value = []
  onRefresh()
}

const handleModelEnter = () => {}

// 最近更新
const onUpdateFilter = () => {
  sortType.value = 'updateTime'
  onRefresh()
}

// 最近发布
const onReleaseFilter = () => {
  sortType.value = 'release'
  onRefresh()
}

// 最受欢迎
const onWelcomeFilter = () => {
  sortType.value = 'hot'
  onRefresh()
}

// show or hide model tips
const handleHideOrDisplay = () => {
  hideStatus.value = !hideStatus.value

  if (hideStatus.value) {
    showHideModelTips.value = '显示精选模型'
  } else {
    showHideModelTips.value = '隐藏精选模型'
  }
}

const onClickDropdownItem = (action) => {
  switch (action) {
    case 'update':
      selectedFilterText.value = '最近更新'
      onUpdateFilter()
      break
    case 'release':
      selectedFilterText.value = '最近发布'
      onReleaseFilter()
      break
    case 'welcome':
      selectedFilterText.value = '最受欢迎'
      onWelcomeFilter()
      break
  }
}

const onRemoveTag = (tag) => {
  if (pageLoading.value) return
  // 需同时匹配 name 和 type，避免移除输入/输出组中的同名标签
  selectedFilterList.value = selectedFilterList.value.filter((s) => !(s.name === tag.name && s.type === tag.type))
  leftFilterList.value.map((item) => {
    item.tags.map((t) => {
      if (t.name === tag.name && t.type === tag.type) {
        t.selected = false
      }
      return t
    })
    return item
  })
  onRefresh()
}

const onClearLabelTag = (label) => {
  if (pageLoading.value) return
  selectedFilterList.value = selectedFilterList.value.filter((s) => s.type !== label)
  leftFilterList.value.map((item) => {
    item.tags.map((t) => {
      if (t.type === label) {
        t.selected = false
      }
      return t
    })
    return item
  })
  onRefresh()
}

const onClearAll = () => {
  leftFilterList.value.map((item) => {
    item.tags.map((t) => {
      t.selected = false
      return t
    })
    return item
  })
  selectedFilterList.value = []
  onRefresh()
}

const onClickParamsDropdown = (name) => {
  if (pageLoading.value) return
  modelParams.value = name
  onRefresh()
}

const onClickPriceDropdown = (name) => {
  if (pageLoading.value) return
  subscribeType.value = name
  onRefresh()
}

const onClickContentSizeDropdown = (name) => {
  if (pageLoading.value) return
  contentSize.value = name
  onRefresh()
}

const onClickDropdown = (name) => {
  if (pageLoading.value) return
  sortType.value = name
  modelDateSortOrder.value = ''
  heatSortOrder.value = ''
  onRefresh()
}

const clearParams = () => {
  modelParams.value = t('explore.modelSquare.all')
  subscribeType.value = t('explore.modelSquare.all')
  contentSize.value = t('explore.modelSquare.all')
  sortType.value = 'hot'
  modelDateSortOrder.value = ''
  heatSortOrder.value = ''
  onRefresh()
}
const getContextParams = () => {
  let contextSizeMin = null
  let contextSizeMax = null

  // 根据选中的标签名称设置 contextSizeMin 和 contextSizeMax
  switch (contentSize.value) {
    case t('explore.modelSquare.below16K'):
      contextSizeMin = null
      contextSizeMax = 16 * 1024
      break
    case t('explore.modelSquare.between16K64K'):
      contextSizeMin = 16 * 1024
      contextSizeMax = 64 * 1024
      break
    case t('explore.modelSquare.above64K'):
      contextSizeMin = 64 * 1024
      contextSizeMax = null
      break
    default:
      contextSizeMin = null
      contextSizeMax = null
  }

  return {
    contextSizeMin,
    contextSizeMax
  }
}

const getModelParamsList = () => {
  let modelParamList = []
  // 根据选中的标签名称设置模型范围
  switch (modelParams.value) {
    case '<14B':
      modelParamList = modelParamsLabel.Label1
      break
    case '14B-32B':
      modelParamList = modelParamsLabel.Label2
      break
    case '33B-72B':
      modelParamList = modelParamsLabel.Label3
      break
    case '>72B':
      modelParamList = modelParamsLabel.Label4
      break
    default:
      modelParamList = []
  }
  return modelParamList
}

const queryList = (type) => {
  if (pageLoading.value) return
  pageLoading.value = true
  const getFilterNames = (value) => {
    return selectedFilterList.value.filter((item) => item.type === value).map((s) => s.name.replace(t('explore.modelSquare.paramCount'), ''))
  }
  const getDomainNames = (value) => {
    return selectedFilterList.value.filter((item) => item.type === value).map((s) => s.value)
  }
  const getSupport = (value) => {
    return selectedFilterList.value.filter((item) => item.name === value).length ? true : undefined
  }

  let subscribeRequired = null
  if (subscribeType.value === t('explore.modelSquare.paid')) {
    subscribeRequired = true
  } else if (subscribeType.value === t('explore.modelSquare.free')) {
    subscribeRequired = false
  }

  const body = {
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    keyword: keyword.value,
    labels: getFilterNames('label'),
    domainTypes: getDomainNames('type'),
    modelFamilies: getFilterNames('model-series'),
    modelParams: getModelParamsList(),
    tuneSupported: getSupport(t('explore.modelSquare.oneClickTuning')),
    deploySupported: getSupport(t('explore.modelSquare.oneClickDeploy')),
    apiSupported: getSupport(t('explore.modelSquare.apiCall')),
    expSupported: getSupport(t('explore.modelSquare.onlineExperience')),
    functionCallSupported: getSupport('Function Call'),
    // structuredOutputSupported: getSupport('结构化输出'),
    webSearchSupported: getSupport(t('explore.modelSquare.webSearch')),
    subscribeRequired: subscribeRequired,
    heatSortOrder: sortType.value === 'hot' ? heatSortOrder.value || 'DESC' : null,
    modelDateSortOrder: sortType.value === 'updateTime' ? modelDateSortOrder.value || 'DESC' : null,
    // modelAccuracies: getFilterNames('accuracy'),
    contextSizeMin: getContextParams().contextSizeMin,
    contextSizeMax: getContextParams().contextSizeMax,
    // 模型输入/输出/服务商：tag.name 为展示名，需取 tag.value（接口实际值）
    inputFormats: getDomainNames('input'),
    outputFormats: getDomainNames('output'),
    providerNames: getDomainNames('provider')
  }
  keywordSearched.value = keyword.value
  Promise.all([queryModelCardList('GLOBAL', body), queryTokenRemain()])
    .then((res) => {
      const newList = res[0]?.dataRows.map((item) => {
        return {
          name: item.modelName,
          tags: [
            { text: item.expSupported ? t('explore.modelSquare.onlineExperience') : '', type: 'recommend' },
            { text: getDomainTypeLabel(t, item.domainType, ''), type: 'type' },
            ...item.modelLabels.map((label) => ({ text: label, type: 'label' })),
            { text: item.modelFamily || '', type: 'model-series' },
            { text: item.modelParams?.toUpperCase() || '', type: 'params' },
            { text: item.subscribeRequired ? t('explore.modelSquare.paid') : t('explore.modelSquare.free'), type: 'price' },
            // { text: item.modelAccuracy || '', type: 'accuracy' },
            { text: getContextSizeKLabel(item.contextSize) || '', type: 'contentSize' }
          ],
          desc: item.modelDesc,
          updatedTime: item.modelDate,
          operate:
            (item.tuneReady ? t('explore.modelSquare.train') : '') +
            (item.tuneReady && item.deployReady ? '/' : '') +
            (item.deployReady ? t('explore.modelSquare.deploy') : ''),
          hotNum: item.heat,
          ...item
        }
      })
      if (type === 'init') {
        modelList.value = newList
      } else {
        modelList.value = [...modelList.value, ...newList]
      }
      pageInfo.totalSize = res[0].totalSize
      pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
      tokenNum.value = res[1]?.result
    })
    .finally(() => {
      pageInfo.offset++
      pageLoading.value = false
    })
}

const handleSort = (sort) => {
  if (sortType.value === 'updateTime') {
    modelDateSortOrder.value = modelDateSortOrder.value === sort ? '' : sort
  }
  if (sortType.value === 'hot') {
    heatSortOrder.value = heatSortOrder.value === sort ? '' : sort
  }
  onRefresh()
}

const getEnableApiCall = () => {
  queryIsEnableApiCall().then((res) => {
    enableApiCall.value = res?.result
  })
}

const forbiddenModalRef = ref(null)
const forbiddenReason = ref(1)

const jumpToPage = () => {
  window.open(isLoggedIn() ? getModelSquareUrl() : getLoginUrl(), '_blank')
}
const openMarketModal = (value) => {
  jumpToPage()
}
const openForbiddenModal = () => {
  jumpToPage()
}
const getMarketingInfo = () => {
  pageLoading.value = true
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
      pageLoading.value = false
    })
}

const onScroll = (event) => {
  const target = event.target
  if (filterContainer.value) {
    if (target.scrollTop > 350) {
      filterContainer.value.classList.add('hide-filter')
    } else {
      filterContainer.value.classList.remove('hide-filter')
    }
  }
  const scrollDistance = target.scrollHeight - target.scrollTop - target.clientHeight

  // 当滚动条距离底部小于某个值时，加载数据
  if (scrollDistance < 10 && pageInfo.totalPage >= pageInfo.offset) {
    queryList('query')
  }
}

onMounted(() => {
  const body = {
    pageNo: 1,
    pageSize: 4,
    keyword: '',
    labels: [],
    domainTypes: [],
    modelFamilies: [],
    modelParams: [],
    heatSortOrder: 'DESC',
    modelDateSortOrder: null,
    // modelAccuracies: getFilterNames('accuracy'),
    contextSizeMin: null,
    contextSizeMax: null,
    // 模型输入/输出/服务商：tag.name 为展示名，需取 tag.value（接口实际值）
    inputFormats: [],
    outputFormats: [],
    providerNames: [],
    subscribeRequired: null
  }
  queryHotModel('GLOBAL', body).then((res) => {
    // 按接口返回的实际数量动态填充卡片，返回几个展示几个
    const rows = res?.dataRows || []
    selectedModelList.value = rows.map((row, index) => {
      const bg = modelBgList[index] || modelBgList[modelBgList.length - 1]
      return {
        ...bg,
        name: row.modelName || '',
        type: row.domainType || '',
        desc: row.modelDesc || ''
      }
    })
  })
  queryModelFamilies().then((res) => {
    leftFilterList.value[2].tags = res.map((item) => ({
      name: item.label,
      selected: false,
      type: 'model-series'
    }))
  })
  queryModelProvider().then((res) => {
    leftFilterList.value[3].tags = res.map((item) => ({
      name: item.displayName,
      value: item.providerName,
      selected: false,
      type: 'provider'
    }))
  })
  queryModelFormat().then((res) => {
    leftFilterList.value[0].tags = res.inputFormats.map((item) => ({
      name: mediaTypeMap[item],
      value: item,
      selected: false,
      type: 'input'
    }))
    leftFilterList.value[1].tags = res.outputFormats.map((item) => ({
      name: mediaTypeMap[item],
      value: item,
      selected: false,
      type: 'output'
    }))
  })
  queryModelParams().then((res) => {
    for (const element of res) {
      let number
      if (!element.label) continue
      if (element.label.toUpperCase().includes('M')) {
        modelParamsLabel.Label1.push(element.label)
      } else if (element.label.includes('*')) {
        const parts = element.label.split('*')
        number = parseFloat(parts[0]) * parseFloat(parts[1].replace('B', ''))
      } else {
        number = parseFloat(element.label.toUpperCase().replace('B', ''))
      }
      if (number !== undefined) {
        if (number < 14) {
          modelParamsLabel.Label1.push(element.label)
        } else if (number <= 32) {
          modelParamsLabel.Label2.push(element.label)
        } else if (number <= 72) {
          modelParamsLabel.Label3.push(element.label)
        } else if (number > 72) {
          modelParamsLabel.Label4.push(element.label)
        } else {
          continue
        }
      }
    }
  })
  queryList('init')
  getEnableApiCall()

  getMarketingInfo()
})
</script>

<style scoped lang="scss">
.model-square {
  // 整页单滚动：高度自适应父容器(100%)，滚动条贯穿顶部轮播与列表（对齐 ecloud）
  // 注意：不能用 display:flex 纵向布局，flex 会拉伸子项、破坏左筛选 sticky 的滚动空间
  height: 100%;
  min-height: 500px;
  overflow-y: auto;
  padding: 20px 24px;
  background-image: url('@/assets/img/modelSquare/model-list-bg.png');
  background-size: 100%;
  background-position: center top;
  background-repeat: no-repeat;
  background-color: #fff;
  // 内容限宽居中，两侧留白（无水平内边距，对齐 ecloud）
  .page-content {
    max-width: 1440px;
    margin: 0 auto;
    box-sizing: border-box;
    width: 100%;
  }
  .model-top {
    flex-shrink: 0;
    padding: 20px 0 0;
    text-align: center;
    .top-title {
      font-size: 37px;
      font-weight: 600;
      color: #1f1f21;
      margin-bottom: 15px;
      display: flex;
      align-items: center;
      .gradient-title {
        margin-left: 10px;
        background: linear-gradient(to right, #0634fd, #8819ff);
        -webkit-background-clip: text;
        background-clip: text;
        -webkit-text-fill-color: transparent;
      }
    }
    .top-tip {
      font-size: 14px;
      color: #3e3f43;
      margin-bottom: 24px;
    }
    .label-list {
      .filter-item {
        display: flex;
        margin-bottom: 10px;
        margin-top: 16px;
      }
      .filter-title {
        min-width: 82px;
        text-align: left;
        font-size: 14px;
        .title {
          color: #7d7e87;
        }
      }
      .dashed {
        border-bottom: 1px dashed #7d7e87;
      }
      .tag {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        width: fit-content;
        word-break: break-all;

        .tag-item {
          padding: 4px 8px;
          width: fit-content;
          border-radius: 4px;
          cursor: pointer;
          color: #3e3f43;
          &:hover {
            color: #4787ff;
          }
          &.selected {
            font-weight: 500;
            color: #1a6aff;
            background: #dce8ff;
          }
        }
      }
    }
  }
  .model-sort {
    &.sticky {
      position: sticky;
      top: 0px;
      z-index: 10;
      background: #f6f7fb;
      backdrop-filter: blur(8px);
      transition: box-shadow 0.3s ease;
    }
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 14px;
    color: #1f1f21;
    padding: 0 30px;
    height: 76px;
    .filter-tags {
      display: flex;
      align-items: center;
      .model-total {
        margin-right: 10px;
      }
      .model-search {
        width: 240px;
        margin-right: 10px;
      }
      .tag-selected {
        display: flex;
        align-items: center;
        &.hide-filter {
          .filter-tag-container {
            display: none;
          }
          .filter-pop {
            display: flex;
          }
        }
        .filter-tag-container {
          display: contents;
        }
        .tag-item {
          margin-right: 5px;
          padding: 3px 8px;
          border-radius: 4px;
          line-height: 18px;
          background: #fff;
          font-size: 12px;
          font-weight: 500;
          color: #2f2f2f;
        }
        .clear-btn {
          display: flex;
          gap: 5px;
          cursor: pointer;
          line-height: 21px;
          font-size: 12px;
          color: #5c6a87;
        }
        .filter-pop {
          display: none;
          .filter-btn {
            width: 135px;
            height: 36px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 9px 13px;
            border-radius: 4px;
            border: 1px solid transparent;
            background-image: linear-gradient(#fff, #fff), linear-gradient(to right, rgba(26, 106, 255, 0.5), rgba(152, 9, 227, 0.5));
            background-origin: border-box;
            background-clip: padding-box, border-box;
            .highlight {
              font-weight: 500;
              font-size: 14px;
              background: linear-gradient(to right, rgb(26, 106, 255), rgb(152, 28, 248));
              -webkit-background-clip: text;
              background-clip: text;
              color: transparent;
              font-weight: bold;
              padding: 0 2px;
            }
          }
          .label-list {
            .filter-item {
              display: flex;
              margin-bottom: 10px;
              margin-top: 16px;
            }
            .filter-title {
              min-width: 82px;
              text-align: left;
              font-size: 14px;
              .title {
                color: #7d7e87;
              }
            }
            .tag {
              display: flex;
              flex-wrap: wrap;
              gap: 8px;
              width: fit-content;
              word-break: break-all;

              .tag-item {
                padding: 4px 8px;
                width: fit-content;
                border-radius: 4px;
                cursor: pointer;
                color: #3e3f43;
                &:hover {
                  color: #4787ff;
                }
                &.selected {
                  font-weight: 500;
                  color: #1a6aff;
                  background: #dce8ff;
                }
              }
            }
          }
        }
      }
    }
    i {
      cursor: pointer;
      vertical-align: baseline;
      &:hover {
        color: #1a6aff;
      }
    }
    .sort-up,
    .sort-down {
      color: rgb(151, 151, 151);
      &.on {
        color: #1a6aff;
      }
    }
    .clear-params {
      width: 16px;
      display: inline-block;
    }
    .param-refresh {
      color: rgb(151, 151, 151);
    }
    .icon-btn {
      width: 32px;
      height: 32px;
      display: flex;
      justify-content: center;
      align-items: center;
      border-radius: 4px;
      cursor: pointer;
      &:hover {
        background: #eff1f7;
        .clear-params {
          content: url('@/assets/img/modelSquare/right-clear-icon-hover.svg');
        }
        .param-refresh {
          color: #1a6aff;
        }
      }
      .sort-down {
        margin-right: 5px;
      }
    }
  }
  .model-list {
    min-height: 400px;
    padding: 2px 0 30px;
    .right-content {
      display: grid;
      gap: 20px;
      padding-left: 2px;
      padding-bottom: 5px;
      position: relative;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      .model-item {
        height: 260px;
      }
    }
    .model-no-data {
      display: flex;
      flex-direction: column;
      align-items: center;
      img {
        margin-top: 100px;
        width: 300px;
      }
      p {
        font-size: 14px;
        color: #1f1f21;
        margin-top: 10px;
      }
    }
  }
}

@media (max-width: 1920px) {
  .model-square .model-list .right-content {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

:deep(.haloe-search .haloe-input) {
  height: 36px;
  font-size: 14px;
  border-radius: 16px;
}
:deep(.haloe-search .haloe-input-prefix i) {
  line-height: 36px;
}
.pop-container {
  padding: 12px 4px;
  .label-title {
    display: flex;
    font-weight: 500;
    font-size: 16px;
    color: #2f2f2f;
    font-family: 思源黑体;
    line-height: 23px;
    .clear-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
      line-height: 21px;
      font-size: 12px;
      font-weight: 400;
      color: #5c6a87;
    }
  }
  .pop-label-list {
    .filter-item {
      display: flex;
      margin-bottom: 10px;
      margin-top: 16px;
    }
    .filter-title {
      min-width: 82px;
      text-align: left;
      font-size: 14px;
      .title {
        color: #7d7e87;
      }
    }
    .tag {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      width: fit-content;
      word-break: break-all;

      .tag-item {
        padding: 4px 8px;
        width: fit-content;
        border-radius: 4px;
        cursor: pointer;
        color: #3e3f43;
        &:hover {
          color: #4787ff;
        }
        &.selected {
          font-weight: 500;
          color: #1a6aff;
          background: #dce8ff;
        }
      }
    }
  }
  .pop-tag-selected {
    display: flex;
    flex-wrap: wrap;
    gap: 9px;
    margin-top: 16px;
    .tag-item {
      padding: 3px 8px;
      border-radius: 4px;
      line-height: 18px;
      background: #dce8ff;
      font-size: 12px;
      font-weight: 500;
      color: #1a6aff;
    }
  }
}
@media (min-width: 1660px) {
  .model-square {
    .model-top {
      .label-list {
        max-width: 1440px;
      }
    }
    .model-sort {
      max-width: 1440px;
      padding: 0;
    }
  }
}
.model-wrapper {
  display: flex;
  align-items: flex-start; // 顶部对齐，让左右按内容自然高度，sticky 才有滚动空间
  .page-content--wrapper {
    display: flex;
    align-items: flex-start; // 顶部对齐，配合整页滚动（对齐 ecloud）
    gap: 40px; // 对齐 ecloud model-container 间距
    flex: 1;
  }
  .model-filter {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    // 整页滚动下左筛选吸附固定（对齐 ecloud model-left sticky）。
    // 注意：sticky 元素自身不能再设 overflow（否则 sticky 失效），滚动交给内层 collapse。
    position: sticky;
    top: 20px; // 吸附时与页面顶部留出间距，避免"模型筛选"贴边
    max-height: calc(100vh - 40px);
    :deep(.base-collapse) {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      scrollbar-width: none;
      &::-webkit-scrollbar {
        display: none;
      }
    }
  }
  .model-list {
    flex: 1;
    min-width: 0;
  }
}
// 折叠面板内标签：两列按钮式（对齐 ecloud）
.filter-tag-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  // e-tooltip 包裹层需有盒模型尺寸，tooltip 才能正确定位锚点
  :deep(.haloe-tooltip-rel) {
    display: block;
    min-width: 0;
    max-width: 100%;
  }
}
.filter-tag {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-width: 0;
  height: 32px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: #eff1f4;
  font-size: 12px;
  line-height: 18px;
  color: #3e3f43;
  cursor: pointer;
  box-sizing: border-box;
  text-align: center;
  // 单行省略，超出部分悬浮 tooltip 展示全文（不 word-break，不换行）
  white-space: nowrap;
  overflow: hidden;
  transition:
    color 0.2s ease,
    box-shadow 0.2s ease,
    background-color 0.2s ease;
  .filter-tag-text {
    // flex 容器上 text-overflow 不生效，需作用到内联子元素
    display: block;
    min-width: 0;
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  &:hover {
    color: #337dff;
  }
  &.is-selected {
    color: #337dff;
    box-shadow: inset 0 0 0 1px #337dff;
    background: #ecf3ff;
  }
}
.selected-filter {
  color: rgba(31, 31, 33, 1);
  font-size: 14px;
  font-weight: 400;
  display: flex;
  align-items: center;
  gap: 10px;
}
// 自定义图标（图片形式）：与 BaseCollapseItem 内置图标尺寸保持一致
.filter-group-icon {
  width: 16px;
  height: 16px;
  object-fit: contain;
  display: block;
}
.model-filter-title {
  color: rgba(51, 51, 51, 1);
  font-family: PingFang SC;
  font-style: Medium;
  font-size: 16px;
  font-weight: 500;
  line-height: 18px;
  margin-right: 12px;
  letter-spacing: 0px;
  text-align: justify;
}
.model-title-wrap {
  flex-shrink: 0; // 标题栏不参与滚动，固定在顶部
  display: flex;
  align-items: center;
  height: 76px; // 与右侧模型数行同高，视觉对齐（对齐 ecloud filter-header）
  margin-bottom: 0;
  box-sizing: border-box;
}
.card-operate {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 76px; // 与左侧筛选头同高（对齐 ecloud model-sort）
  margin-bottom: 0;
  box-sizing: border-box;
  .model-num {
    display: flex;
    align-items: center;
    color: rgba(51, 51, 51, 1);
    font-size: 16px;
    font-weight: 500;
  }
}
.clear-filter {
  cursor: pointer;
}
.refresh-model {
  cursor: pointer;
  width: 16px;
  height: 16px;
  margin-left: 15px;
}
.show-guide-wrap {
  color: rgba(31, 31, 33, 1);
  font-size: 12px;
  font-weight: 400;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  margin-left: 50px;
  .guide-icon {
    margin-right: 10px;
    width: 16px;
    height: 16px;
    vertical-align: middle;
  }
}
.selected-model-section {
  flex-shrink: 0;
  margin-bottom: 36px;
}
</style>

<style lang="scss">
// 全局：filter-tag tooltip 浮层 transfer 到 body，长串内容需换行避免撑破背景
.haloe-tooltip-light .haloe-tooltip-inner {
  max-width: 200px;
  word-break: break-all;
  white-space: normal;
}
</style>

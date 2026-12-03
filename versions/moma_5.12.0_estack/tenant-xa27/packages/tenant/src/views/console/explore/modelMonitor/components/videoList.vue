<template>
  <div class="model-list">
    <SearchHeader
      ref="searchHeaderRef"
      :checked-million="checkedMillion"
      :domain-types="VISION_DOMAIN_TYPES"
      :sub-type="subType"
      :refresh-loading="refreshLoading"
      @search="onSearch"
      @refresh="refreshList"
      @changeUnit="onChangeUnit"
    />
    <div class="model-bottom-container">
      <SubTypeTabs
        :tabs="subTypeList"
        @select="onClickSubType"
      />
      <MetricsOverview
        :title="$t('explore.statisticsCenter.metricsOverviewTitle')"
        :metrics="overviewCards"
        :loading="usageLoading"
      />
      <div class="chart-table-list-container">
        <ViewHeader
          v-model="activeView"
          :title="$t('explore.statisticsCenter.modelObservation')"
          @change="onViewChange"
        />
        <div
          class="chart-list"
          v-if="activeView === 'chart'"
        >
          <UsageCostTrend :points="feeTrend" />
          <!-- 时长产出型：仅展示视频总时长（输入+输出），单位秒，不做千/百万换算 -->
          <TokenTrendChart
            v-if="subType === 'VIDEO_DURATION'"
            :chart-title="$t('explore.statisticsCenter.videoDurationChartTitle')"
            :unit-text="$t('explore.statisticsCenter.secondUnit')"
            :hint-text="isAllModels ? $t('explore.statisticsCenter.allModelsSumHint') : ''"
            :unit-scale="1"
            :time-points="tokenTrendData.duration.timePoints"
            :series-list="tokenTrendData.duration.series"
            :loading="chartLoading.duration"
          />
          <!-- 图片产出型：仅展示图片生成张数，单位张，不做千/百万换算 -->
          <TokenTrendChart
            v-else-if="subType === 'IMAGE_OUTPUT'"
            :chart-title="$t('explore.statisticsCenter.imageCountChartTitle')"
            :unit-text="$t('explore.statisticsCenter.sheetUnit')"
            :hint-text="isAllModels ? $t('explore.statisticsCenter.allModelsSumHint') : ''"
            :unit-scale="1"
            :time-points="tokenTrendData.image.timePoints"
            :series-list="tokenTrendData.image.series"
            :loading="chartLoading.image"
          />
          <!-- Token消耗型：总Token数/输入Tokens/输出Tokens 三张图 -->
          <template v-else>
            <TokenTrendChart
              :chart-title="$t('explore.statisticsCenter.totalTokenTitle')"
              :unit-text="trendUnitText"
              :hint-text="isAllModels ? $t('explore.statisticsCenter.allModelsSumHint') : ''"
              :unit-scale="checkedMillion ? 1000000 : 1000"
              :time-points="tokenTrendData.total.timePoints"
              :series-list="tokenTrendData.total.series"
              :loading="chartLoading.total"
            />
            <TokenTrendChart
              :chart-title="$t('explore.statisticsCenter.inputTokenTitle')"
              :unit-text="trendUnitText"
              :hint-text="isAllModels ? $t('explore.statisticsCenter.allModelsSumHint') : ''"
              :unit-scale="checkedMillion ? 1000000 : 1000"
              :time-points="tokenTrendData.input.timePoints"
              :series-list="tokenTrendData.input.series"
              :loading="chartLoading.input"
            />
            <TokenTrendChart
              :chart-title="$t('explore.statisticsCenter.outputTokenTitle')"
              :unit-text="trendUnitText"
              :hint-text="isAllModels ? $t('explore.statisticsCenter.allModelsSumHint') : ''"
              :unit-scale="checkedMillion ? 1000000 : 1000"
              :time-points="tokenTrendData.output.timePoints"
              :series-list="tokenTrendData.output.series"
              :loading="chartLoading.output"
            />
          </template>
        </div>
        <div
          class="table-list"
          v-else
        >
          <e-table
            :columns="columns"
            :data="modelDataSource"
            :loading="tableLoading"
            fixed-shadow="auto"
            class="form-table"
          >
            <template #actions="{ row }">
              <span
                class="link-btn"
                @click="gotoDetail(row)"
              >
                {{ $t('explore.statisticsCenter.monitor') }}
              </span>
            </template>
            <template #domainType="{ row }">
              <div>{{ domainTypeLabel(row) }}</div>
            </template>
            <template #videoSeconds="{ row }">
              <div>{{ row.videoSeconds || 0 }}{{ $t('explore.statisticsCenter.secondUnit') }}</div>
            </template>
            <template #providerName="{ row }">
              <div>{{ row.providerName || row.modelServiceProvider || row.serviceProvider || row.provider || '--' }}</div>
            </template>
            <template #tokenCountRange="{ row }">
              <div>{{ row.tokenCountRange || '--' }}</div>
            </template>
            <template #imageCount="{ row }">
              <div>{{ row.imageCount || 0 }}</div>
            </template>
            <template #totalTokens="{ row }">
              <div>
                <div class="token-wrap">
                  <e-tag
                    color="primary"
                    dark
                    type="border"
                    >{{ $t('explore.statisticsCenter.paidTag') }}</e-tag
                  >
                  <span v-if="row.paidTotalTokens > 0">{{ formatTokens(row.paidTotalTokens) }}{{ tokensUnit }}</span>
                  <span v-else>--</span>
                </div>
                <div class="token-wrap">
                  <e-tag
                    dark
                    type="border"
                    >{{ $t('explore.statisticsCenter.totalTag') }}</e-tag
                  >
                  <span v-if="row.totalTokens > 0">{{ formatTokens(row.totalTokens) }}{{ tokensUnit }}</span>
                  <span v-else>--</span>
                </div>
              </div>
            </template>
            <template #completionTokens="{ row }">
              <div>
                <div class="token-wrap">
                  <e-tag
                    color="primary"
                    dark
                    type="border"
                    >{{ $t('explore.statisticsCenter.paidTag') }}</e-tag
                  >
                  <span v-if="row.paidCompletionTokens > 0">{{ formatTokens(row.paidCompletionTokens) }}{{ tokensUnit }}</span>
                  <span v-else>--</span>
                </div>
                <div
                  v-if="!row.videoInputTokens && !row.noVideoInputTokens"
                  class="token-wrap"
                >
                  <e-tag
                    dark
                    type="border"
                    >{{ $t('explore.statisticsCenter.totalTag') }}</e-tag
                  >
                  <span v-if="row.completionTokens > 0">{{ formatTokens(row.completionTokens) }}{{ tokensUnit }}</span>
                  <span v-else>--</span>
                </div>
                <div
                  v-if="row.videoInputTokens > 0"
                  class="token-wrap"
                  style="display: flex; align-items: center"
                >
                  <e-tag
                    dark
                    type="border"
                    >{{ $t('explore.statisticsCenter.totalTag') }}</e-tag
                  >
                  <span v-if="row.videoInputTokens > 0">{{ formatTokens(row.videoInputTokens) }}{{ tokensUnit }} </span>
                  <span v-else>--</span>
                  <e-tooltip
                    placement="top"
                    :content="$t('explore.statisticsCenter.videoInputWith480p720pUsage')"
                  >
                    <img
                      src="@/assets/img/experience/statistics-video.svg"
                      width="15"
                    />
                  </e-tooltip>
                </div>
                <div
                  v-if="row.noVideoInputTokens > 0"
                  class="token-wrap"
                  style="display: flex; align-items: center"
                >
                  <e-tag
                    dark
                    type="border"
                    >{{ $t('explore.statisticsCenter.totalTag') }}</e-tag
                  >
                  <span v-if="row.noVideoInputTokens > 0">{{ formatTokens(row.noVideoInputTokens) }}{{ tokensUnit }} </span>
                  <span v-else>--</span>
                  <e-tooltip
                    placement="top"
                    :content="$t('explore.statisticsCenter.videoInputWithout480p720pUsage')"
                  >
                    <img
                      src="@/assets/img/experience/statistics-no-video.svg"
                      width="15"
                    />
                  </e-tooltip>
                </div>
                <div
                  v-if="row.videoInput1080pTokens > 0"
                  class="token-wrap"
                  style="display: flex; align-items: center"
                >
                  <e-tag
                    dark
                    type="border"
                    >{{ $t('explore.statisticsCenter.totalTag') }}</e-tag
                  >
                  <span v-if="row.videoInput1080pTokens > 0">{{ formatTokens(row.videoInput1080pTokens) }}{{ tokensUnit }} </span>
                  <span v-else>--</span>
                  <e-tooltip
                    placement="top"
                    :content="$t('explore.statisticsCenter.videoInputWith1080pUsage')"
                  >
                    <img
                      src="@/assets/img/experience/1080p-statistics-video.svg"
                      height="15"
                    />
                  </e-tooltip>
                </div>
                <div
                  v-if="row.noVideoInput1080pTokens > 0"
                  class="token-wrap"
                  style="display: flex; align-items: center"
                >
                  <e-tag
                    dark
                    type="border"
                    >{{ $t('explore.statisticsCenter.totalTag') }}</e-tag
                  >
                  <span v-if="row.noVideoInput1080pTokens > 0">{{ formatTokens(row.noVideoInput1080pTokens) }}{{ tokensUnit }} </span>
                  <span v-else>--</span>
                  <e-tooltip
                    placement="top"
                    :content="$t('explore.statisticsCenter.videoInputWithout1080pUsage')"
                  >
                    <img
                      src="@/assets/img/experience/1080p-statistics-no-video.svg"
                      height="15"
                    />
                  </e-tooltip>
                </div>
              </div>
            </template>
            <template #promptTokens="{ row }">
              <div>
                <div class="token-wrap">
                  <e-tag
                    color="primary"
                    dark
                    type="border"
                    >{{ $t('explore.statisticsCenter.paidTag') }}</e-tag
                  >
                  <span v-if="row.paidPromptTokens > 0">{{ formatTokens(row.paidPromptTokens) }}{{ tokensUnit }}</span>
                  <span v-else>--</span>
                </div>
                <div class="token-wrap">
                  <e-tag
                    dark
                    type="border"
                    >{{ $t('explore.statisticsCenter.totalTag') }}</e-tag
                  >
                  <span v-if="row.promptTokens > 0">{{ formatTokens(row.promptTokens) }}{{ tokensUnit }}</span>
                  <span v-else>--</span>
                </div>
              </div>
            </template>
          </e-table>

          <pagination>
            <e-page
              :show-total="true"
              :show-sizer="true"
              :show-elevator="true"
              transfer
              :total="pageInfo.totalSize"
              :current="pageInfo.offset"
              :page-size="pageInfo.limit"
              :page-size-opts="limitRange"
              @on-change="onPageChange"
              @on-page-size-change="onPageSizeChange"
            />
          </pagination>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { useTable } from './useTable'
import { queryTokenUsage, queryStatisticsList, queryTokenTrend } from '@/api/statisticsCenter'
import UsageCostTrend from './usageCostTrend.vue'
import { getDomainTypeLabel } from '@/utils/common'
import { queryDomainTypes } from '@/api/modelSquare'
import SearchHeader from './searchHeader.vue'
import MetricsOverview from './metricsOverview.vue'
import { useUsageOverview } from './usageOverview.js'
import ViewHeader from './viewHeader.vue'
import SubTypeTabs from './subTypeTabs.vue'
import TokenTrendChart from './tokenTrendChart.vue'
import { parseUsageTrend, TREND_METRIC_FIELDS } from './usageTrend.js'

const emit = defineEmits(['changeUnit', 'snapshot'])
const feeTrend = ref([])
let usageRequest = 0
const props = defineProps({
  checkedMillion: {
    type: Boolean,
    default: false
  }
})

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { videoDurationColumns, imageOutputColumns, visionTokensColumns } = new useTable()

// 列随子类型切换：时长产出型/图片产出型/Token消耗型 各用专用列
const columns = computed(() => {
  if (subType.value === 'VIDEO_DURATION') {
    return videoDurationColumns
  }
  if (subType.value === 'IMAGE_OUTPUT') {
    return imageOutputColumns
  }
  return visionTokensColumns
})

// 视频模型 domainTypes 固定 VISION（模块级常量保证引用稳定，避免触发组件内 watch）
const VISION_DOMAIN_TYPES = ['VISION']

// 指标视角切换：时长产出型(视频总时长) / Token消耗型(4项Token指标)
const subTypeList = ref([
  { type: 'VIDEO_DURATION', name: t('explore.statisticsCenter.subTypeDuration'), active: true },
  { type: 'IMAGE_OUTPUT', name: t('explore.statisticsCenter.subTypeImage'), active: false },
  { type: 'VISION_TOKENS', name: t('explore.statisticsCenter.subTypeToken'), active: false }
])

// 当前子类型：传入 SearchHeader，其内部 watch 会清空模型/服务商并重新拉取观测数据
const subType = ref(subTypeList.value[0]['type'])

// 筛选头部组件实例：searchForm/inferenceId/dateFormatString 由其 expose 提供
const searchHeaderRef = ref()

// 图表/列表视图切换：默认图表视图
const activeView = ref('chart')

// Token 趋势图表数据：时长产出型取 duration、图片产出型取 image、Token消耗型取 total/input/output
const createEmptyTrend = () => ({ timePoints: [], series: [] })
const tokenTrendData = ref({
  total: createEmptyTrend(),
  input: createEmptyTrend(),
  output: createEmptyTrend(),
  duration: createEmptyTrend(),
  image: createEmptyTrend()
})
// 未筛选具体模型（全部模型）时，图表视图展示全量数据求和提示
const isAllModels = ref(true)

// 图表单位文案：随千/百万 Tokens 切换
const trendUnitText = computed(() =>
  props.checkedMillion ? t('explore.statisticsCenter.millionTokens') : t('explore.statisticsCenter.thousandTokens')
)

// 拉取用量趋势：begin/end 在非自定义 timePreset 下传空串，与列表接口参数口径一致
// type 按子类型区分：时长产出型=duration、图片产出型=image、Token消耗型=total/input/output
const getTokenTrend = () => {
  const { searchForm, dateFormatString } = searchHeaderRef.value
  isAllModels.value = !searchForm.inferenceId?.length
  const baseParams = {
    invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    allModels: Boolean(!searchForm.inferenceId?.length),
    inferenceId: searchForm.inferenceId,
    ramIds: searchForm.ramIds,
    domainTypes: VISION_DOMAIN_TYPES,
    provider: searchForm.provider || undefined,
    apiKey: searchForm.apiKeyId || undefined,
    granularity: searchForm.granularity,
    timePreset: searchForm.timePreset,
    subType: subType.value
  }
  const types = subType.value === 'VIDEO_DURATION' ? ['duration'] : subType.value === 'IMAGE_OUTPUT' ? ['image'] : ['total', 'input', 'output']
  types.forEach((type) => {
    chartLoading[type] = true
    queryTokenTrend({ ...baseParams, type })
      .then((res) => {
        // 新接口一次返回全部指标列，按图表类型取对应字段；timeAxis 与 points 按索引对齐
        tokenTrendData.value[type] = parseUsageTrend(res, TREND_METRIC_FIELDS[type])
      })
      .catch((err) => {
        console.log(err)
      })
      .finally(() => {
        chartLoading[type] = false
      })
  })
}

// 指标总览 loading：仅由用量接口 getUsageInfo 控制
const usageLoading = ref(false)
// 表格 loading：仅由列表接口 getStatisticsList 控制
const tableLoading = ref(false)
// 图表 loading：各类型趋势请求各自控制对应图表的加载态
const chartLoading = reactive({ total: false, input: false, output: false, duration: false, image: false })

// 刷新按钮加载态：仅由 refreshList 触发（查询/视图切换不驱动），其发起的全部请求结束后停止旋转
const refreshLoading = ref(false)
const anyLoading = computed(
  () =>
    usageLoading.value ||
    tableLoading.value ||
    chartLoading.total ||
    chartLoading.input ||
    chartLoading.output ||
    chartLoading.duration ||
    chartLoading.image
)
watch(anyLoading, (loading) => {
  if (!loading) {
    refreshLoading.value = false
  }
})

const limitRange = [10, 20, 50, 100]

const pageInfo = reactive({
  offset: 1,
  limit: 10,
  totalPage: 0,
  totalSize: 0
})

const onResetList = () => {
  pageInfo.offset = 1
  getStatisticsList()
}

const onPageChange = (page) => {
  pageInfo.offset = page
  getStatisticsList()
}

const onPageSizeChange = (limit) => {
  pageInfo.limit = limit
  onResetList()
}

// 筛选条件变化：刷新指标卡片与模型列表
const onSearch = () => {
  getUsageInfo()
  onResetList()
  getTokenTrend()
}

const onChangeUnit = (val) => {
  emit('changeUnit', val)
}

const tokensUnit = computed(() => {
  if (props.checkedMillion) {
    return t('explore.statisticsCenter.millionTokens')
  } else {
    return t('explore.statisticsCenter.thousandTokens')
  }
})

const domainTypeLabel = (row) => {
  return getDomainTypeLabel(row.domainType, domainTypeMap)
}

const gotoDetail = (row) => {
  const { searchForm, dateFormatString } = searchHeaderRef.value
  const targetName = subType.value === 'VISION_TOKENS' ? 'statisticsChats' : 'statisticsVideoCharts'
  router.push({
    name: targetName,
    query: {
      ramIds: searchForm.ramIds.length > 0 ? searchForm.ramIds.join('+') : [],
      inferenceId: row.inferenceId,
      invokeType: searchForm.invokeType,
      beginDate: dateFormatString(searchForm.beginDate),
      endDate: dateFormatString(searchForm.endDate),
      defaultPoolId: searchForm.defaultPoolId,
      provider: searchForm.provider || undefined,
      apiKey: searchForm.apiKeyId || undefined,
      granularity: searchForm.granularity,
      subType: subType.value
    }
  })
}

const usageSummary = ref(null)
const callingDetails = reactive({
  modelCount: '0',
  failedCalls: '0',
  totalCalls: '0',
  totalTokens: '0',
  videoSeconds: '0',
  promptTokens: '0',
  completionTokens: '0',
  avgTokensPerRequest: null,
  imageCount: '0'
})

const successfulCalls = computed(() => {
  const total = Number(callingDetails.totalCalls) || 0
  const failed = Number(callingDetails.failedCalls) || 0
  return Math.max(total - failed, 0)
})

const tokenMetrics = computed(() => {
  // 数值与单位分离：value 只放数值，K/M 单位放 unit 字段，由组件以小字展示
  const formatTotal = (num) => {
    const total = Number(num) || 0
    if (total < 0) {
      return { value: '--', unit: '' }
    }
    return props.checkedMillion ? { value: (total / 1000000).toFixed(1), unit: 'M' } : { value: (total / 1000).toFixed(1), unit: 'K' }
  }
  const avg = Number(callingDetails.avgTokensPerRequest)
  const avgText = Number.isFinite(avg) && avg >= 0 ? avg.toFixed(2) : '--'
  return [
    { key: 'totalTokens', label: t('explore.statisticsCenter.totalTokenVolume'), ...formatTotal(callingDetails.totalTokens) },
    { key: 'promptTokens', label: t('explore.statisticsCenter.totalInputTokens'), ...formatTotal(callingDetails.promptTokens) },
    { key: 'completionTokens', label: t('explore.statisticsCenter.totalOutputTokens'), ...formatTotal(callingDetails.completionTokens) },
    { key: 'avgTokensPerRequest', label: t('explore.statisticsCenter.avgTokenPerRequest'), value: avgText }
  ]
})

// 指标总览：调用指标 3 项 + 按子类型追加（时长产出型：视频总时长；图片产出型：图片生成总张数；Token消耗型：Token 指标 4 项）
const overviewMetrics = computed(() => {
  const base = [
    { key: 'modelCount', label: t('explore.statisticsCenter.calledModelCount'), value: callingDetails.modelCount, unit: t('explore.statisticsCenter.modelCountUnit') },
    { key: 'successCalls', label: t('explore.statisticsCenter.successfulCallCount'), value: successfulCalls.value, unit: t('explore.statisticsCenter.callCountUnit') },
    {
      key: 'failedCalls',
      label: t('explore.statisticsCenter.failedCallCount'),
      value: callingDetails.failedCalls || 0,
      unit: t('explore.statisticsCenter.callCountUnit')
    }
  ]
  if (subType.value === 'VIDEO_DURATION') {
    return [
      ...base,
      {
        key: 'videoSeconds',
        label: t('explore.statisticsCenter.videoTotalDurationShort'),
        value: callingDetails.videoSeconds || 0,
        unit: t('explore.statisticsCenter.secondUnit')
      }
    ]
  }
  if (subType.value === 'IMAGE_OUTPUT') {
    return [
      ...base,
      { key: 'imageCount', label: t('explore.statisticsCenter.imageTotalCount'), value: callingDetails.imageCount || 0, unit: t('explore.statisticsCenter.sheetUnit') }
    ]
  }
  return [...base, ...tokenMetrics.value]
})

// 指标视角切换：更新 tab 高亮与 subType；清空模型/服务商并重新拉取由 SearchHeader 的 subType watch 处理
const onClickSubType = (item) => {
  if (subType.value !== item.type) {
    subType.value = item.type
    subTypeList.value.forEach((s) => {
      s.active = s.type === item.type
    })
  }
}

const thousandsTokens = (num) => {
  if (!num) {
    return 0
  }
  return (num / 1000).toFixed(3)
}

const millionTokens = (num) => {
  if (!num) {
    return 0
  }
  return (num / 1000000).toFixed(4)
}

const formatTokens = (num) => {
  if (props.checkedMillion) {
    return millionTokens(num)
  } else {
    return thousandsTokens(num)
  }
}

const overviewCards = useUsageOverview(overviewMetrics, usageSummary)

const getUsageInfo = () => {
  const { searchForm, dateFormatString } = searchHeaderRef.value
  const params = {
    invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    inferenceId: searchForm.inferenceId,
    ramIds: searchForm.ramIds,
    domainTypes: VISION_DOMAIN_TYPES,
    subType: subType.value,
    provider: searchForm.provider || undefined,
    apiKey: searchForm.apiKeyId || undefined,
    granularity: searchForm.granularity,
    timePreset: searchForm.timePreset
  }

  const request = ++usageRequest
  usageLoading.value = true
  queryTokenUsage(params)
    .then((res) => {
      if (res && request === usageRequest) {
        usageSummary.value = res
        feeTrend.value = Array.isArray(res.feeTrend) ? res.feeTrend : []
        emit('snapshot', Number(res.snapshotAt) || Date.now())
        callingDetails.modelCount = res.modelCount || 0
        callingDetails.failedCalls = res.failedCalls || 0
        callingDetails.totalCalls = res.totalCalls || 0
        callingDetails.totalTokens = res.totalTokens || 0
        callingDetails.videoSeconds = res.videoSeconds || 0
        callingDetails.promptTokens = res.promptTokens || 0
        callingDetails.completionTokens = res.completionTokens || 0
        callingDetails.avgTokensPerRequest = res.avgTokensPerRequest ?? null
        callingDetails.imageCount = res.imageCount || 0
      }
    })
    .catch((err) => {
      console.log(err)
    })
    .finally(() => {
      if (request === usageRequest) usageLoading.value = false
    })
}

const modelDataSource = ref([])

const getStatisticsList = () => {
  const { searchForm, dateFormatString } = searchHeaderRef.value
  const params = {
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    inferenceId: searchForm.inferenceId,
    ramIds: searchForm.ramIds || [],
    domainTypes: VISION_DOMAIN_TYPES,
    subType: subType.value,
    provider: searchForm.provider || undefined,
    apiKey: searchForm.apiKeyId || undefined,
    granularity: searchForm.granularity,
    timePreset: searchForm.timePreset
  }

  tableLoading.value = true
  queryStatisticsList(params)
    .then((res) => {
      modelDataSource.value = res.dataRows || []
      pageInfo.totalSize = res.totalSize || 0
      pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
    })
    .catch((err) => {
      console.log(err)
    })
    .finally(() => {
      tableLoading.value = false
    })
}

const refreshList = () => {
  refreshLoading.value = true
  getUsageInfo()
  getStatisticsList()
  getTokenTrend()
}

// 切换图表/列表视图时重新拉取对应视图的数据
const onViewChange = (view) => {
  if (view === 'chart') {
    getTokenTrend()
  } else {
    getStatisticsList()
  }
}

const domainTypeMap = new Map()

const getDomainTypeList = async () => {
  // 视频模型 domainTypes 固定 ['VISION']，但仍需 domainTypes 字典用于表格"模型类型"列翻译
  return queryDomainTypes().then((res) => {
    domainTypeMap.clear()
    res?.forEach((item) => {
      domainTypeMap.set(item.label, item.description)
    })
  })
}

onMounted(() => {
  // 域类型字典与观测数据请求并行，避免串行等待字典接口拖长首屏
  getDomainTypeList()
  getUsageInfo()
  getStatisticsList()
  getTokenTrend()
})
</script>
<style lang="scss" scoped>
.token-wrap {
  display: flex;
  align-items: center;
  gap: 5px;

  :deep(.haloe-tag) {
    height: 18px !important;
    line-height: 18px !important;
    border-radius: 4px;
    padding: 0 6px;
  }
  :deep(.haloe-tag-default.haloe-tag-dark) {
    padding: 0 6px;
  }
  :deep(.haloe-tooltip-rel) {
    img {
      vertical-align: middle;
    }
  }
}

:deep(.haloe-table-row) {
  height: 64px;
}

:deep(.haloe-table-fixed-shadow) {
  &:before {
    border: 1px solid #e1e5ee;
  }
}

:deep(.haloe-table-fixed) {
  &:before {
    border-bottom: 1px solid #e1e5ee;
  }
}

:deep(.haloe-table-fixed-right) {
  &:before {
    border-bottom: 1px solid #e1e5ee;
  }
}
</style>

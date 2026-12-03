<template>
  <div class="model-list">
    <SearchHeader
      ref="searchHeaderRef"
      :checked-million="checkedMillion"
      :domain-types="SPEECH_DOMAIN_TYPES"
      :sub-type="subType"
      :refresh-loading="refreshLoading"
      @search="onSearch"
      @refresh="refreshList"
      @changeUnit="onChangeUnit"
    />
    <div class="model-bottom-container">
      <SubTypeTabs
        :tabs="subTypeList"
        @select="onClickTab"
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
          <!-- 语音识别：处理语音时长，单位秒；语音合成：处理字符数，单位万字符。均不做千/百万换算 -->
          <TokenTrendChart
            :chart-title="voiceChartTitle"
            :unit-text="voiceChartUnit"
            :hint-text="isAllModels ? $t('explore.statisticsCenter.allModelsSumHint') : ''"
            :unit-scale="1"
            :time-points="tokenTrendData.timePoints"
            :series-list="tokenTrendData.series"
            :loading="chartLoading"
          />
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
            <template #audioSeconds="{ row }">
              <div>{{ row.audioSeconds }}{{ $t('explore.statisticsCenter.secondUnit') }}</div>
            </template>
            <template #characters="{ row }">
              <div>{{ row.characters ?? 0 }}{{ $t('explore.statisticsCenter.tenThousandChars') }}</div>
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

import { getComprehensionColumns, getSynthesisColumns } from './useTable.js'
import { queryTokenUsage, queryStatisticsList, queryTokenTrend } from '@/api/statisticsCenter'
import UsageCostTrend from './usageCostTrend.vue'
import SearchHeader from './searchHeader.vue'
import MetricsOverview from './metricsOverview.vue'
import { useUsageOverview } from './usageOverview.js'
import ViewHeader from './viewHeader.vue'
import SubTypeTabs from './subTypeTabs.vue'
import { parseUsageTrend, TREND_METRIC_FIELDS } from './usageTrend.js'
import TokenTrendChart from './tokenTrendChart.vue'

const emit = defineEmits(['changeUnit', 'snapshot'])
const feeTrend = ref([])
let usageRequest = 0
const props = defineProps({
  checkedMillion: {
    type: Boolean,
    default: false
  }
})

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const columns = computed(() => {
  if (subType.value === 'AUDIO_COMPREHENSION') {
    return getComprehensionColumns()
  } else {
    return getSynthesisColumns()
  }
})

// 指标总览 loading：仅由用量接口 getUsageInfo 控制
const usageLoading = ref(false)
// 表格 loading：仅由列表接口 getStatisticsList 控制
const tableLoading = ref(false)
// 图表 loading：仅由趋势接口 getTokenTrend 控制（当前子类型只请求 1 类趋势）
const chartLoading = ref(false)

// 刷新按钮加载态：仅由 refreshList 触发（查询/视图切换不驱动），其发起的全部请求结束后停止旋转
const refreshLoading = ref(false)
const anyLoading = computed(() => usageLoading.value || tableLoading.value || chartLoading.value)
watch(anyLoading, (loading) => {
  if (!loading) {
    refreshLoading.value = false
  }
})

const subTypeList = ref([
  { type: 'AUDIO_COMPREHENSION', name: t('explore.statisticsCenter.speechRecognition'), active: true },
  { type: 'AUDIO_GENERATION_TEXT', name: t('explore.statisticsCenter.speechSynthesis'), active: false }
])

// 语音模型 domainTypes 固定 SPEECH（模块级常量保证引用稳定，避免触发组件内 watch）
const SPEECH_DOMAIN_TYPES = ['SPEECH']
// 当前子类型：传入 SearchHeader，其内部 watch 会清空模型/服务商并重新拉取观测数据
const subType = ref(subTypeList.value[0]['type'])
// 筛选头部组件实例：searchForm/inferenceId/dateFormatString 由其 expose 提供
const searchHeaderRef = ref()

// 图表/列表视图切换：默认图表视图
const activeView = ref('chart')

// 趋势图表数据：语音识别=audio（秒）、语音合成=characters（万字符），当前子类型只请求对应 1 类
const tokenTrendData = ref({ timePoints: [], series: [] })
// 未筛选具体模型（全部模型）时，图表视图展示全量数据求和提示
const isAllModels = ref(true)

// 图表标题/单位随子类型切换：语音识别=处理语音时长（秒），语音合成=处理字符数（万字符）
const isComprehension = computed(() => subType.value === 'AUDIO_COMPREHENSION')
const voiceChartTitle = computed(() =>
  isComprehension.value ? t('explore.statisticsCenter.processedVoiceDuration') : t('explore.statisticsCenter.processedChars')
)
const voiceChartUnit = computed(() =>
  isComprehension.value ? t('explore.statisticsCenter.secondUnit') : t('explore.statisticsCenter.tenThousandChars')
)

// 拉取用量趋势：type 按子类型区分（语音识别=audio、语音合成=characters），与列表接口参数口径一致
const getTokenTrend = () => {
  const { searchForm, dateFormatString } = searchHeaderRef.value
  isAllModels.value = !searchForm.inferenceId?.length
  chartLoading.value = true
  queryTokenTrend({
    invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    allModels: Boolean(!searchForm.inferenceId?.length),
    inferenceId: searchForm.inferenceId,
    ramIds: searchForm.ramIds,
    domainTypes: SPEECH_DOMAIN_TYPES,
    provider: searchForm.provider || undefined,
    apiKey: searchForm.apiKeyId || undefined,
    granularity: searchForm.granularity,
    timePreset: searchForm.timePreset,
    subType: subType.value
  })
    .then((res) => {
      // 语音识别取 audioSeconds、语音合成取 characters；timeAxis 与 points 按索引对齐
      tokenTrendData.value = parseUsageTrend(res, isComprehension.value ? TREND_METRIC_FIELDS.audio : TREND_METRIC_FIELDS.characters)
    })
    .catch((err) => {
      console.log(err)
    })
    .finally(() => {
      chartLoading.value = false
    })
}

// 指标视角切换：更新 tab 高亮与 subType；清空模型/服务商并重新拉取由 SearchHeader 的 subType watch 处理
const onClickTab = (item) => {
  if (subType.value !== item.type) {
    subType.value = item.type
    subTypeList.value.forEach((s) => {
      s.active = s.type === item.type
    })
  }
}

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

const gotoDetail = (row) => {
  const { searchForm, dateFormatString } = searchHeaderRef.value
  router.push({
    name: 'statisticsVoiceCharts',
    query: {
      ramIds: searchForm.ramIds.length > 0 ? searchForm.ramIds.join('+') : [],
      inferenceId: row.inferenceId,
      invokeType: searchForm.invokeType,
      beginDate: dateFormatString(searchForm.beginDate),
      endDate: dateFormatString(searchForm.endDate),
      defaultPoolId: searchForm.defaultPoolId,
      subType: subType.value,
      provider: searchForm.provider || undefined,
      apiKey: searchForm.apiKeyId || undefined,
      granularity: searchForm.granularity
    }
  })
}

const usageSummary = ref(null)
const callingDetails = reactive({
  modelCount: '0',
  failedCalls: '0',
  totalCalls: '0',
  characters: '0',
  audioSeconds: '0'
})

const successfulCalls = computed(() => {
  const total = Number(callingDetails.totalCalls) || 0
  const failed = Number(callingDetails.failedCalls) || 0
  return Math.max(total - failed, 0)
})

// 语音处理指标随子类型切换：识别看处理语音时长（秒），合成看处理字符数（万字符）
const voiceMetric = computed(() => {
  if (subType.value === 'AUDIO_COMPREHENSION') {
    return {
      key: 'audioSeconds',
      label: t('explore.statisticsCenter.processedVoiceDuration'),
      value: callingDetails.audioSeconds || 0,
      unit: t('explore.statisticsCenter.secondUnit')
    }
  }
  // 后端 characters 已以「万字符」为单位返回，前端不再换算
  return {
    key: 'characters',
    label: t('explore.statisticsCenter.processedChars'),
    value: callingDetails.characters || 0,
    unit: t('explore.statisticsCenter.tenThousandChars')
  }
})

// 指标总览：调用指标 3 项 + 语音处理指标 1 项，传给 MetricsOverview 统一展示
const overviewMetrics = computed(() => [
  { key: 'modelCount', label: t('explore.statisticsCenter.calledModelCount'), value: callingDetails.modelCount, unit: t('explore.statisticsCenter.modelCountUnit') },
  { key: 'successCalls', label: t('explore.statisticsCenter.successfulCallCount'), value: successfulCalls.value, unit: t('explore.statisticsCenter.callCountUnit') },
  { key: 'failedCalls', label: t('explore.statisticsCenter.failedCallCount'), value: callingDetails.failedCalls || 0, unit: t('explore.statisticsCenter.callCountUnit') },
  voiceMetric.value
])

const overviewCards = useUsageOverview(overviewMetrics, usageSummary)

const getUsageInfo = () => {
  const { searchForm, dateFormatString } = searchHeaderRef.value
  const params = {
    domainTypes: SPEECH_DOMAIN_TYPES,
    subType: subType.value,
    invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    inferenceId: searchForm.inferenceId,
    ramIds: searchForm.ramIds,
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
        callingDetails.characters = res.characters || 0
        callingDetails.audioSeconds = res.audioSeconds || 0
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
    domainTypes: SPEECH_DOMAIN_TYPES,
    subType: subType.value,
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    inferenceId: searchForm.inferenceId,
    ramIds: searchForm.ramIds || [],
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

onMounted(() => {
  if (route.query.subType) {
    onClickTab({ type: route.query.subType })
  }
  getUsageInfo()
  getStatisticsList()
  getTokenTrend()
})
</script>

<style lang="scss" scoped>
.voice-subtype-tabs {
  display: inline-block;
  padding: 16px 0 0;
}

.chat-tab {
  margin-left: 24px;
  height: 36px;
  display: flex;
  justify-content: center;
}
.chat-tab.voice {
  margin-left: 0;
  height: 26px;
  font-size: 12px;
}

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

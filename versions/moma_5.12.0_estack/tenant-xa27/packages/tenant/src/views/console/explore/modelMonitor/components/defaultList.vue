<template>
  <div class="model-list">
    <SearchHeader
      ref="searchHeaderRef"
      :checked-million="checkedMillion"
      :domain-types="domainTypes"
      :refresh-loading="refreshLoading"
      @search="onSearch"
      @refresh="refreshList"
      @changeUnit="onChangeUnit"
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
        <UsageCostTrend :points="feeTrend" :breakdown="inProjectScope ? feeBreakdown : null" />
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
          <template #providerName="{ row }">
            <div class="metric-cell">
              {{ formatTableMetric(row, ['providerName', 'modelServiceProvider', 'serviceProvider', 'provider', 'providerNames'], 'text') }}
            </div>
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
                class="token-wrap"
                v-if="row.paidThinkTokens == null && row.paidNoThinkTokens == null && row.videoInputTokens == null && row.noVideoInputTokens == null"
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
                v-if="row.paidThinkTokens != null"
                class="token-wrap"
                style="display: flex; align-items: center"
              >
                <e-tag
                  dark
                  type="border"
                  >{{ $t('explore.statisticsCenter.thinkTag') }}</e-tag
                >
                <span v-if="row.paidThinkTokens > 0">{{ formatTokens(row.paidThinkTokens) }}{{ tokensUnit }} </span>
                <span v-else>--</span>
                <e-tooltip
                  v-if="row.chaThinkingMode === true"
                  placement="top"
                  :content="$t('explore.statisticsCenter.deepThinkingUsage')"
                >
                  <img
                    src="@/assets/img/experience/deepthink-statistics.svg"
                    width="15"
                  />
                </e-tooltip>
              </div>
              <div
                class="token-wrap"
                v-if="row.paidNoThinkTokens != null"
                style="display: flex; align-items: center"
              >
                <e-tag
                  dark
                  type="border"
                  >{{ $t('explore.statisticsCenter.nonThinkTag') }}</e-tag
                >
                <span v-if="row.paidNoThinkTokens > 0">{{ formatTokens(row.paidNoThinkTokens) }}{{ tokensUnit }} </span>
                <span v-else>--</span>
                <e-tooltip
                  v-if="row.chaThinkingMode === true"
                  placement="top"
                  :content="$t('explore.statisticsCenter.nonDeepThinkingUsage')"
                >
                  <img
                    src="@/assets/img/experience/no-deepthink-statistics.svg"
                    width="15"
                  />
                </e-tooltip>
              </div>
              <div
                v-if="row.videoInputTokens != null"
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
                class="token-wrap"
                v-if="row.noVideoInputTokens != null"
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
                v-if="row.videoInput1080pTokens != null"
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
                class="token-wrap"
                v-if="row.noVideoInput1080pTokens != null"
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
          <template #implicitCacheHitTokens="{ row }">
            <div class="metric-cell">
              {{
                formatTableMetric(
                  row,
                  ['implicitlyCacheTokens', 'implicitCacheHitTokens', 'implicitCachedTokens', 'cacheReadInputTokens', 'cacheHitTokens'],
                  'tokens'
                )
              }}
            </div>
          </template>
          <template #explicitCacheCreationTokens="{ row }">
            <div class="metric-cell">
              {{
                formatTableMetric(
                  row,
                  ['explicitCacheCreationTokens', 'explicitCacheCreateTokens', 'cacheCreationInputTokens', 'cacheCreationTokens'],
                  'tokens'
                )
              }}
            </div>
          </template>
          <template #explicitCacheHitTokens="{ row }">
            <div class="metric-cell">
              {{
                formatTableMetric(
                  row,
                  ['explicitCacheTokens', 'explicitCacheHitTokens', 'explicitCachedTokens', 'cacheReadTokens', 'cacheHitTokens'],
                  'tokens'
                )
              }}
            </div>
          </template>
          <template #implicitCacheHitRate="{ row }">
            <div class="metric-cell">
              {{ formatTableMetric(row, ['implicitCacheHitRate', 'implicitCacheHitRatio', 'implicitCacheRate'], 'percent') }}
            </div>
          </template>
          <template #explicitCacheHitRate="{ row }">
            <div class="metric-cell">
              {{ formatTableMetric(row, ['explicitCacheHitRate', 'explicitCacheHitRatio', 'explicitCacheRate'], 'percent') }}
            </div>
          </template>
          <template #averageRPM="{ row }">
            <div class="metric-cell">
              {{
                formatTableMetric(row, ['averageRPM', 'averageRpm', 'avgRPM', 'avgRpm', 'rpm', 'requestsPerMinute', 'avgRequestsPerMinute'], 'rpm')
              }}
            </div>
          </template>
          <template #averageTPM="{ row }">
            <div class="metric-cell">
              {{
                formatTableMetric(row, ['averageTPM', 'averageTpm', 'avgTPM', 'avgTpm', 'tpm', 'totalTokensPerMinute', 'avgTokensPerMinute'], 'tpm')
              }}
            </div>
          </template>
          <template #firstTokenLatency="{ row }">
            <div class="metric-cell">
              {{
                formatTableMetric(
                  row,
                  ['avgFirstTokenDuration', 'avgFirstTokenTime', 'firstTokenDuration', 'firstTokenTime', 'firstTokenLatency', 'ttft'],
                  'latency'
                )
              }}
            </div>
          </template>
          <template #sentenceTokenLatency="{ row }">
            <div class="metric-cell">
              {{
                formatTableMetric(
                  row,
                  ['avgResponseDuration', 'avgSentenceDuration', 'avgCompleteTime', 'sentenceTokenLatency', 'completeTime'],
                  'latency'
                )
              }}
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
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useTable } from './useTable.js'
import { queryDomainTypes } from '@/api/modelSquare'
import SearchHeader from './searchHeader.vue'
import MetricsOverview from './metricsOverview.vue'
import { useUsageOverview } from './usageOverview.js'
import ViewHeader from './viewHeader.vue'
import TokenTrendChart from './tokenTrendChart.vue'
import { parseUsageTrend, TREND_METRIC_FIELDS } from './usageTrend.js'
import { queryTokenUsage, queryStatisticsList, queryTokenTrend } from '@/api/statisticsCenter'
import UsageCostTrend from './usageCostTrend.vue'
import { getDomainTypeLabel } from '@/utils/common'

const { t } = useI18n()

const emit = defineEmits(['changeUnit', 'snapshot'])
const feeTrend = ref([])
const feeBreakdown = ref({ timePoints: [], series: [] })
let usageRequest = 0
let trendRequest = 0
const props = defineProps({
  checkedMillion: {
    type: Boolean,
    default: false
  },
  // 该分类对应的 domainTypes，由父组件按 tab 传入（language→TEXT / vision→MULTIMODEL / embedding→VECTOR+RERANK）
  domainTypes: {
    type: Array,
    default: () => ['TEXT']
  }
})

const router = useRouter()
const { columns } = new useTable()

// 筛选头部组件实例：searchForm/inferenceId/dateFormatString 由其 expose 提供
const searchHeaderRef = ref()

// 观测视图切换：默认图表视图，可点击切换列表视图
const activeView = ref('chart')

// Token 趋势图表数据：按 total/input/output 三类分别请求后通过 props 透传给图表组件
const createEmptyTrend = () => ({ timePoints: [], series: [] })
const tokenTrendData = ref({ total: createEmptyTrend(), input: createEmptyTrend(), output: createEmptyTrend() })
// 全局查看全部模型时合计，项目空间则按列表的模型维度展示。
const isAllModels = ref(true)
const inProjectScope = computed(() => router.currentRoute.value.query.scope === 'project')

// 图表单位文案：随千/百万 Tokens 切换
const trendUnitText = computed(() =>
  props.checkedMillion ? t('explore.statisticsCenter.millionTokens') : t('explore.statisticsCenter.thousandTokens')
)

// 三个区块各自维护 loading：指标总览 / 图表 / 表格，互不影响
const usageLoading = ref(false)
const tableLoading = ref(false)

// 图表 loading：total/input/output 三个趋势请求各自控制对应图表的加载态
const chartLoading = reactive({ total: false, input: false, output: false })

// 刷新按钮加载态：仅由 refreshList 触发（查询/视图切换不驱动），其发起的全部请求结束后停止旋转
const refreshLoading = ref(false)
const anyLoading = computed(() => usageLoading.value || tableLoading.value || chartLoading.total || chartLoading.input || chartLoading.output)
watch(anyLoading, (loading) => {
  if (!loading) {
    refreshLoading.value = false
  }
})

// 拉取 Token 用量趋势：begin/end 在非自定义 timePreset 下传空串，与列表接口参数口径一致
// type 区分总Token数/输入Tokens/输出Tokens 三张图，同参并发请求
const getTokenTrend = () => {
  const { searchForm, dateFormatString } = searchHeaderRef.value
  const request = ++trendRequest
  isAllModels.value = !inProjectScope.value && !searchForm.inferenceId?.length
  const baseParams = {
    invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    allModels: isAllModels.value,
    inferenceId: searchForm.inferenceId,
    ramIds: searchForm.ramIds,
    domainTypes: props.domainTypes,
    provider: searchForm.provider || undefined,
    apiKey: searchForm.apiKeyId || undefined,
    granularity: searchForm.granularity,
    timePreset: searchForm.timePreset
  }
  ;['total', 'input', 'output'].forEach((type) => {
    chartLoading[type] = true
    queryTokenTrend({ ...baseParams, type })
      .then((res) => {
        if (request !== trendRequest) return
        // 新接口一次返回全部指标列，按图表类型取对应字段；timeAxis 与 points 按索引对齐
        tokenTrendData.value[type] = parseUsageTrend(res, TREND_METRIC_FIELDS[type])
        if (type === 'total' && inProjectScope.value) feeBreakdown.value = parseUsageTrend(res, 'cost')
      })
      .catch((err) => {
        console.log(err)
      })
      .finally(() => {
        if (request === trendRequest) chartLoading[type] = false
      })
  })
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

const tokensUnit = computed(() => {
  if (props.checkedMillion) {
    return t('explore.statisticsCenter.millionTokens')
  } else {
    return t('explore.statisticsCenter.thousandTokens')
  }
})

const formatTableMetric = (row, keys, type = 'number') => {
  const key = keys.find((item) => row?.[item] !== undefined && row?.[item] !== null && row?.[item] !== '')
  if (!key) {
    return '--'
  }

  const value = row[key]
  if (type === 'text') {
    return Array.isArray(value) ? value.filter(Boolean).join(', ') || '--' : value
  }
  if (type === 'tokens') {
    return formatTokens(value) === 0 ? '--' : `${formatTokens(value)}${tokensUnit.value}`
  }
  if (type === 'percent') {
    const alreadyPercent = typeof value === 'string' && value.includes('%')
    const num = Number(typeof value === 'string' ? value.replace(/%/g, '').trim() : value)
    const percent = alreadyPercent ? num : Math.abs(num) <= 1 ? num * 100 : num
    return Number.isFinite(percent) ? `${percent.toFixed(2)}%` : '--'
  }
  if (type === 'latency') {
    return Number.isFinite(Number(value)) ? `${Number(value).toFixed(0)} ms` : '--'
  }
  // 平均RPM/平均TPM：保留四位小数
  if (type === 'rpm' || type === 'tpm') {
    return Number.isFinite(Number(value)) ? Number(value).toFixed(4) : '--'
  }
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(2) : '--'
}

// 模型类型文案统一走 @/utils/common getDomainTypeLabel（shared 注册表按当前语言本地化；
// 后端 domain-types 仅返回中文描述，留作未登记值的回退）
const domainTypeLabel = (row) => getDomainTypeLabel(row.domainType, domainTypeMap)

const gotoDetail = (row) => {
  const { searchForm, dateFormatString } = searchHeaderRef.value
  router.push({
    name: 'statisticsChats',
    query: {
      ramIds: searchForm.ramIds.length > 0 ? searchForm.ramIds.join('+') : [],
      inferenceId: searchForm.inferenceId,
      invokeType: searchForm.invokeType,
      beginDate: dateFormatString(searchForm.beginDate),
      endDate: dateFormatString(searchForm.endDate),
      defaultPoolId: searchForm.defaultPoolId,
      provider: searchForm.provider || undefined,
      apiKey: searchForm.apiKeyId || undefined,
      granularity: searchForm.granularity,
      // 深度思考开关：后端按行返回 chaThinkingMode（true/false），趋势接口无此字段，
      // 故经 URL 传给详情页控制"深度思考输出/非深度思考输出"两根线的显隐。
      // 注意：vue-router 4 会省略 query 中的 false/null/undefined，故字符串化后传值。
      chaThinkingMode: row.chaThinkingMode === true ? 'true' : row.chaThinkingMode === false ? 'false' : undefined
    }
  })
}

const usageSummary = ref(null)
const callingDetails = reactive({
  modelCount: '0',
  failedCalls: '0',
  totalCalls: '0',
  totalTokens: '0',
  promptTokens: '0',
  completionTokens: '0',
  avgTokensPerRequest: null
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

// 指标总览：调用指标 3 项 + Token 指标 4 项，传给 MetricsOverview 统一展示
const overviewMetrics = computed(() => [
  { key: 'modelCount', label: t('explore.statisticsCenter.calledModelCount'), value: callingDetails.modelCount, unit: t('explore.statisticsCenter.modelCountUnit') },
  { key: 'successCalls', label: t('explore.statisticsCenter.successfulCallCount'), value: successfulCalls.value, unit: t('explore.statisticsCenter.callCountUnit') },
  { key: 'failedCalls', label: t('explore.statisticsCenter.failedCallCount'), value: callingDetails.failedCalls || 0, unit: t('explore.statisticsCenter.callCountUnit') },
  ...tokenMetrics.value
])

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
    domainTypes: props.domainTypes,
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
        callingDetails.promptTokens = res.promptTokens || 0
        callingDetails.completionTokens = res.completionTokens || 0
        callingDetails.avgTokensPerRequest = res.avgTokensPerRequest ?? null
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
    ramIds: searchForm.ramIds,
    domainTypes: props.domainTypes,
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
.chat-tab {
  margin-left: 24px;
  width: 220px;
  height: 36px;
}

.tab-container {
  background: #f6f7fb;
  display: flex;
  align-items: center;
  border-radius: 4px;
  .tab-item {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 70px;
    margin: 4px;
    height: 30px;
    border-radius: 4px;
    cursor: pointer;
    text-align: center;
    &:hover {
      color: #4787ff;
    }
    &.active {
      background: #fff;
      font-weight: 500;
      color: #1a6aff;
    }
  }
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
    white-space: nowrap;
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

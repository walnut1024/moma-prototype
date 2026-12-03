<template>
  <div class="right-container">
    <div class="content">
      <e-alert type="info"> {{ $t('smartRoute.statistics.delayNotice') }} </e-alert>
      <div class="search-header">
        <div class="search-row">
          <e-form
            ref="searchFormRef"
            label-position="left"
            :model="searchForm"
            :inline="true"
            class="search-form"
          >
            <e-formItem
              :label="$t('smartRoute.statistics.modelName')"
              prop="inferenceName"
              :label-width="75"
            >
              <e-select
                v-model="searchForm.inferenceName"
                @on-change="onChangePoolId"
                clearable
                multiple
                style="width: 300px"
              >
                <e-option
                  v-for="item in props.modelList"
                  :value="item"
                  :key="item"
                  >{{ item }}
                </e-option>
              </e-select>
            </e-formItem>
            <e-formItem
              :label="$t('smartRoute.statistics.dateRange')"
              prop="date"
              :label-width="100"
            >
              <e-date-picker
                ref="datePickerRef"
                :model-value="[searchForm.beginDate, searchForm.endDate]"
                type="daterange"
                :placeholder="$t('smartRoute.statistics.datePlaceholder')"
                :options="options"
                separator=" - "
                :clearable="false"
                @on-change="onDateChange"
                style="width: 290px"
              ></e-date-picker>
            </e-formItem>
          </e-form>
        </div>
      </div>
      <div class="metrics-block">
        <div class="block-title metrics-title">
          <div class="border" />
          <span class="title">{{ $t('smartRoute.detail.callMetrics') }}</span>
        </div>
        <div class="overview-content">
          <div class="overview-item">
            <div class="overview-info">
              <div class="label">{{ $t('smartRoute.statistics.totalCalls') }}</div>
              <div class="detail">
                <div class="value">{{ formatNumber(callingDetails.totalCalls) }}</div>
                <div class="unit">{{ $t('smartRoute.statistics.unitTimes') }}</div>
              </div>
            </div>
            <img
              :src="totalUsageCountIcon"
              class="overview-icon"
              alt=""
            />
          </div>
          <div class="overview-item">
            <div class="overview-info">
              <div class="label">{{ $t('smartRoute.statistics.failedCalls') }}</div>
              <div class="detail">
                <div class="value">{{ formatNumber(callingDetails.failedCalls) }}</div>
                <div class="unit">{{ $t('smartRoute.statistics.unitTimes') }}</div>
              </div>
            </div>
            <img
              :src="callFailedCountIcon"
              class="overview-icon"
              alt=""
            />
          </div>
          <div class="overview-item">
            <div class="overview-info">
              <div class="label">{{ $t('smartRoute.statistics.totalTokens') }}</div>
              <div class="detail">
                <div class="value">{{ formatTokens(callingDetails.totalTokens || 0) }}</div>
                <div class="unit">{{ $t('smartRoute.statistics.unitKTokens') }}</div>
              </div>
            </div>
            <img
              :src="totalCostSavingsIcon"
              class="overview-icon"
              alt=""
            />
          </div>
        </div>
      </div>
      <div class="chart-warpper">
        <!-- 模型调用指标 -->
        <div
          class="title-header"
          v-if="modelChartList.length > 0"
        >
          <div class="title">
            <div class="cus-icon"></div>
            <span>{{ $t('smartRoute.statistics.modelCall') }}</span>
          </div>
          <div
            class="refresh"
            @click="refreshModel"
          >
            <e-icon
              type="refresh"
              size="18"
            >
            </e-icon>
          </div>
        </div>
        <div
          class="charts"
          v-if="modelChartList.length > 0"
        >
          <div
            v-for="(chart, index) in modelChartList"
            :key="index"
            :class="['chart', chart.isSpecial ? 'special' : '']"
          >
            <div class="list-header">
              <div class="title-wrapper">
                <ChartTitleIcon />
                <SubTitle
                  :title="chart.title"
                  show-tip
                  :tip="chart.tip"
                />
              </div>
            </div>
            <div>
              <div class="chart-container">
                <div
                  class="chat-expand"
                  @click="toggleModelFullscreen(index)"
                >
                  <e-icon
                    v-if="!chart.isSpecial"
                    type="fullsreen"
                    size="20"
                    color="rgb(92, 106, 135)"
                  />
                  <img
                    v-if="chart.isSpecial"
                    src="@/assets/img/small-screen.svg"
                  />
                </div>
                <TokensChart
                  ref="modelChartRefs"
                  :data="chart.data"
                  :data-yaxis="chart.dataYaxis"
                  :legend="chart.legend"
                  :color="chart.color"
                  :unit="searchForm[chart.granularityKey]"
                  :tooltip-unit="chart.tooltipUnit"
                  :chart-id="chart.chartId"
                  :show-tooltip-time="chart.showTooltipTime"
                />
              </div>
            </div>
          </div>
        </div>
        <!-- 调用性能指标 -->
        <div
          class="title-header"
          v-if="performanceChartList.length > 0"
        >
          <div class="title">
            <div class="cus-icon"></div>
            <span>{{ $t('smartRoute.statistics.callPerformance') }}</span>
          </div>
          <div
            class="refresh"
            @click="refreshModel"
          >
            <e-icon
              type="refresh"
              size="18"
            >
            </e-icon>
          </div>
        </div>
        <div
          class="charts"
          v-if="performanceChartList.length > 0"
        >
          <div
            v-for="(chart, index) in performanceChartList"
            :key="index"
            :class="['chart', chart.isSpecial ? 'special' : '']"
          >
            <div class="list-header">
              <div class="title-wrapper">
                <ChartTitleIcon :kind="chart.titleIcon" />
                <SubTitle
                  :title="chart.title"
                  show-tip
                  :tip="chart.tip"
                />
              </div>
            </div>
            <div>
              <div class="chart-container">
                <div
                  class="chat-expand"
                  @click="togglePerformerceFullscreen(index)"
                >
                  <e-icon
                    v-if="!chart.isSpecial"
                    type="fullsreen"
                    size="20"
                    color="rgb(92, 106, 135)"
                  />
                  <img
                    v-if="chart.isSpecial"
                    src="@/assets/img/small-screen.svg"
                  />
                </div>
                <TokensChart
                  ref="performChartRefs"
                  :data="chart.data"
                  :data-yaxis="chart.dataYaxis"
                  :legend="chart.legend"
                  :color="chart.color"
                  :unit="searchForm[chart.granularityKey]"
                  :tooltip-unit="chart.tooltipUnit"
                  :chart-id="chart.chartId"
                  :show-tooltip-time="chart.showTooltipTime"
                  :show-symbol="chart.showSymbol"
                />
              </div>
            </div>
          </div>
        </div>
        <!-- 异常调用分析 -->
        <div
          class="title-header"
          v-if="errorChartList.length > 0"
        >
          <div class="title">
            <div class="cus-icon"></div>
            <span>{{ $t('smartRoute.statistics.errorAnalysis') }}</span>
          </div>
          <div
            class="refresh"
            @click="refreshModel"
          >
            <e-icon
              type="refresh"
              size="18"
            >
            </e-icon>
          </div>
        </div>
        <div class="charts">
          <div
            v-for="(chart, index) in errorChartList"
            :key="index"
            :class="['chart', chart.isSpecial ? 'special' : '']"
          >
            <div class="list-header">
              <div class="title-wrapper">
                <ChartTitleIcon />
                <SubTitle
                  :title="chart.title"
                  show-tip
                  :tip="chart.tip"
                />
              </div>
            </div>
            <div>
              <div class="chart-container">
                <div
                  class="chat-expand"
                  @click="toggleErrorFullscreen(index)"
                >
                  <e-icon
                    v-if="!chart.isSpecial"
                    type="fullsreen"
                    size="20"
                    color="rgb(92, 106, 135)"
                  />
                  <img
                    v-if="chart.isSpecial"
                    src="@/assets/img/small-screen.svg"
                  />
                </div>
                <TokensChart
                  ref="errorChartRefs"
                  :data="chart.data"
                  :data-yaxis="chart.dataYaxis"
                  :legend="chart.legend"
                  :color="chart.color"
                  :unit="searchForm[chart.granularityKey]"
                  :tooltip-unit="chart.tooltipUnit"
                  :chart-id="chart.chartId"
                  :show-tooltip-time="chart.showTooltipTime"
                  :show-symbol="chart.showSymbol"
                />
              </div>
            </div>
          </div>
          <div
            class="chart"
            v-if="errorChartList.length > 0 && buildChannelData.length > 0"
          >
            <div class="list-header">
              <div class="title-wrapper">
                <ChartTitleIcon kind="distribution" />
                <SubTitle
                  :title="$t('smartRoute.statistics.chartTitles.errorDistribution')"
                  show-tip
                  :tip="$t('smartRoute.statistics.errorDistributionTip.line5xx') + '\n' + $t('smartRoute.statistics.errorDistributionTip.line4xx')"
                />
              </div>
            </div>
            <div class="chart-container">
              <div class="pie-wrapper">
                <div class="pie-chart">
                  <PieChart
                    :data="buildChannelData"
                    :color="buildChannelColors"
                    :total-title="$t('smartRoute.statistics.chartTitles.errorDistribution')"
                    :unit="$t('smartRoute.statistics.tooltipUnits.times')"
                  />
                </div>
                <div class="pie-legend">
                  <PieLegend
                    :data="buildChannelData"
                    :color="buildChannelColors"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getSmartRoutingUsageByDay, getSmartRoutingUsageByHour } from '@/api/smartRoute'
import { queryPlatformInferences } from '@/api/statisticsCenter'
import dayjs from 'dayjs'
import TokensChart from '@/views/console/explore/statisticsCenter/components/ChartView'
import SubTitle from '@/views/console/explore/statisticsCenter/components/subTitle.vue'
import ChartTitleIcon from '@/views/console/components/ChartTitleIcon.vue'
import PieChart from '@/views/console/explore/statisticsCenter/components/pieChart.vue'
import PieLegend from '@/views/console/explore/statisticsCenter/components/pieLegend.vue'
import totalUsageCountIcon from '@/assets/img/smartRoute/total-usage-count.svg'
import callFailedCountIcon from '@/assets/img/smartRoute/call-failed-count.svg'
import totalCostSavingsIcon from '@/assets/img/smartRoute/total-cost-savings.svg'

const props = defineProps({
  modelList: {
    type: Array,
    default: () => []
  },
  endpoint: {
    type: String,
    default: ''
  }
})
const route = useRoute()
const { t } = useI18n()
const modelChartRefs = ref([])
const performChartRefs = ref([])
const errorChartRefs = ref([])
const searchFormRef = ref()
const datePickerRef = ref()

const currentPoolId = computed(() => route.query.poolId || sessionStorage.getItem('pool_id') || '')

const searchForm = reactive({
  beginDate: route.query.beginDate,
  endDate: route.query.endDate,
  invokeType: route.query.invokeType,
  inferenceId: route.query.inferenceId,
  ramIds: route.query.ramIds?.length > 0 ? route.query.ramIds.split('+') : [],
  callGranularity: 'day',
  tokensGranularity: 'day',
  avgTokensGranularity: 'day',
  firstTokensGranularity: 'day',
  avgResGranularity: 'day',
  errorGranularity: 'day',
  defaultPoolId: currentPoolId.value,
  inferenceName: []
})

const dateFormatString = (date) => {
  return dayjs(date).format('YYYY-MM-DDTHH:mm:ss')
}
const rangeStart = ref('')
const rangeEnd = ref('')

const isEnableDate = (date) => {
  const today = new Date()
  if (date && date.valueOf() > today.valueOf()) {
    return false
  }
  if (rangeStart.value) {
    return !(dayjs(date).isBefore(rangeStart.value) || dayjs(date).isAfter(rangeEnd.value))
  }
  return true
}

const options = computed(() => ({
  disabledDate(date) {
    return !isEnableDate(date)
  }
}))

const buildChannelData = ref([])
const buildChannelColors = ['rgba(255, 187, 3)', 'rgba(240, 3, 20)', 'rgb(155, 95, 255)']
const thinkingModeSwitchSupported = ref(false)
const getInferenceName = (targetId) => {
  if (!targetId) return ''

  const matchedItem = inferenceList.value.find((item) => item.inferenceId === targetId)
  thinkingModeSwitchSupported.value = matchedItem?.thinkingModeSwitchSupported || false
  return matchedItem ? matchedItem.inferenceName : '--'
}

const modelIsSpecialList = ref([false, false, false])
const performanceIsSpecialList = ref([false, false, false, false, false])
const errorIsSpecialList = ref([false])

const toggleModelFullscreen = (chartIndex) => {
  modelIsSpecialList.value[chartIndex] = !modelIsSpecialList.value[chartIndex]

  nextTick(() => {
    const currentChartRef = modelChartRefs.value[chartIndex]
    if (currentChartRef) {
      currentChartRef.resizeChart()
    }
  })
}
const togglePerformerceFullscreen = (chartIndex) => {
  performanceIsSpecialList.value[chartIndex] = !performanceIsSpecialList.value[chartIndex]

  nextTick(() => {
    const currentChartRef = performChartRefs.value[chartIndex]
    if (currentChartRef) {
      currentChartRef.resizeChart()
    }
  })
}
const toggleErrorFullscreen = (chartIndex) => {
  errorIsSpecialList.value[chartIndex] = !errorIsSpecialList.value[chartIndex]

  nextTick(() => {
    const currentChartRef = errorChartRefs.value[chartIndex]
    if (currentChartRef) {
      currentChartRef.resizeChart()
    }
  })
}

const refreshModel = () => {
  getStatisticsByDay()
  getStatisticsByHour()
}
watch(
  () => datePickerRef.value?.$refs.pickerPanel.rangeState.from,
  (val) => {
    const middle = dayjs(val)
    rangeStart.value = middle.add(-89, 'day')
    rangeEnd.value = middle.add(89, 'day')
  }
)

watch(
  () => searchForm.ramIds,
  (val) => {
    getStatisticsByDay()
    getStatisticsByHour()
  },
  { deep: true }
)

watch(
  () => searchForm.inferenceId,
  () => {
    getStatisticsByDay()
    getStatisticsByHour()
  }
)

watch(
  () => searchForm.invokeType,
  () => {
    getStatisticsByDay()
    getStatisticsByHour()
  }
)

watch(
  () => [searchForm.beginDate, searchForm.endDate],
  ([newBegin, newEnd]) => {
    if (newBegin && newEnd) {
      const isSameDay = newBegin === newEnd
      const granularity = isSameDay ? 'hour' : 'day'
      searchForm.callGranularity = granularity
      searchForm.tokensGranularity = granularity
      searchForm.avgTokensGranularity = granularity
      searchForm.firstTokensGranularity = granularity
      searchForm.avgResGranularity = granularity
      searchForm.otpsGranularity = granularity
      searchForm.rpmGranularity = granularity
      searchForm.tpmGranularity = granularity
      searchForm.errorGranularity = granularity
    }
  },
  { immediate: true }
)

const onDateChange = (dateRange) => {
  searchForm.beginDate = dateRange[0]
  searchForm.endDate = dateRange[1]

  getStatisticsByDay()
  getStatisticsByHour()
}

const inferenceList = ref([])

const getModelList = () => {
  queryPlatformInferences()
    .then((res) => {
      if (res.length) {
        inferenceList.value = res
      }
    })
    .catch(() => {
      console.log('queryPlatformInferences error')
    })
}

const onClickTab = (item, list, key) => {
  if (searchForm[key] !== item.type) {
    searchForm[key] = item.type
    list.map((s) => {
      s.active = s.type === item.type
      return s
    })
  }
}

const formatTokens = (num) => {
  if (!num) {
    return 0
  }
  return parseFloat(num).toFixed(3)
}

const formatNumber = (num) => Number(num || 0).toLocaleString()

const callingDetails = reactive({
  failedCalls: '0',
  totalCalls: '0',
  totalTokens: '0'
})
const statisticsDayList = ref([])
const statisticsHourList = ref([])

const getStatisticsByDay = () => {
  const beginTime = dateFormatString(searchForm.beginDate)
  const endTime = dayjs(searchForm.endDate).format('YYYY-MM-DD') + 'T23:59:59'
  const params = {
    modelNames: searchForm.inferenceName,
    beginTime,
    endTime,
    ramIds: [],
    poolId: searchForm.defaultPoolId,
    endpoint: [props.endpoint]
  }
  getSmartRoutingUsageByDay(params)
    .then((res) => {
      if (res) {
        statisticsDayList.value = res?.trends || []
      }
    })
    .catch((err) => {
      console.log(err)
    })
}

const isToday = (date) => {
  return dayjs(date).format('YYYY-MM-DD') === dayjs(new Date()).format('YYYY-MM-DD')
}

const getStatisticsByHour = () => {
  const beginTime = dayjs(searchForm.beginDate).format('YYYY-MM-DD') + 'T00:00:00'
  let endTime = dayjs(searchForm.endDate).format('YYYY-MM-DD')
  if (isToday(searchForm.endDate)) {
    endTime = dateFormatString(new Date())
  } else {
    endTime += 'T23:59:59'
  }

  const params = {
    modelNames: searchForm.inferenceName,
    beginTime,
    endTime,
    ramIds: [],
    poolId: searchForm.defaultPoolId,
    endpoint: [props.endpoint]
  }

  getSmartRoutingUsageByHour(params)
    .then((res) => {
      if (res) {
        statisticsHourList.value = res?.trends || []
        callingDetails.failedCalls = res.overview.totalFailedCalls || 0
        callingDetails.totalCalls = res.overview.totalCalls || 0
        callingDetails.totalTokens = res.overview.totalTokens || 0
      }
    })
    .catch((err) => {
      console.log(err)
    })
}
const channelMap = computed(() => ({
  call4xxTimes: '4xx',
  call5xxTimes: '5xx',
  callOtherTimes: t('smartRoute.statistics.channelMap.callOther')
}))
const ratioMap = {
  call4xxTimes: 'call4xxRatio',
  call5xxTimes: 'call5xxRatio',
  callOtherTimes: 'callOtherRatio',
  call2xxTimes: 'call2xxRatio'
}

const callData = computed(() => {
  if (searchForm.callGranularity === 'day') {
    return statisticsDayList.value.map((item) => item.x.substr(0, 10))
  } else {
    return statisticsHourList.value.map((item) => item.x.substr(5))
  }
})

const callDataYaxis = computed(() => {
  let totalList = []
  let failedList = []
  if (searchForm.callGranularity === 'day') {
    totalList = statisticsDayList.value.map((item) => {
      return item.y.totalCalls
    })
    failedList = statisticsDayList.value.map((item) => {
      return item.y.failedCalls
    })
  } else {
    totalList = statisticsHourList.value.map((item) => {
      return item.y.totalCalls
    })
    failedList = statisticsHourList.value.map((item) => {
      return item.y.failedCalls
    })
  }

  return [totalList, failedList]
})

const callLegend = computed(() => [t('smartRoute.statistics.legends.totalCallVolume'), t('smartRoute.statistics.legends.failedCallVolume')])
const callColor = ['rgb(26, 106, 255)', 'rgb(240, 3, 20)']

const tokensData = computed(() => {
  if (searchForm.tokensGranularity === 'day') {
    return statisticsDayList.value.map((item) => item.x.substr(0, 10))
  } else {
    return statisticsHourList.value.map((item) => item.x.substr(5))
  }
})

const avgTokensData = computed(() => {
  if (searchForm.avgTokensGranularity === 'day') {
    return statisticsDayList.value.map((item) => item.x.substr(0, 10))
  } else {
    return statisticsHourList.value.map((item) => item.x.substr(5))
  }
})

const tokensYaxis = computed(() => {
  let tokensList = []
  let inputToken = []
  let outputToken = []
  let paidThinkTokensList = []
  let paidNoThinkTokensList = []
  if (searchForm.tokensGranularity === 'day') {
    tokensList = statisticsDayList.value.map((item) => {
      return (item.y.totalTokens ? item.y.totalTokens : 0).toFixed(3)
    })
    inputToken = statisticsDayList.value.map((item) => {
      return (item.y.promptTokens ? item.y.promptTokens : 0).toFixed(3)
    })
    outputToken = statisticsDayList.value.map((item) => {
      return (item.y.completionTokens ? item.y.completionTokens : 0).toFixed(3)
    })
    paidThinkTokensList = statisticsDayList.value.map((item) => {
      return (item.y.paidThinkTokens ? item.y.paidThinkTokens : 0).toFixed(3)
    })
    paidNoThinkTokensList = statisticsDayList.value.map((item) => {
      return (item.y.paidNoThinkTokens ? item.y.paidNoThinkTokens : 0).toFixed(3)
    })
  } else {
    tokensList = statisticsHourList.value.map((item) => {
      return (item.y.totalTokens ? item.y.totalTokens : 0).toFixed(3)
    })
    inputToken = statisticsHourList.value.map((item) => {
      return (item.y.promptTokens ? item.y.promptTokens : 0).toFixed(3)
    })
    outputToken = statisticsHourList.value.map((item) => {
      return (item.y.completionTokens ? item.y.completionTokens : 0).toFixed(3)
    })
    paidThinkTokensList = statisticsHourList.value.map((item) => {
      return (item.y.paidThinkTokens ? item.y.paidThinkTokens : 0).toFixed(3)
    })
    paidNoThinkTokensList = statisticsHourList.value.map((item) => {
      return (item.y.paidNoThinkTokens ? item.y.paidNoThinkTokens : 0).toFixed(3)
    })
  }

  return thinkingModeSwitchSupported.value
    ? [tokensList, inputToken, outputToken, paidThinkTokensList, paidNoThinkTokensList]
    : [tokensList, inputToken, outputToken]
})

const tokensLegend = computed(() => {
  return thinkingModeSwitchSupported.value
    ? [
        t('smartRoute.statistics.legends.total'),
        t('smartRoute.statistics.legends.inputTokens'),
        t('smartRoute.statistics.legends.outputTokens'),
        t('smartRoute.statistics.legends.thinkTokens'),
        t('smartRoute.statistics.legends.noThinkTokens')
      ]
    : [t('smartRoute.statistics.legends.total'), t('smartRoute.statistics.legends.inputTokens'), t('smartRoute.statistics.legends.outputTokens')]
})
const tokensColor = ['rgb(26, 106, 255)', 'rgb(155, 95, 255)', 'rgb(0, 167, 6)', 'rgb(255, 102, 0)', 'rgb(255, 193, 7)']

const avgTokensYaxis = computed(() => {
  let avginputToken = []
  let avgoutputToken = []
  if (searchForm.avgTokensGranularity === 'day') {
    avginputToken = statisticsDayList.value.map((item) => {
      return (item.y.avgPromptTokens ? item.y.avgPromptTokens : 0).toFixed(3)
    })
    avgoutputToken = statisticsDayList.value.map((item) => {
      return (item.y.avgCompletionTokens ? item.y.avgCompletionTokens : 0).toFixed(3)
    })
  } else {
    avginputToken = statisticsHourList.value.map((item) => {
      return (item.y.avgPromptTokens ? item.y.avgPromptTokens : 0).toFixed(3)
    })
    avgoutputToken = statisticsHourList.value.map((item) => {
      return (item.y.avgCompletionTokens ? item.y.avgCompletionTokens : 0).toFixed(3)
    })
  }

  return [avginputToken, avgoutputToken]
})
const avgTokensLegend = computed(() => [t('smartRoute.statistics.legends.avgInputTokens'), t('smartRoute.statistics.legends.avgOutputTokens')])
const avgTokensColor = ['rgb(155, 95, 255)', 'rgb(0, 167, 6)']

const firstTokensLegend = computed(() => [t('smartRoute.statistics.legends.avgDelay')])
const firstTokensColor = ['rgb(26, 106, 255)']

const firstTokensData = computed(() => {
  if (searchForm.firstTokensGranularity === 'day') {
    return statisticsDayList.value.map((item) => item.x.substr(0, 10))
  } else {
    return statisticsHourList.value.map((item) => item.x.substr(5))
  }
})

const firstTokensYaxis = computed(() => {
  let firstToken = []

  if (searchForm.firstTokensGranularity === 'day') {
    firstToken = statisticsDayList.value.map((item) => {
      return item.y.avgFirstTokenDuration == null ? null : item.y.avgFirstTokenDuration
    })
  } else {
    firstToken = statisticsHourList.value.map((item) => {
      return item.y.avgFirstTokenDuration == null ? null : item.y.avgFirstTokenDuration
    })
  }
  const allNull = firstToken.every((item) => item === null)
  return allNull ? [] : [firstToken]
})

const avgResLegend = computed(() => [t('smartRoute.statistics.legends.avgResponse')])
const avgResTokensColor = ['rgb(26, 106, 255)']

const avgResData = computed(() => {
  if (searchForm.avgResGranularity === 'day') {
    return statisticsDayList.value.map((item) => item.x.substr(0, 10))
  } else {
    return statisticsHourList.value.map((item) => item.x.substr(5))
  }
})

const avgResYaxis = computed(() => {
  let avgRes = []

  if (searchForm.avgResGranularity === 'day') {
    avgRes = statisticsDayList.value.map((item) => {
      return item.y.avgResponseDuration == null ? null : item.y.avgResponseDuration
    })
  } else {
    avgRes = statisticsHourList.value.map((item) => {
      return item.y.avgResponseDuration == null ? null : item.y.avgResponseDuration
    })
  }
  const allNull = avgRes.every((item) => item === null)
  return allNull ? [] : [avgRes]
})

const otpsLegend = computed(() => [t('smartRoute.statistics.legends.otps')])
const otpsColor = ['rgb(26, 106, 255)']
const otpsData = computed(() => {
  if (searchForm.otpsGranularity === 'day') {
    return statisticsDayList.value.map((item) => item.x.substr(0, 10))
  } else {
    return statisticsHourList.value.map((item) => item.x.substr(5))
  }
})

const otpsDataYaxis = computed(() => {
  let avgRes = []

  if (searchForm.otpsGranularity === 'day') {
    avgRes = statisticsDayList.value.map((item) => {
      return item.y.completionTokensPerSecond == null ? null : item.y.completionTokensPerSecond
    })
  } else {
    avgRes = statisticsHourList.value.map((item) => {
      return item.y.completionTokensPerSecond == null ? null : item.y.completionTokensPerSecond
    })
  }
  const allNull = avgRes.every((item) => item === null)
  return allNull ? [] : [avgRes]
})

const rpmLegend = computed(() => [t('smartRoute.statistics.legends.rpm')])
const rpmColor = ['rgb(26, 106, 255)']
const rpmData = computed(() => {
  if (searchForm.rpmGranularity === 'day') {
    return statisticsDayList.value.map((item) => item.x.substr(0, 10))
  } else {
    return statisticsHourList.value.map((item) => item.x.substr(5))
  }
})

const rpmYaxis = computed(() => {
  let rpm = []

  if (searchForm.rpmGranularity === 'day') {
    rpm = statisticsDayList.value.map((item) => {
      return item.y.requestsPerMinute == null ? null : item.y.requestsPerMinute
    })
  } else {
    rpm = statisticsHourList.value.map((item) => {
      return item.y.requestsPerMinute == null ? null : item.y.requestsPerMinute
    })
  }
  const allNull = rpm.every((item) => item === null)
  return allNull ? [] : [rpm]
})

const tpmLegend = computed(() => [
  t('smartRoute.statistics.legends.tpmTotal'),
  t('smartRoute.statistics.legends.tpmInput'),
  t('smartRoute.statistics.legends.tpmOutput')
])
const tpmColor = ['rgb(26, 106, 255)', 'rgb(155, 95, 255)', 'rgb(0, 167, 6)']
const tpmData = computed(() => {
  if (searchForm.tpmGranularity === 'day') {
    return statisticsDayList.value.map((item) => item.x.substr(0, 10))
  } else {
    return statisticsHourList.value.map((item) => item.x.substr(5))
  }
})

const tpmYaxis = computed(() => {
  let total = []
  let input = []
  let output = []

  if (searchForm.tpmGranularity === 'day') {
    total = statisticsDayList.value.map((item) => {
      return item.y.totalTokensPerMinute == null ? null : item.y.totalTokensPerMinute
    })
    input = statisticsDayList.value.map((item) => {
      return item.y.promptTokensPerMinute == null ? null : item.y.promptTokensPerMinute
    })
    output = statisticsDayList.value.map((item) => {
      return item.y.completionTokensPerMinute == null ? null : item.y.completionTokensPerMinute
    })
  } else {
    total = statisticsHourList.value.map((item) => {
      return item.y.totalTokensPerMinute == null ? null : item.y.totalTokensPerMinute
    })
    input = statisticsHourList.value.map((item) => {
      return item.y.promptTokensPerMinute == null ? null : item.y.promptTokensPerMinute
    })
    output = statisticsHourList.value.map((item) => {
      return item.y.completionTokensPerMinute == null ? null : item.y.completionTokensPerMinute
    })
  }
  const allNull = total.every((item) => item === null)
  return allNull ? [] : [total, input, output]
})

const errorLegend = computed(() => [t('smartRoute.statistics.legends.errorRate')])
const errorColor = ['rgb(26, 106, 255)']

const errorData = computed(() => {
  if (searchForm.errorGranularity === 'day') {
    return statisticsDayList.value.map((item) => item.x.substr(0, 10))
  } else {
    return statisticsHourList.value.map((item) => item.x.substr(5))
  }
})

const errorYaxis = computed(() => {
  let errorData = []

  if (searchForm.errorGranularity === 'day') {
    errorData = statisticsDayList.value.map((item) => {
      return item.y.errorRate == null ? null : parseFloat(item.y.errorRate.toFixed(2))
    })
  } else {
    errorData = statisticsHourList.value.map((item) => {
      return item.y.errorRate == null ? null : parseFloat(item.y.errorRate.toFixed(2))
    })
  }
  const allNull = errorData.every((item) => item === null)
  return allNull ? [] : [errorData]
})

const rawModelChartList = computed(() => [
  {
    title: t('smartRoute.statistics.chartTitles.callVolume'),
    tip: t('smartRoute.statistics.chartTips.callVolume'),
    isSpecial: modelIsSpecialList.value[0],
    tabs: [
      { type: 'day', name: t('smartRoute.statistics.byDay'), active: true },
      { type: 'hour', name: t('smartRoute.statistics.byHour'), active: false }
    ],
    granularityKey: 'callGranularity',
    data: callData.value,
    dataYaxis: callDataYaxis.value,
    legend: callLegend.value,
    color: callColor,
    tooltipUnit: t('smartRoute.statistics.tooltipUnits.times'),
    showTooltipTime: true,
    chartId: 'callChart'
  },
  {
    title: t('smartRoute.statistics.chartTitles.callTokens'),
    tip: t('smartRoute.statistics.chartTips.callTokens'),
    isSpecial: modelIsSpecialList.value[1],
    tabs: [
      { type: 'day', name: t('smartRoute.statistics.byDay'), active: true },
      { type: 'hour', name: t('smartRoute.statistics.byHour'), active: false }
    ],
    granularityKey: 'tokensGranularity',
    data: tokensData.value,
    dataYaxis: tokensYaxis.value,
    legend: tokensLegend.value,
    color: tokensColor,
    tooltipUnit: t('smartRoute.statistics.tooltipUnits.kTokens'),
    showTooltipTime: true,
    chartId: 'tokensChart'
  },
  {
    title: t('smartRoute.statistics.chartTitles.avgInputOutput'),
    tip: t('smartRoute.statistics.chartTips.avgInputOutput'),
    isSpecial: modelIsSpecialList.value[2],
    tabs: [
      { type: 'day', name: t('smartRoute.statistics.byDay'), active: true },
      { type: 'hour', name: t('smartRoute.statistics.byHour'), active: false }
    ],
    granularityKey: 'avgTokensGranularity',
    data: avgTokensData.value,
    dataYaxis: avgTokensYaxis.value,
    legend: avgTokensLegend.value,
    color: avgTokensColor,
    tooltipUnit: t('smartRoute.statistics.tooltipUnits.kTokens'),
    showTooltipTime: true,
    chartId: 'avgTokensChart'
  }
])

const rawPerformanceChartList = computed(() => [
  {
    title: t('smartRoute.statistics.chartTitles.firstTokenDelay'),
    titleIcon: 'time',
    tip: t('smartRoute.statistics.chartTips.firstTokenDelay'),
    isSpecial: performanceIsSpecialList.value[0],
    tabs: [
      { type: 'day', name: t('smartRoute.statistics.byDay'), active: true },
      { type: 'hour', name: t('smartRoute.statistics.byHour'), active: false }
    ],
    granularityKey: 'firstTokensGranularity',
    data: firstTokensData.value,
    dataYaxis: firstTokensYaxis.value,
    legend: firstTokensLegend.value,
    color: firstTokensColor,
    tooltipUnit: t('smartRoute.statistics.tooltipUnits.ms'),
    showTooltipTime: true,
    chartId: 'firstTokenChart',
    showSymbol: true
  },
  {
    title: t('smartRoute.statistics.chartTitles.avgResponseTime'),
    titleIcon: 'time',
    tip: t('smartRoute.statistics.chartTips.avgResponseTime'),
    isSpecial: performanceIsSpecialList.value[1],
    tabs: [
      { type: 'day', name: t('smartRoute.statistics.byDay'), active: true },
      { type: 'hour', name: t('smartRoute.statistics.byHour'), active: false }
    ],
    granularityKey: 'avgResGranularity',
    data: avgResData.value,
    dataYaxis: avgResYaxis.value,
    legend: avgResLegend.value,
    color: avgResTokensColor,
    tooltipUnit: t('smartRoute.statistics.tooltipUnits.ms'),
    showTooltipTime: true,
    chartId: 'avgResChart',
    showSymbol: true
  },
  {
    title: t('smartRoute.statistics.chartTitles.otps'),
    tip: t('smartRoute.statistics.chartTips.otps'),
    isSpecial: performanceIsSpecialList.value[2],
    tabs: [
      { type: 'day', name: t('smartRoute.statistics.byDay'), active: true },
      { type: 'hour', name: t('smartRoute.statistics.byHour'), active: false }
    ],
    granularityKey: 'otpsGranularity',
    data: otpsData.value,
    dataYaxis: otpsDataYaxis.value,
    legend: otpsLegend.value,
    color: otpsColor,
    tooltipUnit: t('smartRoute.statistics.tooltipUnits.tokensPerSec'),
    showTooltipTime: true,
    chartId: 'otpsChart',
    showSymbol: true
  },
  {
    title: t('smartRoute.statistics.chartTitles.rpm'),
    tip: t('smartRoute.statistics.chartTips.rpm'),
    isSpecial: performanceIsSpecialList.value[3],
    tabs: [
      { type: 'day', name: t('smartRoute.statistics.byDay'), active: true },
      { type: 'hour', name: t('smartRoute.statistics.byHour'), active: false }
    ],
    granularityKey: 'rpmGranularity',
    data: rpmData.value,
    dataYaxis: rpmYaxis.value,
    legend: rpmLegend.value,
    color: rpmColor,
    tooltipUnit: t('smartRoute.statistics.tooltipUnits.timesPerMin'),
    showTooltipTime: true,
    chartId: 'rpmChart',
    showSymbol: true
  },
  {
    title: t('smartRoute.statistics.chartTitles.tpm'),
    tip: t('smartRoute.statistics.chartTips.tpm'),
    isSpecial: performanceIsSpecialList.value[4],
    tabs: [
      { type: 'day', name: t('smartRoute.statistics.byDay'), active: true },
      { type: 'hour', name: t('smartRoute.statistics.byHour'), active: false }
    ],
    granularityKey: 'tpmGranularity',
    data: tpmData.value,
    dataYaxis: tpmYaxis.value,
    legend: tpmLegend.value,
    color: tpmColor,
    tooltipUnit: t('smartRoute.statistics.tooltipUnits.tokensPerMin'),
    showTooltipTime: true,
    chartId: 'tpmChart',
    showSymbol: true
  }
])

const rawErrorChartList = computed(() => [
  {
    title: t('smartRoute.statistics.chartTitles.errorRate'),
    tip: t('smartRoute.statistics.chartTips.errorRate'),
    isSpecial: errorIsSpecialList.value[0],
    tabs: [
      { type: 'day', name: t('smartRoute.statistics.byDay'), active: true },
      { type: 'hour', name: t('smartRoute.statistics.byHour'), active: false }
    ],
    granularityKey: 'errorGranularity',
    data: errorData.value,
    dataYaxis: errorYaxis.value,
    legend: errorLegend.value,
    color: errorColor,
    tooltipUnit: t('smartRoute.statistics.tooltipUnits.percent'),
    showTooltipTime: true,
    chartId: 'errorChart',
    showSymbol: true
  }
])
const modelChartList = computed(() => {
  return rawModelChartList.value.filter((chart) => {
    return chart.dataYaxis.length !== 0
  })
})
const performanceChartList = computed(() => {
  return rawPerformanceChartList.value.filter((chart) => {
    return chart.dataYaxis.length !== 0
  })
})
const errorChartList = computed(() => {
  return rawErrorChartList.value.filter((chart) => {
    return chart.dataYaxis.length !== 0
  })
})

const onChangePoolId = () => {
  getStatisticsByDay()
  getStatisticsByHour()
}

onMounted(() => {
  searchForm.beginDate = dayjs().format('YYYY-MM-DD')
  searchForm.endDate = dayjs().format('YYYY-MM-DD')
  getStatisticsByDay()
  getStatisticsByHour()
})
</script>

<style scoped lang="scss">
.content {
  display: flex;
  flex-direction: column;

  .search-header {
    border-radius: 16px;
    background: rgb(255, 255, 255);

    .search-row {
      padding-left: 24px;
      padding-top: 15px;
      padding-right: 24px;

      .search-form {
        display: flex;
        flex-wrap: wrap;
      }
    }
  }
  .chart-warpper {
    margin-top: 20px;
    padding-bottom: 20px;
    border-radius: 16px;
    background: rgb(255, 255, 255);
    .title-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      .title {
        font-size: 16px;
        font-weight: 500;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 20px 0 0 0;
        .cus-icon {
          width: 4px;
          height: 18px;
          border-radius: 0 2px 2px 0;
          background-color: #1a6aff;
        }
      }
      .refresh {
        margin-top: 25px;
        margin-right: 20px;
        color: rgb(151, 151, 151);
        cursor: pointer;
        &:hover {
          color: #1a6aff;
        }
      }
    }
    .charts {
      border-radius: 16px;
      background: rgb(255, 255, 255);
      padding-top: 18px;
      padding-left: 24px;
      padding-right: 24px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      .chart {
        max-height: 420px;
        max-width: 2400px;
        padding: 10px;
        border: 1px solid rgba(205, 211, 227, 0.6);
        border-radius: 8px;
        grid-column: span 1;
      }
      .special {
        grid-column: span 2;
      }
      .list-header {
        width: 100%;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        position: relative;
        .title-wrapper {
          display: flex;
          flex-direction: row;
          align-items: center;
          position: absolute;
          top: 5px;
          left: 0;
          z-index: 10;
        }

        .left {
          width: 4px;
          height: 18px;
          border-radius: 0px 2px 2px 0px;

          background: rgb(26, 106, 255);
        }

        .title {
          margin-left: 8px;
          color: rgb(31, 31, 33);
          font-size: 14px;
          font-weight: 500;
          line-height: 22px;
          letter-spacing: 0px;
          text-align: left;
        }

        .refresh-wrapper {
          display: flex;
          flex-direction: row;
          align-items: center;
          justify-content: center;

          .refresh-btn {
            margin-left: 12px;
            padding: 4px;
            cursor: pointer;
          }
        }
      }
    }
    .error-info-table {
      margin-top: 22px;
      padding: 0 24px;
      :deep(.haloe-tabs-nav) {
        width: 100%;
        border-bottom: 1px solid rgb(225, 229, 238);
      }
      :deep(.haloe-tabs-tab-active) {
        border-top-left-radius: 8px;
        border-top-right-radius: 8px;
        border-color: rgb(225, 229, 238);
        border-top: 4px solid rgb(26, 106, 255);
      }
    }
  }
}

.chart-container {
  width: 100%;
  height: 400px;
  position: relative;
  &:hover {
    .chat-tab {
      display: block;
    }
    .chat-expand {
      display: block;
    }
  }
  .chat-tab {
    width: 120px;
    position: absolute;
    top: 40px;
    right: 0;
    z-index: 10;
    display: none;
  }
  .chat-expand {
    cursor: pointer;
    width: 40px;
    position: absolute;
    top: 6px;
    right: -18px;
    z-index: 10;
    display: none;
  }

  .tab-container {
    background: #f6f7fb;
    display: flex;
    align-items: center;
    border-radius: 4px;
    margin-top: 5px;
    .tab-item {
      padding: 4px 0;
      width: 70px;
      margin: 4px;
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
  .pie-wrapper {
    height: 400px;
    display: flex;
    .pie-chart {
      flex: 1;
    }
    .pie-legend {
      margin-top: 80px;
      width: 350px;
      height: 180px;
    }
  }
}
.bor-area-select {
  :deep(.bor-area-select-bottom-tip) {
    display: none;
  }
  :deep(.bor-area-selectdropdown) {
    > .haloe-tooltip {
      display: none;
    }
  }
}
.metrics-block {
  .block-title {
    display: flex;
    align-items: center;
    margin-bottom: 16px;
    padding-top: 16px;
    border-top: 1px solid #e1e5ee;

    .border {
      height: 18px;
      width: 4px;
      background: rgb(26, 106, 255);
      margin-right: 10px;
    }

    .title {
      font-size: 16px;
      font-weight: 500;
      color: #1f1f21;
    }
  }

  .overview-content {
    display: flex;
    overflow: hidden;
    padding: 16px 32px;
    border-radius: 8px;
    background: #f6f7fb;

    .overview-item {
      width: 320px;
      display: flex;
      align-items: center;
      gap: 50px;
      padding: 0 0 0 14px;

      &:first-child {
        padding-left: 4px;
      }

      & + .overview-item {
        border-left: 1px solid #dfe3ed;
      }

      .label {
        font-size: 14px;
        color: #1f1f21;
      }

      .overview-info {
        min-width: 150px;
      }

      .overview-icon {
        width: 103px;
        height: 72px;
        flex: none;
        transform: translateY(14px);
      }

      .detail {
        display: flex;
        align-items: baseline;
        margin-top: 6px;

        .value {
          font-size: 24px;
          font-weight: 600;
          line-height: 32px;
          color: #1f1f21;
        }

        .unit {
          display: inline-block;
          margin-left: 8px;
          font-size: 12px;
          color: #7d7e87;
        }
      }
    }
  }
}
</style>

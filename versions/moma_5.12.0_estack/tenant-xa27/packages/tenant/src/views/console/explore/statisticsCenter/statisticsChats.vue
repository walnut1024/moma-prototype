<template>
  <div class="right-container">
    <consoleComp :new-header="false">
      <template #header>
        <e-breadcrumb
          @backBtnClick="goBack"
          :back="true"
        >
          <e-breadcrumbItem to="/console/explore/statisticsCenter/">{{ $t('explore.statisticsCenter.modelObservation') }}</e-breadcrumbItem>
          <e-breadcrumbItem>{{ $t('explore.statisticsCenter.monitor') }}</e-breadcrumbItem>
        </e-breadcrumb>
      </template>

      <div class="content">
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
                :label="$t('explore.statisticsCenter.modelNameLabel')"
                prop="inferenceName"
                :label-width="75"
              >
                {{ getInferenceName(searchForm.inferenceId) }}
              </e-formItem>
              <e-formItem
                :label="$t('explore.statisticsCenter.timePeriodLabel')"
                prop="date"
                :label-width="75"
              >
                <e-date-picker
                  ref="datePickerRef"
                  :model-value="[searchForm.beginDate, searchForm.endDate]"
                  type="daterange"
                  :placeholder="$t('explore.statisticsCenter.selectDateRangePlaceholder')"
                  :options="options"
                  separator=" - "
                  :clearable="false"
                  @on-change="onDateChange"
                  style="width: 290px"
                ></e-date-picker>
              </e-formItem>
              <e-formItem
                :label="$t('explore.statisticsCenter.resourcePoolLabel')"
                prop="poolId"
                :label-width="60"
              >
                <e-select
                  v-model="searchForm.defaultPoolId"
                  @on-change="onChangePoolId"
                  clearable
                  style="width: 240px"
                >
                  <e-option
                    v-for="item in areas"
                    :value="item.poolId"
                    :key="item.poolId"
                    >{{ item.poolName }}
                  </e-option>
                </e-select>
              </e-formItem>
              <e-formItem
                :label="$t('explore.statisticsCenter.invokeTypeLabel')"
                prop="invokeType"
                :label-width="75"
              >
                <e-select
                  style="width: 240px"
                  v-model="searchForm.invokeType"
                  :placeholder="$t('explore.statisticsCenter.selectInvokeTypePlaceholder')"
                >
                  <e-option
                    v-for="item in invokeTypeList"
                    :value="item.type"
                    :key="item.id"
                  >
                    {{ item.label }}
                  </e-option>
                </e-select>
              </e-formItem>
              <e-formItem
                :label="$t('explore.statisticsCenter.userLabel')"
                prop="ramIds"
                :label-width="80"
              >
                <e-select
                  style="width: 290px"
                  v-model="searchForm.ramIds"
                  :placeholder="$t('explore.statisticsCenter.selectUserPlaceholder')"
                  multiple
                  filterable
                  clearable
                  transfer
                  @on-change="onRamUserChange"
                >
                  <e-option
                    v-for="item in ramUserData"
                    :value="item.id"
                    :key="item.id"
                  >
                    {{ item.label }}
                  </e-option>
                </e-select>
              </e-formItem>
              <div style="width: 320px"></div>
            </e-form>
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
              <span>{{ $t('explore.statisticsCenter.modelInvocation') }}</span>
            </div>
            <div
              class="refresh"
              @click="refreshModel"
            >
              <e-icon
                type="restore"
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
                  <SubTitle
                    :title="chart.title"
                    show-tip
                    :tip="chart.tip"
                  />
                </div>
              </div>
              <div>
                <div class="chart-container">
                  <!-- <div class="chat-tab">
                    <div class="tab-container">
                      <div
                        :class="['tab-item', item.active ? 'active' : '']"
                        v-for="(item, tabIdx) in chart.tabs"
                        :key="tabIdx"
                        @click="onClickTab(item, chart.tabs, chart.granularityKey)"
                      >
                        {{ item.name }}
                      </div>
                    </div>
                  </div> -->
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
              <span>{{ $t('explore.statisticsCenter.callPerformance') }}</span>
            </div>
            <div
              class="refresh"
              @click="refreshModel"
            >
              <e-icon
                type="restore"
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
                  />
                </div>
              </div>
            </div>
          </div>
          <!-- 新资源池添加新性能指标 -->
          <div
            class="title-header"
            v-if="errorChartList.length > 0"
          >
            <div class="title">
              <div class="cus-icon"></div>
              <span>{{ $t('explore.statisticsCenter.abnormalCallAnalysis') }}</span>
            </div>
            <div
              class="refresh"
              @click="refreshModel"
            >
              <e-icon
                type="restore"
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
                  />
                </div>
              </div>
            </div>
            <div
              class="chart"
              v-if="buildChannelData.length > 0"
            >
              <div class="list-header">
                <div class="title-wrapper">
                  <SubTitle
                    :title="$t('explore.statisticsCenter.abnormalDistributionTitle')"
                    show-tip
                    :tip="$t('explore.statisticsCenter.abnormalDistributionTip')"
                  />
                </div>
              </div>
              <div class="chart-container">
                <div class="pie-wrapper">
                  <div class="pie-chart">
                    <PieChart
                      :data="buildChannelData"
                      :color="buildChannelColors"
                      :total-title="$t('explore.statisticsCenter.abnormalDistribution')"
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
          <!-- <div class="error-info-table">
            <e-tabs type="card">
              <e-tab-pane label="异常调用明细">
                <e-table
                  :data="abnormalDetails"
                  :columns="detailColumns"
                  style="margin-top: 12px"
                  @on-sort-change="handleSortChange"
                ></e-table>
                <e-page
                  show-total
                  show-sizer
                  transfer
                  show-elevator
                  :total="detailPageInfo.totalSize"
                  :current="detailPageInfo.offset"
                  :page-size="detailPageInfo.limit"
                  :page-size-opts="limitRange"
                  @on-change="onDetailPageChange"
                  @on-page-size-change="onDetailPageSizeChange"
                  style="margin-top: 10px"
                />
              </e-tab-pane>
            </e-tabs>
          </div> -->
        </div>
      </div>
    </consoleComp>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useProxy } from '@/utils/vueApis'
import {
  queryPlatformInferences,
  queryStatisticsByDay,
  queryStatisticsByHour,
  queryStatisticsListByHour,
  queryStatisticsListByDay,
  queryExceptionDistribution
} from '@/api/statisticsCenter'
import dayjs from 'dayjs'
import TokensChart from './components/ChartView'
import useStatisticsList from './useStatisticsList.js'
import { getDefaultPoolList } from '@/api/newOrder'
import SubTitle from './components/subTitle.vue'
import Title from '@/views/console/invokeOverview/components/title.vue'
import PieChart from './components/pieChart.vue'
import PieLegend from './components/pieLegend.vue'
const { invokeTypeList, InvokeNameMap, ramUserData } = useStatisticsList()
import { getAgentPublishChannel } from '@/api/agentStat'
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const modelChartRefs = ref([])
const performChartRefs = ref([])
const errorChartRefs = ref([])
const goBack = () => {
  router.push({ name: 'statisticsCenter' })
}
const searchFormRef = ref()
const datePickerRef = ref()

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
  defaultPoolId: route.query.defaultPoolId
})

const dateFormatString = (date) => {
  return dayjs(date).format('YYYY-MM-DD HH:mm:ss')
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

const onRamUserChange = (val) => {}

const buildChannelData = ref([])
const buildChannelColors = ['rgb(26, 106, 255)', 'rgb(155, 95, 255)', 'rgba(240, 3, 20)', 'rgba(255, 187, 3)']
const getInferenceName = (targetId) => {
  if (!targetId) return ''

  const matchedItem = modelList.value.find((item) => item.inferenceId === targetId)

  return matchedItem ? matchedItem.inferenceName : '--'
}

const toggleModelFullscreen = (chartIndex) => {
  const currentChart = rawModelChartList.value[chartIndex]
  currentChart.isSpecial = !currentChart.isSpecial

  // 仅触发当前图表的 resize
  nextTick(() => {
    const currentChartRef = modelChartRefs.value[chartIndex]
    if (currentChartRef) {
      currentChartRef.resizeChart()
    }
  })
}
const togglePerformerceFullscreen = (chartIndex) => {
  const currentChart = rawPerformanceChartList.value[chartIndex]
  currentChart.isSpecial = !currentChart.isSpecial

  // 仅触发当前图表的 resize
  nextTick(() => {
    const currentChartRef = performChartRefs.value[chartIndex]
    if (currentChartRef) {
      currentChartRef.resizeChart()
    }
  })
}
const toggleErrorFullscreen = (chartIndex) => {
  const currentChart = rawErrorChartList.value[chartIndex]
  currentChart.isSpecial = !currentChart.isSpecial

  // 仅触发当前图表的 resize
  nextTick(() => {
    const currentChartRef = errorChartRefs.value[chartIndex]
    if (currentChartRef) {
      currentChartRef.resizeChart()
    }
  })
}
// 异常调用明细
const abnormalDetails = ref([])
const detailColumns = [
  {
    title: t('explore.statisticsCenter.requestId'),
    key: 'requestTime'
  },
  {
    title: t('explore.statisticsCenter.requestStartTime'),
    key: 'agentName',
    tooltip: true
  },
  {
    title: t('explore.statisticsCenter.errorCode'),
    key: 'errorCode'
  },
  {
    title: t('explore.statisticsCenter.description'),
    key: 'explain',
    tooltip: true
  }
]
const detailsOrder = ref('DESC')
const detailPageInfo = reactive({
  offset: 1,
  limit: 10,
  totalSize: 0
})

const refreshModel = () => {
  getStatisticsByDay()
  getStatisticsByHour()
  if (errorChartList.value.length > 0) {
    getRing()
  }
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
    if (errorChartList.value.length > 0) {
      getRing()
    }
  },
  { deep: true }
)

watch(
  () => searchForm.inferenceId,
  () => {
    getStatisticsByDay()
    getStatisticsByHour()
    if (errorChartList.value.length > 0) {
      getRing()
    }
  }
)

watch(
  () => searchForm.invokeType,
  () => {
    getStatisticsByDay()
    getStatisticsByHour()
    if (errorChartList.value.length > 0) {
      getRing()
    }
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
  if (errorChartList.value.length > 0) {
    getRing()
  }
}

const modelList = ref([])

const getModelList = () => {
  queryPlatformInferences()
    .then((res) => {
      if (res.length) {
        modelList.value = res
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

const statisticsDayList = ref([])
const statisticsHourList = ref([])

const getStatisticsByDay = () => {
  const beginTime = dateFormatString(searchForm.beginDate)
  const endTime = dayjs(searchForm.endDate).format('YYYY-MM-DD') + ' 23:59:59'
  const params = {
    inferenceId: searchForm.inferenceId,
    invokeType: searchForm.invokeType,
    beginTime,
    endTime,
    ramIds: searchForm.ramIds ?? [],
    poolId: searchForm.defaultPoolId
  }
  queryStatisticsByDay(params)
    .then((res) => {
      if (res && res.length) {
        statisticsDayList.value = res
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
  const beginTime = dayjs(searchForm.beginDate).format('YYYY-MM-DD') + ' 00:00:00'
  let endTime = dayjs(searchForm.endDate).format('YYYY-MM-DD')
  if (isToday(searchForm.endDate)) {
    endTime = dateFormatString(new Date())
  } else {
    endTime += ' 23:59:59'
  }

  const params = {
    inferenceId: searchForm.inferenceId,
    invokeType: searchForm.invokeType,
    beginTime,
    endTime,
    ramIds: searchForm.ramIds ?? [],
    poolId: searchForm.defaultPoolId
  }

  queryStatisticsByHour(params)
    .then((res) => {
      if (res && res.length) {
        statisticsHourList.value = res
      }
    })
    .catch((err) => {
      console.log(err)
    })
}
const channelMap = {
  call4xxTimes: t('explore.statisticsCenter.error4xx'),
  call5xxTimes: t('explore.statisticsCenter.error5xx'),
  callOtherTimes: t('explore.statisticsCenter.other'),
  call2xxTimes: t('explore.statisticsCenter.error2xx')
}
const ratioMap = {
  call4xxTimes: 'call4xxRatio',
  call5xxTimes: 'call5xxRatio',
  callOtherTimes: 'callOtherRatio',
  call2xxTimes: 'call2xxRatio'
}
const getRing = () => {
  const temData = []
  const beginTime = dayjs(searchForm.beginDate).format('YYYY-MM-DD') + ' 00:00:00'
  let endTime = dayjs(searchForm.endDate).format('YYYY-MM-DD')
  if (isToday(searchForm.endDate)) {
    endTime = dateFormatString(new Date())
  } else {
    endTime += ' 23:59:59'
  }
  const params = {
    inferenceId: searchForm.inferenceId,
    invokeType: searchForm.invokeType,
    beginTime,
    endTime,
    ramIds: searchForm.ramIds ?? [],
    poolId: searchForm.defaultPoolId
  }

  queryExceptionDistribution(params).then((res) => {
    Object.entries(res).forEach(([key, value]) => {
      if (value) {
        const ratioKey = ratioMap[key]
        const rawPercentage = res[ratioKey] / 100 || 0
        const percentage = Number.isFinite(rawPercentage) ? Number(rawPercentage.toFixed(2)) : 0
        if (channelMap[key]) {
          temData.push({
            name: channelMap[key],
            value: value,
            percentage: percentage
          })
        }
      }
    })
    buildChannelData.value = temData
  })
}
const callData = computed(() => {
  if (searchForm.callGranularity === 'day') {
    return statisticsDayList.value.map((item) => item.x.substr(0, 10))
  } else {
    return statisticsHourList.value.map((item) => item.x.substr(5))
  }
})

// const callDataYaxis = ref([
//   [120, 132, 101, 134, 90, 230, 210],
//   [220, 182, 191, 234, 290, 330, 310]
// ])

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

const callLegend = [t('explore.statisticsCenter.totalCalls'), t('explore.statisticsCenter.failedCallsCount')]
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
  if (searchForm.tokensGranularity === 'day') {
    tokensList = statisticsDayList.value.map((item) => {
      return ((item.y.totalTokens ? item.y.totalTokens : 0) / 1000).toFixed(3)
    })
    inputToken = statisticsDayList.value.map((item) => {
      return ((item.y.promptTokens ? item.y.promptTokens : 0) / 1000).toFixed(3)
    })
    outputToken = statisticsDayList.value.map((item) => {
      return ((item.y.completionTokens ? item.y.completionTokens : 0) / 1000).toFixed(3)
    })
  } else {
    tokensList = statisticsHourList.value.map((item) => {
      return ((item.y.totalTokens ? item.y.totalTokens : 0) / 1000).toFixed(3)
    })
    inputToken = statisticsHourList.value.map((item) => {
      return ((item.y.promptTokens ? item.y.promptTokens : 0) / 1000).toFixed(3)
    })
    outputToken = statisticsHourList.value.map((item) => {
      return ((item.y.completionTokens ? item.y.completionTokens : 0) / 1000).toFixed(3)
    })
  }

  return [tokensList, inputToken, outputToken]
})

const tokensLegend = [
  t('explore.statisticsCenter.totalAmount'),
  t('explore.statisticsCenter.inputTokens'),
  t('explore.statisticsCenter.outputTokens')
]
const tokensColor = ['rgb(26, 106, 255)', 'rgb(155, 95, 255)', 'rgb(0, 167, 6)']

const avgTokensYaxis = computed(() => {
  let avginputToken = []
  let avgoutputToken = []
  if (searchForm.avgTokensGranularity === 'day') {
    avginputToken = statisticsDayList.value.map((item) => {
      return ((item.y.avgPromptTokens ? item.y.avgPromptTokens : 0) / 1000).toFixed(3)
    })
    avgoutputToken = statisticsDayList.value.map((item) => {
      return ((item.y.avgCompletionTokens ? item.y.avgCompletionTokens : 0) / 1000).toFixed(3)
    })
  } else {
    avginputToken = statisticsHourList.value.map((item) => {
      return ((item.y.avgPromptTokens ? item.y.avgPromptTokens : 0) / 1000).toFixed(3)
    })
    avgoutputToken = statisticsHourList.value.map((item) => {
      return ((item.y.avgCompletionTokens ? item.y.avgCompletionTokens : 0) / 1000).toFixed(3)
    })
  }

  return [avginputToken, avgoutputToken]
})
const avgTokensLegend = [t('explore.statisticsCenter.avgInputTokens'), t('explore.statisticsCenter.avgOutputTokens')]
const avgTokensColor = ['rgb(155, 95, 255)', 'rgb(0, 167, 6)']

// 性能数据相关配置
const firstTokensLegend = [t('explore.statisticsCenter.avgLatency')]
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

const avgResLegend = [t('explore.statisticsCenter.avgResponseTime')]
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

const avgSentenceLegend = [t('explore.statisticsCenter.wholeSentenceAvgLatency')]
const avgSentenceColor = ['rgb(26, 106, 255)']

const otpsLegend = ['OTPS']
const otpsColor = ['rgb(26, 106, 255)']

const rpmLegend = ['RPM']
const rpmColor = ['rgb(26, 106, 255)']

const tpmLegend = [t('explore.statisticsCenter.totalAmount'), t('explore.statisticsCenter.inputTokens'), t('explore.statisticsCenter.outputTokens')]
const tpmColor = ['rgb(26, 106, 255)', 'rgb(155, 95, 255)', 'rgb(0, 167, 6)']

const errorLegend = [t('explore.statisticsCenter.callExceptionRate')]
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
      return item.y.callExceptionRate == null ? null : item.y.callExceptionRate
    })
  } else {
    errorData = statisticsHourList.value.map((item) => {
      return item.y.callExceptionRate == null ? null : item.y.callExceptionRate
    })
  }
  const allNull = errorData.every((item) => item === null)
  return allNull ? [] : [errorData]
})
const areas = ref([])

const getPoolList = () => {
  getDefaultPoolList().then((res) => {
    areas.value = res?.filter((item) => item.poolName)
  })
}

const rawModelChartList = ref([
  {
    title: t('explore.statisticsCenter.modelCallCountTitle'),
    tip: t('explore.statisticsCenter.modelCallCountTip'),
    isSpecial: false,
    tabs: [
      { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
      { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
    ],
    granularityKey: 'callGranularity',
    data: callData,
    dataYaxis: callDataYaxis,
    legend: callLegend,
    color: callColor,
    tooltipUnit: t('explore.statisticsCenter.times'),
    chartId: 'callChart'
  },
  {
    title: t('explore.statisticsCenter.modelCallTokensTitle'),
    tip: t('explore.statisticsCenter.modelCallTokensTip'),
    isSpecial: false,
    tabs: [
      { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
      { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
    ],
    granularityKey: 'tokensGranularity',
    data: tokensData,
    dataYaxis: tokensYaxis,
    legend: tokensLegend,
    color: tokensColor,
    tooltipUnit: t('explore.statisticsCenter.thousandTokensUnit'),
    chartId: 'tokensChart'
  },
  {
    title: t('explore.statisticsCenter.avgInputOutputTokensTitle'),
    tip: t('explore.statisticsCenter.avgInputOutputTokensTip'),
    isSpecial: false,
    tabs: [
      { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
      { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
    ],
    granularityKey: 'avgTokensGranularity',
    data: avgTokensData,
    dataYaxis: avgTokensYaxis,
    legend: avgTokensLegend,
    color: avgTokensColor,
    tooltipUnit: t('explore.statisticsCenter.thousandTokensUnit'),
    chartId: 'avgTokensChart'
  }
])

const rawPerformanceChartList = ref([
  {
    title: t('explore.statisticsCenter.firstTokenLatencyTitle'),
    tip: t('explore.statisticsCenter.firstTokenLatencyTip'),
    isSpecial: false,
    tabs: [
      { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
      { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
    ],
    granularityKey: 'firstTokensGranularity',
    data: firstTokensData,
    dataYaxis: firstTokensYaxis,
    legend: firstTokensLegend,
    color: firstTokensColor,
    tooltipUnit: 'ms',
    chartId: 'firstTokenChart'
  },
  {
    title: t('explore.statisticsCenter.avgResponseTimeTitle'),
    tip: t('explore.statisticsCenter.avgResponseTimeTip'),
    isSpecial: false,
    tabs: [
      { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
      { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
    ],
    granularityKey: 'avgResGranularity',
    data: avgResData,
    dataYaxis: avgResYaxis,
    legend: avgResLegend,
    color: avgResTokensColor,
    tooltipUnit: 'ms',
    chartId: 'avgResChart'
  }
  // {
  //   title: '整句平均时延(ms)',
  //   tip: '查询条件下，模型请求从开始到返回到最后一个token耗时的平均值',
  //   isSpecial: false,
  //   tabs: [
  //     { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
  //     { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
  //   ],
  //   granularityKey: 'avgTokensGranularity',
  //   data: avgTokensData,
  //   dataYaxis: avgTokensYaxis,
  //   legend: avgSentenceLegend,
  //   color: avgSentenceColor,
  //   tooltipUnit: 'ms',
  //   chartId: 'avgSentenceChart'
  // },
  // {
  //   title: 'OTPS(tokens/s)',
  //   tip: '查询条件下，模型每秒输出的token数量',
  //   isSpecial: false,
  //   tabs: [
  //     { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
  //     { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
  //   ],
  //   granularityKey: 'callGranularity',
  //   data: callData,
  //   dataYaxis: callDataYaxis,
  //   legend: otpsLegend,
  //   color: otpsColor,
  //   tooltipUnit: 'tokens/s',
  //   chartId: 'otpsChart'
  // },
  // {
  //   title: 'RPM(次/分钟)',
  //   tip: '查询条件下，模型每分钟接收到的请求数量',
  //   isSpecial: false,
  //   tabs: [
  //     { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
  //     { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
  //   ],
  //   granularityKey: 'tokensGranularity',
  //   data: tokensData,
  //   dataYaxis: tokensYaxis,
  //   legend: rpmLegend,
  //   color: rpmColor,
  //   tooltipUnit: '次/分钟',
  //   chartId: 'rpmChart'
  // },
  // {
  //   title: 'TPM(tokens数/分钟)',
  //   tip: '查询条件下，模型每分钟处理tokens数',
  //   isSpecial: false,
  //   tabs: [
  //     { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
  //     { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
  //   ],
  //   granularityKey: 'avgTokensGranularity',
  //   data: avgTokensData,
  //   dataYaxis: avgTokensYaxis,
  //   legend: tpmLegend,
  //   color: tpmColor,
  //   tooltipUnit: 'tokens数/分钟',
  //   chartId: 'tpmChart'
  // }
])

const rawErrorChartList = ref([
  {
    title: t('explore.statisticsCenter.abnormalCallRateTitle'),
    tip: t('explore.statisticsCenter.abnormalCallRateTip'),
    isSpecial: false,
    tabs: [
      { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
      { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
    ],
    granularityKey: 'errorGranularity',
    data: errorData,
    dataYaxis: errorYaxis,
    legend: errorLegend,
    color: errorColor,
    tooltipUnit: '%',
    chartId: 'errorChart'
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

watch(
  () => errorChartList.value.length,
  (newLength) => {
    if (newLength > 0) {
      getRing()
    }
  }
)
const onChangePoolId = () => {
  getStatisticsByDay()
  getStatisticsByHour()
  if (errorChartList.value.length > 0) {
    getRing()
  }
}

onMounted(() => {
  getModelList()
  getStatisticsByDay()
  getStatisticsByHour()
  getPoolList()
  if (errorChartList.value.length > 0) {
    getRing()
  }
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
      padding-top: 20px;
      padding-right: 24px;

      .search-form {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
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
        padding: 20px 0 0 24px;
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
        grid-column: span 2; /* 跨两列 */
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
</style>

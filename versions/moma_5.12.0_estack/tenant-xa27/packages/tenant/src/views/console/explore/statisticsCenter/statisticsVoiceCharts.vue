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
          <div class="title-header">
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
          <div class="charts">
            <template v-for="(chart, index) in chartList">
              <div
                v-if="availableChartIds.includes(chart.chartId)"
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
                      @click="toggleFullscreen(index)"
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
                      ref="chartRefs"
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
            </template>
          </div>
          <!-- todo 新资源池添加新性能指标 -->
          <!-- <div class="title-header">
            <div class="title">
              <div class="cus-icon"></div>
              <span>异常调用分析</span>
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
            <div :class="['chart']">
              <div class="list-header">
                <div class="title-wrapper">
                  <SubTitle
                    title="异常情况分布（%）"
                    showTip
                    tip="查询条件下，模型调用异常请求的原因分布"
                  />
                </div>
              </div>
              <div class="chart-container">
                <div class="pie-wrapper">
                  <div class="pie-chart">
                    <PieChart
                      :data="buildChannelData"
                      :color="buildChannelColors"
                      totalTitle="异常情况分布"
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
          <div class="error-info-table">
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
  queryStatisticsListByDay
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
const chartRefs = ref([])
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
  costTimeGranularity: 'day',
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
const buildChannelData = ref([])
const buildChannelColors = ['rgb(26, 106, 255)', 'rgb(155, 95, 255)', 'rgba(240, 3, 20)', 'rgba(255, 187, 3)']
const getInferenceName = (targetId) => {
  if (!targetId) return ''

  const matchedItem = modelList.value.find((item) => item.inferenceId === targetId)

  return matchedItem ? matchedItem.inferenceName : '--'
}

const toggleFullscreen = (chartIndex) => {
  const currentChart = rawChartList.value[chartIndex]
  currentChart.isSpecial = !currentChart.isSpecial

  // 2. 等待 DOM 更新后，仅触发当前图表的 resize
  nextTick(() => {
    const currentChartRef = chartRefs.value[chartIndex]
    if (currentChartRef) {
      currentChartRef.resizeChart() // 仅当前图表适应新尺寸（放大/缩小）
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
      searchForm.costTimeGranularity = granularity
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

const onChangeInvokeType = () => {
  if (searchForm.invokeType !== InvokeNameMap.API) {
    searchForm.ramIds = []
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

const callTimeList = ref([
  { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
  { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
])

const tokensTimeList = ref([
  { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
  { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
])

const avgTokensTimeList = ref([
  { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
  { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
])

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
  WEB: t('explore.statisticsCenter.abnormal'),
  STORE: t('explore.statisticsCenter.failed'),
  API: t('explore.statisticsCenter.normal'),
  A2A: t('explore.statisticsCenter.warning')
}
const getRing = () => {
  const temData = []
  const params = {
    agentIds: [],
    beginTime: dayjs(searchForm.beginDate).format('YYYY-MM-DD') + ' 00:00:00',
    endTime: dayjs(searchForm.endDate).format('YYYY-MM-DD') + ' 00:00:00'
  }
  getAgentPublishChannel(params).then((res) => {
    Object.entries(res?.agentPublishChannels).forEach(([key, value]) => {
      if (value) {
        temData.push({
          name: channelMap[key],
          value: value.agentNums,
          percentage: value.percentage
        })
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

const costTimeData = computed(() => {
  if (searchForm.costTimeGranularity === 'day') {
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
      return ((item.y.totalTokens ? item.y.totalTokens : 0) / 10000).toFixed(4)
    })
  } else {
    tokensList = statisticsHourList.value.map((item) => {
      return ((item.y.totalTokens ? item.y.totalTokens : 0) / 10000).toFixed(4)
    })
  }

  return [tokensList, inputToken, outputToken]
})

const tokensLegend = [t('explore.statisticsCenter.processedChars')]
const tokensColor = ['rgb(26, 106, 255)']

const costTimeYaxis = computed(() => {
  let costTimeList = []
  if (searchForm.costTimeGranularity === 'day') {
    costTimeList = statisticsDayList.value.map((item) => {
      return item.y.totalCostTime
    })
  } else {
    costTimeList = statisticsHourList.value.map((item) => {
      return item.y.totalCostTime
    })
  }

  return [costTimeList]
})
const costTimeLegend = [t('explore.statisticsCenter.processedVoiceDuration')]
const costTimeColor = ['rgb(155, 95, 255)']

const areas = ref([])

const getPoolList = () => {
  getDefaultPoolList().then((res) => {
    areas.value = res?.filter((item) => item.poolName)
  })
}

const availableChartIds = ref(['callChart'])

const rawChartList = ref([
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
    title: t('explore.statisticsCenter.modelCharCountTitle'),
    tip: t('explore.statisticsCenter.modelCharCountTip'),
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
    tooltipUnit: t('explore.statisticsCenter.tenThousandChars'),
    chartId: 'tokensChart'
  },
  {
    title: t('explore.statisticsCenter.modelVoiceDurationTitle'),
    tip: t('explore.statisticsCenter.modelVoiceDurationTip'),
    isSpecial: false,
    tabs: [
      { type: 'day', name: t('explore.statisticsCenter.byDay'), active: true },
      { type: 'hour', name: t('explore.statisticsCenter.byHour'), active: false }
    ],
    granularityKey: 'costTimeGranularity',
    data: costTimeData,
    dataYaxis: costTimeYaxis,
    legend: costTimeLegend,
    color: costTimeColor,
    tooltipUnit: t('explore.statisticsCenter.secondUnit'),
    chartId: 'costTimeChart'
  }
])
const chartList = rawChartList
const onChangePoolId = () => {
  getStatisticsByDay()
  getStatisticsByHour()
}

onMounted(() => {
  if (route.query.subType === 'AUDIO_COMPREHENSION') {
    availableChartIds.value.push('costTimeChart')
  } else if (route.query.subType === 'AUDIO_GENERATION_TEXT') {
    availableChartIds.value.push('tokensChart')
  }
  getModelList()
  getStatisticsByDay()
  getStatisticsByHour()
  getPoolList()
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

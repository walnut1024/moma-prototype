<template>
  <consoleComp>
    <template #header>
      <e-breadcrumb
        @backBtnClick="goBack"
        :back="true"
      >
        <e-breadcrumbItem
          :to="`/console/smartRoute/smartRouteList?poolId=${route.query.poolId}`"
          @click.native.prevent="goBack"
          >{{ $t('smartRoute.common.title') }}</e-breadcrumbItem
        >
        <e-breadcrumbItem>{{ $t('smartRoute.detail.title') }}</e-breadcrumbItem>
      </e-breadcrumb>
    </template>
    <div class="detail-container xa-page-tabset">
      <div class="detail-block basic-info-block xa-surface">
        <header class="block-title">
          <div class="border" />
          <span class="title xa-card-title">{{ $t('smartRoute.detail.basicInfo') }}</span>
        </header>
        <div class="basic-info-content">
          <div class="config-content">
            <div class="label">{{ $t('smartRoute.detail.smartRouteName') }}</div>
            <div class="value">{{ serverDetailInfo.name }}</div>
          </div>
          <div class="config-content">
            <div class="label">{{ $t('smartRoute.detail.createdTime') }}</div>
            <div class="value">{{ serverDetailInfo.createdAt }}</div>
          </div>
          <!-- <div class="config-content">
            <div class="label">{{ $t('smartRoute.detail.creator') }}</div>
            <div class="value">{{ serverDetailInfo.createBy }}</div>
          </div> -->
          <div class="config-content">
            <div class="label">{{ $t('smartRoute.detail.accessPoint') }}</div>
            <div class="value">{{ serverDetailInfo.endpoint }}</div>
          </div>
        </div>
      </div>
      <e-tabs
        type="line"
        :animated="false"
        v-model="activeName"
      >
        <e-tab-pane
          :label="$t('smartRoute.detail.overview')"
          name="overview"
          icon="xa-tab-overview"
        >
          <div class="overview-filter">
            <div class="filter-fields">
              <e-date-picker
                v-model="customDateRange"
                class="time-range-picker"
                type="datetimerange"
                :placeholder="$t('smartRoute.statistics.datePlaceholder')"
                :options="options"
                separator=" - "
                style="width: 360px"
                @on-change="onDateRangeChange"
              ></e-date-picker>
              <div class="tab-container">
                <div
                  :class="['tab-item', item.active ? 'active' : '']"
                  v-for="item in timeFrameList"
                  :key="item.type"
                  @click="onClickTab(item, timeFrameList, 'timeFrame')"
                >
                  {{ item.name }}
                </div>
              </div>
            </div>
            <div class="filter-fields">
              <!-- <div class="baseline-filter">
                <div class="select-title">{{ $t('smartRoute.detail.baselineModel') }}</div>
                <e-select
                  v-model="baseline"
                  class="baseline-select"
                >
                  <e-option
                    v-for="item in baselineList"
                    :value="item"
                    :key="item"
                    >{{ item }}</e-option
                  >
                </e-select>
              </div> -->
              <e-button
                type="text"
                class="refresh-button"
                @click="onRefresh"
              >
                <e-icon
                  type="refresh"
                  style="vertical-align: baseline"
                />
                <span>{{ $t('smartRoute.detail.refresh') }}</span>
              </e-button>
            </div>
          </div>

          <div class="detail-block metrics-block">
            <div class="block-title metrics-title">
              <div class="border" />
              <span class="title">{{ $t('smartRoute.detail.callOverview') }}</span>
            </div>
            <div class="overview-content">
              <div class="overview-item">
                <div class="overview-info">
                  <div class="label">{{ $t('smartRoute.detail.totalCallCount') }}</div>
                  <div class="detail">
                    <div class="value">{{ totalCallCount }}</div>
                    <div class="unit">{{ $t('smartRoute.detail.times') }}</div>
                  </div>
                </div>
                <img
                  :src="totalCostSavingsIcon"
                  class="overview-icon"
                  alt=""
                />
              </div>
              <div class="overview-item">
                <div class="overview-info">
                  <div class="label">{{ $t('smartRoute.detail.totalTokens') }}</div>
                  <div class="detail">
                    <div class="value">{{ totalTokens }}</div>
                    <div class="unit">{{ $t('smartRoute.detail.tokens') }}</div>
                  </div>
                </div>
                <img
                  :src="totalUsageCountIcon"
                  class="overview-icon"
                  alt=""
                />
              </div>
            </div>
            <div class="grid-container">
              <div class="detail-block">
                <div class="block-title">
                  <div class="border" />
                  <span class="title">{{ $t('smartRoute.detail.modelCallRatio') }}</span>
                </div>
                <div class="pie-chart-wrapper">
                  <div
                    v-if="modelCallData.length > 0"
                    class="new-chart"
                  >
                    <div class="pie-chart">
                      <PieChart
                        :data="modelCallData"
                        :color="modelCallColors"
                        tooltip-confine
                        :total-title="$t('smartRoute.detail.callTotal')"
                        :unit="$t('smartRoute.detail.times')"
                      />
                    </div>
                    <div class="pie-legend">
                      <PieLegend
                        :data="modelCallData"
                        :color="modelCallColors"
                        unit="次"
                      />
                    </div>
                  </div>
                  <div
                    v-else
                    class="new-chart"
                  >
                    <ImageEmpty />
                  </div>
                </div>
              </div>
              <div class="detail-block">
                <div class="block-title">
                  <div class="border" />
                  <span class="title">{{ $t('smartRoute.detail.modelCallDetail') }}</span>
                </div>
                <e-table
                  :data="modelCostDetails"
                  :columns="modelCostColumns"
                  style="margin-top: 12px"
                ></e-table>
              </div>
            </div>
          </div>
        </e-tab-pane>
        <e-tab-pane
          :label="$t('smartRoute.detail.monitor')"
          name="monitor"
          icon="xa-tab-activity"
        >
          <StatisticsCharts
            v-if="activeName === 'monitor'"
            :model-list="alternativeModels"
            :endpoint="serverDetailInfo.endpoint"
          />
        </e-tab-pane>
      </e-tabs>
    </div>
  </consoleComp>
</template>

<script setup>
import { ref, onMounted, reactive, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
import '@/styles/xa-page-tabs.scss'
import { getSmartRouteDetail, getSmartRoutingCostSaving, getSmartRoutingModelCallStatistics } from '@/api/smartRoute'
import StatisticsCharts from './components/statisticsCharts.vue'
import PieChart from '@/views/console/invokeOverview/components/pieChart.vue'
import PieLegend from './components/pieLegend.vue'
import ImageEmpty from '@/views/console/components/imageEmpty.vue'
import totalUsageCountIcon from '@/assets/img/smartRoute/total-usage-count.svg'
import totalCostSavingsIcon from '@/assets/img/smartRoute/total-cost-savings.svg'
import dayjs from 'dayjs'
import { t } from '@/i18n/translate'

const router = useRouter()
const route = useRoute()
const proxy = useProxy()

const activeName = ref('overview')
const pageLoading = ref(false)
const serverDetailInfo = ref({})
const baseline = ref('DeepSeek-R1')
const baselineList = ref(['DeepSeek-R1'])
const totalCostSaving = ref(0)
const totalCallCount = ref(0)
const totalTokens = ref(0)
const alternativeModels = ref([])
const modelCostDetails = ref([])

const modelCostColumns = computed(() => [
  {
    title: t('smartRoute.detail.columnModelName'),
    key: 'modelName',
    tooltip: true
  },
  {
    title: t('smartRoute.detail.columnCallCount'),
    key: 'callCount',
    tooltip: true
  },
  {
    title: t('smartRoute.detail.columnTotalTokens'),
    key: 'totalTokens',
    tooltip: true
  },
  {
    title: t('smartRoute.detail.columnPromptTokens'),
    key: 'promptTokens',
    tooltip: true
  },
  {
    title: t('smartRoute.detail.columnCompletionTokens'),
    key: 'completionTokens',
    tooltip: true
  }
])

const timeFrameList = computed(() => [
  { type: 'today', name: t('smartRoute.detail.today'), active: true },
  { type: 'week', name: t('smartRoute.detail.last7days'), active: false },
  { type: 'month', name: t('smartRoute.detail.last30days'), active: false }
])

const formItem = reactive({
  timeFrame: 'today',
  date: [dayjs().format('YYYY-MM-DD'), dayjs().format('YYYY-MM-DD')]
})

const customDateRange = ref([])

const options = {
  disabledDate(date) {
    return date && date.valueOf() > Date.now()
  }
}

const statisticsDayList = ref([])
const statisticsHourList = ref([])

const callLegend = [t('smartRoute.detail.usageCount')]
const callColor = ['rgb(26, 106, 255)']

const modelCallData = ref([])
const modelCallColors = ['#24D04C', '#088E27', '#1A6AFF', '#4832B2', '#F4D358', '#F7903C', '#EE4915']

const callChartData = computed(() => {
  if (formItem.timeFrame === 'today') {
    return statisticsHourList.value.map((item) => item.x.substr(5))
  } else {
    return statisticsDayList.value.map((item) => item.x.substr(0, 10))
  }
})

const callChartYaxis = computed(() => {
  let totalList = []
  if (formItem.timeFrame === 'today') {
    totalList = statisticsHourList.value.map((item) => item.y.totalCalls)
  } else {
    totalList = statisticsDayList.value.map((item) => item.y.totalCalls)
  }
  return [totalList]
})

const isToday = (date) => {
  return dayjs(date).format('YYYY-MM-DD') === dayjs(new Date()).format('YYYY-MM-DD')
}

const getStatisticsByDay = async () => {
  const beginDate = formItem.date[0]
  const endDate = formItem.date[1]
  const params = {
    beginDate: dayjs(beginDate).format('YYYY-MM-DD'),
    endDate: dayjs(endDate).format('YYYY-MM-DD'),
    baselineModelName: baseline.value,
    endpoint: serverDetailInfo.value.endpoint
  }
  try {
    const res = await getSmartRoutingCostSaving(params)
    if (res) {
      totalCostSaving.value = res?.totalCostSaving || 0
      totalCallCount.value = res?.totalCallCount || 0
      modelCostDetails.value = res?.modelCostDetails || []
      statisticsDayList.value = res?.dailyDataList || []
      statisticsHourList.value = res?.hourlyDataList || []
    } else {
      totalCostSaving.value = 0
      totalCallCount.value = 0
      modelCostDetails.value = []
      statisticsDayList.value = []
      statisticsHourList.value = []
    }
  } catch (err) {
    console.log(err)
    totalCostSaving.value = 0
    totalCallCount.value = 0
    modelCostDetails.value = []
    statisticsDayList.value = []
    statisticsHourList.value = []
  }
}

const getPieChart = async () => {
  const beginDate = formItem.date[0]
  const endDate = formItem.date[1]
  let beginTime
  let endTime
  if (formItem.timeFrame === 'custom') {
    beginTime = dayjs(beginDate).format('YYYY-MM-DDTHH:mm:ss')
    endTime = dayjs(endDate).format('YYYY-MM-DDTHH:mm:ss')
  } else {
    beginTime = dayjs(beginDate).format('YYYY-MM-DD') + 'T00:00:00'
    endTime = dayjs(endDate).format('YYYY-MM-DD') + 'T23:59:59'
  }
  const params = {
    beginTime,
    endTime,
    ramIds: [],
    endpoint: [serverDetailInfo.value.endpoint],
    baselineModelName: baseline.value,
    // 统计查询用当前会话资源池（与 statisticsCharts 同款取法，硬编码呼池在私有云查不到数据）
    poolId: route.query.poolId || sessionStorage.getItem('pool_id') || ''
  }
  try {
    const res = await getSmartRoutingModelCallStatistics(params)
    if (Array.isArray(res) && res.length > 0) {
      modelCallData.value = res.map((item) => ({
        name: item.modelName,
        value: item.callCount,
        percentage: item.percentage
      }))
      modelCostDetails.value = res
      totalCallCount.value = res.reduce((sum, item) => sum + (item.callCount || 0), 0)
      totalTokens.value = res.reduce((sum, item) => sum + (item.totalTokens || 0), 0)
    } else {
      modelCallData.value = []
      modelCostDetails.value = []
      totalCallCount.value = 0
      totalTokens.value = 0
    }
  } catch {
    modelCallData.value = []
    modelCostDetails.value = []
    totalCallCount.value = 0
    totalTokens.value = 0
  }
}

const refreshStatistics = async () => {
  // await Promise.all([getStatisticsByDay(), getPieChart()])
  await getPieChart()
}

const onClickTab = (item, list, key) => {
  if (formItem[key] !== item.type) {
    formItem[key] = item.type
    list.map((s) => {
      s.active = s.type === item.type
      return s
    })
  }
  if (key === 'timeFrame') {
    customDateRange.value = []
    let end
    let start
    switch (formItem.timeFrame) {
      case 'today':
        start = dayjs()
        end = dayjs()
        break
      case 'week':
        start = dayjs().subtract(6, 'day').startOf('day')
        end = dayjs().startOf('day')
        break
      case 'month':
        start = dayjs().subtract(29, 'day').startOf('day')
        end = dayjs().startOf('day')
        break
      default:
        break
    }
    formItem.date = [start.format('YYYY-MM-DD'), end.format('YYYY-MM-DD')]
    refreshStatistics()
  }
}

const onDateRangeChange = (dates) => {
  if (!dates || dates.length !== 2) {
    onClickTab(timeFrameList.value[0], timeFrameList.value, 'timeFrame')
    return
  }
  formItem.timeFrame = 'custom'
  formItem.date = [dates[0], dates[1]]
  timeFrameList.value.map((s) => {
    s.active = false
    return s
  })
  refreshStatistics()
}

const getRouteDetail = async () => {
  const routeId = route.query.routeId
  if (!routeId) {
    proxy.$Message.error(t('smartRoute.detail.routeIdNotExist'))
    return
  }

  pageLoading.value = true
  try {
    const res = await getSmartRouteDetail(routeId)
    serverDetailInfo.value = res?.data || {}
    alternativeModels.value = res?.data?.alternativeModels || []
    await refreshStatistics()
  } catch (err) {
    console.log(err)
    return
  } finally {
    pageLoading.value = false
  }
}

const onRefresh = async () => {
  if (pageLoading.value) return
  await getRouteDetail()
}

const goBack = () => {
  router.push({
    name: 'smartRouteList',
    query: { projectId: route.query.projectId, poolId: route.query.poolId }
  })
}

onMounted(() => {
  getRouteDetail()
})
</script>

<style scoped lang="scss">
.detail-container {
  min-height: 100%;
  position: relative;
  border-radius: 16px;
  .detail-block {
    border-radius: 8px;
    .block-title {
      display: flex;
      align-items: center;
      margin-bottom: 16px;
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
  }
  .basic-info-block {
    flex: none;
    margin-bottom: 16px;
    padding: 20px 24px 4px;
    background: #fff;
  }
  .basic-info-content {
    display: flex;
    column-gap: 10px;
    flex-wrap: wrap;
  }
  .config-content {
    margin-bottom: 16px;
    width: calc(33.333% - 10px);
    display: flex;
    gap: 10px;
    .label {
      font-size: 14px;
      color: #7d7e87;
      margin-bottom: 4px;
    }
    .value {
      font-size: 14px;
      color: #1f1f21;
      word-break: break-all;
    }
  }
  .full-width {
    width: 100%;
  }
  .detail-actions {
    margin-top: 24px;
    display: flex;
    justify-content: flex-end;
  }
}
.grid-container {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
  margin-top: 20px;
  padding-top: 16px;
}
.tab-container {
  background: #f6f7fb;
  display: flex;
  align-items: center;
  border-radius: 4px;
  .tab-item {
    padding: 1px 0;
    width: 70px;
    margin: 4px;
    border-radius: 6px;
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
.overview-filter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 16px;
  margin-bottom: 16px;
  border-bottom: 1px solid #e1e5ee;

  .filter-fields,
  .baseline-filter {
    display: flex;
    align-items: center;
  }

  .baseline-filter {
    box-sizing: border-box;
    width: 320px;
    height: 36px;
  }

  .time-range-picker {
    margin-right: 12px;
  }

  .select-title {
    position: relative;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    flex: none;
    padding: 0 13px 0 12px;
    height: 36px;
    font-size: 14px;
    line-height: 20px;
    color: #7d7e87;
    border: 1px solid #cdd3e3;
    border-right: 0;
    border-top-left-radius: 4px;
    border-bottom-left-radius: 4px;

    &::after {
      position: absolute;
      top: 10px;
      right: 0;
      width: 1px;
      height: 16px;
      background: #e1e5ee;
      content: '';
    }
  }

  .baseline-select {
    flex: 1;
    min-width: 0;
  }

  :deep(.baseline-select .haloe-select-selection) {
    box-sizing: border-box;
    height: 36px;
    border-color: #cdd3e3;
    border-left: 0;
    border-radius: 0 !important;
    border-top-right-radius: 4px !important;
    border-bottom-right-radius: 4px !important;
  }

  :deep(.baseline-select:not(.haloe-select-visible) .haloe-select-selection) {
    border-color: #cdd3e3;
  }

  :deep(.baseline-select) {
    .haloe-select-selection-focused,
    .haloe-select-selection:hover {
      border-color: #cdd3e3 !important;
    }
  }

  :deep(.baseline-select) {
    .haloe-select-selected-value,
    .haloe-select-placeholder {
      padding-left: 12px;
      font-size: 14px;
      line-height: 34px;
      color: #3e3f43;
    }
  }

  :deep(.baseline-select .haloe-select-selected-value) {
    color: #1f1f21;
  }

  :deep(.baseline-select .haloe-select-arrow) {
    color: #5c6a87 !important;
  }

  .refresh-button {
    padding: 0;
    font-size: 14px;
    margin-left: 12px;
    color: #5c6a87 !important;

    &:hover {
      color: #1a6aff !important;
    }

    :deep(.haloe-icon) {
      margin-right: 4px;
      color: inherit;
    }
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

    &:last-child {
      border-left: 1px solid #dfe3ed;
    }
  }
}
.detail-container > :deep(.haloe-tabs) {
  padding: 12px 20px 20px;
  background: var(--xa-card-background, #fff);
  border-radius: var(--xa-card-radius, 12px);
}

.chart-wrapper {
  margin-top: 20px;
  border-radius: 8px;
  background: #fff;

  .chart-container {
    width: 100%;
    height: 350px;
  }
}

.pie-chart-wrapper {
  display: flex;
  justify-content: center;
  padding: 20px;
  width: 100%;

  .new-chart {
    width: 100%;
    height: 290px;
    display: flex;

    .pie-chart {
      height: 100%;
      width: 50%;
    }

    .pie-legend {
      height: 100%;
      width: 50%;
      display: flex;
      align-items: center;
    }
  }
}
</style>

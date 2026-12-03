<template>
  <div class="model-list">
    <div class="search-header">
      <div class="search-row">
        <e-form
          ref="searchFormRef"
          label-position="left"
          :model="searchForm"
          :inline="true"
          class="form-row"
        >
          <e-formItem
            :label="$t('explore.statisticsCenter.queryTimePeriodLabel')"
            prop="date"
            :label-width="85"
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
              @on-clear="onClearDate"
              style="width: 290px; margin-right: 8px"
            ></e-date-picker>
          </e-formItem>
          <e-formItem
            :label="$t('explore.statisticsCenter.invokeTypeLabel')"
            prop="invokeType"
            :label-width="72"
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
            :label="$t('explore.statisticsCenter.userLabel')"
            prop="ramIds"
            :label-width="80"
          >
            <e-select
              style="width: 300px"
              v-model="searchForm.ramIds"
              :placeholder="$t('explore.statisticsCenter.selectUserPlaceholder')"
              type="checkbox"
              multiple
              filterable
              clearable
              show-filter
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
        </e-form>
      </div>
      <div class="cards">
        <div class="card">
          <span class="blue-dot"></span>
          <div class="card-info">
            <span class="card-label">{{ $t('explore.statisticsCenter.totalCalls') }}</span>
            <div>
              <span class="number">{{ callingDetails.totalCalls || 0 }}</span>
              <span class="unit"> {{ $t('explore.statisticsCenter.times') }} </span>
            </div>
          </div>
        </div>
        <div class="card">
          <span class="red-dot"></span>
          <div class="card-info">
            <span class="card-label">{{ $t('explore.statisticsCenter.callFailed') }}</span>
            <div>
              <span class="number">{{ callingDetails.failedCalls || 0 }}</span>
              <span class="unit"> {{ $t('explore.statisticsCenter.times') }} </span>
            </div>
          </div>
        </div>
        <div class="card">
          <span class="green-dot"></span>
          <div
            v-if="searchForm.subType === 'AUDIO_COMPREHENSION'"
            class="card-info"
          >
            <span class="card-label">{{ $t('explore.statisticsCenter.processedVoiceDuration') }}</span>
            <div>
              <span class="number">{{ callingDetails.totalCostTime || 0 }}</span>
              <span class="unit"> {{ $t('explore.statisticsCenter.secondUnit') }} </span>
            </div>
          </div>
          <div
            v-else
            class="card-info"
          >
            <span class="card-label">{{ $t('explore.statisticsCenter.processedChars') }}</span>
            <div>
              <span class="number">{{ tenThousandsTokens(callingDetails.totalTokens) }}</span>
              <span class="unit"> {{ $t('explore.statisticsCenter.tenThousandChars') }} </span>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="list-header">
      <div class="title-wrapper">
        <div class="left"></div>
        <div class="title">{{ $t('explore.statisticsCenter.modelList') }}</div>
      </div>
    </div>
    <div class="list-header">
      <div class="title-wrapper">
        <div class="chat-tab voice">
          <div class="tab-container voice">
            <div
              :class="['tab-item', item.active ? 'active' : '']"
              v-for="item in subTypeList"
              :key="item.type"
              @click="onClickTab(item, subTypeList, 'subType')"
            >
              {{ item.name }}
            </div>
          </div>
        </div>
      </div>
      <div class="refresh-wrapper">
        <e-select
          filterable
          clearable
          show-filter
          style="width: 240px"
          v-model="inferenceId"
          :placeholder="$t('explore.statisticsCenter.selectModelPlaceholder')"
        >
          <e-option
            v-for="item in filterModelList"
            :value="item.inferenceId"
            :key="item.inferenceId"
          >
            {{ isInferenceNameRepeat(item.inferenceName) ? `${item.inferenceName}(${poolMap.get(item.poolId)})` : item.inferenceName }}
          </e-option>
        </e-select>
        <div
          class="refresh-btn"
          @click="refreshList"
        >
          <img src="@/assets/img/refresh.svg" />
        </div>
      </div>
    </div>
    <div class="table-list">
      <e-table
        :columns="columns"
        :data="modelDataSource"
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
        <template #payType="{ row }">
          <div>{{ payTypeLabel(row) }}</div>
        </template>
        <template #totalCostTime="{ row }">
          <div>{{ row.totalCostTime }}{{ $t('explore.statisticsCenter.secondUnit') }}</div>
        </template>
        <template #totalTokens="{ row }">
          <div>{{ tenThousandsTokens(row.totalTokens) }}{{ $t('explore.statisticsCenter.tenThousandChars') }}</div>
        </template>
      </e-table>

      <pagination v-if="modelDataSource.length">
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
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { computed, onMounted, reactive, ref, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useProxy } from '@/utils/vueApis'
import dayjs from 'dayjs'

import { comprehensionColumns, synthesisColumns } from './useTable.js'
import { queryPlatformInferences, queryTokenUsage, queryStatisticsList } from '@/api/statisticsCenter'
import { queryExperienceStatus } from '@/api/experience'
import useConfigStore from '@/store/modules/config'
import useStatisticsList from '../useStatisticsList.js'
import { getDefaultPoolList } from '@/api/newOrder'
import store from '@/store'

const { userInfo } = store.userStore

const config = useAppConfig()

const route = useRoute()
const router = useRouter()
const proxy = useProxy()
const { t } = useI18n()

const columns = computed(() => {
  if (searchForm.subType === 'AUDIO_COMPREHENSION') {
    return comprehensionColumns
  } else {
    return synthesisColumns
  }
})

const { invokeTypeList, InvokeNameMap, ramUserData } = useStatisticsList()

const searchFormRef = ref()
const datePickerRef = ref()

const subTypeList = ref([
  { type: 'AUDIO_COMPREHENSION', name: t('explore.statisticsCenter.speechRecognition'), active: true },
  { type: 'AUDIO_GENERATION_TEXT', name: t('explore.statisticsCenter.speechSynthesis'), active: false }
])

const searchForm = reactive({
  beginDate: new Date(),
  endDate: new Date(),
  invokeType: InvokeNameMap.All,
  subType: 'AUDIO_COMPREHENSION',
  ramIds: [],
  defaultPoolId: route.query.defaultPoolId
})

const tenThousandsTokens = (num) => {
  if (!num) {
    return 0
  }
  return (num / 10000).toFixed(4)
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

const onRamUserChange = (val) => {}

const limitRange = [10, 20, 50, 100]

const pageInfo = reactive({
  offset: 1,
  limit: 10,
  totalPage: 0,
  totalSize: 0
})

const onPageChange = (page) => {
  pageInfo.offset = page
  getStatisticsList()
}

const onPageSizeChange = (limit) => {
  pageInfo.limit = limit
  getStatisticsList()
}

const onDateChange = (dateRange) => {
  searchForm.beginDate = dateRange[0]
  searchForm.endDate = dateRange[1]

  getUsageInfo()
  getStatisticsList()
}

const rangeStart = ref('')
const rangeEnd = ref('')

const payTypeLabel = (row) => {
  if (+row.payType === 1) {
    return t('explore.statisticsCenter.paid')
  }

  return t('explore.statisticsCenter.free')
}

const onClearDate = () => {
  searchForm.beginDate = new Date()
  searchForm.endDate = new Date()
  getUsageInfo()
  getStatisticsList()
}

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

const gotoDetail = (row) => {
  router.push({
    name: 'statisticsVoiceCharts',
    query: {
      ramIds: searchForm.ramIds.length > 0 ? searchForm.ramIds.join('+') : [],
      inferenceId: row.inferenceId,
      invokeType: searchForm.invokeType,
      beginDate: dateFormatString(searchForm.beginDate),
      endDate: dateFormatString(searchForm.endDate),
      defaultPoolId: searchForm.defaultPoolId,
      subType: searchForm.subType
    }
  })
}

const options = computed(() => ({
  disabledDate(date) {
    return !isEnableDate(date)
  }
}))

const onChangeInvokeType = () => {
  if (searchForm.invokeType !== InvokeNameMap.API) {
    searchForm.ramIds = []
  }
}

const inferenceId = ref('')
const modelList = ref([])

const selectedInferenceId = ref('')

const isInferenceNameRepeat = (inferenceName) => {
  if (
    modelList.value.findIndex((item) => item.inferenceName === inferenceName) ===
    modelList.value.findLastIndex((item) => item.inferenceName === inferenceName)
  ) {
    return false
  } else {
    return true
  }
}

const filterModelList = computed(() => {
  return modelList.value.filter((item) => item.subTypes.find((subType) => subType.includes(searchForm.subType)))
})

const getModelList = (type) => {
  queryPlatformInferences(searchForm.defaultPoolId)
    .then((res) => {
      if (res.length > 0) {
        modelList.value = res.filter((item) => item.domainType === 'SPEECH')
        if (chaGroupName.value && type === 'init') {
          const models = modelList.value.filter((item) => item.modelName === chaGroupName.value && item.poolId === route.query.defaultPoolId)
          if (models.length > 0) {
            selectedInferenceId.value = models[0].inferenceId
          }
        }
      } else {
        modelList.value = []
      }
    })
    .catch(() => {
      console.log('queryPlatformInferences error')
    })
}

watch(
  () => selectedInferenceId.value,
  (val) => {
    if (selectedInferenceId.value) {
      inferenceId.value = selectedInferenceId.value
    }
  }
)

const callingDetails = reactive({
  failedCalls: '0',
  totalCalls: '0',
  totalTokens: '0',
  totalCostTime: '0'
})

const dateFormatString = (date) => {
  return dayjs(date).format('YYYY-MM-DD')
}

const getUsageInfo = () => {
  const params = {
    domainTypes: ['SPEECH'],
    subType: searchForm.subType,
    invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    ramIds: searchForm.ramIds
  }

  queryTokenUsage(params)
    .then((res) => {
      if (res) {
        callingDetails.failedCalls = res.failedCalls || 0
        callingDetails.totalCalls = res.totalCalls || 0
        callingDetails.totalTokens = res.totalTokens || 0
        callingDetails.totalCostTime = res.totalCostTime || 0
      }
    })
    .catch((err) => {
      console.log(err)
    })
}

watch(
  () => searchForm.invokeType,
  (val) => {
    getUsageInfo()
    getStatisticsList()
  }
)

watch(
  () => searchForm.ramIds,
  (val) => {
    getUsageInfo()
    getStatisticsList()
  },
  { deep: true }
)

watch(
  () => datePickerRef.value?.$refs.pickerPanel.rangeState.from,
  (val) => {
    const middle = dayjs(val)
    rangeStart.value = middle.add(-89, 'day')
    rangeEnd.value = middle.add(89, 'day')
  }
)

const modelDataSource = ref([])

const getStatisticsList = () => {
  const params = {
    domainTypes: ['SPEECH'],
    subType: searchForm.subType,
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    ramIds: searchForm.ramIds || []
  }

  if (!!inferenceId.value) {
    params.inferenceId = inferenceId.value
  }

  queryStatisticsList(params)
    .then((res) => {
      if (res && res.totalSize > 0) {
        modelDataSource.value = res.dataRows
        pageInfo.totalSize = res.totalSize
        pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
      } else {
        modelDataSource.value = []
      }
    })
    .catch((err) => {
      console.log(err)
    })
}

watch(
  () => inferenceId.value,
  (val) => {
    getUsageInfo()
    getStatisticsList()
  }
)

watch(
  () => searchForm.subType,
  () => {
    if (inferenceId.value) {
      inferenceId.value = ''
    } else {
      getUsageInfo()
      getStatisticsList()
    }
  }
)

const refreshList = () => {
  getUsageInfo()
  getStatisticsList()
}

const chaGroupName = computed(() => {
  const urlParams = new URLSearchParams(window.location.search)
  const params = Object.fromEntries(urlParams)
  if (params.hasOwnProperty('chaGroupName')) {
    return params.chaGroupName
  }
  return ''
})

const areas = ref([])
const poolMap = new Map()

const getPoolList = () => {
  getDefaultPoolList().then((res) => {
    areas.value = res?.filter((item) => item.poolName)
    res?.forEach((item) => {
      poolMap.set(item.poolId, item.poolName)
    })
    getModelList('init')
  })
}

const onChangePoolId = () => {
  inferenceId.value = ''
  getModelList()
  getUsageInfo()
  getStatisticsList()
}
onMounted(() => {
  if (route.query.subType) {
    onClickTab({ type: route.query.subType }, subTypeList.value, 'subType')
  }
  getUsageInfo()
  getStatisticsList()
  getPoolList()
})
</script>
<style lang="scss" scoped>
.search-header {
  border-radius: 16px;
  background: rgb(255, 255, 255);
  padding-bottom: 20px;

  .search-row {
    padding-left: 24px;
    padding-right: 24px;
  }

  .form-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
  }

  .cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 50px;
    align-items: center;
    margin-top: 6px;
    padding: 0 24px 20px;
    border-bottom: 1px solid rgb(225, 229, 238);
    .card {
      display: flex;
      border-right: 1px solid rgb(221, 221, 221);
      .blue-dot {
        display: inline-block;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: rgb(26, 106, 255);
        margin: 5px 0px 0 0;
        box-shadow: 0 0 0 4px rgba(0, 106, 255, 0.1);
      }
      .red-dot {
        display: inline-block;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: rgb(240, 3, 20);
        margin: 5px 0px 0 0;
        box-shadow: 0 0 0 4px rgba(240, 3, 20, 0.1);
      }
      .green-dot {
        display: inline-block;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: rgb(0, 167, 6);
        margin: 5px 0px 0 0;
        box-shadow: 0 0 0 4px rgba(0, 167, 6, 0.1);
      }
      .card-info {
        margin-left: 16px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 10px;
        .card-label {
          color: rgb(125, 126, 135);
          font-size: 14px;
          font-weight: 400;
          line-height: 16.8px;
          letter-spacing: 0px;
          text-align: left;
        }

        .number {
          color: rgb(31, 31, 33);
          font-size: 28px;
          font-weight: 500;
          line-height: 29.8px;
          letter-spacing: 0px;
          text-align: left;
        }

        .unit {
          color: rgb(31, 31, 33);
          font-size: 12px;
          font-weight: 400;
          line-height: 18px;
          letter-spacing: 0px;
          text-align: justify;
        }
      }
    }
    .card:last-child {
      border-right: none;
    }
  }
}
.model-list {
  min-height: calc(100vh - 220px);
  border-radius: 16px;
  background: rgb(255, 255, 255);

  padding-bottom: 24px;
  padding-top: 28px;
  padding-left: 24px;
  padding-right: 24px;

  .list-header {
    margin-top: 20px;
    width: 100%;
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;

    .title-wrapper {
      display: flex;
      flex-direction: row;
      align-items: center;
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
      font-size: 16px;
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
        display: flex;
        align-items: center;
        justify-content: center;
        margin-left: 12px;
        padding: 4px;
        cursor: pointer;
      }
    }
  }

  .table-list {
    margin-top: 20px;

    .link-btn {
      color: rgb(26, 106, 255);
      font-size: 14px;
      font-weight: 400;
      line-height: 16.8px;
      letter-spacing: 0px;
      text-align: justify;

      cursor: pointer;
    }
  }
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
.tab-container.voice {
  border-radius: 13px;
  .tab-item {
    margin: 0;
    height: 26px;
    width: 80px;
    border-radius: 13px;
    &.active {
      background: #dce8ff;
    }
  }
}

.checkbox {
  margin-right: 10px;
}
:deep(.haloe-checkbox-wrapper) {
  display: flex-inline;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  letter-spacing: 0px;
  text-align: justify;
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

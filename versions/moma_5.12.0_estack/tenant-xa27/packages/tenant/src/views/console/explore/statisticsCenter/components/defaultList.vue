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
          <!-- <e-formItem
            label="资源池："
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
          </e-formItem> -->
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
          <div class="card-info">
            <span class="card-label">{{ $t('explore.statisticsCenter.totalTokenCount') }}</span>
            <div>
              <span class="number">{{ formatTokens(callingDetails.totalTokens) }}</span>
              <span class="unit"> {{ tokensUnit }} </span>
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
      <div class="refresh-wrapper">
        <div class="checkbox">
          <e-checkbox
            :label="$t('explore.statisticsCenter.displayByMillionTokens')"
            size="large"
            v-model="localCheckedMillion"
            @on-change="onChangeUnit"
          ></e-checkbox>
        </div>
        <e-select
          filterable
          clearable
          show-filter
          style="width: 240px"
          v-model="selectedModelName"
          :placeholder="$t('explore.statisticsCenter.selectModelPlaceholder')"
        >
          <e-option
            v-for="item in modelList"
            :value="item.modelName"
            :key="item.modelName"
          >
            {{ item.modelName }}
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
        <template #domainType="{ row }">
          <div>{{ domainTypeLabel(row) }}</div>
        </template>
        <template #payType="{ row }">
          <div>{{ payTypeLabel(row) }}</div>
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
            <!-- <div
              class="token-wrap"
              v-if="row.paidThinkTokens !== null"
            >
              <e-tag
                color="primary"
                dark
                type="border"
                >{{ $t('explore.statisticsCenter.paidTag') }}</e-tag
              >
              <span v-if="row.paidThinkTokens > 0">{{ formatTokens(row.paidThinkTokens) }}{{ tokensUnit }}</span>
              <span v-else>--</span>
              <img
                src="@/assets/img/experience/deepthink-statistics.svg"
                width="15"
              />
            </div>
            <div
              class="token-wrap"
              v-if="row.paidNoThinkTokens !== null"
            >
              <e-tag
                color="primary"
                dark
                type="border"
                >{{ $t('explore.statisticsCenter.paidTag') }}</e-tag
              >
              <span v-if="row.paidNoThinkTokens > 0">{{ formatTokens(row.paidNoThinkTokens) }}{{ tokensUnit }}</span>
              <span v-else>--</span>
              <img
                src="@/assets/img/experience/no-deepthink-statistics.svg"
                width="15"
              />
            </div> -->
            <!-- <div
              class="token-wrap"
              v-if="row.paidThinkTokens == null && row.paidNoThinkTokens == null"
            >
              <e-tag
                dark
                type="border"
                >{{ $t('explore.statisticsCenter.totalTag') }}</e-tag
              >
              <span v-if="row.completionTokens > 0">{{ formatTokens(row.completionTokens) }}{{ tokensUnit }}</span>
              <span v-else>--</span>
            </div> -->
            <!-- <div
              v-if="row.paidThinkTokens != null"
              class="token-wrap"
              style="display: flex; align-items: center"
            >
              <e-tag
                dark
                type="border"
                >{{ $t('explore.statisticsCenter.totalTag') }}</e-tag
              >
              <span v-if="row.completionTokens > 0">{{ formatTokens(row.completionTokens) }}{{ tokensUnit }} </span>
              <span v-else>--</span>
              <img
                src="@/assets/img/experience/deepthink-statistics.svg"
                width="15"
              />
            </div> -->
            <div
              class="token-wrap"
              style="display: flex; align-items: center"
            >
              <e-tag
                dark
                type="border"
                >{{ $t('explore.statisticsCenter.totalTag') }}</e-tag
              >
              <span v-if="row.completionTokens > 0">{{ formatTokens(row.completionTokens) }}{{ tokensUnit }} </span>
              <span v-else>--</span>
              <!-- <img
                src="@/assets/img/experience/no-deepthink-statistics.svg"
                width="15"
              /> -->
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
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getDomainTypeLabel } from '@/utils/common'
import { useProxy } from '@/utils/vueApis'
import dayjs from 'dayjs'

import { useTable } from './useTable.js'
import { queryDomainTypes } from '@/api/modelSquare'
import { queryPlatformModelAll, queryTokenUsage, queryStatisticsList } from '@/api/statisticsCenter'
import { queryExperienceStatus } from '@/api/experience'
import useConfigStore from '@/store/modules/config'
import useStatisticsList from '../useStatisticsList.js'
import { getDefaultPoolList } from '@/api/newOrder'
import store from '@/store'

const emit = defineEmits(['changeUnit'])
const props = defineProps({
  checkedMillion: {
    type: Boolean,
    default: false
  }
})

const { userInfo } = store.userStore

const config = useAppConfig()

const route = useRoute()
const router = useRouter()
const proxy = useProxy()
const { t } = useI18n()

const { columns } = new useTable()

const { invokeTypeList, InvokeNameMap, ramUserData } = useStatisticsList()

const searchFormRef = ref()
const datePickerRef = ref()

const searchForm = reactive({
  beginDate: new Date(),
  endDate: new Date(),
  invokeType: InvokeNameMap.All,
  ramIds: [],
  defaultPoolId: route.query.poolId
})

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

const localCheckedMillion = ref(false)
const onChangeUnit = (val) => {
  emit('changeUnit', val)
}
watch(
  () => props.checkedMillion,
  (val) => {
    localCheckedMillion.value = val
  }
)
const tokensUnit = computed(() => {
  if (props.checkedMillion) {
    return t('explore.statisticsCenter.millionTokens')
  } else {
    return t('explore.statisticsCenter.thousandTokens')
  }
})

const payTypeLabel = (row) => {
  if (+row.payType === 1) {
    return t('explore.statisticsCenter.paid')
  }

  return t('explore.statisticsCenter.free')
}

// 模型类型文案统一走 @/utils/common getDomainTypeLabel（shared 注册表按当前语言本地化；
// 后端 domain-types 仅返回中文描述，留作未登记值的回退）
const domainTypeLabel = (row) => getDomainTypeLabel(row.domainType, domainTypeMap)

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
    name: 'statisticsChats',
    query: {
      ramIds: searchForm.ramIds.length > 0 ? searchForm.ramIds.join('+') : [],
      inferenceId: row.inferenceId,
      invokeType: searchForm.invokeType,
      beginDate: dateFormatString(searchForm.beginDate),
      endDate: dateFormatString(searchForm.endDate),
      defaultPoolId: searchForm.defaultPoolId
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

const selectedModelName = ref('')
const modelList = ref([])

const getModelList = (type) => {
  queryPlatformModelAll()
    .then((res) => {
      if (res.length > 0) {
        // 排除语音模型（subType 以 AUDIO 开头），并按 modelName 去重保留首条
        const seen = new Set()
        modelList.value = res
          .filter((item) => !(item.subType && item.subType.startsWith('SPEECH')))
          .filter((item) => {
            if (seen.has(item.modelName)) {
              return false
            }
            seen.add(item.modelName)
            return true
          })
        if (chaGroupName.value && type === 'init') {
          const models = modelList.value.filter((item) => item.modelName === chaGroupName.value)
          if (models.length > 0) {
            selectedModelName.value = models[0].modelName
          }
        }
      } else {
        modelList.value = []
      }
    })
    .catch(() => {
      console.log('queryPlatformModelAll error')
    })
}

const callingDetails = reactive({
  failedCalls: '0',
  totalCalls: '0',
  totalTokens: '0'
})

const dateFormatString = (date) => {
  return dayjs(date).format('YYYY-MM-DD')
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

const getUsageInfo = () => {
  const params = {
    invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    ramIds: searchForm.ramIds,
    domainTypes: domainTypeList.value
  }

  queryTokenUsage(params)
    .then((res) => {
      if (res) {
        callingDetails.failedCalls = res.failedCalls || 0
        callingDetails.totalCalls = res.totalCalls || 0
        callingDetails.totalTokens = res.totalTokens || 0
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
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    invokeType: +searchForm.invokeType,
    beginDate: dateFormatString(searchForm.beginDate),
    endDate: dateFormatString(searchForm.endDate),
    ramIds: searchForm.ramIds || [],
    domainTypes: domainTypeList.value
  }

  if (!!selectedModelName.value) {
    params.modelName = selectedModelName.value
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
  () => selectedModelName.value,
  (val) => {
    // 同步到 URL
    const newQuery = { ...route.query }
    if (val) {
      newQuery.modelName = val
    } else {
      delete newQuery.modelName
    }
    router.replace({ query: newQuery })

    getUsageInfo()
    getStatisticsList()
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
  selectedModelName.value = ''
  getModelList()
  getUsageInfo()
  getStatisticsList()
}

const domainTypeMap = new Map()

const domainTypeList = ref([])

const getDomainTypeList = async () => {
  return queryDomainTypes().then((res) => {
    domainTypeList.value = []
    domainTypeMap.clear()

    res?.forEach((item) => {
      domainTypeMap.set(item.label, item.description)
      if (item.label !== 'SPEECH') {
        domainTypeList.value.push(item.label)
      }
    })

    // 根据 URL 参数过滤 domainType
    const queryDomainType = route.query.domainType
    if (queryDomainType && queryDomainType !== 'SPEECH' && domainTypeList.value.includes(queryDomainType)) {
      domainTypeList.value = [queryDomainType]
    }
  })
}

onMounted(async () => {
  // 从 URL 恢复选中的模型
  if (route.query.modelName) {
    selectedModelName.value = route.query.modelName
  }

  await getDomainTypeList()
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
    flex-wrap: nowrap;
    align-items: center;
    gap: 16px;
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
    :deep(.haloe-table-cell) {
      padding-right: 0 !important;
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

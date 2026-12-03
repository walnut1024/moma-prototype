<template>
  <div class="right-container">
    <consoleComp :new-header="false">
      <template #header>
        <e-breadcrumb
          @backBtnClick="goBack"
          :back="true"
        >
          <e-breadcrumbItem to="/console/orderManage/orderList">{{ $t('orderManage.resourcePackage') }}</e-breadcrumbItem>
          <e-breadcrumbItem>{{ $t('orderManage.detail') }}</e-breadcrumbItem>
        </e-breadcrumb>
      </template>
      <div class="custom-alert">
        <div class="alert-icon">
          <e-icon
            type="warning-filled"
            color="#1A6AFF"
            size="16"
          /><span style="margin-left: 5px"
            >{{ $t('orderManage.resourceDeductionTip') }}
            <span
              class="link"
              @click="goToHelp"
              >{{ $t('orderManage.viewInstruction') }}</span
            ></span
          >
        </div>
      </div>
      <div class="table-container">
        <div class="top-container">
          <div class="search-content">
            <e-date-picker
              type="daterange"
              :placeholder="$t('orderManage.dateRangePlaceholder')"
              style="width: 300px"
              :model-value="[detailStartTime, detailEndTime]"
              :options="dataPickerOptions"
              confirm
              :clearable="false"
              @on-change="onDetailDateChange"
              @on-ok="onConfirmDetailTime"
              @on-clear="onClearDetailTime"
            ></e-date-picker>
            <div>
              <e-checkbox
                :label="$t('orderManage.millionTokensToggle')"
                size="large"
                v-model="checkedMillion"
              ></e-checkbox>
              <e-input
                v-model="detailKeyword"
                :placeholder="$t('orderManage.searchSpecPlaceholder')"
                icon="search"
                style="width: 250px; margin-right: 15px"
                @on-enter="onDetailSubmit"
                @on-click="onDetailSubmit"
              >
              </e-input>
              <span class="icon-container">
                <e-icon
                  type="restore"
                  size="16"
                  @click="onDetailRefresh"
                >
                </e-icon>
              </span>
            </div>
          </div>
        </div>
        <e-table
          :columns="deductionColumns"
          :data="detailData"
          @on-filter-checkbox-enum-change="handleFilterChange"
        >
          <template #inferenceName="{ row }">
            <div class="model-name">
              <span>{{ row.inferenceName }}</span>
              <div
                v-if="row.inferenceName === 'SenseVoice'"
                class="voice"
              >
                {{ $t('orderManage.speechRecognition') }}
              </div>
              <div
                v-if="row.inferenceName === 'CosyVoice'"
                class="voice"
              >
                {{ $t('orderManage.speechSynthesis') }}
              </div>
            </div>
          </template>
          <template #domainType="{ row }">
            <span>{{ getModelDescription(row.domainType) }}</span>
          </template>
          <template #useTime="{ row }">
            <span>{{ formatTime(row.useTime) }}</span>
          </template>
          <template #totalTokens="{ row }">
            <span>{{ formatTokens(row.totalTokens, row.domainType, row.inferenceName) }}{{ getFeeUnit(row.inferenceName) }}</span>
          </template>
          <template #promptTokens="{ row }">
            <span>{{ formatTokens(row.promptTokens, row.domainType, row.inferenceName) }}{{ getFeeUnit(row.inferenceName) }}</span>
          </template>
          <template #completionTokens="{ row }">
            <span>{{
              row.domainType === 'SPEECH'
                ? '--'
                : formatTokens(row.completionTokens, row.domainType, row.inferenceName) + getFeeUnit(row.inferenceName)
            }}</span>
          </template>
          <template #totalUsageAmount="{ row }">
            <span>{{ row.totalUsageAmount + $t('orderManage.point') }}</span>
          </template>
        </e-table>
        <e-spin
          :show="store.loadingStore.status"
          fix
        />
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
      </div>
    </consoleComp>
  </div>
</template>
<script setup>
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { ref, reactive, onMounted, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import store from '@/store'
import dayjs from 'dayjs'
import { getResourceDetails } from '@/api/newOrder'
import { useProxy } from '@/utils/vueApis'
import { queryDomainTypes } from '@/api/modelSquare'
const { t } = useI18n()
const config = useAppConfig()
const router = useRouter()
const route = useRoute()
const detailStartTime = ref(dayjs().subtract(1, 'day').format('YYYY-MM-DD'))
const detailEndTime = ref(dayjs().format('YYYY-MM-DD'))
const proxy = useProxy()
const dataPickerOptions = computed(() => ({
  disabledDate(currentDate) {
    const date = dayjs().valueOf()
    const time = dayjs(currentDate).valueOf()
    return time > date
  }
}))
const detailKeyword = ref('')
const detailPageInfo = reactive({
  offset: 1,
  limit: 10,
  totalPage: 0,
  totalSize: 0
})
const limitRange = [10, 20, 50, 100]
const domainType = ref([])
const modelCategoryOptions = ref([])
const deductionColumns = computed(() => [
  {
    title: t('orderManage.column.specName'),
    key: 'inferenceName',
    slot: 'inferenceName',
    width: 220
  },
  {
    title: t('orderManage.column.modelCategory'),
    key: 'domainType',
    slot: 'domainType',
    width: 120,
    filters: modelCategoryOptions.value,
    filterMultiple: true, // 开启多选
    showFilterType: 'filterCheckboxEnum',
    filterMethod(value, row) {
      return row?.domainType === value
    }
  },
  {
    title: t('orderManage.column.deductionTime'),
    slot: 'useTime',
    width: 230
  },
  {
    title: t('orderManage.column.totalTokens'),
    slot: 'totalTokens'
  },
  {
    title: t('orderManage.column.inputTokens'),
    slot: 'promptTokens'
  },
  {
    title: t('orderManage.column.outputTokens'),
    slot: 'completionTokens'
  },
  {
    title: t('orderManage.column.totalResourcePoint'),
    slot: 'totalUsageAmount'
  }
])
const detailData = ref([])

const goToHelp = () => {
  window.parent.postMessage({ helpCenterUrl: `${opLink('tokensPriceUrl')}?accessType=helpWindow` })
}
const goBack = () => {
  router.go(-1)
}

const formatTime = (time) => {
  if (time) {
    return dayjs(time).format('YYYY-MM-DD HH:mm') + '-' + dayjs(time).add(1, 'hour').format('YYYY-MM-DD HH:mm')
  } else {
    return '--'
  }
}
const checkedMillion = ref(false)

const getFeeUnit = (chaGroupName) => {
  switch (chaGroupName) {
    case 'SenseVoice':
      return t('orderManage.unit.second')
    case 'CosyVoice':
      return t('orderManage.unit.tenThousandChars')
    default:
      return tokensUnit.value
  }
}

const tokensUnit = computed(() => {
  if (checkedMillion.value) {
    return t('orderManage.unit.millionTokens')
  } else {
    return t('orderManage.unit.thousandTokens')
  }
})

const thousandsTokens = (num) => {
  if (!num) {
    return 0
  }
  return num / 1000
}

const millionTokens = (num) => {
  if (!num) {
    return 0
  }

  return num / 1000000
}

const formatTokens = (num, domainType, inferenceName) => {
  if (domainType === 'SPEECH') {
    if (inferenceName === 'CosyVoice') {
      return num / 10000
    } else {
      return num
    }
  } else {
    if (checkedMillion.value) {
      return millionTokens(num)
    } else {
      return thousandsTokens(num)
    }
  }
}

const getModelDescription = (domainType) => {
  return modelCategoryOptions.value?.find((item) => item.value === domainType)?.label
}

const handleFilterChange = (event) => {
  const backFilters = {}
  event.columns
    .filter((item) => item.showFilterType === 'filterCheckboxEnum')
    .forEach((item) => {
      backFilters[item.key] = item._filterChecked
    })
  domainType.value = backFilters.domainType
  getDetailList()
}

const getDetailList = () => {
  store.loadingStore.startLoading()
  getResourceDetails(route.query.instanceId, {
    pageNo: detailPageInfo.offset,
    pageSize: detailPageInfo.limit,
    inferenceName: detailKeyword.value,
    beginDate: detailStartTime.value ? dayjs(detailStartTime.value).format('YYYY-MM-DD') : undefined,
    endDate: detailEndTime.value ? dayjs(detailEndTime.value).format('YYYY-MM-DD') : undefined,
    domainTypes: domainType.value?.length > 0 ? domainType.value : undefined
  })
    .then((res) => {
      detailPageInfo.totalSize = res?.totalSize
      detailData.value = res?.dataRows || []
    })
    .finally(() => {
      store.loadingStore.finishLoading()
    })
}
const onDetailSubmit = () => {
  getDetailList()
}
const onDetailRefresh = () => {
  getDetailList()
}
const onClearDetailTime = () => {
  detailStartTime.value = ''
  detailEndTime.value = ''
  getDetailList()
}
const onDetailDateChange = (dateTimeRange) => {
  detailStartTime.value = dateTimeRange[0]
  detailEndTime.value = dateTimeRange[1]
}
const onConfirmDetailTime = () => {
  const daysDiff = dayjs(detailEndTime.value).diff(dayjs(detailStartTime.value), 'day')
  if (daysDiff > 30) {
    proxy.$Message.warning({
      content: t('orderManage.maxThirtyDays'),
      duration: 5,
      closable: true,
      background: false
    })
  } else {
    getDetailList()
  }
}
const onDetailPageChange = (val) => {
  detailPageInfo.offset = val
  getDetailList()
}
const onDetailPageSizeChange = (val) => {
  detailPageInfo.limit = val
  getDetailList()
}
onMounted(() => {
  queryDomainTypes().then((res) => {
    modelCategoryOptions.value = res?.map((item) => {
      return {
        label: item.description,
        value: item.label
      }
    })
  })
  getDetailList()
})
</script>
<style lang="scss" scoped>
.custom-alert {
  background-color: #e8f3ff; /* 浅蓝色背景 */
  padding: 10px 16px;
  border-radius: 6px;
  font-size: 12px;
}

.alert-icon {
  display: flex;
  align-items: center;
  margin-right: 5px;

  .link {
    cursor: pointer;
    color: #1a6aff;
  }
}

li::marker {
  color: #1a6aff;
}

.search-content {
  display: flex;
  justify-content: space-between;
  margin-bottom: 20px;
}

.table-container {
  margin-top: 20px;
  padding: 20px 24px;
  background: #fff;
  border-radius: 16px;
}

.model-name {
  display: flex;
  align-items: center;
  .voice {
    height: 18px;
    width: 56px;
    line-height: 18px;
    text-align: center;
    margin-left: 8px;
    border-radius: 2px;
    background: linear-gradient(rgba(0, 79, 255, 0.1), rgba(0, 255, 246, 0.1), rgba(0, 237, 255, 0.1));
    color: #001aff;
    font-size: 12px;
    font-weight: 500;
  }
}
</style>

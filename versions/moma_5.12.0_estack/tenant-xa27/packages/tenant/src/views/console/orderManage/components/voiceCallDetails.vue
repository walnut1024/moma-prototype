<template>
  <div class="right-container">
    <consoleComp :new-header="false">
      <template #header>
        <e-breadcrumb
          @backBtnClick="goBack"
          :back="true"
        >
          <e-breadcrumbItem to="/console/orderManage/orderList">智能设备语音通话（一次性计费）</e-breadcrumbItem>
          <e-breadcrumbItem>明细</e-breadcrumbItem>
        </e-breadcrumb>
      </template>
      <div class="custom-alert">
        <div class="alert-icon">
          <e-icon
            type="warning-filled"
            color="#1A6AFF"
            size="16"
          /><span style="margin-left: 5px"
            >用量明细按小时输出，套餐包扣除规则详见
            <span
              class="link"
              @click="goToHelp"
              >查看说明</span
            ></span
          >
        </div>
      </div>
      <div class="table-container">
        <div class="top-container">
          <div class="search-content">
            <e-date-picker
              type="daterange"
              placeholder="请选择开始日期-请选择结束日期"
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
                label="tokens单位切换为百万tokens"
                size="large"
                v-model="checkedMillion"
              ></e-checkbox>
              <e-input
                v-model="detailKeyword"
                placeholder="按规格名称搜索"
                :icon="detailKeyword.length > 0 ? 'close' : 'search'"
                style="width: 250px; margin-right: 15px"
                @on-change="handleKeywordChange"
                @on-enter="onDetailSubmit"
                @on-click="handleKeywordClick"
              >
              </e-input>
              <span class="icon-container">
                <e-icon
                  type="refresh"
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
        >
          <template #inferenceName="{ row }">
            <div class="model-name">
              <span
                class="link"
                @click="toModelDetails(row.inferenceName)"
                >{{ row.inferenceName }}</span
              >
              <div
                v-if="row.inferenceName === 'SenseVoice'"
                class="voice"
              >
                语音识别
              </div>
              <div
                v-if="row.inferenceName === 'CosyVoice'"
                class="voice"
              >
                语音合成
              </div>
            </div>
          </template>
          <template #useType="{ row }">
            <span>{{ getModelDescription(row.useType) }}</span>
          </template>
          <template #useTime="{ row }">
            <span>{{ formatTime(row.useTime) }}</span>
          </template>
          <template #totalTokens="{ row }">
            <span>{{
              row.useType === 'CHAT'
                ? formatTokens(row.chatUsageAmount) + tokensUnit
                : nativeFormatSeconds(row.useType === 'ASR' ? row.asrUsageAmount : row.ttsUsageAmount)
            }}</span>
          </template>
          <template #promptTokens="{ row }">
            <span>{{ row.useType === 'CHAT' ? formatTokens(row.promptTokens) + tokensUnit : '--' }}</span>
          </template>
          <template #completionTokens="{ row }">
            <span>{{ row.useType === 'CHAT' ? formatTokens(row.completionTokens) + tokensUnit : '--' }}</span>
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
import { originUrl } from '@moma/shared'
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import HeaderFilter from '../../components/HeaderFilter'
import { ref, reactive, onMounted, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import store from '@/store'
import dayjs from 'dayjs'
import { getAiVocieCallDetails } from '@/api/newOrder'
import { useProxy } from '@/utils/vueApis'
import { queryAllProject } from '@/api/modelSquare'
import { nativeFormatSeconds } from '@/utils/index'
import { debounce } from 'lodash-es'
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
const useTypes = ref([])
const modelCategoryOptions = [
  {
    value: 'CHAT',
    label: '文本对话'
  },
  {
    value: 'ASR',
    label: '语音识别'
  },
  {
    value: 'TTS',
    label: '语音合成'
  }
]
const deductionColumns = computed(() => [
  {
    title: '规格名称',
    key: 'inferenceName',
    slot: 'inferenceName',
    width: 220
  },
  {
    title: '使用类型',
    key: 'useType',
    slot: 'useType',
    width: 120,
    renderHeader: (h, { row }) => {
      return h('span', [
        h('span', '使用类型'),
        h(HeaderFilter, {
          filters: modelCategoryOptions,
          onConfirm: (val) => {
            useTypes.value = val
            detailPageInfo.offset = 1
            getDetailList()
          }
        })
      ])
    }
  },
  {
    title: '使用时间',
    slot: 'useTime',
    width: 190
  },
  {
    title: '调用量（总量）',
    slot: 'totalTokens'
  },
  {
    title: '调用量（输入量）',
    slot: 'promptTokens'
  },
  {
    title: '调用量（输出量）',
    slot: 'completionTokens'
  }
])
const detailData = ref([])

const currentPoolId = computed(() => route.query.poolId || sessionStorage.getItem('pool_id'))

const goToHelp = () => {
  window.parent.postMessage({ helpCenterUrl: `${opLink('AI_VOICE_MODEL_USE')}?accessType=helpWindow` })
}
const goBack = () => {
  router.go(-1)
}

const formatTime = (time) => {
  if (time) {
    return (
      dayjs(time).format('YYYY-MM-DD HH:mm') + '-' + (dayjs(time).add(1, 'hour').hour() === 0 ? '24:00' : dayjs(time).add(1, 'hour').format('HH:mm'))
    )
  } else {
    return '--'
  }
}
const checkedMillion = ref(false)

const tokensUnit = computed(() => {
  if (checkedMillion.value) {
    return '百万Tokens'
  } else {
    return '千Tokens'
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

const formatTokens = (num) => {
  if (checkedMillion.value) {
    return millionTokens(num)
  } else {
    return thousandsTokens(num)
  }
}

const getModelDescription = (useType) => {
  return modelCategoryOptions.find((item) => item.value === useType)?.label
}

const toModelDetails = (modelName) => {
  let transferedModelName = modelName
  if (modelName.includes('（深度思考）')) {
    transferedModelName = transferedModelName.split('（')[0]
  }
  queryAllProject(currentPoolId.value).then((res) => {
    const defaultProjectId = res?.find((item) => item?.isDefault)?.projectId
    if (defaultProjectId) {
      window.open(
        `${originUrl(config.ICP_MODEL_SQUARE)}?poolId=${currentPoolId.value}&projectId=${defaultProjectId}&modelName=${transferedModelName}&from=maas`,
        '_blank'
      )
    } else {
      proxy.$Message.warning('未查询到默认项目空间')
    }
  })
}

const getDetailList = () => {
  store.loadingStore.startLoading()
  getAiVocieCallDetails(route.query.instanceId, {
    pageNo: detailPageInfo.offset,
    pageSize: detailPageInfo.limit,
    inferenceName: detailKeyword.value,
    beginDate: detailStartTime.value ? dayjs(detailStartTime.value).format('YYYY-MM-DD') : undefined,
    endDate: detailEndTime.value ? dayjs(detailEndTime.value).format('YYYY-MM-DD') : undefined,
    useTypes: useTypes.value?.length > 0 ? useTypes.value : undefined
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
  detailPageInfo.offset = 1
  getDetailList()
}
const handleKeywordChange = debounce(() => onDetailSubmit(), 600)
const handleKeywordClick = () => {
  if (detailKeyword.value?.length > 0) {
    detailKeyword.value = ''
  }
  onDetailSubmit()
}
const onDetailRefresh = () => {
  getDetailList()
}
const onClearDetailTime = () => {
  detailStartTime.value = ''
  detailEndTime.value = ''
  detailPageInfo.offset = 1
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
      content: '开始日期和结束日期相差不能超过30天',
      duration: 5,
      closable: true,
      background: false
    })
  } else {
    detailPageInfo.offset = 1
    getDetailList()
  }
}
const onDetailPageChange = (val) => {
  detailPageInfo.offset = val
  getDetailList()
}
const onDetailPageSizeChange = (val) => {
  detailPageInfo.offset = 1
  detailPageInfo.limit = val
  getDetailList()
}
onMounted(() => {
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

  .link {
    color: #1a6aff;
    cursor: pointer;
  }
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

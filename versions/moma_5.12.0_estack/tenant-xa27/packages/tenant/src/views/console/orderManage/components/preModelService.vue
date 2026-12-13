<template>
  <div>
    <div class="table-container">
      <div class="top-container">
        <div class="button-container">
          <e-button
            type="primary"
            icon="a-ShoppingCart"
            @click="orderPreModelHour"
            >{{ $t('orderManage.orderNow') }}</e-button
          >
          <e-tooltip :content="$t('orderManage.operationsOnlyUnsubscribe')" transfer>
            <e-button type="secondary" class="icon-time" no-border disabled>
              {{ $t('orderManage.batchUnsubscribe') }}
            </e-button>
          </e-tooltip>
        </div>
        <div>
          <e-input
            v-model="keyword"
            :placeholder="$t('orderManage.searchSpecPlaceholder')"
            :icon="keyword.length > 0 ? 'close' : 'search'"
            style="width: 250px; margin-right: 15px"
            @on-change="handleKeywordChange"
            @on-enter="onSubmit"
            @on-click="handleKeywordClick"
          >
          </e-input>
          <span class="icon-container">
            <e-icon
              type="refresh"
              size="16"
              @click="onRefresh"
            >
            </e-icon>
          </span>
        </div>
      </div>
      <p v-if="orderError" role="alert">{{ orderError }}</p>
      <e-table
        :columns="columns"
        :data="tableData"
        row-key="instanceId"
        :loading="store.loadingStore.status"
        fixed-shadow="auto"
      >
        <template #chaGroupName="{ row }">
          <div class="model-name">
            <span
              class="link"
              @click="toModelDetails(row)"
              >{{ row.chaGroupName }}</span
            >
            <div
              v-if="row.chaGroupName === 'SenseVoice'"
              class="voice"
            >
              {{ $t('orderManage.speechRecognition') }}
            </div>
            <div
              v-if="row.chaGroupName === 'CosyVoice'"
              class="voice"
            >
              {{ $t('orderManage.speechSynthesis') }}
            </div>
          </div>
        </template>
        <template #domainType="{ row }">
          <span>{{ getModelDescription(row.domainType) }}</span>
        </template>
        <template #vendorName="{ row }">
          <span>{{ getVendorDisplayName(row.vendorName) }}</span>
        </template>
        <template #scene="{ row }">
          <div v-if="row.scenes?.length <= 3">
            <div
              v-for="item in row.scenes"
              :key="item?.sceneId || item?.sceneName"
            >
              <div class="price-col">
                {{ item?.sceneName }}
              </div>
            </div>
          </div>
          <div
            v-else
            class="scenes-summary-cell"
          >
            <span class="scenes-count-text">{{ $t('orderManage.totalScenes', { count: row.scenes?.length || 0 }) }}</span>
            <span
              v-if="row.scenes?.length > 0"
              class="view-detail-btn"
              @click.stop="openFeeDetailModal(row)"
              >{{ $t('orderManage.viewDetail') }}</span
            >
          </div>
        </template>
        <template #price="{ row }">
          <div v-if="row.scenes?.length <= 3">
            <div
              v-if="row.scenes?.length <= 1"
              class="price-col"
            >
              <span class="price">{{ row.scenes[0]?.fee + ' ' + getFeeUnit(row) }}</span>
            </div>
            <div v-else>
              <div
                v-for="item in row.scenes"
                :key="item?.sceneId || item?.sceneName"
              >
                <div class="price-col">
                  <span class="price">{{ item?.fee + ' ' + getFeeUnit(row) }}</span>
                </div>
              </div>
            </div>
          </div>
          <div
            v-else
            class="fee-range-cell"
          >
            <span class="fee-range-text">{{ getFeeRange(row.scenes).min }} ~ {{ getFeeRange(row.scenes).max }}</span>
            <span class="fee-range-unit">{{ getFeeUnit(row) }}</span>
          </div>
        </template>
        <template #resourceStatus="{ row }">
          <span>
            <e-tag
              :color="getColorByValue(row.resourceStatus)"
              dark
              >{{ getLabelByValue(row.resourceStatus) }}</e-tag
            >
          </span>
        </template>
        <template #expireTime="{ row }">
          <div v-if="row.expireTime">
            <div
              v-if="row.ordered"
              :class="dateColor(row.expireTime)"
            >
              <span v-if="calculateDateDifference(row.expireTime) > 0">
                {{ $t('orderManage.expiresInDays', { count: calculateDateDifference(row.expireTime) }) }}
              </span>
              <span v-else-if="calculateDateDifference(row.expireTime) === 0">
                {{ $t('orderManage.expiresWithin24h') }}
              </span>
              <span
                v-else
                class="font-red"
              >
                {{ $t('orderManage.expired') }}
              </span>
            </div>
            <!-- 退订中不落入「已退订」：后端 CANCELING/CANCELED 均置 ordered=false，须按 resourceStatus 区分标签 -->
            <div
              v-else-if="row.resourceStatus === 'CANCELING'"
              class="font-gray"
            >
              {{ $t('orderManage.status.CANCELING') }}
            </div>
            <div
              v-else
              class="font-gray"
            >
              {{ $t('orderManage.unsubscribed') }}
            </div>
            <span :class="row.ordered ? '' : 'font-gray'">{{ row.expireTime }}</span>
          </div>
        </template>
        <template #operation="{ row }">
          <span>
            <e-tooltip
              :content="$t('orderManage.cannotReorder')"
              :disabled="!row.ordered"
              transfer
            >
              <span
                @click="!row.ordered ? onGoOrder(row.chaGroupId) : null"
                :class="row.ordered ? 'plugin-order' : 'plugin-name'"
                >{{ $t('orderManage.orderAction') }}</span
              >
            </e-tooltip>
          </span>
          <e-dropdown
            trigger="hover"
            placement="bottom-end"
            transfer
            @on-click="onClickDropdownItem($event, row)"
          >
            <span class="click-item">
              {{ $t('orderManage.more') }}
              <e-icon type="chevron-down"></e-icon>
            </span>
            <template #list>
              <e-dropdown-menu>
                <e-dropdown-item
                  v-if="row.domainType !== 'RERANK'"
                  name="modelView"
                  :disabled="!row.ordered"
                >
                  <e-tooltip
                    :content="$t('orderManage.pleaseOrderFirst')"
                    :disabled="row.ordered"
                    placement="left"
                    transfer
                  >
                    <span>{{ $t('orderManage.modelObservation') }}</span>
                  </e-tooltip>
                </e-dropdown-item>
                <e-dropdown-item name="modifyTime" disabled>
                  <e-tooltip :content="$t('orderManage.noPaygExpiration')" placement="left" transfer>
                    <span>{{ $t('orderManage.extendExpireTime') }}</span>
                  </e-tooltip>
                </e-dropdown-item>
                <e-dropdown-item name="unsubscribe" disabled>
                  <e-tooltip :content="$t('orderManage.operationsOnlyUnsubscribe')" placement="left" transfer>
                    <span>{{ $t('orderManage.unsubscribe') }}</span>
                  </e-tooltip>
                </e-dropdown-item>
              </e-dropdown-menu>
            </template>
          </e-dropdown>
        </template>
        <template #empty>
          <TableEmpty
            v-if="allTotalSize > 0"
            :desc-text="$t('orderManage.emptyFilteredDesc')"
            :operate-text="$t('orderManage.orderTokenBilling')"
            @handleClick="orderPreModelHour"
          />
          <TableEmpty
            v-else
            :desc-text="$t('orderManage.emptyNoOrderDesc')"
            :operate-text="$t('orderManage.orderTokenBilling')"
            @handleClick="orderPreModelHour"
          />
        </template>
      </e-table>
      <e-page
        show-total
        show-sizer
        transfer
        show-elevator
        :total="pageInfo.totalSize"
        :current="pageInfo.offset"
        :page-size="pageInfo.limit"
        :page-size-opts="limitRange"
        @on-change="onPageChange"
        @on-page-size-change="onPageSizeChange"
        style="margin-top: 10px"
      />
    </div>
    <!-- 资费详情弹窗 -->
    <e-modal
      v-model="feeDetailModalVisible"
      :title="currentFeeRow ? currentFeeRow.chaGroupName + ' — ' + $t('orderManage.feeDetail') : $t('orderManage.feeDetail')"
      width="800"
      footer-hide
    >
      <e-table
        v-if="currentFeeRow"
        :columns="feeModalColumns"
        :data="currentFeeRow.scenes"
        max-height="600"
        stripe
      >
        <template #fee="{ row }">
          <span class="modal-fee-style">
            {{ row.fee + ' ' + getFeeUnit(currentFeeRow) }}
          </span>
        </template>
      </e-table>
    </e-modal>
  </div>
</template>

<script setup>
import { buildDomainTypeOptions } from '@moma/shared'
import HeaderFilter from '../../components/HeaderFilter'
import { ref, reactive, onMounted, watch, computed, onUnmounted } from 'vue'
import { queryModelProviderList, queryOrderInstanceList } from '@/api/newOrder'
import { modelToOrder } from '@/views/console/explore/modelSquare/components/goToOrder'
import { useRouter } from '@/utils/vueApis'
import store from '@/store'
import { useRoute } from 'vue-router'
import TableEmpty from '@/views/console/components/tableEmpty.vue'
import { debounce } from 'lodash-es'
import { ensureProviderDisplayNameMap, getVendorDisplayName } from '@/utils/common'

const route = useRoute()
const { t } = useI18n()

defineProps({
  tokensModelInit: Boolean,
  voiceModelInit: Boolean
})
const router = useRouter()
const orderError = ref('')
// 预置模型服务全量类别筛选，映射统一走 @moma/shared modelDomain 注册表
const modelCategoryOptions = computed(() =>
  buildDomainTypeOptions(t, ['TEXT', 'SPEECH', 'VISION', 'VECTOR', 'RERANK', 'MULTIMODEL', 'EXTRACT', 'OTHER'])
)

const originVendors = ref([])
// 供应商筛选下拉：label 走中文名映射（API 映射异步到达后自动刷新），value 保持原始供应商标识参与过滤
const vendorFilterOptions = computed(() => originVendors.value.map((item) => ({ ...item, label: getVendorDisplayName(item.value) })))
const selectedChaGroupName = ref([])
const selectedDomainType = ref([])
const selectedVendorName = ref([])
const selectedResourceStatus = ref([])

let refreshTimer = null

const startTimer = (time = 30000) => {
  refreshTimer = setInterval(() => {
    getOrderList(false, false)
  }, time)
}

const stopTimer = () => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
}

const getFeeUnit = (row) => {
  const unit = row?.scenes?.[0]?.unit
  return unit ? t('orderManage.unit.yuanPerUnit', { unit }) : ''
}

const getModelDescription = (domainType) => {
  return modelCategoryOptions.value.find((item) => item.value === domainType)?.label
}

const toSortScenes = (scenes) => {
  if (!Array.isArray(scenes)) return scenes
  if (scenes.length === 2) {
    const tempScene = scenes[0]
    if (scenes[0]?.sceneName?.includes('输出')) {
      scenes[0] = scenes[1]
      scenes[1] = tempScene
    }
  } else if (scenes.length === 3) {
    const first = scenes.find((item) => item?.sceneName === '输入tokens')
    const second = scenes.find((item) => item?.sceneName === '输出tokens（思考模式）')
    const third = scenes.find((item) => item?.sceneName === '输出tokens（非思考模式）')
    // 仅当全部匹配成功时才重排，否则保留原始顺序
    if (first && second && third) {
      scenes[0] = first
      scenes[1] = second
      scenes[2] = third
    }
  }
  return scenes
}

const getPoolingData = (init, showLoading) => {
  getOrderList(init, showLoading)
  stopTimer()
  startTimer()
}
const getOrderList = (init, showLoading) => {
  if (showLoading) {
    store.loadingStore.startLoading()
  }
  let params = {
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    chaGroupTypes: ['2', '6', '7'],
    feeType: 'BILL',
    keyword: keyword.value?.trim(),
    modelSeries: selectedChaGroupName.value,
    domainTypes: selectedDomainType.value,
    vendorNames: selectedVendorName.value,
    orderedChaGroupStatusList: selectedResourceStatus.value,
    sortParams: [
      {
        fieldName: '',
        sortOrder: 'ASC'
      }
    ]
  }
  queryOrderInstanceList(params)
    .then((res) => {
      orderError.value = ''
      tableData.value = (res?.dataRows || []).map((item) => {
        return {
          ...item,
          _disabled: true,
          scenes: toSortScenes(item.scenes)
        }
      })
      pageInfo.totalSize = res?.totalSize || 0
      pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
      if (init) {
        allTotalSize.value = pageInfo.totalSize
      }
    })
    .catch(error => { orderError.value = error.message })
    .finally(() => {
      store.loadingStore.finishLoading()
    })
}

const filterTableData = () => {
  pageInfo.offset = 1
  getPoolingData(false, true)
}

// 供应商筛选选项：从服务商接口全量获取，与订购列表分页解耦
const getVendorList = () => {
  queryModelProviderList().then((res) => {
    originVendors.value = (res || []).map((item) => ({
      value: item.providerName,
      label: item.providerName
    }))
  })
}

onMounted(() => {
  // 供应商中文名映射（common 模块级缓存），与列表请求并行加载
  ensureProviderDisplayNameMap()
  getPoolingData(true, true)
  getVendorList()
})

onUnmounted(() => {
  stopTimer()
})

const calculateDateDifference = (expireTime) => {
  const currentDate = new Date()
  const expireDate = new Date(expireTime)
  const timeDifference = expireDate - currentDate
  const daysDifference = Math.floor(timeDifference / (1000 * 60 * 60 * 24))
  return daysDifference
}
const dateColor = (expireTime) => {
  const daysDifference = calculateDateDifference(expireTime)
  if (daysDifference <= 0) {
    return 'font-red'
  } else if (daysDifference <= 7) {
    return 'font-orange'
  } else {
    return ''
  }
}
const onGoOrder = (chaGroupId) => modelToOrder({ chaGroupId }, '_blank')
const orderPreModelHour = () => modelToOrder(null, '_blank')
const toModelDetails = row => router.push({ name:'modelSquareDetails', query:{...scopeQuery(), modelId:row.modelId, modelName:row.chaGroupName} })
const scopeQuery = () => route.query.workspaceId ? {scope:'project',workspaceId:route.query.workspaceId} : {scope:'space'}

const onPageChange = (val) => {
  pageInfo.offset = val
  getPoolingData(false, true)
}
const onPageSizeChange = (val) => {
  pageInfo.offset = 1
  pageInfo.limit = val
  getPoolingData(false, true)
}
const onSubmit = () => {
  pageInfo.offset = 1
  getPoolingData(false, true)
}
const handleKeywordChange = debounce(() => onSubmit(), 600)
const handleKeywordClick = () => {
  if (keyword.value?.length > 0) {
    keyword.value = ''
  }
  onSubmit()
}
const tableData = ref([])
const allTotalSize = ref(0)

const columns = computed(() => [
  { type: 'selection', width: 60, align: 'center', fixed: 'left' },
  {
    title: t('orderManage.column.specName'),
    key: 'chaGroupName',
    slot: 'chaGroupName',
    minWidth: 270,
    fixed: 'left',
    renderHeader: (h, { row }) => {
      return h('span', [
        h('span', t('orderManage.column.specName')),
        h(HeaderFilter, {
          filters: [
            { label: t('orderManage.specSeries.deepSeek'), value: 'DeepSeek' },
            { label: t('orderManage.specSeries.qwen'), value: 'Qwen' },
            { label: t('orderManage.specSeries.other'), value: 'Other' }
          ],
          onConfirm: (val) => {
            selectedChaGroupName.value = val
            filterTableData()
          }
        })
      ])
    }
  },
  {
    title: t('orderManage.column.modelCategory'),
    key: 'domainType',
    slot: 'domainType',
    minWidth: 150,
    renderHeader: (h, { row }) => {
      return h('span', [
        h('span', t('orderManage.column.modelCategory')),
        h(HeaderFilter, {
          filters: modelCategoryOptions.value,
          onConfirm: (val) => {
            selectedDomainType.value = val
            filterTableData()
          }
        })
      ])
    }
  },
  {
    title: t('orderManage.column.vendorName'),
    key: 'vendorName',
    slot: 'vendorName',
    minWidth: 150,
    renderHeader: (h, { row }) => {
      return h('span', [
        h('span', t('orderManage.column.vendorName')),
        h(HeaderFilter, {
          filters: vendorFilterOptions.value,
          onConfirm: (val) => {
            selectedVendorName.value = val
            filterTableData()
          }
        })
      ])
    }
  },
  {
    title: t('orderManage.column.billingScene'),
    slot: 'scene',
    minWidth: 280
  },
  {
    title: t('orderManage.column.listPrice'),
    slot: 'price',
    minWidth: 200
  },
  {
    title: t('orderManage.column.orderStatus'),
    key: 'resourceStatus',
    slot: 'resourceStatus',
    minWidth: 170,
    renderHeader: (h, { row }) => {
      return h('span', [
        h('span', t('orderManage.column.orderStatus')),
        h(HeaderFilter, {
          filters: [
            { label: t('orderManage.status.BILL_EXPIRED'), value: 'BILL_EXPIRED' },
            { label: t('orderManage.status.CANCELING'), value: 'CANCELING' },
            { label: t('orderManage.status.NOT_ORDERED'), value: 'NOT_ORDERED' },
            { label: t('orderManage.status.BILL_USING'), value: 'BILL_USING' },
            { label: t('orderManage.status.CANCELED'), value: 'CANCELED' },
            { label: t('orderManage.status.PENDING'), value: 'PENDING' }
          ],
          onConfirm: (val) => {
            selectedResourceStatus.value = val
            filterTableData()
          }
        })
      ])
    }
  },
  {
    title: t('orderManage.column.orderTime'),
    key: 'effectTime',
    minWidth: 200
  },
  {
    title: t('orderManage.column.expireTime'),
    key: 'expireTime',
    slot: 'expireTime',
    minWidth: 200
  },
  {
    title: t('orderManage.column.operation'),
    key: 'operation',
    slot: 'operation',
    minWidth: 160,
    fixed: 'right'
  }
])
const limitRange = [10, 20, 50, 100]
const pageInfo = reactive({
  offset: 1,
  limit: 10,
  totalPage: 0,
  totalSize: 0
})
const getLabelByValue = (value) => {
  const mapping = {
    BILL_EXPIRED: t('orderManage.status.BILL_EXPIRED'),
    FREEZING: t('orderManage.status.FREEZING'),
    CANCELING: t('orderManage.status.CANCELING'),
    NOT_ORDERED: t('orderManage.status.NOT_ORDERED'),
    BILL_USING: t('orderManage.status.BILL_USING'),
    FROZEN: t('orderManage.status.FROZEN'),
    CANCELED: t('orderManage.status.CANCELED'),
    PENDING: t('orderManage.status.PENDING'),
    ONCE_NONE: t('orderManage.status.ONCE_NONE')
  }
  return mapping[value]
}

const getColorByValue = (value) => {
  const mapping = {
    BILL_EXPIRED: 'primary',
    FREEZING: 'error',
    CANCELING: 'primary',
    NOT_ORDERED: 'default',
    BILL_USING: 'success',
    FROZEN: 'warning',
    CANCELED: 'default',
    PENDING: 'primary',
    ONCE_NONE: 'warning'
  }
  return mapping[value]
}

const getFeeRange = (scenes) => {
  const fees = (scenes || []).map((s) => Number(s?.fee)).filter((n) => !isNaN(n) && n !== null && n !== undefined)
  if (!fees.length) return { min: '--', max: '--' }
  return {
    min: Math.min(...fees),
    max: Math.max(...fees)
  }
}

const onClickDropdownItem = (name, row) => {
  if (name !== 'modelView') return
  router.push({ name:'statisticsList', query:{...scopeQuery(), model:row.chaGroupName} })
}

const onRefresh = () => {
  getPoolingData(false, true)
}
const keyword = ref('')

// 资费详情弹窗
const feeDetailModalVisible = ref(false)
const currentFeeRow = ref(null)
const feeModalColumns = computed(() => [
  { title: t('orderManage.column.billingScene'), key: 'sceneName', minWidth: 400 },
  { title: t('orderManage.column.listPrice'), key: 'fee', slot: 'fee', width: 180 }
])
const openFeeDetailModal = (row) => {
  currentFeeRow.value = row
  feeDetailModalVisible.value = true
}

watch(
  () => tableData.value,
  () => {
    const hasCanceling = tableData.value.some((item) => item.resourceStatus === 'CANCELING')
    if (hasCanceling) {
      stopTimer()
      startTimer(6000)
    } else {
      stopTimer()
      startTimer()
    }
  },
  { deep: true, immediate: true }
)
</script>

<style scoped lang="scss">
:deep(.haloe-table td) {
  height: 56px;
}
.tokens-info {
  margin-top: -10px;
  margin-bottom: 10px;
}
.tokens-inner {
  margin-top: -10px;
}
.font-gray {
  color: #9d9ea9;
}
.font-orange {
  color: #ff9900;
}
.font-red {
  color: #ff4d4f;
}
.top-tips {
  display: flex;
  align-items: flex-start;
  padding: 10px 0;
  border-radius: 8px;
  font-weight: bold;
  font-size: 14px;
}
.plugin-name {
  margin-right: 10px;
  color: #1a6aff;
  cursor: pointer;
}
.plugin-order {
  margin-right: 10px;
  color: rgb(157, 158, 169);
}
.more-normal {
  color: rgb(157, 158, 169);
  margin-right: 3px;
}
.click-item {
  color: #337dff;
}
.icon-time {
  margin-right: 10px;
}

.button-container {
  display: flex;
  gap: 12px;

  :deep(.haloe-btn-secondary.haloe-btn-no-border) {
    color: #3e3f43;
    background-color: #eff1f7;
    border-color: #eff1f7;

    &:hover {
      color: #4787ff;
    }
  }
}

.default-pool {
  height: 32px;
  width: 94px;
  border-radius: 4px 0 0 4px;
  background-color: #f6f7fb;
  border: 1px solid#cdd3e3;
  border-right: none;
  text-align: center;
  line-height: 32px;
}
.top-container {
  display: flex;
  justify-content: space-between;
  padding-bottom: 20px;
}
.icon-container:hover {
  color: #337dff;
  cursor: pointer;
}
.table-container {
  position: relative;
  margin-bottom: 1px;
  background: #fff;

  .search-group {
    display: flex;
    justify-content: space-between;
    margin-bottom: 16px;

    i {
      &:hover {
        color: #337dff;
        cursor: pointer;
      }
    }

    > div {
      display: flex;
      align-items: center;
    }
  }

  .plugin-name {
    color: #1a6aff;
    cursor: pointer;
  }

  .price-col {
    display: flex;
    justify-content: space-between;

    .price {
      color: #e63a2e;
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

:deep(.haloe-select-selection) {
  border-radius: 0 4px 4px 0 !important;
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

.scenes-summary-cell {
  display: flex;
  gap: 10px;
  padding: 6px 0;
}
.view-detail-btn {
  font-size: 13px;
  color: #3769f5;
  cursor: pointer;
  width: fit-content;
  &:hover {
    text-decoration: underline;
  }
}
.fee-range-cell {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 4px;
  padding: 6px 0;
}
.fee-range-text {
  font-size: 12px;
  color: #e63a2e;
  white-space: nowrap;
}
.fee-range-unit {
  font-size: 12px;
  color: #e63a2e;
  white-space: nowrap;
}
.modal-fee-style {
  font-size: 12px;
  color: #e63a2e;
  font-weight: 500;
  white-space: nowrap;
}
</style>

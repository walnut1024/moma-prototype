<template>
  <operateContainer>
    <!-- 模型类型单选按钮：江苏政务隐藏 -->
    <e-form-item v-if="showModelTypeSelector">
      <template #label>
        <span class="prefix">*</span>
        <span>{{ $t('orderManage.common.modelType') }}</span>
      </template>
      <e-radio-group
        v-model="modelCategory"
        @on-change="onModelCategoryChange"
      >
        <e-radio label="presetModelService">{{ $t('orderManage.common.selfModel') }}</e-radio>
        <e-radio
          v-if="showCooperativeModel"
          label="cooperativePlan"
        >
          {{ $t('orderManage.common.cooperativeModel') }}
          <!-- 合作模型注释：COOP_MODEL_NOTE 未配置则不显示图标 -->
          <e-tooltip
            v-if="coopModelNote"
            max-width="360"
            placement="top"
            transfer
          >
            <e-icon
              class="coop-model-note-icon"
              type="help-circle"
              size="14"
            />
            <template #content>
              <span>{{ coopModelNote }}</span>
            </template>
          </e-tooltip>
        </e-radio>
      </e-radio-group>
    </e-form-item>
    <e-form-item v-if="currentCategoryHasData">
      <template #label>
        <span class="prefix">*</span>
        <span style="margin-right: 5px">{{ $t('orderManage.common.resourceSpec') }}</span>
        <e-tooltip
          max-width="300"
          placement="top"
          transfer
        >
          <e-icon
            class="title-info"
            type="help-circle"
            size="14"
          />
          <template #content>
            <span>{{ $t('orderManage.order.tokenUsageSpec.specContainsAllVersions') }} </span>
          </template>
        </e-tooltip>
      </template>
      <div class="table-filter">
        <e-select
          v-model="modelType"
          @on-change="handleModelTypeChange"
          style="width: 240px; margin-right: 12px"
        >
          <e-option
            v-for="item in modelTypeList"
            :value="item.value"
            :key="item.value"
            >{{ item.label }}</e-option
          >
        </e-select>
        <e-select
          v-model="domainType"
          @on-change="handleDomainTypeChange"
          style="width: 240px; margin-right: 12px"
        >
          <e-option
            v-for="item in modelCategoryOptions"
            :value="item.value"
            :key="item.value"
            >{{ item.label }}</e-option
          >
        </e-select>
        <e-input
          v-model="modelName"
          :placeholder="$t('orderManage.searchSpecPlaceholder')"
          :icon="modelName.length > 0 ? 'close' : 'search'"
          style="width: 240px"
          @on-change="handleModelNameChange"
          @on-enter="handleModelNameEnter"
          @on-click="handleModelNameClick"
        ></e-input>
        <e-checkbox
          v-model="isHideOrdered"
          @on-change="handleHideChange"
          >{{ $t('orderManage.common.hideOrderedSpec') }}</e-checkbox
        >
      </div>
      <e-table
        ref="tableRef"
        :columns="columns"
        :data="flattenedData"
        :loading="resourceLoading"
        @on-selection-change="onClickTableRow"
        class="custom-table"
        width="1016"
        max-height="396"
      >
        <template #chaGroupName="{ row }">
          <div class="model-name">
            <div
              :class="[
                row.isOrdered ? 'font-gray' : '',
                row.chaGroupName === 'SenseVoice' || row.chaGroupName === 'CosyVoice' ? 'voice-name' : 'chagroup-name'
              ]"
            >
              <CheckEllipsis :content="row.chaGroupName" />
            </div>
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
            <e-tag
              class="added-tag"
              v-if="row.isOrdered"
              color="warning"
              dark
              >{{ $t('orderManage.common.ordered') }}</e-tag
            >
          </div>
        </template>
        <template #providerName="{ row }">
          <span>{{ getVendorDisplayName(row.providerName) }}</span>
        </template>
        <template #domainType="{ row }">
          <span>{{ getModelDescription(row.domainType) }}</span>
        </template>
        <template #scenes="{ row }">
          <div
            v-if="row.scenes?.length <= 3"
            class="scenes-list"
          >
            <div
              v-for="scene in row.scenes"
              :key="scene.sceneId"
              class="scene-item"
            >
              <CheckEllipsis :content="scene.sceneName" />
            </div>
          </div>
          <div
            v-else
            class="scenes-summary-cell"
          >
            <span>{{ $t('orderManage.totalScenes', { count: row.scenes.length }) }}</span>
            <span
              class="view-detail-btn"
              @click.stop="openFeeModal(row)"
              >{{ $t('orderManage.viewDetail') }}</span
            >
          </div>
        </template>
        <template #fee="{ row }">
          <div
            v-if="row.scenes?.length <= 3"
            class="scenes-list"
          >
            <div
              v-for="scene in row.scenes"
              :key="scene.sceneId"
              class="scene-item fee-style"
            >
              {{ scene.fee + ' ' + t('orderManage.unit.yuanPerUnit', { unit: scene.unit }) }}
            </div>
          </div>
          <div
            v-else
            class="fee-range-cell"
          >
            <span class="fee-range-text">{{ getMinFee(row) }} ~ {{ getMaxFee(row) }}</span>
            <span class="fee-unit-text">{{ getFeeUnit(row) }}</span>
          </div>
        </template>
      </e-table>
      <span class="select-number"
        >{{ $t('orderManage.order.tokenUsageSpec.currentSelected') }} <span class="number">{{ selecthaGroupIdArr?.length }}</span></span
      >
    </e-form-item>
    <div
      v-else
      class="no-order"
    >
      <img
        src="@/assets/img/undercarriage.png"
        alt=""
      />
      <div>{{ $t('orderManage.common.specNotOnShelf') }}</div>
    </div>
    <e-form-item
      v-if="selecthaGroupIdArr?.length > 0"
      :label="$t('orderManage.order.tokenUsageSpec.currentSelected')"
    >
      <div class="tag-group">
        <div
          v-for="item in selecthaGroupIdArr"
          :key="item.chaGroupId"
          class="single-tag"
        >
          <e-tag
            size="large"
            dark
            closable
            :name="item.chaGroupId"
            @on-close="handleCloseTag"
            >{{ item.chaGroupName }}</e-tag
          >
        </div>
      </div>
    </e-form-item>
    <e-modal
      v-model="feeModalVisible"
      :title="
        currentFeeRow
          ? currentFeeRow.chaGroupName + ' ' + t('orderManage.order.tokenUsageSpec.feeDetailTitle')
          : t('orderManage.order.tokenUsageSpec.feeDetailTitle')
      "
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
  </operateContainer>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { opLink } from '@/utils/opLink'
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { onOpenHelperModal } from '@/utils/index.js'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import { debounce } from 'lodash-es'
import { operateContainer } from '@/views/order/components'
import { useRoute } from 'vue-router'
import { ensureProviderDisplayNameMap, getVendorDisplayName } from '@/utils/common'
import { buildDomainTypeOptions, getDomainTypeLabel } from '@moma/shared'

const { t } = useI18n()
const config = useAppConfig()

// === 订购页 config 驱动（默认雄安行为，江苏通过顶层 order 配置覆盖） ===
const orderConfig = computed(() => config?.order || {})
// === 订购页行为（统一行为，无需配置） ===
// 模型类型选择器（江苏隐藏）
const showModelTypeSelector = computed(() => orderConfig.value.showModelTypeSelector !== false)
// 合作模型选项（江苏隐藏）
const showCooperativeModel = computed(() => orderConfig.value.showCooperativeModel !== false)
// 合作模型注释文本（纯 UI 文案走 i18n；曾为 config.modelSquare.coopModelNote 六目标同值，已收敛进 locale）
const coopModelNote = computed(() => t('orderManage.order.tokenUsageSpec.coopModelNote'))
// 供应商名称统一从 API 获取 + 映射
const providerNameFromApi = true
// 默认统一隐藏已订购规格
const isHideOrderedDefault = true
// modelName 统一从路由 query 初始化
const modelNameFromRoute = true
// 统一显示模型类别列
const showModelCategoryColumn = true

onMounted(() => {
  // 供应商中文名映射统一走 @/utils/common（模块级缓存，多组件单飞共享）
  ensureProviderDisplayNameMap()
})

const props = defineProps({
  selfTableData: Array,
  cooperativeTableData: Array,
  selecthaGroupIdArr: Array,
  resourceLoading: Boolean,
  initModelCategory: {
    type: String,
    default: 'presetModelService'
  }
})

const emit = defineEmits(['update:selecthaGroupIdArr', 'updateModelCategory'])

const route = useRoute()
const tableRef = ref()
const modelType = ref('All')
const domainType = ref('All')
const modelName = ref(route.query?.modelName || '')
const isHideOrdered = ref(true)
const modelCategory = ref(props.initModelCategory)
watch(
  () => props.initModelCategory,
  (val) => {
    modelCategory.value = val
  }
)
const flattenedData = ref([])
const currentViewSelectedId = ref([])
// 表格首次渲染/baseline 建立标志，用于区分用户主动勾选与默认选中
const tableReady = ref(false)

const modelTypeList = computed(() => {
  if (modelCategory.value === 'presetModelService') {
    return [
      { label: t('orderManage.common.allModelSeries'), value: 'All' },
      { label: t('orderManage.order.cooperativePlanSpec.deepSeekSeries'), value: 'DeepSeek' },
      { label: t('orderManage.order.cooperativePlanSpec.qwenSeries'), value: 'Qwen' },
      { label: t('orderManage.order.cooperativePlanSpec.otherSeries'), value: 'Other' }
    ]
  } else if (modelCategory.value === 'cooperativePlan') {
    return [
      { label: t('orderManage.common.allModelSeries'), value: 'All' },
      { label: t('orderManage.order.cooperativePlanSpec.qwenSeries'), value: 'Qwen' },
      { label: t('orderManage.order.cooperativePlanSpec.otherSeries'), value: 'Other' }
    ]
  }
  return []
})

const modelCategoryOptions = computed(() => {
  // 类别映射统一走 @moma/shared modelDomain 注册表（值序=选项序）
  if (modelCategory.value === 'presetModelService') {
    return buildDomainTypeOptions(t, ['TEXT', 'SPEECH', 'VISION', 'VECTOR', 'RERANK', 'MULTIMODEL'], {
      label: t('orderManage.common.allModelCategory'),
      value: 'All'
    })
  } else if (modelCategory.value === 'cooperativePlan') {
    return buildDomainTypeOptions(t, ['TEXT', 'SPEECH', 'VISION'], {
      label: t('orderManage.common.allModelCategory'),
      value: 'All'
    })
  }
  return []
})

const columns = computed(() => {
  const cols = [
    { type: 'selection', title: '', width: 40 },
    { title: t('orderManage.column.specName'), key: 'chaGroupName', slot: 'chaGroupName', width: 300 },
    { title: t('orderManage.column.providerName'), key: 'providerName', slot: 'providerName', width: 120, tooltip: true },
    { title: t('orderManage.column.modelCategory'), key: 'domainType', slot: 'domainType', width: 100, tooltip: true },
    { title: t('orderManage.column.billingScene'), key: 'scenes', slot: 'scenes', width: 300, tooltip: true },
    { title: t('orderManage.column.listPrice'), key: 'fee', slot: 'fee', width: 210, tooltip: true }
  ]
  return cols
})

const goToHelp = () => {
  const helpKey = modelCategory.value === 'presetModelService' ? 'SELF_MOUNT_PRICE_HELP' : 'COOP_MOUNT_PRICE_HELP'
  onOpenHelperModal(config, opLink(helpKey))
}

// 类别回显统一委托 @moma/shared modelDomain 注册表
const getModelDescription = (domainType) => getDomainTypeLabel(t, domainType, '')

const currentTableData = computed(() => {
  return modelCategory.value === 'presetModelService' ? props.selfTableData : props.cooperativeTableData
})

const currentCategoryHasData = computed(() => {
  return (currentTableData.value?.length || 0) > 0
})

const feeModalVisible = ref(false)
const currentFeeRow = ref(null)
const feeModalColumns = computed(() => [
  { title: t('orderManage.column.billingScene'), key: 'sceneName', minWidth: 400 },
  { title: t('orderManage.column.listPrice'), key: 'fee', slot: 'fee', width: 180 }
])

const openFeeModal = (row) => {
  currentFeeRow.value = row
  feeModalVisible.value = true
}

const getFeeUnit = (row) => {
  const unit = row?.scenes?.[0]?.unit
  return unit ? t('orderManage.unit.yuanPerUnit', { unit }) : ''
}

const getMinFee = (row) => Math.min(...row.scenes.map((s) => Number(s.fee)))
const getMaxFee = (row) => Math.max(...row.scenes.map((s) => Number(s.fee)))

const onModelCategoryChange = () => {
  currentTableData.value?.forEach((item) => {
    item._checked = false
  })
  modelType.value = 'All'
  domainType.value = 'All'
  modelName.value = ''
  isHideOrdered.value = true
  emit('update:selecthaGroupIdArr', [])
  filterTableData()
  emit('updateModelCategory', modelCategory.value)
}

const filterTableData = () => {
  let filteredData = currentTableData.value || []
  switch (modelType.value) {
    case 'DeepSeek':
      filteredData = filteredData?.filter((item) => /^DeepSeek/i.test(item.chaGroupName))
      break
    case 'Qwen':
      filteredData = filteredData?.filter(
        (item) => /^(Qwen|QwQ)/i.test(item.chaGroupName) || item.chaGroupName === 'SenseVoice' || item.chaGroupName === 'CosyVoice'
      )
      break
    case 'Other':
      filteredData = filteredData?.filter(
        (item) =>
          !/^DeepSeek/i.test(item.chaGroupName) &&
          !/^(Qwen|QwQ)/i.test(item.chaGroupName) &&
          item.chaGroupName !== 'SenseVoice' &&
          item.chaGroupName !== 'CosyVoice'
      )
      break
  }
  if (domainType.value !== 'All') {
    filteredData = filteredData?.filter((item) => item?.domainType === domainType.value)
  }
  if (modelName.value?.length > 0) {
    const regex = new RegExp(modelName.value, 'i')
    filteredData = filteredData?.filter((item) => regex.test(item.chaGroupName))
  }
  if (isHideOrdered.value) {
    filteredData = filteredData?.filter((item) => !item.isOrdered)
  }
  flattenedData.value = filteredData || []
  currentViewSelectedId.value = filteredData?.filter((item) => item._checked)?.map((item) => item.chaGroupId) || []
  // baseline 建立后，后续 onClickTableRow 的增量勾选才视为用户主动操作
  const wasReady = tableReady.value
  tableReady.value = true
  // 首次渲染（init 自动选中场景，非用户后续筛选/勾选）且有默认选中行时，滚动到首个选中行
  if (!wasReady && currentViewSelectedId.value.length > 0) {
    scrollToFirstCheckedRow()
  }
}

// 表格 body 滚动容器内，将首个选中行滚动至可视区（仅初始默认选中时调用）
const scrollToFirstCheckedRow = () => {
  const firstCheckedIndex = flattenedData.value.findIndex((item) => item._checked)
  if (firstCheckedIndex < 0) return
  const tableEl = tableRef.value?.$el
  if (!tableEl) return

  const tryScroll = (attempts = 0) => {
    const body = tableEl.querySelector('.haloe-table-body')
    const rowEl = tableEl.querySelectorAll('tbody tr')?.[firstCheckedIndex]
    if (!body || !rowEl) {
      if (attempts < 30) requestAnimationFrame(() => tryScroll(attempts + 1))
      return
    }
    const canScrollY = body.scrollHeight > body.clientHeight && !['hidden', 'visible'].includes(getComputedStyle(body).overflowY)
    if (!canScrollY) {
      if (attempts < 30) requestAnimationFrame(() => tryScroll(attempts + 1))
      return
    }
    const bodyRect = body.getBoundingClientRect()
    const rowRect = rowEl.getBoundingClientRect()
    const offset = rowRect.top - bodyRect.top
    if (offset !== 0) {
      body.scrollTop += offset
    }
  }
  nextTick(() => tryScroll())
}

const onClickTableRow = (selectedRows) => {
  const selectedIds = selectedRows.map((row) => row.chaGroupId) || []
  const toCancelSelectIds = currentViewSelectedId.value?.filter((item) => !selectedIds?.includes(item)) || []
  const toAddSelectIds = selectedIds?.filter((item) => !currentViewSelectedId.value?.includes(item)) || []
  currentTableData.value?.forEach((item) => {
    if (toAddSelectIds?.includes(item.chaGroupId)) {
      item._checked = true
    } else if (toCancelSelectIds?.includes(item.chaGroupId)) {
      item._checked = false
    }
  })
  const updated =
    currentTableData.value
      ?.filter((item) => item._checked)
      ?.map((item) => ({
        chaGroupId: item.chaGroupId,
        chaGroupName: item.chaGroupName,
        productOrderNum: 1
      })) || []
  emit('update:selecthaGroupIdArr', updated)
  filterTableData()
}

const handleCloseTag = (_, name) => {
  currentTableData.value?.forEach((item) => {
    if (item.chaGroupId === name) {
      item._checked = false
    }
  })
  const updated =
    currentTableData.value
      ?.filter((item) => item._checked)
      ?.map((item) => ({
        chaGroupId: item.chaGroupId,
        chaGroupName: item.chaGroupName,
        productOrderNum: 1
      })) || []
  emit('update:selecthaGroupIdArr', updated)
  filterTableData()
}

const handleModelTypeChange = () => filterTableData()
const handleDomainTypeChange = () => filterTableData()
const handleModelNameChange = debounce(() => filterTableData(), 300)
const handleModelNameEnter = () => filterTableData()
const handleModelNameClick = () => {
  if (modelName.value?.length > 0) {
    modelName.value = ''
  }
  filterTableData()
}
const handleHideChange = () => filterTableData()

defineExpose({ filterTableData, modelCategory })
</script>

<style lang="scss" scoped>
.coop-model-note-icon {
  vertical-align: middle;
  margin: 0 2px 8px 4px;
  color: #7d7e87;
}
.scenes-list {
  width: 100%;
}
.scene-item {
  padding: 10px 0;
  position: relative;
}
.scene-item::after {
  content: '';
  position: absolute;
  left: -20px;
  right: 0;
  bottom: 0;
  width: 300px;
  height: 0.5px;
  background-color: #e1e5ee;
}
.scene-item:last-child::after {
  display: none;
}
.fee-style {
  color: #e63a2e;
  font-size: 12px;
  font-weight: 500;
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
  font-size: 12px;
}
.fee-range-text {
  font-size: 12px;
  color: #e63a2e;
  font-weight: 500;
  white-space: nowrap;
}
.fee-unit-text {
  font-size: 12px;
  color: #e63a2e;
  font-weight: 500;
  white-space: nowrap;
}

.modal-fee-style {
  font-size: 12px;
  color: #e63a2e;
  font-weight: 500;
  white-space: nowrap;
}
.added-tag {
  margin-left: 10px;
  line-height: 20px;
  flex-shrink: 0;
  white-space: nowrap;
}
.model-name {
  display: flex;
  align-items: center;
  .chagroup-name {
    width: 230px;
  }
  .voice-name {
    width: 166px;
  }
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
.select-number {
  color: #7d7e87;
  .number {
    color: #3e3f43;
  }
}
.table-filter {
  display: flex;
  margin-bottom: 20px;
  :deep(.haloe-checkbox-wrapper) {
    margin-left: 24px;
  }
}
.no-order {
  margin: 0px 0px 20px 0px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.tag-group {
  display: flex;
  flex-wrap: wrap;
  .single-tag {
    margin-right: 12px;
    :deep(.haloe-tag .haloe-icon-close) {
      color: #979797 !important;
      top: 0;
    }
  }
}
.custom-table {
  :deep(.haloe-table-tbody) {
    .disabled-row {
    }
  }
}
.link {
  cursor: pointer;
  color: #1a6aff;
}
.prefix {
  display: inline-block;
  margin-right: 4px;
  line-height: 1;
  font-family: SimSun;
  color: #e63a2e;
}
:deep(.haloe-radio-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  .haloe-radio-group-item {
    border-radius: 4px !important;
    border: 1px solid #d9d9d9;
    &::after {
      width: 0 !important;
    }
    &::before {
      width: 0 !important;
    }
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 120px;
    background-color: #f6f7fb;
  }
  .haloe-radio {
    display: none;
  }
  .haloe-radio-wrapper-checked {
    border: 1px solid #1a6aff !important;
    box-shadow: none;
    background-color: #dce8ff;
    color: #1a6aff;
  }
}
</style>

<template>
  <operateContainer>
    <div v-if="allList.length > 0">
      <e-form-item>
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
              <span>{{ $t('orderManage.order.cooperativePlanSpec.specContainsAllVersions') }} </span>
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
              v-for="item in domainTypeOptions"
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
            @on-enter="handleFilterChange"
            @on-click="handleModelNameClick"
          />
          <e-checkbox
            v-model="isHideOrdered"
            @on-change="handleHideChange"
            >{{ $t('orderManage.common.hideOrderedSpec') }}</e-checkbox
          >
        </div>

        <e-table
          :columns="columns"
          :data="flattenedData"
          class="custom-table"
          width="926"
          max-height="396"
          :no-all-selected="true"
          @on-selection-change="onSelectionChange"
        >
          <template #chaGroupName="{ row }">
            <div class="model-name">
              <span :class="[row.isOrdered ? 'font-gray' : '', 'chagroup-name']">{{ row.chaGroupName }}</span>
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
                {{ scene.sceneName }}
              </div>
            </div>
            <div
              v-else
              class="scenes-summary-cell"
            >
              <span class="scenes-count-text">{{ $t('orderManage.totalScenes', { count: row.scenes.length }) }}</span>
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
                {{ scene.fee + ' ' + getFeeUnit(row) }}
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
        <span class="select-number">
          {{ $t('orderManage.order.cooperativePlanSpec.currentSelected', { count: selectedItems.length }) }}
        </span>
        <div
          v-if="showMessageByTime && hasTwoSpec"
          class="no-copy"
        >
          <e-tag
            size="large"
            color="error"
            >{{ $t('orderManage.common.attention') }}</e-tag
          >
          <span class="warn-text">
            {{ $t('orderManage.order.cooperativePlanSpec.buyWord') }}
            <span class="err-text">MiniMax-M3-≤512k-48-原厂-首发优惠</span>
            {{ $t('orderManage.order.cooperativePlanSpec.matchWord') }}
            <span class="err-text">MiniMax-M3-≤512k-48-原厂-原价</span>
            {{ $t('orderManage.order.cooperativePlanSpec.specTogetherBuy') }}
          </span>
        </div>
      </e-form-item>
    </div>

    <e-form-item
      v-if="selectedItems.length > 0"
      :label="$t('orderManage.order.cooperativePlanSpec.currentSelected')"
    >
      <div class="tag-group">
        <div
          v-for="item in selectedItems"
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

    <div
      v-if="allList.length === 0"
      class="no-order"
    >
      <img
        src="@/assets/img/undercarriage.png"
        alt=""
      />
      <div>{{ $t('orderManage.common.specNotOnShelf') }}</div>
    </div>

    <e-modal
      v-model="feeModalVisible"
      :title="
        currentFeeRow
          ? currentFeeRow.chaGroupName + ' — ' + t('orderManage.order.cooperativePlanSpec.feeDetailTitle')
          : t('orderManage.order.cooperativePlanSpec.feeDetailTitle')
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
import { ref, watch, computed, onMounted } from 'vue'
import { debounce } from 'lodash-es'
import { useI18n } from 'vue-i18n'
import { operateContainer } from '@/views/order/components'
import { useProxy } from '@/utils/vueApis'
import { onOpenHelperModal } from '@/utils/index.js'
import { ensureProviderDisplayNameMap, getVendorDisplayName } from '@/utils/common'
import { buildDomainTypeOptions, getDomainTypeLabel } from '@moma/shared'

const { t } = useI18n()
const proxy = useProxy()
const config = useAppConfig()

// === 订购页 config 驱动（默认雄安行为，江苏通过顶层 order 配置覆盖） ===
const orderCfg = computed(() => config?.order || {})
// 供应商名称统一从 API 获取 + 映射（common 模块级缓存，多组件单飞共享）
// 默认统一隐藏已订购规格

onMounted(() => {
  ensureProviderDisplayNameMap()
})

const props = defineProps({
  cooperativePlanSpecificationsList: Array
})
const emit = defineEmits(['handleSpecChange', 'handleSelectionChange'])
const showMessageByTime = new Date() < new Date(2026, 5, 8, 0, 0, 0) // 注意：月份从0开始，5代表6月。早于6月8日才显示
const allList = ref(
  (props.cooperativePlanSpecificationsList ?? []).map((item) => ({
    ...item,
    _checked: item._checked ?? false,
    _disabled: item.isOrdered
  }))
)
watch(
  () => props.cooperativePlanSpecificationsList,
  (newList) => {
    allList.value = (newList ?? []).map((item) => ({
      ...item,
      _checked: item._checked ?? false,
      _disabled: item.isOrdered
    }))
    // 重置筛选条件和已选状态
    modelType.value = 'All'
    domainType.value = 'All'
    modelName.value = ''
    isHideOrdered.value = true
    selectedItems.value = []
    filterTableData()
    syncSelectedItems() //初始化后同步已选项，触发 emit 让父组件感知
  }
)
const flattenedData = ref([])
const currentViewSelectedId = ref([])
const feeModalVisible = ref(false)
const currentFeeRow = ref(null)
const feeModalColumns = computed(() => [
  { title: t('orderManage.column.billingScene'), key: 'sceneName', minWidth: 400 },
  { title: t('orderManage.column.listPrice'), key: 'fee', slot: 'fee', width: 180 }
])
const hasTwoSpec = computed(() => {
  return (
    allList.value.find((item) => item.chaGroupName === 'MiniMax-M3-≤512k-48-原厂-首发优惠') &&
    allList.value.find((item) => item.chaGroupName === 'MiniMax-M3-≤512k-48-原厂-原价')
  )
})
const openFeeModal = (row) => {
  currentFeeRow.value = row
  feeModalVisible.value = true
}
const getMinFee = (row) => Math.min(...row.scenes.map((s) => Number(s.fee)))
const getMaxFee = (row) => Math.max(...row.scenes.map((s) => Number(s.fee)))
const modelType = ref('All')
const domainType = ref('All')
const modelName = ref('')
const isHideOrdered = ref(true)
const getModelTypeList = () => [
  { label: t('orderManage.common.allModelSeries'), value: 'All' },
  { label: t('orderManage.order.cooperativePlanSpec.qwenSeries'), value: 'Qwen' },
  { label: t('orderManage.order.cooperativePlanSpec.otherSeries'), value: 'Other' }
]
const modelTypeList = computed(() => getModelTypeList())
// 类别筛选与回显统一走 @moma/shared modelDomain 注册表
const getDomainTypeOptions = () =>
  buildDomainTypeOptions(t, ['TEXT', 'SPEECH', 'VISION'], { label: t('orderManage.common.allModelCategory'), value: 'All' })
const domainTypeOptions = computed(() => getDomainTypeOptions())
const columns = computed(() => [
  { type: 'selection', title: ' ', width: 50 },
  { title: t('orderManage.column.specName'), key: 'chaGroupName', slot: 'chaGroupName', width: 260 },
  { title: t('orderManage.column.providerName'), key: 'providerName', slot: 'providerName', width: 120, tooltip: true },
  { title: t('orderManage.column.modelCategory'), key: 'domainType', slot: 'domainType', width: 100, tooltip: true },
  { title: t('orderManage.column.billingScene'), key: 'scenes', slot: 'scenes', width: 270, tooltip: true },
  { title: t('orderManage.column.listPrice'), key: 'fee', slot: 'fee', width: 210, tooltip: true }
])
const getModelDescription = (type) => getDomainTypeLabel(t, type, type)
const getFeeUnit = (row) => {
  const unit = row?.scenes?.[0]?.unit
  return unit ? t('orderManage.unit.yuanPerUnit', { unit }) : ''
}
const filterTableData = () => {
  let filtered = allList.value
  switch (modelType.value) {
    case 'All':
      break
    case 'Qwen':
      filtered = filtered.filter(
        (item) => /^(Qwen|QwQ|qwen)/i.test(item.chaGroupName) || item.chaGroupName === 'SenseVoice' || item.chaGroupName === 'CosyVoice'
      )
      break
    case 'Other':
      filtered = filtered.filter(
        (item) => !/^(Qwen|QwQ|qwen)/i.test(item.chaGroupName) && item.chaGroupName !== 'SenseVoice' && item.chaGroupName !== 'CosyVoice'
      )
  }
  if (domainType.value !== 'All') {
    filtered = filtered.filter((item) => item.domainType === domainType.value)
  }
  if (modelName.value) {
    const reg = new RegExp(modelName.value, 'i')
    filtered = filtered.filter((item) => reg.test(item.chaGroupName))
  }
  if (isHideOrdered.value) {
    filtered = filtered.filter((item) => !item.isOrdered)
  }
  flattenedData.value = filtered
  currentViewSelectedId.value = filtered.filter((item) => item._checked).map((item) => item.chaGroupId)
}
filterTableData()
const selectedItems = ref([])
const syncSelectedItems = () => {
  selectedItems.value = allList.value
    .filter((item) => item._checked)
    .map((item) => ({ chaGroupId: item.chaGroupId, chaGroupName: item.chaGroupName }))

  if (selectedItems.value.length > 0) {
    emit('handleSpecChange', selectedItems.value[selectedItems.value.length - 1])
  }
  emit('handleSelectionChange', selectedItems.value)
}
const onSelectionChange = (selectedRows) => {
  const selectedIds = selectedRows.map((r) => r.chaGroupId)
  const toCancelIds = currentViewSelectedId.value.filter((id) => !selectedIds.includes(id))
  const toAddIds = selectedIds.filter((id) => !currentViewSelectedId.value.includes(id))
  allList.value.forEach((item) => {
    if (toAddIds.includes(item.chaGroupId)) item._checked = true
    else if (toCancelIds.includes(item.chaGroupId)) item._checked = false
  })
  syncSelectedItems()
  filterTableData()
}
const handleCloseTag = (_, name) => {
  const target = allList.value.find((item) => item.chaGroupId === name)
  if (target) target._checked = false
  syncSelectedItems()
  filterTableData()
}
const handleFilterChange = () => filterTableData()
const handleModelTypeChange = handleFilterChange
const handleDomainTypeChange = handleFilterChange
const handleModelNameChange = debounce(handleFilterChange, 300)
const handleModelNameClick = () => {
  if (modelName.value) modelName.value = ''
  filterTableData()
}
const handleHideChange = handleFilterChange
const validate = () => {
  if (selectedItems.value.length === 0) {
    proxy.$Message.error(t('orderManage.common.selectSpec'))
    return false
  }
  return true
}
defineExpose({ validate, selectedItems })
</script>

<style lang="scss" scoped>
.prefix {
  display: inline-block;
  margin-right: 4px;
  line-height: 1;
  font-family: SimSun;
  color: #e63a2e;
}
.link {
  cursor: pointer;
  color: #1a6aff;
}
.table-filter {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
  :deep(.haloe-checkbox-wrapper) {
    margin-left: 24px;
  }
}
.model-name {
  display: flex;
  align-items: center;

  .chagroup-name {
    width: 170px;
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
.added-tag {
  margin-left: 10px;
  line-height: 20px;
  flex-shrink: 0;
  white-space: nowrap;
}
.font-gray {
  color: #9d9ea9;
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
  left: -20px; /* 向左延伸覆盖单元格左 padding */
  right: -20px; /* 向右延伸覆盖单元格右 padding */
  bottom: 0;
  height: 0.5px;
  background-color: #e1e5ee;
}
.scene-item:last-child::after {
  display: none;
}
.fee-style {
  color: #e63a2e;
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
}
.fee-range-text {
  font-size: 14px;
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
.select-number {
  color: #7d7e87;
  .number {
    color: #3e3f43;
  }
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
.no-order {
  margin: 0 0 20px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.no-copy {
  margin-top: 6px;

  .warn-text {
    font-size: 14px;
  }

  .err-text {
    font-size: 14px;
    color: #e63a2e;
  }
}
</style>

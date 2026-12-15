<template>
  <div class="order-container">
    <!-- 1. newIndex.vue 标题栏 -->
    <div class="page-title">
      <div class="type-tab">
        <span>【订购】 {{ MOMA_PRODUCT_NAME }}</span>
      </div>
      <div class="link-help">
        <router-link class="consoleButtn" :to="{ name: 'welcome' }">产品控制台</router-link>
      </div>
    </div>

    <!-- newIndex.vue .content.thin-overflow -->
    <div class="content thin-overflow">
      <!-- 2. newServiceOrder.vue .order > e-form.inner-container -->
      <div class="order thin-overflow">
        <e-form
          class="inner-container"
          :model="orderInfo"
          label-position="left"
          :label-width="150"
          @submit.prevent
        >
          <!-- 3. operateContainer.vue .operate-wrapper（白卡，无标题） -->
          <div class="operate-wrapper">
            <e-form-item
              prop="ecscProjectId"
              label="当前项目"
              style="margin-bottom: 38px"
            >
              <span v-if="props.project">{{ props.project.name }}</span>
              <e-select
                v-else
                v-model="orderInfo.ecscProjectId"
                style="width: 240px"
              >
                <e-option
                  v-for="item in projectList"
                  :value="item.id"
                  :key="item.id"
                  >{{ item.name }}</e-option
                >
              </e-select>
              <p class="period-type-info">订购归属当前租户，项目按模型授权调用。</p>
            </e-form-item>

            <!-- 4. serviceTypes.vue 订购类型卡片 -->
            <e-form-item
              prop="serviceType"
              label="订购类型"
            >
              <div class="card-list">
                <div
                  class="card card-checked"
                  :style="{ backgroundImage: `url(${aiComputedBg})` }"
                >
                  <div class="card-top">
                    <span class="card-text">预置模型服务</span>
                  </div>
                  <div class="card-content">
                    <div class="serv-desc">用于快速体验，调用模型广场付费模型。</div>
                  </div>
                  <div class="card-icon">
                    <img
                      :src="baseModelActiveIcon"
                      alt=""
                      height="80"
                      width="80"
                    />
                  </div>
                </div>
              </div>
            </e-form-item>

            <!-- 5. chargeType.vue 计费方式卡片 -->
            <e-form-item
              class="order-type-item"
              prop="periodType"
              label="计费方式"
              style="margin-bottom: 11px"
            >
              <div class="card-wrapper">
                <div
                  :class="orderInfo.periodType === 'hour' ? 'active-item mount-check' : 'charge-item mount-uncheck'"
                  @click="onChangePeriodType('hour')"
                >
                  <div class="title">按Token用量计费</div>
                  <div class="sub-title">按实际使用量Token收费</div>
                </div>
                <div
                  :class="orderInfo.periodType === 'month' ? 'active-item month-check' : 'charge-item month-uncheck'"
                  @click="onChangePeriodType('month')"
                >
                  <div class="title">{{ isCoding ? 'Coding Plan订阅' : 'Token Plan订阅' }}</div>
                  <div class="sub-title">个人和企业的AI服务套餐</div>
                </div>
              </div>
              <div class="period-type-info">
                <span v-if="orderInfo.periodType === 'hour'">按实际用量和目录价计费</span>
                <span v-else>额度与有效期以所选套餐为准</span>
              </div>
            </e-form-item>
          </div>

          <!-- 6. tokenUsageSpec.vue 规格表格（仅 hour 模式） -->
          <div
            class="operate-wrapper"
            v-if="orderInfo.periodType === 'hour'"
          >
            <e-form-item v-if="currentCategoryHasData">
              <template #label>
                <span class="prefix">*</span>
                <span style="margin-right: 5px">资源规格</span>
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
                    <span>模型规格包含该模型所有版本（如不同上下文、不同发布日期等）</span>
                  </template>
                </e-tooltip>
              </template>
              <div class="table-filter">
                <e-select
                  v-model="modelType"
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
                  placeholder="请按规格名称搜索"
                  :icon="modelName.length > 0 ? 'close' : 'search'"
                  style="width: 240px"
                  @on-change="handleModelNameChange"
                  @on-enter="handleModelNameEnter"
                  @on-click="handleModelNameClick"
                ></e-input>
                <e-checkbox
                  v-model="isHideOrdered"
                  >隐藏已订购规格</e-checkbox
                >
              </div>
              <e-table
                ref="tableRef"
                :columns="columns"
                :data="flattenedData"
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
                      语音识别
                    </div>
                    <div
                      v-if="row.chaGroupName === 'CosyVoice'"
                      class="voice"
                    >
                      语音合成
                    </div>
                    <e-tag
                      class="added-tag"
                      v-if="row.isOrdered"
                      color="warning"
                      dark
                      >已订购</e-tag
                    >
                  </div>
                </template>
                <template #providerName="{ row }">
                  <span>{{ row.providerName || '-' }}</span>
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
                    <span>共 {{ row.scenes.length }} 个资费场景</span>
                    <span
                      class="view-detail-btn"
                      @click.stop="openFeeModal(row)"
                      >查看详情</span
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
                      {{ priceLabel(scene) }}
                    </div>
                  </div>
                  <div
                    v-else
                    class="fee-range-cell"
                  >
                    <span class="fee-range-text">按场景计价</span>
                  </div>
                </template>
              </e-table>
              <span class="select-number"
                >当前选择规格 <span class="number">{{ selecthaGroupIdArr?.length }}</span></span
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
              <div>暂无可显示的模型服务</div>
            </div>

            <!-- 已选标签 -->
            <e-form-item
              v-if="selecthaGroupIdArr?.length > 0"
              label="当前选择规格"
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

            <!-- 资费详情弹窗 -->
            <e-modal
              v-model="feeModalVisible"
              :title="currentFeeRow ? currentFeeRow.chaGroupName + ' — 资费详情' : '— 资费详情'"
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
                    {{ priceLabel(row) }}
                  </span>
                </template>
              </e-table>
            </e-modal>
          </div>

          <!-- 6.5. tokenPlanSpecBase.vue 资源规格卡片（仅 month 模式） -->
          <div
            class="operate-wrapper"
            v-if="orderInfo.periodType === 'month'"
          >
            <e-form v-if="monthSpecList.length > 0">
              <e-form-item :label-width="150">
                <template #label>
                  <span class="prefix">*</span>
                  <span style="margin-right: 5px">资源规格</span>
                </template>
                <div class="spec-wrap">
                  <div
                    v-for="item in monthSpecList"
                    :key="item.chaGroupId"
                    class="plan-charge-item"
                    :class="{ active: item.chaGroupId === codingPlanOrderData.chaGroupId }"
                    @click="setCodingPlanOrderData(item)"
                  >
                    <div class="plan-content">
                      <span
                        class="plan-title"
                        :class="{ active: item.chaGroupId === codingPlanOrderData.chaGroupId }"
                        >{{ item.chaGroupName }}</span
                      >
                      <span class="plan-sub-title">订购即开通所示套餐额度</span>
                      <div class="plan-price-container">
                        <span class="prefix-rmb">￥</span>
                        <span class="plan-price">{{ item.price }}</span>
                        <span class="plan-unit">/个</span>
                      </div>
                      <div class="plan-com-power">
                        <span class="power">{{ item.quota }}</span>
                        <span>万 Token</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="warning-tip">
                  <div class="tip-row">
                    <span class="tip-title">支持模型：</span>
                    <span class="support-model-content">
                      <span>{{ supportModelPreview }}</span>
                      <template v-if="supportModelList.length > 5">
                        <span>等多款模型，</span>
                        <e-tooltip
                          theme="light"
                          transfer
                          max-width="320"
                          placement="bottom"
                        >
                          <span class="view-all-trigger">查看<span class="view-all-model">全部模型</span></span>
                          <template #content>
                            <div class="all-model-list">
                              <div
                                v-for="(model, index) in supportModelList"
                                :key="index"
                                class="all-model-item"
                              >
                                {{ model }}
                              </div>
                            </div>
                          </template>
                        </e-tooltip>
                      </template>
                    </span>
                  </div>
                  <div class="tip-row">
                    <span class="tip-title">使用范围：</span>
                    <span>仅限在兼容的 AI 工具中交互使用（Claude Code、OpenCode、OpenClaw 等），不可用于自动化脚本或应用后端。</span>
                  </div>
                  <div class="tip-row no-title">
                    <span>支持多维团队管理、多 key 分配、用量明细、额度控制等</span>
                  </div>
                  <div class="tip-row">
                    <span class="tip-title">使用说明：</span>
                    <span>
                      <span class="link">Token Plan订阅<e-icon type="skip"></e-icon></span>
                      管理套餐
                    </span>
                  </div>
                </div>
              </e-form-item>
            </e-form>
            <div
              v-else
              class="no-order"
            >
              <img
                src="@/assets/img/undercarriage.png"
                alt=""
              />
              <div>暂无可订购的套餐</div>
            </div>
          </div>

          <!-- 7. studioToken.vue 订购信息区 -->
          <div class="operate-wrapper">
            <!-- hour 模式：预计到期时间 -->
            <e-form-item
              v-if="orderInfo.periodType === 'hour'"
              style="margin-bottom: 9px"
            >
              <template #label>
                <span style="margin-right: 5px">预计到期时间</span>
                <e-tooltip
                  max-width="300"
                  placement="top"
                  transfer
                  content="实际时间以订购成功后时间为准"
                >
                  <e-icon
                    class="title-info"
                    type="help-circle"
                    size="14"
                  />
                </e-tooltip>
              </template>
                <span style="color: #1f1f21">长期有效</span>
            </e-form-item>

            <e-form-item v-else label="订购时长">{{ packageDuration }}</e-form-item>
          </div>

          <!-- 8. studioToken.vue 服务协议区 .order-item -->
          <div class="order-item">
            <e-form-item
              prop="agreement"
              style="margin-bottom: 0"
              :label-width="150"
            >
              <template #label>
                <span class="prefix">*</span>
                <span>服务协议</span>
              </template>
              <div class="agreement-wrapper">
                <e-checkbox v-model="orderInfo.hasReadProto" :disabled="readOnlyOrder">我已阅读并同意</e-checkbox>
                <a class="agreement" :href="appBase + '#/agreements/terms'" target="_blank" rel="noopener">《用户协议》</a>
                <a class="agreement" :href="appBase + '#/agreements/privacy'" target="_blank" rel="noopener">《隐私政策》</a>
              </div>
            </e-form-item>
          </div>
        </e-form>
      </div>
    </div>

    <!-- 9. studioButtomOrder.vue 底部固定下单栏 -->
    <div class="order-bottom">
      <div>
        <div class="flex-container">
          <span>配置费用：</span>
          <div
            v-if="orderInfo.periodType === 'hour'"
            class="order-spice"
          >
            按实际使用量收费
          </div>
          <div
            v-else
            class="order-spice"
          >
            ￥{{ chargesTotalNum }}
          </div>
        </div>
        <div class="spice-tip">参考价格，具体扣费请以账单为准</div>
      </div>
      <div>
        <p v-if="error" role="alert">{{ error }}</p>
        <p v-if="receiptPeriod" role="status">订购成功。
          <router-link :to="{ name: 'orderManageList', query: { scope: 'space', ...(receiptPeriod === 'month' && { outerTab: 'modelSubscribe' }) } }">查看订单</router-link>
        </p>
        <e-button
          type="primary"
          :disabled="!canConfirmProjectOrder"
          :loading="submitting"
          @click="onConfirmOrder"
          >确认订单</e-button
        >
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { debounce } from 'lodash-es'
import { MOMA_PRODUCT_NAME, buildDomainTypeOptions, getDomainTypeLabel } from '@moma/shared'
import { useI18n } from 'vue-i18n'
import aiComputedBg from '@/assets/img/order/ai-computed-bg.svg'
import baseModelActiveIcon from '@/assets/img/order/base-model-icon-active.svg'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import { loadTenant, marketCommand, placeModelOrder, tenantSamples } from '@preview/live.js'
import { appBase } from '@prototype/prototype-ui.mjs'
import { customerPriceRows } from '@prototype/service-directory.mjs'
import { domainFor } from '@preview/market.js'

const { t } = useI18n()
const route = useRoute()
const props = defineProps({ project: Object })
const catalogue = ref()
const workspace = ref()
const projectList = computed(() => (workspace.value?.projects || []).filter(row => row.status === '正常'))
const isCoding = computed(() => route.query.billing === 'Coding Plan订阅')
const fromTokenPlan = route.query.serviceType === 'tokenPlanTeam' && route.query.feeType === 'month'
const startsWithSubscription = fromTokenPlan || ['Token Plan订阅', 'Coding Plan订阅'].includes(route.query.billing)
const orderInfo = ref({
  ecscProjectId: '',
  periodType: startsWithSubscription ? 'month' : 'hour',
  hasReadProto: false
})
const project = computed(() => props.project || projectList.value.find(row => row.id === orderInfo.value.ecscProjectId))
const error = ref('')
const submitting = ref(false)
const receiptPeriod = ref(null)
const operation = ref()
const selectedOfferIds = ref([])
const selectedPackage = ref()
const monthSpecList = computed(() => (catalogue.value?.packages || [])
  .filter(row => row.coding === isCoding.value && row.kind !== 'pack')
  .map(row => ({ ...row, chaGroupId: row.id, chaGroupName: row.name })))
const supportModelList = computed(() => {
  const modelKeys = new Set(selectedPackage.value?.modelIds || [])
  const services = selectedPackage.value?.sample ? tenantSamples().catalogue.services : catalogue.value?.services
  return [...new Set((services || []).filter(row => modelKeys.has(row.modelKey)).map(row => row.name))]
})
const supportModelPreview = computed(() => supportModelList.value.slice(0, 5).join('、'))
const codingPlanOrderData = computed(() => ({ chaGroupId: selectedPackage.value?.id }))
const chargesTotalNum = computed(() => selectedPackage.value?.price ?? '—')
const packageDuration = computed(() => {
  const spec = selectedPackage.value
  if (!spec) return '—'
  const period = {month:'个月',quarter:'个季度',year:'年'}[spec.period]
  return period && spec.cycles ? spec.cycles + ' ' + period : '—'
})

const allRows = computed(() => (catalogue.value?.services || [])
  .filter(row => row.canOrder || row.ordered)
  .map(row => ({
    chaGroupId: row.id, chaGroupName: row.name, callId: row.callId, providerName: row.providerName,
    domainType: domainFor(row), family: row.classification?.series || row.profile?.family,
    isOrdered: row.ordered, _disabled: !row.canOrder || row.ordered, _checked: selectedOfferIds.value.includes(row.id),
    scenes: customerPriceRows(row.salePrices || []).map((price, index) => ({
      sceneId: index, sceneName: price.name, fee: price.amount, unit: price.unit, currency: price.currency
    }))
  })))

function selectLinkedOffers() {
  const offers = new Set(String(route.query.chaGroupId || '').split(','))
  selectedOfferIds.value = allRows.value.filter(row => !row._disabled && (offers.has(row.chaGroupId) || row.callId === route.query.model))
    .slice(0, 20).map(row => row.chaGroupId)
}

watch(() => [route.query.chaGroupId, route.query.model], () => {
  if (!catalogue.value) return
  selectLinkedOffers()
  orderInfo.value.hasReadProto = false
  receiptPeriod.value = null
})

const modelType = ref('All')
const domainType = ref('All')
const modelName = ref('')
const modelQuery = ref('')
const isHideOrdered = ref(false)
const currentCategoryHasData = computed(() => allRows.value.length > 0)
const modelTypeList = computed(() => [{ label: '全部模型系列', value: 'All' }, ...[...new Set(allRows.value.map(row => row.family).filter(Boolean))]
  .sort().map(name => ({label:name,value:name}))])
const modelCategoryOptions = computed(() => buildDomainTypeOptions(t, ['TEXT', 'SPEECH', 'VISION', 'VECTOR', 'RERANK'],
  { label: '全部模型类别', value: 'All' }))
const getModelDescription = type => getDomainTypeLabel(t, type, '')
const priceLabel = scene => scene.currency + ' ' + scene.fee + ' / ' + scene.unit
const flattenedData = computed(() => allRows.value.filter(row =>
  (modelType.value === 'All' || modelType.value === row.family) &&
  (domainType.value === 'All' || domainType.value === row.domainType) &&
  (!isHideOrdered.value || !row.isOrdered) &&
  [row.chaGroupName,row.callId].some(name => name?.toLowerCase().includes(modelQuery.value))
))

const columns = [
  { type: 'selection', title: '', width: 40 },
  { title: '规格名称', key: 'chaGroupName', slot: 'chaGroupName', width: 300 },
  { title: '供应商', key: 'providerName', slot: 'providerName', width: 120, tooltip: true },
  { title: '模型类别', key: 'domainType', slot: 'domainType', width: 100, tooltip: true },
  { title: '资费场景', key: 'scenes', slot: 'scenes', width: 300, tooltip: true },
  { title: '目录价', key: 'fee', slot: 'fee', width: 210, tooltip: true }
]
const selecthaGroupIdArr = computed(() => allRows.value.filter(row => row._checked))
function onClickTableRow(selectedRows) {
  const visible = new Set(flattenedData.value.map(row => row.chaGroupId))
  selectedOfferIds.value = [
    ...selectedOfferIds.value.filter(id => !visible.has(id)),
    ...selectedRows.filter(row => !row._disabled).map(row => row.chaGroupId)
  ]
}
function handleCloseTag(_, id) {
  selectedOfferIds.value = selectedOfferIds.value.filter(value => value !== id)
}
function setCodingPlanOrderData(item) {
  selectedPackage.value = item
}
function onChangePeriodType(value) {
  orderInfo.value.periodType = value
  orderInfo.value.hasReadProto = false
  error.value = ''
  if (value === 'month' && !selectedPackage.value) selectedPackage.value = monthSpecList.value[0]
}
const handleModelNameEnter = () => { modelQuery.value = modelName.value.trim().toLowerCase() }
const handleModelNameChange = debounce(handleModelNameEnter, 300)
const handleModelNameClick = () => { modelName.value = ''; handleModelNameEnter() }

const feeModalVisible = ref(false)
const currentFeeRow = ref(null)
const feeModalColumns = [
  { title: '资费场景', key: 'sceneName', minWidth: 400 },
  { title: '目录价', key: 'fee', slot: 'fee', width: 180 }
]
function openFeeModal(row) {
  currentFeeRow.value = row
  feeModalVisible.value = true
}

onMounted(async () => {
  try {
    const data = await loadTenant()
    catalogue.value = data.catalogue
    workspace.value = data.workspace
    if (catalogue.value.tenant?.internal || !workspace.value.canManage && workspace.value.identity.spaceId !== 'personal') {
      error.value = '当前账号没有模型订购权限'
      return
    }
    const requested = props.project?.id || route.query.workspaceId
    orderInfo.value.ecscProjectId = projectList.value.find(row => row.id === requested)?.id || projectList.value[0]?.id || ''
    selectLinkedOffers()
    selectedPackage.value = monthSpecList.value[0]
  } catch (issue) {
    error.value = issue.message
  }
})

const readOnlyOrder = computed(() => orderInfo.value.periodType === 'hour'
  ? catalogue.value?.sample : selectedPackage.value?.sample)
const canConfirmProjectOrder = computed(() => workspace.value?.canManage && !readOnlyOrder.value && !catalogue.value?.tenant?.internal &&
  !receiptPeriod.value && !submitting.value && Boolean(project.value) && orderInfo.value.hasReadProto &&
  (orderInfo.value.periodType === 'hour' ? selectedOfferIds.value.length > 0 && selectedOfferIds.value.length <= 20 : Boolean(selectedPackage.value)))

async function onConfirmOrder() {
  if (!canConfirmProjectOrder.value) return
  const periodType = orderInfo.value.periodType
  submitting.value = true
  error.value = ''
  try {
    if (periodType === 'hour') {
      await placeModelOrder(selectedOfferIds.value, catalogue.value)
    } else {
      const { id, revision } = selectedPackage.value
      if (operation.value?.id !== id || operation.value?.revision !== revision) {
        operation.value = { id, revision, operationId: crypto.randomUUID() }
      }
      await marketCommand('subscribe', { items: [{ id, revision }] }, { operationId: operation.value.operationId })
    }
    receiptPeriod.value = periodType
  } catch (issue) {
    error.value = issue.message
  } finally {
    submitting.value = false
  }
}
</script>

<style lang="scss" scoped>
/* ========== newIndex.vue ========== */
.order-container {
  display: flex;
  flex-direction: column;
  background-color: #f6f7f8;
  position: relative;

  .page-title {
    flex: none;
    height: 60px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 20px;
    font-size: 16px;
    font-weight: 400;
    font-family: MicrosoftYaHei, 微软雅黑;
    background-color: #fff;
    box-shadow: 0px 4px 4px 0px rgba(155, 168, 200, 0.5) !important;
    position: relative;
    z-index: 9;
    .type-tab {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 40px;
      height: 100%;
    }
  }

  .link-help {
    font-size: 12px;
    .consoleButtn {
      color: #999;
      cursor: pointer;
      &:hover {
        color: #1a6aff;
      }
    }
    .splitLine {
      margin: 0 10px;
      color: #d8d8d8;
    }
  }
  .content {
    width: 100%;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  .thin-overflow {
    &::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }

    &::-webkit-scrollbar-track {
      border-radius: 6px;
    }

    &::-webkit-scrollbar-thumb {
      border-radius: 2px;
      background-color: #999;
    }
  }
}

/* ========== newServiceOrder.vue ========== */
.order {
  position: relative;
  padding-bottom: 80px;

  .inner-container {
    .order-type-item {
      margin-bottom: 24px;
    }
  }
}

.period-type-info {
  margin-top: 4px;
  margin-bottom: 10px;
  font-size: 12px;
  line-height: 12px;
  color: #7d7e87;
}

/* ========== operateContainer.vue ========== */
.operate-wrapper {
  background-color: #fff;
  padding: 20px 28px 1px 28px;
  margin: 20px;
}

/* ========== orderTag.vue ========== */
.tag-center {
  height: 32px !important;
  line-height: 32px !important;
  width: 120px;
  display: flex;
  justify-content: center;
  border-radius: 2px !important;
  border: 1px solid #1a6aff !important;
  margin: 0 0 0 10px;
}

/* ========== serviceTypes.vue ========== */
.card-list {
  display: flex;
  gap: 20px;
  .card {
    height: 116px;
    width: 360px;
    cursor: pointer;
    border-radius: 2px;
    position: relative;
    background-position: top;
    background-repeat: no-repeat;
    background-size: cover;
    border: 1px solid #cdd3e3;
    padding: 20px;
    .card-top {
      font-size: 14px;
      line-height: 16px;
      font-weight: 400;
      margin-bottom: 16px;
      color: #1f1f21;
      :deep(.haloe-checkbox) {
        margin-top: 5px;
      }
    }
    .card-content {
      z-index: 20;
      width: 250px;
      .serv-desc {
        color: #3e3f43;
        line-height: 20px;
        font-size: 12px;
      }
    }
    .card-icon {
      position: absolute;
      height: 80px;
      width: 80px;
      right: 0;
      bottom: 0;
      z-index: 0;
    }
  }
  .card-checked {
    border: 1px solid #1a6aff;
    .card-top {
      color: #1a6aff;
      font-weight: 600;
    }
  }
  .free-tag {
    color: #fff;
    margin-left: 8px;
    height: 18px !important;
    background-image: linear-gradient(to right, #f5750c, #f2a005);
  }
}

/* ========== chargeType.vue ========== */
.card-wrapper {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}
.charge-item {
  width: 240px;
  height: 80px;
  border-radius: 4px;
  cursor: pointer;
  padding: 14px 6px 20px 20px;
  border: 1px solid #cdd3e3;

  .title {
    font-size: 14px;
    color: #1f1f21;
    line-height: 24px;
  }

  .sub-title {
    color: #7d7e87;
    line-height: 22px;
  }

  &:hover {
    box-shadow: 3px 3px 5px 0 #eceff7;
  }
}

.active-item {
  width: 240px;
  height: 80px;
  border-radius: 4px;
  padding: 14px 6px 20px 20px;
  border: 1px solid #1a6aff;
  color: #1a6aff;

  .title {
    font-size: 14px;
    color: #1a6aff;
    line-height: 24px;
  }

  .sub-title {
    color: #7d7e87;
    line-height: 22px;
  }
}

.mount-uncheck {
  background: url('@/assets/img/order/amountUnCheckBg.svg');
  background-size: cover;
}

.mount-check {
  background: url('@/assets/img/order/amountCheckBg.svg');
  background-size: cover;
}

.once-uncheck {
  background: url('@/assets/img/order/onceUnCheckBg.svg');
  background-size: cover;
}

.once-check {
  background: url('@/assets/img/order/onceCheckBg.svg');
  background-size: cover;
}

.month-uncheck {
  background: url('@/assets/img/order/monthUnCheckBg.svg');
  background-size: cover;
}

.month-check {
  background: url('@/assets/img/order/monthCheckBg.svg');
  background-size: cover;
}

/* ========== tokenUsageSpec.vue ========== */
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
.font-gray {
  color: #c5c8ce;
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

/* ========== tokenPlanSpecBase.vue ========== */
.spec-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;

  .plan-charge-item {
    min-width: 240px;
    height: 170px;
    border: 1px solid #cdd3e3;
    cursor: pointer;
    border-radius: 12px;

    &:hover {
      border: 1px solid #4787ff;
      .plan-content .plan-title {
        color: #4787ff;
      }
    }
  }

  .plan-charge-item.active {
    border: 1px solid #1a6aff;
    background-image: url('@/assets/img/order/codingPlanSelected.png');
    background-size: cover;
  }

  .plan-content {
    padding: 20px;
    display: flex;
    flex-direction: column;

    .plan-title {
      color: #1f1f21;
      font-weight: 500;
      font-size: 18px;
      line-height: 18px;
    }
    .plan-title.active {
      color: #1a6aff;
    }
    .plan-sub-title {
      color: #7d7e87;
      line-height: 18px;
      margin-top: 8px;
    }
    .plan-price-container {
      height: 48px;
      margin-top: 12px;
      .prefix-rmb {
        font-size: 16px;
        color: #1f1f21;
      }
      .plan-price {
        font-size: 36px;
        color: #1f1f21;
      }
      .plan-unit {
        font-size: 16px;
        color: #7d7e87;
      }
    }
    .plan-com-power {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 14px;
      color: #1f1f21;
      .power {
        font-weight: 500;
      }
    }
  }
}

.warning-tip {
  margin-top: 20px;
  .tip-row {
    color: #7d7e87;
    font-size: 14px;
    line-height: 22px;
    .tip-title {
      font-weight: 500;
    }

    .support-model-content {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0 4px;
    }

    .view-all-trigger {
      cursor: pointer;
      .view-all-model {
        color: #1a6aff;
        &:hover {
          text-decoration: underline;
        }
      }
    }
  }
  .tip-row.no-title {
    padding-left: 70px;
  }
}

.all-model-list {
  max-height: 240px;
  overflow-y: auto;
  padding: 4px 0;
  .all-model-item {
    padding: 6px 12px;
    font-size: 13px;
    line-height: 20px;
    color: #1f1f21;
    white-space: nowrap;
  }
}

.link {
  cursor: pointer;
  color: #1a6aff;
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
.title-info {
  margin-left: 5px;
  font-size: 12px !important;
  color: #434f67 !important;
  margin-bottom: 2px !important;
  cursor: pointer;
}

/* radio-group 卡片式重写 */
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

/* ========== studioToken.vue ========== */
.warn-text-add {
  color: #7d7e87;
}
.err-text-add {
  color: #e63a2e;
}
.notice-tip {
  color: #f5750c;
  background: rgb(254, 241, 231);
  padding: 4px 6px;
  margin: 2px 4px 2px 0;
  border-radius: 2px;
}

.order-item {
  background: #fff;
  margin: 12px 20px 20px;
  padding: 28px 30px;
  border-radius: 8px;

  .useable-area {
    position: absolute;
    top: 1px;
    left: 248px;
  }

  .tag-center {
    height: 32px;
    line-height: 32px;
    width: 120px;
    display: flex;
    justify-content: center;
    align-items: center;
    margin-left: 10px;
  }

  .current-spec {
    padding-left: 20px;
    line-height: 36px;
    width: 1000px;
    font-size: 14px;
    background: #f6f7fb;

    .spec-detail {
      margin-right: 20px;
      color: #495271;
    }
  }

  .spec-item {
    height: 36px;
    width: 220px;
    display: inline-flex;
    justify-content: space-between;
    align-items: center;
    position: relative;
    border: 1px solid rgba(205, 211, 227, 1);
    border-radius: 2px;
    padding: 10px;
    margin-right: 10px;
    cursor: pointer;

    .spec-name {
      font-size: 14px;
      color: #333;
    }

    .unit {
      font-size: 14px;
      color: #f04134;
    }

    &:hover {
      box-shadow: 2px 2px 4px 0px rgba(225, 232, 244, 0.5);
    }

    &.active {
      border: 1px solid rgba(26, 106, 255, 1);
      background: #dce8ff;
      box-shadow: 2px 2px 4px 0px rgba(225, 232, 244, 0.5);

      .spec-name {
        color: #1a6aff;
      }
    }
  }

  :deep(.haloe-btn) {
    padding: 0;
  }

  .agreement {
    font-size: 14px;
  }
}

.agreement-wrapper {
  display: flex;
  align-items: center;
}

/* ========== studioButtomOrder.vue ========== */
.detail-link {
  color: #1a6aff;
  cursor: pointer;
}
.order-bottom {
  position: fixed;
  bottom: 0;
  left: 0;
  z-index: 999;
  background: #fff;
  width: 100%;
  height: 84px;
  padding: 24px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 -10px 10px -10px #ccc;
  .flex-container {
    display: flex;
    align-items: center;
  }
  .tooltip {
    background-color: #fff;
  }

  .tooltip-content {
    padding: 20px;
    width: 300px;
  }

  .tooltip-title {
    color: rgb(31, 31, 33);
    margin-bottom: 8px;
    font-size: 14px;
  }

  .price {
    color: red;
  }

  .tooltip-note {
    color: rgb(125, 126, 135);
    font-size: 12px;
  }

  .tooltip-trigger {
    display: inline-block;
    color: rgb(31, 31, 33);
    padding-bottom: 3px;
    border-bottom: 1px dashed rgb(155, 168, 200);
    cursor: pointer;
  }
  .fee-title {
    height: 22px;
    border-bottom: 1px dashed rgba(155, 168, 200, 1);
  }
  .order-spice {
    color: #e63a2e;
    font-size: 26px;
    :deep(.haloe-tooltip-rel) {
    }
  }
  .spice-tip {
    color: #999999;
    :deep(.haloe-btn) {
      padding: 0;
    }
  }
  :deep(.haloe-tooltip-popper),
  :deep(.haloe-tooltip-arrow) {
    background-color: #fff;
  }
}
</style>

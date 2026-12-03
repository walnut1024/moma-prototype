<template>
  <div class="spec-container">
    <e-spin
      :show="resourceLoading"
      size="large"
      type="three_dot"
      fix
    >
      {{ $t('orderManage.order.studioToken.loading') }}
    </e-spin>
    <!-- 按Token用量计费 -->
    <div v-if="isHourCharge">
      <TokenUsageSpec
        ref="tokenUsageSpecRef"
        :self-table-data="selfTableData"
        :cooperative-table-data="cooperativeTableData"
        :selectha-group-id-arr="selecthaGroupIdArr"
        :resource-loading="resourceLoading"
        :init-model-category="tokenModelCategory"
        @update:selecthaGroupIdArr="(val) => (selecthaGroupIdArr = val)"
        @updateModelCategory="(val) => (tokenModelCategory = val)"
      />
    </div>
    <!-- 按资源包计费 -->
    <div v-else-if="isOnceCharge">
      <PackageSpec
        ref="packageSpecRef"
        :period-type-list="periodTypeList"
        :aicc-period-type-list="aiccPeriodTypeList"
        :reply-once-cha-group-id="replyOnceChaGroupId"
        :reply-aicc-once-cha-group-id="replyAiccOnceChaGroupId"
        :reply-self-once-order-num="replySelfOnceOrderNum"
        :reply-aicc-once-order-num="replyAiccOnceOrderNum"
        :init-model-category="packageModelCategory"
        @updateModelCategory="(val) => (packageModelCategory = val)"
        @selectSelfOnce="onSelectSelfOnce"
        @selectAiccOnce="onSelectAiccOnce"
        @updateSelfOnceOrderNum="(num) => (selfOnceSelected.orderNum = num)"
        @updateAiccOnceOrderNum="(num) => (aiccSelected.orderNum = num)"
      />
    </div>
    <!-- Token Plan订阅 -->
    <div v-else-if="isMonthCharge">
      <TokenPlanTeamSpec
        :token-plan-editions="tokenPlanEditions"
        :spec-list="tokenPlanTeamSpecList"
        :coding-plan-order-data="codingPlanOrderData"
        :pool-id="orderInfo.poolId"
        :edition="planEdition"
        @handleSpecChange="handleCodingPlanSpecChange"
        @handleEditionChange="handleEditionChange"
      />
    </div>

    <operateContainer>
      <e-form-item
        v-if="isOnceCharge"
        style="margin-bottom: 9px"
      >
        <template #label>
          <span style="margin-right: 5px">{{ $t('orderManage.common.estimatedExpireTime') }}</span>
          <e-tooltip
            max-width="300"
            placement="top"
            transfer
            :content="$t('orderManage.common.actualTimeTip')"
          >
            <e-icon
              class="title-info"
              type="help-circle"
              size="14"
            />
          </e-tooltip>
        </template>
        <span style="color: #1f1f21">{{ packageModelCategory === 'aicc' ? aiccExpiredTime : expiredTime }}</span>
        <div class="warn-text-add">
          <span class="notice-tip">{{ $t('orderManage.order.studioToken.validPeriodNotice') }}</span>
          <span v-if="packageModelCategory === 'aicc'">{{ $t('orderManage.order.studioToken.validPeriod30Day') }}</span>
          <span v-else>{{ $t('orderManage.order.studioToken.validPeriod1Year') }}</span
          >{{ $t('orderManage.order.studioToken.validPeriodTip') }}
        </div>
      </e-form-item>
      <e-form-item
        v-if="isHourCharge"
        style="margin-bottom: 9px"
      >
        <template #label>
          <span style="margin-right: 5px">{{ $t('orderManage.common.estimatedExpireTime') }}</span>
          <e-tooltip
            max-width="300"
            placement="top"
            transfer
            :content="$t('orderManage.common.actualTimeTip')"
          >
            <e-icon
              class="title-info"
              type="help-circle"
              size="14"
            />
          </e-tooltip>
        </template>
        <span style="color: #1f1f21">{{ expiredTime }}</span>
        <div class="warn-text-add">
          <span class="notice-tip">{{ $t('orderManage.order.studioToken.validPeriodNotice') }}</span>
          {{ $t('orderManage.order.studioToken.default1YearTip') }}
          {{ $t('orderManage.order.studioToken.default1YearExpireTip') }}
        </div>
      </e-form-item>
      <template v-if="isMonthCharge">
        <e-form-item props="comboName">
          <template #label>
            <span class="prefix">*</span>
            <span style="margin-right: 5px">{{ $t('orderManage.order.studioToken.comboName') }}</span>
            <e-tooltip
              max-width="300"
              placement="top"
              transfer
              :content="$t('orderManage.order.studioToken.comboNameTip')"
            >
              <e-icon
                class="title-info"
                type="help-circle"
                size="14"
              />
            </e-tooltip>
          </template>
          <e-input
            v-model="codingPlanOrderData.comboName"
            :placeholder="$t('orderManage.order.studioToken.comboNamePlaceholder')"
            @on-change="handelComboNameChange"
            style="width: 365px"
          ></e-input>
          <div :class="isComboNameValid && !isComboNameEmpty ? 'warn-text-add' : 'err-text-add'">
            {{ isComboNameEmpty ? $t('orderManage.order.studioToken.comboNameRule1') : $t('orderManage.order.studioToken.comboNameRule2') }}
          </div>
        </e-form-item>
        <e-form-item prop="orderNum">
          <template #label>
            <span class="prefix">*</span>
            <span style="margin-right: 5px">{{ $t('orderManage.common.orderQuantity') }}</span>
          </template>
          <e-input-number
            :max="codingPlanOrderData.isTrial ? codingPlanOrderData.orderNum : 99"
            :min="1"
            :precision="0"
            v-model="codingPlanOrderData.orderNum"
            :disabled="codingPlanOrderData.isTrial"
            :allow-empty="false"
            :active-change="false"
            style="width: 120px"
          >
          </e-input-number>
          <div class="period-type-info">
            {{ codingPlanOrderData.isTrial ? $t('orderManage.common.maxOrderQuantityTipFree') : $t('orderManage.common.maxOrderQuantityTip') }}
          </div>
        </e-form-item>
        <e-form-item
          :label="$t('orderManage.common.orderDuration')"
          prop="duration"
          required
        >
          <e-input-number
            :max="codingPlanOrderData.isTrial ? codingPlanOrderData.duration : 36"
            :min="1"
            :precision="0"
            v-model="codingPlanOrderData.duration"
            :disabled="codingPlanOrderData.isTrial"
            :allow-empty="false"
            :active-change="false"
            style="width: 120px"
          >
          </e-input-number>
          {{ $t('orderManage.common.monthUnit') }}
          <div class="period-type-info">
            {{
              codingPlanOrderData.isTrial
                ? $t('orderManage.order.studioToken.maxDurationTipFree')
                : $t('orderManage.order.studioToken.maxDurationTip')
            }}
          </div>
        </e-form-item>
        <e-form-item :label-width="150">
          <template #label>
            <span style="margin-right: 5px">{{ $t('orderManage.common.estimatedExpireTime') }}</span>
            <e-tooltip
              max-width="300"
              placement="top"
              transfer
              :content="$t('orderManage.common.actualTimeTip')"
            >
              <e-icon
                class="title-info"
                type="help-circle"
                size="14"
              />
            </e-tooltip>
          </template>
          <span style="color: #1f1f21">{{ monthExpiredTime }}</span>
        </e-form-item>
      </template>
    </operateContainer>
    <!-- 创建默认项目空间（含项目空间说明 tooltip 及“系统会默认帮您创建”提示）暂时下线，保留代码以便后续恢复
    <operateContainer>
      <e-form-item style="margin-bottom: 17px">
        <template #label>
          <span style="margin-right: 5px">{{ $t('orderManage.common.createDefaultProject') }}</span>
          <e-tooltip
            :content="$t('orderManage.order.studioToken.createProjectDesc')"
            max-width="450"
            placement="top"
            transfer
          >
            <e-icon
              class="title-info"
              type="help-circle"
              size="14"
            />
          </e-tooltip>
        </template>
        <span style="color: #7d7e87">{{ $t('orderManage.order.studioToken.createProjectDetail') }}</span>
      </e-form-item>
    </operateContainer>
    -->

    <div
      v-if="showAgreementSection"
      class="order-item"
    >
      <e-formItem
        prop="agreement"
        :label="$t('orderManage.common.serviceAgreement')"
        style="margin-bottom: 0"
        :label-width="150"
      >
        <template #label>
          <span class="prefix">*</span>
          <span>{{ $t('orderManage.common.serviceAgreement') }}</span>
        </template>
        <div class="agreement-wrapper">
          <e-checkbox v-model="orderInfoAgreement"> {{ $t('orderManage.common.iHaveReadAgreed') }} </e-checkbox>
          <e-button
            class="agreement"
            type="text"
            @click="handleAgreementClick('ecloud')"
          >
            {{ $t('orderManage.common.ecloudAgreement') }} 、
          </e-button>
          <e-button
            class="agreement"
            type="text"
            @click="handleAgreementClick('moma')"
          >
            {{ momaDeclarationText }}
          </e-button>
        </div>
      </e-formItem>
    </div>

    <StudioButtomOrder
      @onConfirmOrder="onConfirmOrder"
      :order-status="false"
      :loading="pageLoading"
      :charges-num="chargesTotalNum"
      :is-once-charge="!isHourCharge"
    />
    <StudioAgreement
      @confirmAgree="confirmAgree"
      ref="agreementRef"
    />
    <AgreementModal
      v-model="agreementVisible"
      :title="agreementTitle"
      :src="agreementSrc"
    />
  </div>
</template>

<script setup>
import { originUrl, pageUrl } from '@moma/shared'
import { uniq } from 'lodash-es'
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { ref, onBeforeMount, computed, watch, nextTick, reactive, defineAsyncComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { querySpecGroupList, getPreOrderNo, queryReOrderInfo, queryUserBalanceInfo, queryFreePackageInfo } from '@/api/newOrder'
import { useProxy, useRoute } from '@/utils/vueApis'
import { operateContainer } from '@/views/order/components'
import StudioAgreement from './studioAgreement.vue'
import StudioButtomOrder from './studioButtomOrder.vue'
import TokenUsageSpec from './tokenUsageSpec.vue'
import PackageSpec from './packageSpec.vue'
import { PLATEFORMS } from '@/utils/common.js'
import { getLocalStorageValue, onOpenHelperModal } from '@/utils/index.js'
import store from '@/store'
import { onAgreementClick, getMomaDeclarationText, getAgreementSrc } from '@/utils/common'
import dayjs from 'dayjs'
import TokenPlanTeamSpec from './tokenPlanTeamSpec.vue'
import { getTokenPlanTeamSpecList } from '@/utils/order'
// 协议弹窗按需加载，避免其 chunk 阻塞订购页首屏
const AgreementModal = defineAsyncComponent(() => import('@/views/console/components/AgreementModal.vue'))

const { t } = useI18n()
const config = useAppConfig()
const { userInfo } = store.userStore

// === 订购页 config 驱动（默认雄安行为，江苏通过顶层 order 配置覆盖） ===
const orderCfg = computed(() => config?.order || {})
// 是否显示协议区域
const showAgreementSection = computed(() => orderCfg.value.showAgreementSection !== false)
// 协议打开方式：'modal'（DOCX弹窗）或 'external'（外部链接）
const agreementMode = computed(() => orderCfg.value.agreementMode || 'modal')
// 协议默认勾选状态
const defaultAgreed = computed(() => orderCfg.value.defaultAgreed === true)
// 服务使用声明文案（江苏通过顶层 momaDeclaration 覆盖）
const momaDeclarationText = computed(() => getMomaDeclarationText(t('orderManage.common.momaDeclaration')))

const agreementVisible = ref(false)
const agreementTitle = ref('')
const agreementSrc = ref('')
const tokenPlanEditions = ref([])

// 协议点击处理：modal 弹窗或外部链接
const handleAgreementClick = (type) => {
  if (agreementMode.value === 'external') {
    // 江苏模式：跳转外部链接
    const linkKey = type === 'ecloud' ? 'ecloudPro' : 'massServ'
    onAgreementClick(type, () => {})
    window.open(opLink(linkKey), '_blank')
    return
  }
  // 雄安模式：DOCX 弹窗
  agreementTitle.value = type === 'ecloud' ? t('orderManage.common.ecloudAgreement') : momaDeclarationText.value
  agreementSrc.value = getAgreementSrc(type)
  agreementVisible.value = true
}

const props = defineProps({
  orderInfo: Object,
  originPools: Array
})

const resourceLoading = ref(false)
const route = useRoute()

const tokenUsageSpecRef = ref()
const packageSpecRef = ref()
const proxy = useProxy()
const agreementRef = ref()
// 协议默认勾选：江苏默认已勾选，雄安默认未勾选
const orderInfoAgreement = ref(defaultAgreed.value)
const selecthaGroupIdArr = ref([])
const targetId = ref([])
const replyOnceChaGroupId = ref()
const replyAiccOnceChaGroupId = ref()
const replySelfOnceOrderNum = ref()
const replyAiccOnceOrderNum = ref()
const aiccPeriodTypeList = ref([])
const tokenModelCategory = ref('presetModelService')
const packageModelCategory = ref('presetModelService')
const periodTypeList = ref([])
const selfTableData = ref([])
const cooperativeTableData = ref([])

// 自营模型按资源包选中数据
const selfOnceSelected = reactive({
  chaGroupId: null,
  chaGroupName: null,
  price: 0,
  orderNum: 1
})
// 机密模型按资源包选中数据
const aiccSelected = reactive({
  chaGroupId: null,
  chaGroupName: null,
  price: 0,
  orderNum: 1
})

function getDecimalLength(num) {
  if (num) {
    const str = num.toString()
    return str.includes('.') ? str.split('.')[1].length : 0
  } else {
    return 0
  }
}

const chargesTotalNum = computed(() => {
  if (isOnceCharge.value) {
    if (packageModelCategory.value === 'presetModelService') {
      return selfOnceSelected.orderNum * selfOnceSelected.price
    } else if (packageModelCategory.value === 'aicc') {
      return aiccSelected.orderNum * aiccSelected.price
    }
  } else if (isMonthCharge.value) {
    // 试用套餐价格为 0
    if (codingPlanOrderData.isTrial) return 0
    // 订购数量所有套餐均可选（Free 版上限为 1），价格需联动数量
    return codingPlanOrderData.duration * codingPlanOrderData.orderNum * codingPlanOrderData.price
  }
  return 0
})

const isOnceCharge = computed(() => {
  return props.orderInfo.periodType === 'once'
})
const isHourCharge = computed(() => {
  return props.orderInfo.periodType === 'hour'
})
const isMonthCharge = computed(() => {
  return props.orderInfo.periodType === 'month'
})

const expiredTime = dayjs().add(1, 'year').format('YYYY-MM-DD HH:mm:ss')
const aiccExpiredTime = dayjs().add(30, 'day').format('YYYY-MM-DD HH:mm:ss')

// 智能设备语音通话 订购数据及规格列表（暂不开放，保留数据结构）
const voiceOnceOrderData = reactive({
  orderNum: 1,
  chaGroupId: null,
  chaGroupName: null,
  price: 0
})
const voiceSpecificationsList = ref([])

const transferDomainType = (domainType) => {
  return domainType === 'MINIMAX' ? 'TEXT' : domainType
}

// Zhenze-Token Plan 团队版-CMSS订购数据及规格列表
const codingPlanOrderData = reactive({
  orderNum: 1,
  duration: 1,
  chaGroupId: null,
  chaGroupName: null,
  price: 0,
  openReOrder: false,
  comboName: '',
  isTrial: false
})
const tokenPlanTeamSpecList = ref([])
const isComboNameEmpty = ref(false)
const isComboNameValid = ref(true)
// 套餐版本：江苏仅团队版，雄安支持个人+团队
const planEdition = ref('')

const monthExpiredTime = computed(() => dayjs().add(codingPlanOrderData.duration, 'month').format('YYYY-MM-DD HH:mm:ss'))

const getFirstAvailableSpec = () => {
  return tokenPlanTeamSpecList.value?.find((item) => item.packageType === planEdition.value && item.show && !item.disabled) || {}
}

const handleEditionChange = (val) => {
  planEdition.value = val
  setCodingPlanOrderData()
}

const onModelCategoryChange = () => {}

const onSelectSelfOnce = (data) => {
  selfOnceSelected.chaGroupId = data.chaGroupId
  selfOnceSelected.chaGroupName = data.chaGroupName
  selfOnceSelected.price = data.price
}

const onSelectAiccOnce = (data) => {
  aiccSelected.chaGroupId = data.chaGroupId
  aiccSelected.chaGroupName = data.chaGroupName
  aiccSelected.price = data.price
}

const handelComboNameChange = () => {
  if (codingPlanOrderData.comboName.trim().length === 0) {
    isComboNameEmpty.value = true
    return
  } else {
    isComboNameEmpty.value = false
  }
  if (/^(?!_)[a-zA-Z0-9一-龥][a-zA-Z0-9一-龥_]{1,19}$/.test(codingPlanOrderData.comboName) === false) {
    isComboNameValid.value = false
  } else {
    isComboNameValid.value = true
  }
}

const handleVoiceSpecChange = (item) => {
  voiceOnceOrderData.chaGroupId = item.chaGroupId
  voiceOnceOrderData.chaGroupName = item.chaGroupName
  voiceOnceOrderData.price = item.scenes[0].fee
}

const handleVoiceOrderNumChange = (orderNum) => {
  voiceOnceOrderData.orderNum = orderNum
}

const handleCodingPlanSpecChange = (item) => {
  const { chaGroupId, chaGroupName, scenes, orderNum, orderDuration } = item
  codingPlanOrderData.chaGroupId = chaGroupId
  codingPlanOrderData.chaGroupName = chaGroupName
  codingPlanOrderData.price = scenes?.[0]?.fee
  codingPlanOrderData.comboName = ''
  codingPlanOrderData.isTrial = Boolean(item.isTrial)
  if (codingPlanOrderData.isTrial) {
    codingPlanOrderData.orderNum = orderNum
    codingPlanOrderData.duration = orderDuration
  }
}

const toOrder = () => {
  if (isHourCharge.value) {
    // 按Token用量计费
    if (selecthaGroupIdArr.value?.length === 0) {
      proxy.$Message.error(t('orderManage.common.selectSpec'))
      return
    }
    if (orderInfoAgreement.value) {
      tokenUsageSubmit()
    } else {
      agreementRef.value.agreementModal = true
    }
  } else if (isOnceCharge.value) {
    // 按资源包计费
    if (packageModelCategory.value === 'presetModelService') {
      if (!selfOnceSelected.chaGroupId) {
        proxy.$Message.error(t('orderManage.common.selectSpec'))
        return
      }
      if (!packageSpecRef.value?.onceChargeVal?.orderNum) {
        proxy.$Message.error(t('orderManage.order.studioToken.minOrderQuantity'))
        return
      }
    } else if (packageModelCategory.value === 'aicc') {
      if (!aiccSelected.chaGroupId) {
        proxy.$Message.error(t('orderManage.common.selectSpec'))
        return
      }
      if (!packageSpecRef.value?.aiccOrderData?.orderNum) {
        proxy.$Message.error(t('orderManage.order.studioToken.minOrderQuantity'))
        return
      }
    }
    if (orderInfoAgreement.value) {
      if (packageModelCategory.value === 'presetModelService') {
        selfOnceSubmit()
      } else {
        aiccOnceSubmit()
      }
    } else {
      agreementRef.value.agreementModal = true
    }
  } else if (isMonthCharge.value) {
    // Token Plan订阅
    if (!codingPlanOrderData.chaGroupId) {
      proxy.$Message.error(t('orderManage.common.selectSpec'))
      return
    }
    if (codingPlanOrderData.comboName.trim().length === 0) {
      proxy.$Message.error(t('orderManage.order.studioToken.comboNameRule1'))
      isComboNameEmpty.value = true
      return
    }
    if (/^(?!_)[a-zA-Z0-9一-龥][a-zA-Z0-9一-龥_]{1,19}$/.test(codingPlanOrderData.comboName) === false) {
      proxy.$Message.error(t('orderManage.order.studioToken.comboNameFormatError'))
      isComboNameValid.value = false
      return
    }
    if (orderInfoAgreement.value) {
      codingPlanSubmit()
    } else {
      agreementRef.value.agreementModal = true
    }
  }
}
const onConfirmOrder = () => {
  if (userInfo.customerType === '互联网客户') {
    queryUserBalanceInfo().then((res) => {
      if (res?.accountInfo[0]?.balance < 0) {
        proxy.$Message.warning(t('orderManage.common.accountArrears'))
      } else {
        toOrder()
      }
    })
  } else {
    toOrder()
  }
}

const pageLoading = ref(false)
const confirmAgree = () => {
  orderInfoAgreement.value = true
  if (isHourCharge.value) {
    tokenUsageSubmit()
  } else if (isOnceCharge.value) {
    if (packageModelCategory.value === 'presetModelService') {
      selfOnceSubmit()
    } else {
      aiccOnceSubmit()
    }
  } else if (isMonthCharge.value) {
    codingPlanSubmit()
  }
}

// 根据计费方式和模型类型推导serviceType，用于订单跳转URL
const deriveServiceType = () => {
  if (isMonthCharge.value) {
    return 'tokenPlanTeam'
  } else if (isHourCharge.value) {
    return tokenModelCategory.value
  } else if (isOnceCharge.value) {
    return packageModelCategory.value
  }
}

//订购成功后跳转
const processOrderResult = (resp) => {
  const serviceType = deriveServiceType()
  if (resp.result) {
    let orderId = resp.result
    let completeUrl = `${pageUrl('/order/studio')}?orderId=${orderId}&serviceType=${serviceType}`
    let configUrl = `${pageUrl('/order/serviceOrder')}?from=${serviceType}&poolId=${props.orderInfo.poolId}`
    if (config.order?.mopConfirmPage) {
      // 配置了支付确认页（estack：MOP 支付页）→ 经其回跳订购结果页
      const url = `${originUrl(config.order?.mopConfirmPage)}?orderId=${orderId}&successUrl=${completeUrl}&configUrl=${configUrl}`
      window.open(url, '_self')
    } else {
      // 未配置支付确认页（多云等底座无此页面）：直接进订购结果页
      window.open(completeUrl, '_self')
    }
  } else {
    let completeUrl = `${pageUrl('/order/studio')}?poolId=${props.orderInfo.poolId}`
    window.open(`${completeUrl}`, '_self')
  }
}

// 按Token用量计费提交
const tokenUsageSubmit = () => {
  const chaGroupType = tokenModelCategory.value === 'presetModelService' ? '2' : '6'
  let params = {
    poolId: props.orderInfo.poolId,
    zoneId: props.orderInfo.zoneId,
    chaGroupType,
    feeType: 'BILL',
    autoRenew: false,
    items: selecthaGroupIdArr.value?.map((item) => ({
      chaGroupId: item.chaGroupId,
      chaGroupName: item.chaGroupName,
      productOrderNum: item.productOrderNum
    })),
    duration: '1',
    durationType: 'YEAR'
  }
  const plateform = getLocalStorageValue('plateform')
  if (plateform !== null && PLATEFORMS.includes(plateform)) {
    params.plateFormSource = plateform
  }
  pageLoading.value = true
  getPreOrderNo(params)
    .then((res) => {
      processOrderResult(res)
    })
    .finally(() => {
      pageLoading.value = false
    })
}

// 自营模型资源包提交
const selfOnceSubmit = () => {
  let params = {
    poolId: props.orderInfo.poolId,
    zoneId: props.orderInfo.zoneId,
    chaGroupType: '2',
    feeType: 'ONCE',
    autoRenew: false,
    items: [
      {
        chaGroupId: selfOnceSelected.chaGroupId,
        chaGroupName: selfOnceSelected.chaGroupName,
        productOrderNum: packageSpecRef.value?.onceChargeVal?.orderNum || 1
      }
    ],
    duration: '1',
    durationType: 'YEAR'
  }
  const plateform = getLocalStorageValue('plateform')
  if (plateform !== null && PLATEFORMS.includes(plateform)) {
    params.plateFormSource = plateform
  }
  pageLoading.value = true
  getPreOrderNo(params)
    .then((res) => {
      processOrderResult(res)
    })
    .finally(() => {
      pageLoading.value = false
    })
}

// 机密模型资源包提交
const aiccOnceSubmit = () => {
  let params = {
    poolId: props.orderInfo.poolId,
    zoneId: props.orderInfo.zoneId,
    chaGroupType: '7',
    feeType: 'ONCE',
    autoRenew: false,
    items: [
      {
        chaGroupId: aiccSelected.chaGroupId,
        chaGroupName: aiccSelected.chaGroupName,
        productOrderNum: packageSpecRef.value?.aiccOrderData?.orderNum || 1
      }
    ],
    duration: '1',
    durationType: 'YEAR'
  }
  const plateform = getLocalStorageValue('plateform')
  if (plateform !== null && PLATEFORMS.includes(plateform)) {
    params.plateFormSource = plateform
  }
  pageLoading.value = true
  getPreOrderNo(params)
    .then((res) => {
      processOrderResult(res)
    })
    .finally(() => {
      pageLoading.value = false
    })
}

const codingPlanSubmit = () => {
  let params = {
    poolId: props.orderInfo.poolId,
    zoneId: props.orderInfo.zoneId,
    chaGroupType: '8',
    feeType: 'MONTH',
    autoRenew: codingPlanOrderData.openReOrder,
    items: [
      {
        chaGroupId: codingPlanOrderData.chaGroupId,
        chaGroupName: codingPlanOrderData.chaGroupName,
        productOrderNum: codingPlanOrderData.orderNum
      }
    ],
    duration: codingPlanOrderData.duration,
    durationType: 'MONTH'
  }
  params.items[0].packageName = codingPlanOrderData.comboName
  //  GCstudio 智能体跳转过来的
  const plateform = getLocalStorageValue('plateform')
  if (plateform !== null && PLATEFORMS.includes(plateform)) {
    params.plateFormSource = plateform
  }
  pageLoading.value = true
  getPreOrderNo(params)
    .then((res) => {
      // 确认订单
      processOrderResult(res)
    })
    .finally(() => {
      pageLoading.value = false
    })
}

const setCodingPlanOrderData = (item) => {
  // 给codingplan 已选规格赋值
  const spec = item || getFirstAvailableSpec()
  const { chaGroupId, chaGroupName, scenes, isTrial, orderNum, orderDuration } = spec || {}
  codingPlanOrderData.chaGroupId = chaGroupId
  codingPlanOrderData.chaGroupName = chaGroupName
  codingPlanOrderData.price = scenes?.[0]?.fee
  codingPlanOrderData.isTrial = Boolean(isTrial)
  // 试用套餐订购数量/时长固定为1
  if (codingPlanOrderData.isTrial) {
    codingPlanOrderData.orderNum = orderNum
    codingPlanOrderData.duration = orderDuration
  }
}

const init = () => {
  if (route.query.chaGroupId) {
    const chaGroupIds = route.query.chaGroupId.split(',')
    targetId.value.push(...chaGroupIds)
  }

  if (props.orderInfo.poolId) {
    resourceLoading.value = true
    if (isHourCharge.value) {
      // 按Token用量计费：分别获取自营模型(chaGroupType=2)和合作模型(chaGroupType=6)的按量规格
      Promise.all([querySpecGroupList(props.orderInfo.poolId, '2'), querySpecGroupList(props.orderInfo.poolId, '6')])
        .then(([res2, res6]) => {
          selfTableData.value =
            res2?.bill?.map((item) => ({
              ...item,
              domainType: transferDomainType(item.domainType),
              _disabled: item.isOrdered,
              _checked: targetId.value.includes(item.chaGroupId) && !item.isOrdered
            })) || []
          cooperativeTableData.value =
            res6?.bill?.map((item) => ({
              ...item,
              domainType: transferDomainType(item.domainType),
              _disabled: item.isOrdered,
              _checked: targetId.value.includes(item.chaGroupId) && !item.isOrdered
            })) || []
          const currentTableData = tokenModelCategory.value === 'presetModelService' ? selfTableData.value : cooperativeTableData.value
          selecthaGroupIdArr.value = currentTableData
            .filter((item) => item._checked)
            .map((item) => ({
              chaGroupId: item.chaGroupId,
              chaGroupName: item.chaGroupName,
              productOrderNum: 1
            }))
          nextTick(() => {
            tokenUsageSpecRef.value?.filterTableData()
          })
        })
        .finally(() => {
          resourceLoading.value = false
        })
    } else if (isOnceCharge.value) {
      // 按资源包计费：同时请求自营模型(chaGroupType=2)和机密模型(chaGroupType=7)的一次性规格
      const requests = [querySpecGroupList(props.orderInfo.poolId, '2')]
      if (config.order?.supportPool.AICC_POOL?.includes(props.orderInfo.poolId)) {
        requests.push(querySpecGroupList(props.orderInfo.poolId, '7'))
      } else {
        requests.push(Promise.resolve(null))
      }
      Promise.all(requests)
        .then(([res2, res7]) => {
          periodTypeList.value = res2?.once || []
          // 机密模型一次性规格
          aiccPeriodTypeList.value = res7.once || []
        })
        .finally(() => {
          resourceLoading.value = false
        })
    } else if (isMonthCharge.value) {
      // Token Plan团队版订阅
      Promise.all([querySpecGroupList(props.orderInfo.poolId, '8'), queryFreePackageInfo()])
        .then(([specTotalRes, specAvailableRes]) => {
          tokenPlanTeamSpecList.value = getTokenPlanTeamSpecList(specTotalRes?.month, specAvailableRes)
          tokenPlanEditions.value = uniq(tokenPlanTeamSpecList.value?.map((item) => item.packageType) || [])
          if (route.query.orderId && route.query.from && props.orderInfo.periodType === 'month') {
            // 订购确认点返回
            const tempItem = tokenPlanTeamSpecList.value?.find((item) => !item.disabled && item.chaGroupId === codingPlanOrderData.chaGroupId)
            if (tempItem) {
              planEdition.value = tempItem.packageType
              setCodingPlanOrderData(tempItem)
            } else {
              planEdition.value = tokenPlanEditions.value?.[0] || ''
              setCodingPlanOrderData()
            }
          } else {
            if (tokenPlanTeamSpecList.value?.length > 0) {
              if (targetId.value.length > 0) {
                const tempItem = tokenPlanTeamSpecList.value?.find((item) => !item.disabled && item.chaGroupId === targetId.value[0])
                if (tempItem) {
                  planEdition.value = tempItem.packageType
                  setCodingPlanOrderData(tempItem)
                } else {
                  planEdition.value = tokenPlanEditions.value?.[0] || ''
                  setCodingPlanOrderData()
                }
              } else {
                // console 侧订购入口跳转会在 URL 携带 packageType（无 chaGroupId）：优先选中对应版本下第一个可订购卡片；
                // 该版本无任何卡片时回退到第一个版本
                const queryEdition = route.query.packageType
                planEdition.value =
                  queryEdition && tokenPlanTeamSpecList.value.some((item) => item.packageType === queryEdition)
                    ? queryEdition
                    : tokenPlanEditions.value?.[0] || ''
                setCodingPlanOrderData()
              }
            }
          }
        })
        .finally(() => {
          resourceLoading.value = false
        })
    }
  }
}

const updataSpecData = () => {
  tokenModelCategory.value = 'presetModelService'
  packageModelCategory.value = 'presetModelService'
  resourceLoading.value = true
  selfTableData.value = []
  cooperativeTableData.value = []
  selecthaGroupIdArr.value = []
  tokenPlanTeamSpecList.value = []
  voiceSpecificationsList.value = []
  periodTypeList.value = []
  aiccPeriodTypeList.value = []
  planEdition.value = ''

  if (isHourCharge.value) {
    // 按Token用量计费：分别获取自营模型和合作模型的按量规格
    Promise.all([querySpecGroupList(props.orderInfo.poolId, '2'), querySpecGroupList(props.orderInfo.poolId, '6')])
      .then(([res2, res6]) => {
        selfTableData.value =
          res2?.bill?.map((item) => ({
            ...item,
            domainType: transferDomainType(item.domainType),
            _disabled: item.isOrdered,
            _checked: false
          })) || []
        cooperativeTableData.value =
          res6?.bill?.map((item) => ({
            ...item,
            domainType: transferDomainType(item.domainType),
            _disabled: item.isOrdered,
            _checked: false
          })) || []
        nextTick(() => {
          tokenUsageSpecRef.value?.filterTableData()
        })
      })
      .finally(() => {
        resourceLoading.value = false
      })
  } else if (isOnceCharge.value) {
    // 按资源包计费：同时请求自营模型和机密模型的一次性规格
    selfOnceSelected.chaGroupId = null
    selfOnceSelected.chaGroupName = null
    selfOnceSelected.price = 0
    selfOnceSelected.orderNum = 1
    aiccSelected.chaGroupId = null
    aiccSelected.chaGroupName = null
    aiccSelected.price = 0
    aiccSelected.orderNum = 1
    const requests = [querySpecGroupList(props.orderInfo.poolId, '2')]
    if (config.order?.supportPool.AICC_POOL?.includes(props.orderInfo.poolId)) {
      requests.push(querySpecGroupList(props.orderInfo.poolId, '7'))
    } else {
      requests.push(Promise.resolve(null))
    }
    Promise.all(requests)
      .then(([res2, res7]) => {
        periodTypeList.value = res2?.once || []
        aiccPeriodTypeList.value = res7.once || []
      })
      .finally(() => {
        resourceLoading.value = false
      })
  } else if (isMonthCharge.value) {
    // Token Plan团队版订阅
    codingPlanOrderData.duration = 1
    codingPlanOrderData.orderNum = 1
    codingPlanOrderData.comboName = ''
    codingPlanOrderData.chaGroupId = null
    codingPlanOrderData.chaGroupName = null
    codingPlanOrderData.price = 0
    Promise.all([querySpecGroupList(props.orderInfo.poolId, '8'), queryFreePackageInfo()])
      .then(([specTotalRes, specAvailableRes]) => {
        tokenPlanTeamSpecList.value = getTokenPlanTeamSpecList(specTotalRes?.month, specAvailableRes)
        tokenPlanEditions.value = uniq(tokenPlanTeamSpecList.value?.map((item) => item.packageType) || [])
        planEdition.value = tokenPlanEditions.value?.[0] || ''
        if (tokenPlanTeamSpecList.value?.length > 0) {
          setCodingPlanOrderData()
        }
      })
      .finally(() => {
        resourceLoading.value = false
      })
  }
}

const getModelDescription = (domainType) => {
  return modelCategoryOptions.value?.find((item) => item.value === domainType)?.label
}

onBeforeMount(() => {
  init()
})

watch(
  () => props.orderInfo.poolId,
  (newPoolId, oldPoolId) => {
    if (oldPoolId === '' && newPoolId) {
      // 统一订购页返回时，使用返回的poolId重新获取规格列表
      nextTick(() => {
        init()
      })
    }
  }
)
defineExpose({
  updataSpecData,
  replyOnceChaGroupId,
  replyAiccOnceChaGroupId,
  replySelfOnceOrderNum,
  replyAiccOnceOrderNum,
  voiceOnceOrderData,
  targetId,
  codingPlanOrderData,
  tokenModelCategory,
  packageModelCategory
})
</script>

<style lang="scss" scoped>
.charge-item {
  width: 120px;
  height: 36px;
  line-height: 36px;
  margin-right: 12px;
  display: inline-block;
  text-align: center;
  border: 1px solid #cdd3e3;
  border-radius: 4px;
  cursor: pointer;
  background-color: #f6f7fb;
}

.charge-item.active {
  background-color: rgb(220, 232, 255);
  color: rgb(26, 106, 255);
  border-color: #1a6aff;
}

.charge-item:hover {
  color: rgb(26, 106, 255);
}
.order-num {
  margin-top: 10px;
  margin-bottom: 20px;
}
.haloe-checkbox-wrapper {
  margin-left: 0px;
  margin-right: 0;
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
  background-color: #e1e5ee; /* 线的颜色 */
}

.scene-item:last-child::after {
  display: none; /* 最后一个不加线 */
}

.scene-item:last-child::after {
  display: none;
}
.fee-style {
  color: #e63a2e;
  font-weight: 500;
}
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
.disable-selection {
  pointer-events: none !important; /* 阻止选择 */
  background-color: transparent !important; /* 背景透明 */
}
.group-table {
  background-color: red !important;
  pointer-events: none !important; /* 阻止选择 */
}

.copy-icon {
  cursor: pointer;
  margin-left: 5px;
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

.spec-container {
  position: relative;
}

.custom-table {
  :deep(.haloe-table-tbody) {
    .disabled-row {
      // pointer-events: none !important; /* 阻止选择 */
      // position: relative;
    }
  }
}

.select-number {
  color: #7d7e87;
  .number {
    color: #3e3f43;
  }
}

.period-type-info {
  margin-top: 4px;
  margin-bottom: 10px;
  font-size: 12px;
  line-height: 12px;
  color: #7d7e87;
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

.reorder-wrapper {
  display: flex;
  gap: 8px;
  align-items: center;

  .recommend {
    height: 18px;
    width: 56px;
    text-align: center;
    line-height: 18px;
    color: #ffffff;
    border-radius: 2px;
    background: linear-gradient(to right, #e63a2e, #f5750c);
  }
}
</style>

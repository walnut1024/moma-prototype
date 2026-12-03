<template>
  <div>
    <operateContainer>
      <div class="detail-block base-block">
        <header class="block-title">{{ $t('orderManage.order.reorderStudioToken.renewConfig') }}</header>
        <div>
          <div
            v-if="orderInfo.chaGroupType == '8'"
            class="config-content"
          >
            <div class="label">{{ $t('orderManage.common.orderQuantity') }}</div>
            <div class="value">{{ orderInfo.productOrderNum }}</div>
          </div>
          <div class="config-content">
            <div class="label">{{ $t('orderManage.order.reorderStudioToken.renewDuration') }}</div>
            <div class="time-step">
              <e-button
                v-for="month in 12"
                :key="month"
                @click="monthVal = month"
                :class="['duration-btn', monthVal === month ? 'btn-select' : '']"
              >
                {{ month }} {{ monthVal == month ? $t('orderManage.common.monthUnit') : '' }}</e-button
              >
              <e-input-number
                v-model="monthVal"
                :min="1"
                :max="12"
                size="large"
                :allow-empty="false"
                :active-change="false"
                style="width: 120px"
                class="custom-input"
              />
              <span>{{ $t('orderManage.common.monthUnit') }}</span>
            </div>
          </div>
          <div class="config-content">
            <div class="label">{{ $t('orderManage.order.reorderStudioToken.renewExpireTime') }}</div>
            <div class="value expire-value">{{ expiredTime }}</div>
          </div>
        </div>
      </div>
    </operateContainer>

    <div class="order-item">
      <e-form
        ref="formRef"
        :model="ordersInfo"
        :rule="rules"
      >
        <e-formItem
          required
          prop="agreement"
          :label="$t('orderManage.common.serviceAgreement')"
          style="margin-bottom: 0"
          :label-width="150"
        >
          <div class="agreement-wrapper">
            <e-checkbox v-model="orderInfoAgreement"> {{ $t('orderManage.common.iHaveReadAgreed') }} </e-checkbox>
            <e-button
              class="agreement"
              type="text"
              @click="handleAgreementClick('ecloud')"
            >
              {{ $t('orderManage.common.ecloudAgreement') }}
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
      </e-form>
    </div>

    <StudioButtomOrder
      @onConfirmOrder="onConfirmOrder"
      :order-status="false"
      :loading="pageLoading"
      :charges-num="totalPrice"
      :is-once-charge="true"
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
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { ref, onBeforeMount, computed, watch, nextTick, reactive, defineAsyncComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { querySpecGroupList, renewOrder, queryReOrderInfo, queryUserBalanceInfo } from '@/api/newOrder'
import { onAgreementClick, getMomaDeclarationText, getAgreementSrc } from '@/utils/common'
import { useProxy, useRoute } from '@/utils/vueApis'
import { operateContainer } from '@/views/order/components'
import StudioAgreement from './studioAgreement.vue'
import StudioButtomOrder from './studioButtomOrder.vue'
import { PLATEFORMS } from '@/utils/common.js'
import { getLocalStorageValue, onOpenHelperModal } from '@/utils/index.js'
import store from '@/store'
import dayjs from 'dayjs'
import { debounce } from 'lodash-es'
// 协议弹窗按需加载，避免其 chunk 阻塞续订页首屏
const AgreementModal = defineAsyncComponent(() => import('@/views/console/components/AgreementModal.vue'))

const { t } = useI18n()

const agreementVisible = ref(false)
const agreementTitle = ref('')
const agreementSrc = ref('')
// 服务使用声明文案（江苏通过顶层 momaDeclaration 覆盖）
const momaDeclarationText = computed(() => getMomaDeclarationText(t('orderManage.common.momaDeclaration')))

// 协议点击处理：config 控制 modal 弹窗或外部链接
const handleAgreementClick = (type) => {
  const agreementMode = useAppConfig()?.order?.agreementMode || 'modal'
  if (agreementMode === 'external') {
    // 江苏模式：跳转外部链接
    const linkKey = type === 'ecloud' ? 'ecloudPro' : 'massServ'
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
const config = useAppConfig()
const { userInfo } = store.userStore
const route = useRoute()
const monthVal = ref(1)
const autoRenew = ref(false)
const tableRef = ref()
const proxy = useProxy()
const agreementRef = ref()
const formRef = ref()
const ordersInfo = ref({
  agreement: false
})
// 协议默认勾选：江苏默认已勾选，雄安默认未勾选
const orderInfoAgreement = ref(useAppConfig()?.order?.defaultAgreed === true)

const targetId = ref([])
const onceChargeVal = ref({
  orderNum: 1
})
const replyOnceChaGroupId = ref() // 一次性计费 mop统一订购页回传规格

function getDecimalLength(num) {
  if (num) {
    const str = num.toString()
    return str.includes('.') ? str.split('.')[1].length : 0
  } else {
    return 0
  }
}

const totalPrice = computed(() => {
  return monthVal.value * codingPlanOrderData.price * props.orderInfo.productOrderNum
})

const periodTypeList = ref([])
const singleOncePrice = ref()
const selectedKey = ref()
const selectedId = ref()

const addMonthsToSpecificTime = (baseTime, addMonths, format = 'YYYY-MM-DD HH:mm:ss') => {
  const baseDayjs = dayjs(baseTime)
  if (!baseDayjs.isValid()) {
    console.error('基础时间格式错误，支持YYYY-MM-DD HH:mm:ss字符串或Date对象')
    return ''
  }
  const newTime = baseDayjs.add(addMonths, 'month')
  return newTime.format(format)
}
const expiredTime = computed(() => {
  return addMonthsToSpecificTime(props.orderInfo?.expireTime, monthVal.value, 'YYYY-MM-DD HH:mm:ss')
})
const voiceOnceOrderData = reactive({
  orderNum: 1,
  chaGroupId: null,
  chaGroupName: null,
  price: 0
})
const toOrder = () => {
  if (!monthVal.value) {
    proxy.$Message.error(t('orderManage.order.reorderStudioToken.minRenewDuration'))
    return
  }
  formRef.value.validate((valid) => {
    if (orderInfoAgreement.value) {
      onceChargeSubmit()
    } else {
      agreementRef.value.agreementModal = true
    }
  })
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
const rules = {
  agreement: [{ required: true, message: t('orderManage.order.reorderStudioToken.agreeRequired'), trigger: 'change' }]
}

const pageLoading = ref(false)
const confirmAgree = () => {
  orderInfoAgreement.value = true
  onceChargeSubmit()
}
//订购成功后跳转
const processOrderResult = (resp) => {
  if (resp.result) {
    let orderId = resp.result
    const fromParams = props.orderInfo.instanceId + ',' + props.orderInfo.chaGroupType // 保存instanceId和chaGroupType
    let completeUrl = `${pageUrl('/order/studio')}?orderId=${orderId}`
    let configUrl = `${pageUrl('/order/codingPlanReorder')}?from=${fromParams}&poolId=${props.orderInfo.poolId}&instanceId=${props.orderInfo.instanceId}`
    // order/serviceOrder?poolId=CIDC-RP-48&serviceType=presetModelService&from=presetModelService`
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

const onceChargeSubmit = () => {
  let params = {
    items: [
      {
        instanceId: props.orderInfo.instanceId,
        duration: monthVal.value
      }
    ]
  }
  pageLoading.value = true
  renewOrder(params) // todo 续订多月接口联调
    .then((res) => {
      // 确认订单
      processOrderResult(res)
    })
    .finally(() => {
      pageLoading.value = false
    })
}
const codingPlanSpecificationsList = ref([])

const codingPlanOrderData = reactive({
  orderNum: 1,
  chaGroupId: null,
  chaGroupName: null,
  price: 0
})

const init = () => {
  if (props.orderInfo.poolId && props.orderInfo.chaGroupId) {
    querySpecGroupList(props.orderInfo.poolId, '5')
      .then((res) => {
        // codingPlan 按月订购规格赋值，支持呼池
        codingPlanSpecificationsList.value = res?.month
        const tempItem = codingPlanSpecificationsList.value?.find((item) => item.chaGroupId === props.orderInfo.chaGroupId)
        if (tempItem) {
          codingPlanOrderData.chaGroupId = tempItem?.chaGroupId
          codingPlanOrderData.chaGroupName = tempItem?.chaGroupName
          codingPlanOrderData.price = tempItem?.scenes[0]?.fee
        }
      })
      .catch((err) => {
        proxy.$Message.error(t('orderManage.order.reorderStudioToken.getSpecListFailed'))
      })
  }
}

onBeforeMount(() => {
  init()
})
defineExpose({ replyOnceChaGroupId, onceChargeVal, codingPlanOrderData, targetId })
</script>

<style lang="scss" scoped>
.haloe-checkbox-wrapper {
  margin-left: 0px;
  margin-right: 0;
}

.scenes-list {
  width: 100%;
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

.duration-btn {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 60px;
  height: 40px;
  font-size: 14px;
  padding: 0;
  background-color: rgba(246, 247, 251, 1);
  border: 1px solid rgba(205, 211, 227, 1);
}

.btn-select {
  background-color: rgba(220, 232, 255, 1);
  color: rgba(26, 106, 255, 1);
  font-size: 16px;
  font-weight: 600;
  border: 1px solid rgba(26, 106, 255, 1);
}

.recomand {
  font-weight: 500;
  font-size: 12;
  border-radius: 2px;
  line-height: 18px;
  background: linear-gradient(90deg, rgba(245, 117, 12, 1), rgba(230, 58, 46, 1));
  color: #fff;
  padding: 0 4px;
}

.recomand-tip {
  color: rgba(125, 126, 135, 1);
  font-size: 12;
  line-height: 18px;
  margin-left: 28px;
}

.detail-block {
  flex: 1;
  background-color: #fff;
  border-radius: 16px;
  padding: 24px;
  display: block;

  .block-title {
    font-size: 16px;
    color: rgba(15, 15, 16, 1);
    margin-bottom: 20px;
    font-weight: 500;
    display: flex;
    align-items: center;

    &::before {
      content: '';
      height: 18px;
      width: 4px;
      border-radius: 0 2px 2px 0;
      background-color: #1a6aff;
      margin-right: 8px;
    }

    &:nth-child(n + 2) {
      margin-top: 20px;
    }
  }

  .config-content {
    display: flex;
    gap: 20px;
    margin-bottom: 20px;

    .label {
      color: rgba(31, 31, 33, 1);
      white-space: nowrap;
      font-size: 14px;
      margin-right: 50px;
      font-weight: 500;
    }

    .time-step {
      justify-content: center;
      align-items: center;
      display: flex;
      gap: 8px;
      margin-top: -5px;
    }

    .value {
      display: flex;

      .tag {
        margin-left: 10px;
        display: flex;
      }

      i {
        margin: 3px 4px 0;
        cursor: pointer;
      }

      .tip {
        width: 100%;
        color: #7d7e87;
      }
    }

    .expire-value {
      color: rgba(230, 58, 46, 1);
      font-size: 14px;
      margin-left: -40px;
    }
  }
}
</style>

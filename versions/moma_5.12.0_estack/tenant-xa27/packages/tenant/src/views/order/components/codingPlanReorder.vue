<template>
  <div class="order thin-overflow">
    <e-form
      class="inner-container"
      :model="orderInfo"
      label-position="left"
      :label-width="150"
      @submit.prevent
    >
      <operateContainer>
        <div class="detail-block base-block">
          <header class="block-title">{{ $t('orderManage.order.codingPlanReorder.currentConfig') }}</header>
          <div style="display: flex; flex-wrap: wrap">
            <div class="config-content">
              <div class="label">{{ $t('orderManage.order.codingPlanReorder.resourceName') }}</div>
              <div class="value">{{ orderInfo.chaGroupName }}</div>
            </div>
            <div class="config-content">
              <div class="label">{{ $t('orderManage.order.codingPlanReorder.resourceId') }}</div>
              <div class="value">{{ orderInfo.instanceId }}</div>
            </div>
            <div class="config-content">
              <div class="label">{{ $t('orderManage.order.codingPlanReorder.resourcePool') }}</div>
              <div class="value">{{ orderInfo.poolName }}</div>
            </div>
            <div class="config-content">
              <div class="label">{{ $t('orderManage.common.feeType') }}</div>
              <div class="value">{{ feetypeMap[orderInfo.feeType] }}</div>
            </div>
            <div class="config-content">
              <div class="label">{{ $t('orderManage.order.codingPlanReorder.autoRenewStatus') }}</div>
              <div class="value">
                {{ orderInfo.autoRenew ? $t('orderManage.order.codingPlanReorder.opened') : $t('orderManage.order.codingPlanReorder.notOpened') }}
              </div>
            </div>
            <div class="config-content">
              <div class="label">{{ $t('orderManage.order.codingPlanReorder.expireTime') }}</div>
              <div class="value">
                {{ orderInfo.expireTime }} （
                <span v-if="calculateDateDifference(orderInfo.expireTime) > 0">
                  {{ $t('orderManage.expiresInDays', { count: calculateDateDifference(orderInfo.expireTime) }) }}
                </span>
                <span v-else-if="calculateDateDifference(orderInfo.expireTime) === 0"> {{ $t('orderManage.expiresWithin24h') }} </span>
                <span v-else>{{ $t('orderManage.expired') }}</span>
                ）
              </div>
            </div>
          </div>
        </div>
      </operateContainer>
      <template v-if="!isNoPermission && hasValidOrderInfo">
        <reorderStudioToken
          ref="studioTokenRef"
          :order-info="orderInfo"
          :origin-pools="originPools"
        />
      </template>
    </e-form>
    <e-spin
      :show="store.loadingStore.status"
      fix
    />
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { ref, computed, onBeforeMount, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { operateContainer, orderTag, chargeType, serviceTypes, npPermission, poolBottomTip } from '@/views/order/components'
import reorderStudioToken from './reorderStudioToken.vue'
import { useRoute } from '@/utils/vueApis'
import { queryReOrderInfo, queryOrderInstanceList } from '@/api/newOrder'
import { PLATEFORMS } from '@/utils/common.js'
import store from '@/store'
import { setLocalStorageExpiry, onOpenHelperModal } from '@/utils/index.js'
const route = useRoute()
const config = useAppConfig()
const { userInfo } = store.userStore
const { t } = useI18n()

const props = defineProps({
  regions: Array,
  originPools: Array
})

const studioTokenRef = ref()

const orderInfo = ref({
  poolId: '',
  zoneId: '', //可用区id
  zoneName: '', //可用区名称
  zoneDesc: '',
  serviceType: '',
  instanceType: '',
  instanceID: '',
  poolName: '',
  feeType: '',

  //集群版本
  clusterVersion: '',
  periodType: '',
  duration: 1,
  autoRenew: false,
  clusterName: '',
  specCode: '',
  nodeNum: 0,
  maxNodeNum: 1,
  checkMaxFailedReason: '',
  hasReadProto: false,

  //kcs相关订购参数
  kcsVpc: '',
  kcsMaster: [],
  kcsWorker: [],
  ecs: '',
  system: '',
  data: ''
})

const isNoPermission = computed(() => {
  return !userInfo.isMaaSStudioWhiteUser
})
const feetypeMap = computed(() => ({
  BILL: t('orderManage.common.payByUsage'),
  MONTH: t('orderManage.common.monthlyBilling'),
  ONCE: t('orderManage.common.oneTimeBilling')
}))

const calculateDateDifference = (expireTime) => {
  const currentDate = new Date() // 当前日期
  const expireDate = new Date(expireTime) // 将 expireTime 转换为 Date 对象
  const timeDifference = expireDate - currentDate
  const daysDifference = Math.floor(timeDifference / (1000 * 60 * 60 * 24))
  return daysDifference
}
const hasValidOrderInfo = computed(() => {
  return orderInfo.value && orderInfo.value.instanceId
})

onBeforeMount(async () => {
  let mopFromInstanceId = ''
  let mopFromChaGroupType = ''
  if (route.query.from) {
    // 从统一订购确认页返回
    const fromArray = route.query.from.split(',')
    if (fromArray.length === 2) {
      mopFromInstanceId = fromArray[0]
      mopFromChaGroupType = fromArray[1]
    }
  }
  let params = {
    chaGroupType: route.query.chaGroupType || mopFromChaGroupType,
    feeType: 'MONTH'
  }
  if (route.query.instanceId || mopFromInstanceId) {
    const queryInstanceId = route.query.instanceId || mopFromInstanceId
    queryOrderInstanceList(params).then((res) => {
      orderInfo.value = res.dataRows.find((item) => item.instanceId === queryInstanceId)
      orderInfo.value.periodType = 'month'
    })
  }
})
</script>

<style lang="scss" scoped>
.detail-block {
  flex: 1;
  background-color: #fff;
  border-radius: 16px;
  padding: 24px;
  .block-title {
    font-size: 16px;
    color: #1f1f21;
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
    align-items: top;
    gap: 20px;
    margin-bottom: 20px;
    width: calc((100% - 10px) / 3);
    .label {
      color: #7d7e87;
      white-space: nowrap;
      font-size: 14px;
    }
    .value {
      display: flex;
      color: rgba(31, 31, 33, 1);
      font-size: 14px;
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
    .has-ellipsis {
      max-width: calc(100% - 80px);
      .ellipsis-text {
        max-width: calc(100% - 22px);
      }
    }
    .path-ellipsis {
      max-width: calc(100% - 110px);
      .ellipsis-text {
        max-width: calc(100% - 22px);
      }
    }
  }
}
.order {
  position: relative;
  padding-bottom: 80px;

  .inner-container {
    .order-type-item {
      margin-bottom: 24px;

      .link {
        margin-top: 8px;
        font-size: 12px;
        font-weight: 400;
      }
    }
  }
}

.period-type-info {
  margin-top: 0px;
  margin-bottom: 10px;
  font-size: 12px;
  line-height: 12px;
  color: #7d7e87;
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

:deep(.haloe-dropdown-item) {
  padding: 7px 16px;
}

:deep(.haloe-form-item-label) {
  font-size: 14px;
  font-weight: 500;
}
</style>

<template>
  <div class="card-wrapper">
    <div
      v-if="hourVisible"
      :class="orderInfo.periodType === 'hour' ? 'active-item mount-check' : 'charge-item mount-uncheck'"
      @click="onChangeValue('hour')"
    >
      <div class="title">{{ $t('orderManage.order.chargeType.tokenUsage') }}</div>
      <div class="sub-title">{{ $t('orderManage.order.chargeType.tokenUsageDesc') }}</div>
    </div>
    <!-- 按资源包计费 - 暂时注释
    <div
      v-if="onceVisible"
      :class="orderInfo.periodType === 'once' ? 'active-item once-check' : 'charge-item once-uncheck'"
      @click="onChangeValue('once')"
    >
      <div class="title">按资源包计费</div>
      <div class="sub-title">有效期内包含一定数量的额度</div>
    </div>
    -->
    <div
      v-if="monthVisible"
      :class="orderInfo.periodType === 'month' ? 'active-item month-check' : 'charge-item month-uncheck'"
      @click="onChangeValue('month')"
    >
      <div class="title">{{ $t('orderManage.order.chargeType.tokenPlan') }}</div>
      <div class="sub-title">{{ $t('orderManage.order.chargeType.tokenPlanDesc') }}</div>
    </div>
  </div>
</template>
<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { computed } from 'vue'
import store from '@/store'
import { useRoute } from '@/utils/vueApis'

const route = useRoute()
const { userInfo } = store.userStore
const config = useAppConfig()

const emit = defineEmits(['changePeriodType'])

const props = defineProps({
  orderInfo: Object
})

const fromMobileClaw = computed(() => {
  // mobileclaw跳转过来
  return route.query.fromSource === 'mobileclaw' || route.query.mobileClawType === 'personal' || route.query.mobileClawType === 'team'
})

const onceVisible = computed(() => {
  return !userInfo.isInnerUser && userInfo.isCustomer && !fromMobileClaw.value // 非内循环用户且是主账号，资源池支持一次性计费，不为mobileclaw跳转过来时展示 && config.order?.supportPool.ONCE_PRICE.includes(props.orderInfo.poolId)
})

const monthVisible = computed(() => {
  return !userInfo.isInnerUser // 非内循环用户，资源池支持Token Plan订阅 && config.order?.supportPool.CODINGPLAN_SPEC.includes(props.orderInfo.poolId)
})

const hourVisible = computed(() => {
  return !fromMobileClaw.value // 不为mobileclaw跳转过来时展示
})

const onChangeValue = (value) => {
  emit('changePeriodType', value)
}
</script>
<style lang="scss" scoped>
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
</style>

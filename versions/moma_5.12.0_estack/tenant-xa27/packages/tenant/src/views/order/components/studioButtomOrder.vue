<template>
  <div class="order-bottom">
    <div>
      <div class="flex-container">
        <span>{{ $t('orderManage.order.studioButtomOrder.configFee') }}</span>
        <div
          id="maas-serviceorder-billtype-use-bill"
          class="order-spice"
          v-if="!isOnceCharge"
        >
          {{ $t('orderManage.order.studioButtomOrder.chargeByUsage') }}
        </div>
        <div
          v-else
          class="order-spice"
        >
          ￥{{ props.chargesNum }}
        </div>
      </div>
      <div class="spice-tip">
        {{ $t('orderManage.order.studioButtomOrder.referencePriceTip') }}
        <!-- <span
          class="detail-link"
          @click="onOpenHelperModal(config, '/doc/article/91592')"
          >了解计费详情</span
        > -->
      </div>
    </div>
    <div>
      <e-button
        id="maas-serviceorder-neworder-button"
        type="primary"
        :disabled="orderStatus"
        :loading="props.loading"
        @click="onConfirmOrder"
        >{{ $t('orderManage.order.studioButtomOrder.confirmOrder') }}</e-button
      >
    </div>
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { onOpenHelperModal } from '@/utils'
const emit = defineEmits(['onConfirmOrder'])
const config = useAppConfig()
const props = defineProps({
  orderType: String,
  totalPrice: String,
  orderStatus: Boolean,
  loading: Boolean,
  tableData: Array,
  chargesNum: Number,
  isOnceCharge: Boolean
})

const onConfirmOrder = () => {
  emit('onConfirmOrder')
}
</script>

<style lang="scss" scoped>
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
    // font-weight: 600;
    :deep(.haloe-tooltip-rel) {
      // top: -10px;
    }
  }
  .spice-tip {
    color: #999999;
    :deep(.haloe-btn) {
      padding: 0;
    }
  }
  ::v-deep .haloe-tooltip-popper,
  ::v-deep .haloe-tooltip-arrow {
    background-color: #fff;
  }
}
</style>

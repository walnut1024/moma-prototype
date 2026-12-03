<template>
  <operateContainer>
    <e-form v-if="voiceSpecificationsList.length > 0">
      <e-formItem
        required
        prop="sourceSpec"
        :label="$t('orderManage.common.resourceSpec')"
        style="margin-bottom: 0"
        :label-width="150"
      >
        <div class="spec-wrap">
          <div
            class="charge-item"
            :class="{ active: item.chaGroupName === voiceOnceOrderData.chaGroupName }"
            @click="onSpecChange(item)"
            v-for="item in voiceSpecificationsList"
            :key="item.chaGroupId"
          >
            <div
              class="name"
              :class="{ active: item.chaGroupName === voiceOnceOrderData.chaGroupName }"
            >
              {{ item.chaGroupName }}
            </div>
            <div class="content">
              <div class="desc-wrap">
                <div
                  v-for="(element, index) in item.desc"
                  :key="index"
                  class="desc-row"
                >
                  <div class="left"></div>
                  <div>{{ element }}</div>
                </div>
              </div>
              <div>
                <div class="price">￥{{ item.scenes[0]?.fee }}{{ $t('orderManage.order.voiceOnceSpec.perUnit') }}</div>
                <div class="valid">{{ $t('orderManage.order.voiceOnceSpec.validPeriod1Year') }}</div>
              </div>
            </div>
          </div>
        </div>
      </e-formItem>
      <e-formItem
        class="order-num"
        :label-width="150"
      >
        <template #label>
          <span><span class="prefix">*</span>{{ $t('orderManage.common.orderQuantity') }}</span>
        </template>
        <e-input-number
          :max="100000"
          :min="1"
          :model-value="voiceOnceOrderData.orderNum"
          :precision="0"
          @on-change="onOrderNumChange"
          :allow-empty="false"
          style="width: 120px"
        >
        </e-input-number>
        <div class="period-type-info">{{ $t('orderManage.order.voiceOnceSpec.maxOrderQuantityTip') }}</div>
      </e-formItem>
    </e-form>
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
  </operateContainer>
</template>
<script setup>
import { ref } from 'vue'
import { operateContainer } from '@/views/order/components'
defineProps({
  voiceSpecificationsList: Array,
  voiceOnceOrderData: Object
})
const emit = defineEmits(['handleSpecChange', 'handleOrderNumChange'])
const onSpecChange = (item) => {
  emit('handleSpecChange', item)
}
const onOrderNumChange = (val) => {
  emit('handleOrderNumChange', val)
}
</script>
<style lang="scss" scoped>
.spec-wrap {
  display: flex;
  gap: 16px;
  .charge-item {
    width: 220px;
    height: 220px;
    border: 1px solid #cdd3e3;
    cursor: pointer;
    border-radius: 4px;

    .name {
      height: 46px;
      line-height: 22px;
      padding: 12px 20px;
      font-size: 16px;
      color: #1f1f21;
      background-image: url('@/assets/img/order/voice-default-header.svg');
    }

    .name.active {
      color: #ffffff;
      background-image: url('@/assets/img/order/voice-active-header.svg');
    }

    .content {
      padding: 14px 20px 20px 20px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: 174px;

      .desc-wrap {
        display: flex;
        flex-direction: column;
        gap: 8px;

        .desc-row {
          display: flex;
          align-items: center;
          gap: 12px;
          color: #1f1f21;
          font-size: 14px;
          line-height: 20px;

          .left {
            height: 6px;
            width: 6px;
            border-radius: 3px;
            background-color: #b0bbd3;
          }
        }
      }

      .price {
        display: flex;
        flex-direction: row-reverse;
        font-size: 18px;
        line-height: 28px;
        color: #e63a2e;
      }

      .valid {
        display: flex;
        flex-direction: row-reverse;
        color: #7d7e87;
        line-height: 18px;
      }
    }
  }

  .charge-item.active {
    border: 1px solid #1a6aff;
  }
}

.order-num {
  margin-top: 10px;
  margin-bottom: 20px;

  .prefix {
    display: inline-block;
    margin-right: 4px;
    line-height: 1;
    font-family: SimSun;
    color: #e63a2e;
  }
}

.no-order {
  margin: 0px 0px 20px 0px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.period-type-info {
  margin-top: 4px;
  margin-bottom: 10px;
  font-size: 12px;
  line-height: 12px;
  color: #7d7e87;
}
</style>

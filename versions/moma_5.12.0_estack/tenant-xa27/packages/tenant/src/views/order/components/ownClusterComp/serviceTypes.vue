<template>
  <e-form-item
    prop="serviceType"
    :label="$t('orderManage.order.serviceTypes.orderType')"
  >
    <div class="card-list">
      <template
        v-for="(item, index) in serviceList"
        :key="index"
      >
        <div
          :class="item.isChecked ? 'card card-checked' : 'card'"
          :style="{ backgroundImage: item.bg }"
          @click="onChangeService(index)"
        >
          <div class="card-top">
            <span class="card-text">
              {{ item.title }}
            </span>
          </div>
          <div class="card-content">
            <div class="serv-desc">
              {{ item.content }}
            </div>
          </div>
          <div class="card-icon">
            <img
              :src="item.isChecked ? item.activeIcon : item.defaultIcon"
              alt=""
              height="80"
              width="80"
            />
          </div>
        </div>
      </template>
    </div>
  </e-form-item>
</template>

<script setup>
/* eslint-disable vue/no-mutating-props */
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import baseModelActiveIcon from '@/assets/img/order/base-model-icon-active.svg'
import baseModelDefaultIcon from '@/assets/img/order/base-model-icon-default.svg'

const emit = defineEmits(['changeServiceType'])
const { t } = useI18n()

const props = defineProps({
  orderInfo: Object
})
const serviceList = ref([
  {
    isChecked: true,
    key: 'presetModelService',
    title: t('orderManage.order.serviceTypes.presetModelService'),
    content: t('orderManage.order.serviceTypes.presetModelServiceDesc'),
    activeIcon: baseModelActiveIcon,
    defaultIcon: baseModelDefaultIcon
  }
])

const onChangeService = (index) => {
  serviceList.value.forEach((item, i) => {
    if (i === index) {
      item.isChecked = true
      props.orderInfo.serviceType = item.key
      emit('changeServiceType', item.key)
    } else {
      item.isChecked = false
    }
  })
}
</script>

<style lang="scss" scoped>
.card-list {
  display: flex;
  gap: 20px;
  .card {
    height: 116px;
    width: 360px;
    cursor: pointer;
    border-radius: 2px;
    position: relative;
    background-image: url('@/assets/img/order/ai-computed-bg.svg');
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
</style>

<template>
  <div
    class="haloe-page__title"
    v-if="showTotal"
  >
    {{ t('common.page.total', { total }) }}
  </div>
  <div
    class="haloe-page__opts"
    v-if="showSizer"
  >
    {{ t('common.page.pageSizePrefix') }}
    <e-select
      :transfer="transfer"
      :transfer-class-name="transferClassName"
      v-model="currentPageSize"
      :options="pageSizeOpts"
      @on-change="changeSize"
      size="middle"
    >
      <e-option
        v-for="item in pageSizeOpts"
        :value="item"
        :key="item"
        >{{ item }}</e-option
      > </e-select
    >{{ t('common.page.pageSizeSuffix') }}
  </div>
</template>

<script setup>
import { ref, defineProps, defineEmits, toRefs, watch, getCurrentInstance } from 'vue'

// 经消费方 app 的全局 $t 取文案（globalInjection: true 时可用）。
// 共享组件 MUST NOT import vue-i18n：两包版本不同（tenant 10.x / admin 11.x），
// 单一副本的 useI18n 会因 injection symbol 不一致而失效（dual-package hazard）
const instance = getCurrentInstance()
const t = (...args) => instance.proxy.$t(...args)

const props = defineProps({
  total: {
    type: Number
  },
  pageSize: {
    type: Number,
    default: 10
  },
  pageSizeOpts: {
    type: Array,
    default: () => [10, 20, 30, 40]
  },
  showTotal: {
    type: Boolean,
    default: true
  },
  showSizer: {
    type: Boolean,
    default: true
  },
  transfer: {
    type: Boolean,
    default: false
  },
  transferClassName: String
})

const emits = defineEmits(['on-size'])

const { pageSize, pageSizeOpts, showTotal } = toRefs(props)

let currentPageSize = ref(pageSize.value)

watch(pageSize, (value) => {
  currentPageSize.value = value
})

function changeSize() {
  emits('on-size', currentPageSize.value)
}
</script>

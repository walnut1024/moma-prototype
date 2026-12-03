<template>
  <div class="haloe-page__jump">
    {{ t('common.page.goto') }}<input v-model="_current" />{{ t('common.page.pageUnit') }}
    <e-button
      :size="isSmall ? 'small' : 'middle'"
      @click.stop="changePage"
    >
      {{ t('common.page.go') }}
    </e-button>
  </div>
</template>

<script setup>
import { ref, defineProps, defineEmits, toRefs, watch, computed, getCurrentInstance } from 'vue'

// 经消费方 app 的全局 $t 取文案（globalInjection: true 时可用）。
// 共享组件 MUST NOT import vue-i18n：两包版本不同（tenant 10.x / admin 11.x），
// 单一副本的 useI18n 会因 injection symbol 不一致而失效（dual-package hazard）
const instance = getCurrentInstance()
const t = (...args) => instance.proxy.$t(...args)

const props = defineProps({
  current: {
    type: Number
  },
  allPages: {
    type: Number
  },
  size: {
    validator(value) {
      return ['small', ''].includes(value)
    }
  }
})

const emits = defineEmits(['on-page'])

const { current, allPages, size } = toRefs(props)

let _current = ref(current.value)

watch(current, (value) => {
  _current.value = value
})

const isSmall = computed(() => {
  return !!size.value
})

function changePage() {
  let val = String(_current.value).trim()
  let page = 0
  if (isValueNumber(val)) {
    val = Number(val)
    if (val != current.value) {
      if (val > allPages.value) {
        page = allPages.value
      } else {
        page = val
      }
    }
  } else {
    page = 1
  }
  if (page) {
    emits('on-page', page)
  }
}

function isValueNumber(value) {
  return /^[1-9][0-9]*$/.test(value + '')
}
</script>

<style scoped></style>

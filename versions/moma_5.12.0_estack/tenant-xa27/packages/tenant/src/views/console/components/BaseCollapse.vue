<template>
  <div
    class="base-collapse"
    :class="{ 'is-bordered': bordered, 'is-fixed-width': width != null }"
    :style="collapseStyle"
  >
    <slot />
  </div>
</template>

<script setup>
import { ref, computed, provide, watch } from 'vue'
import { COLLAPSE_KEY } from './BaseCollapseKey'

const props = defineProps({
  // 受控展开项名称数组，配合 v-model 使用；不传则为非受控模式
  modelValue: { type: Array, default: null },
  // 非受控模式下的默认展开项名称数组
  defaultExpanded: { type: Array, default: () => [] },
  // 是否默认全部展开（仅非受控模式生效，默认 true）
  defaultExpandAll: { type: Boolean, default: true },
  // 是否允许同时展开多个面板，false 时为手风琴模式（默认 true）
  multiple: { type: Boolean, default: true },
  // 容器固定宽度（数字按 px，字符串原样使用），用于左固定栏布局
  width: { type: [Number, String], default: null },
  // 是否显示边框（默认 true）
  bordered: { type: Boolean, default: true },
  // 展开箭头位置：'left' | 'right'（默认 'right'）
  expandIconPosition: {
    type: String,
    default: 'right',
    validator: (v) => ['left', 'right'].includes(v)
  },
  // 是否隐藏展开箭头（默认 false）
  hideExpandIcon: { type: Boolean, default: false }
})
const emit = defineEmits(['update:modelValue', 'change'])

const isControlled = computed(() => props.modelValue != null)

// 内部展开集合，作为非受控模式下的唯一数据源
const activeSet = ref(new Set())
// 非受控模式且指定了 defaultExpanded 时，setup 阶段即可确定初始值
if (!isControlled.value && props.defaultExpanded && props.defaultExpanded.length) {
  activeSet.value = new Set(props.defaultExpanded)
}

// 收集所有子面板名称，用于手风琴互斥与全部展开/收起
const names = []
const register = (name) => {
  if (!names.includes(name)) names.push(name)
}
const unregister = (name) => {
  const idx = names.indexOf(name)
  if (idx > -1) names.splice(idx, 1)
}

// 子面板在 setup 阶段调用：非受控 + defaultExpandAll 时自我激活
// 这样初始展开状态在首次渲染前就已确定，避免挂载时的多余动画
const activateDefault = (name) => {
  if (isControlled.value) return
  if (!props.defaultExpandAll) return
  if (props.defaultExpanded && props.defaultExpanded.length) return
  // 手风琴模式下默认只展开第一个面板
  if (!props.multiple && activeSet.value.size > 0) return
  const next = new Set(activeSet.value)
  next.add(name)
  activeSet.value = next
}

const isActive = (name) => activeSet.value.has(name)

const syncOut = () => {
  const list = Array.from(activeSet.value)
  if (isControlled.value) emit('update:modelValue', list)
  emit('change', list)
}

const toggle = (name) => {
  const next = new Set(activeSet.value)
  if (next.has(name)) {
    next.delete(name)
  } else {
    // 手风琴模式：展开前先收起其它面板
    if (!props.multiple) next.clear()
    next.add(name)
  }
  activeSet.value = next
  syncOut()
}

// 受控模式：外部 modelValue 变化时同步内部集合
watch(
  () => props.modelValue,
  (val) => {
    if (isControlled.value) activeSet.value = new Set(val || [])
  },
  { immediate: true, deep: true }
)

// 固定宽度样式
const collapseStyle = computed(() => {
  if (props.width == null) return null
  const w = typeof props.width === 'number' ? `${props.width}px` : props.width
  return { width: w }
})

provide(COLLAPSE_KEY, {
  multiple: computed(() => props.multiple),
  bordered: computed(() => props.bordered),
  expandIconPosition: computed(() => props.expandIconPosition),
  hideExpandIcon: computed(() => props.hideExpandIcon),
  isActive,
  toggle,
  register,
  unregister,
  activateDefault
})

// 命令式 API
const expandAll = () => {
  activeSet.value = new Set(names)
  syncOut()
}
const collapseAll = () => {
  activeSet.value = new Set()
  syncOut()
}
const toggleItem = (name) => toggle(name)
const getActive = () => Array.from(activeSet.value)
defineExpose({ expandAll, collapseAll, toggle: toggleItem, getActive })
</script>

<style scoped lang="scss">
.base-collapse {
  width: 100%;
  &.is-bordered {
    border-radius: 6px;
    overflow: hidden;
    // 最后一个面板不需要底部分割线
    :deep(.base-collapse-item:last-child) {
      border-bottom: none;
    }
  }
  // 固定宽度（左侧栏）：整体可纵向滚动，需放在 bordered 之后以覆盖其 overflow:hidden
  &.is-fixed-width {
    height: 100%;
    overflow-x: hidden;
    overflow-y: auto;
  }
}
</style>

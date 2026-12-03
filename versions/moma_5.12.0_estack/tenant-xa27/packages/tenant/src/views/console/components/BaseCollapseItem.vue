<template>
  <div
    class="base-collapse-item"
    :class="{ 'is-active': isOpen, 'is-disabled': disabled, 'is-bordered': bordered }"
  >
    <div
      class="base-collapse-item__header"
      role="button"
      :tabindex="disabled ? -1 : 0"
      :aria-expanded="isOpen"
      :aria-controls="contentId"
      @click="onToggle"
      @keydown.enter.prevent="onToggle"
      @keydown.space.prevent="onToggle"
    >
      <span
        v-if="!hideExpandIcon && expandIconPosition === 'left'"
        class="base-collapse-item__arrow"
        :class="{ 'is-open': isOpen }"
      >
        <ChevronIcon />
      </span>
      <span
        v-if="$slots.icon"
        class="base-collapse-item__icon"
      >
        <slot
          name="icon"
          :open="isOpen"
        />
      </span>
      <span
        v-else-if="icon"
        class="base-collapse-item__icon"
      >
        <img
          v-if="typeof icon === 'string'"
          :src="icon"
          alt=""
          class="base-collapse-item__icon-img"
        />
        <component
          :is="icon"
          v-else
        />
      </span>
      <span class="base-collapse-item__title">
        <slot
          name="title"
          :open="isOpen"
          >{{ title }}</slot
        >
      </span>
      <span
        v-if="$slots.extra"
        class="base-collapse-item__extra"
        @click.stop
      >
        <slot
          name="extra"
          :open="isOpen"
        />
      </span>
      <span
        v-if="!hideExpandIcon && expandIconPosition === 'right'"
        class="base-collapse-item__arrow"
        :class="{ 'is-open': isOpen }"
      >
        <ChevronIcon />
      </span>
    </div>
    <Transition
      :css="false"
      @before-enter="beforeEnter"
      @enter="onEnter"
      @after-enter="afterEnter"
      @before-leave="beforeLeave"
      @leave="onLeave"
      @after-leave="afterLeave"
    >
      <div
        v-show="isOpen"
        :id="contentId"
        class="base-collapse-item__content"
        role="region"
      >
        <div class="base-collapse-item__inner">
          <slot :open="isOpen" />
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { computed, inject, onBeforeUnmount, h, getCurrentInstance } from 'vue'
import { COLLAPSE_KEY } from './BaseCollapseKey'

const props = defineProps({
  // 面板唯一标识，必填
  name: { type: [String, Number], required: true },
  // 面板标题（也可用 #title 插槽自定义）
  title: { type: String, default: '' },
  // 标题左侧图标：图片地址字符串或任意组件/VNode（也可用 #icon 插槽自定义）
  icon: { type: [String, Object, Function], default: null },
  // 是否禁用折叠
  disabled: { type: Boolean, default: false }
})
const emit = defineEmits(['toggle'])

const ctx = inject(COLLAPSE_KEY, null)
if (!ctx) {
  throw new Error('[BaseCollapseItem] 必须配合 <BaseCollapse> 使用')
}

// 注册当前面板名称，供容器收集
ctx.register(props.name)
// 非受控 + 默认全部展开时，由子面板在 setup 阶段自行激活
ctx.activateDefault(props.name)

onBeforeUnmount(() => ctx.unregister(props.name))

const isOpen = computed(() => ctx.isActive(props.name))
const bordered = computed(() => ctx.bordered.value)
const expandIconPosition = computed(() => ctx.expandIconPosition.value)
const hideExpandIcon = computed(() => ctx.hideExpandIcon.value)

// 唯一 id，用于 aria 关联（使用组件实例 uid，保证多实例间不重复）
const instance = getCurrentInstance()
const contentId = `base-collapse-content-${instance.uid}`

const onToggle = () => {
  if (props.disabled) return
  ctx.toggle(props.name)
  emit('toggle', props.name, !isOpen.value)
}

// 展开收起动画：通过 JS 控制 height，兼容性好且支持动态高度内容
const DURATION = 300
const beforeEnter = (el) => {
  el.style.height = '0'
  el.style.overflow = 'hidden'
}
const onEnter = (el, done) => {
  el.style.height = `${el.scrollHeight}px`
  setTimeout(done, DURATION)
}
const afterEnter = (el) => {
  el.style.height = ''
  el.style.overflow = ''
}
const beforeLeave = (el) => {
  el.style.height = `${el.scrollHeight}px`
  el.style.overflow = 'hidden'
}
const onLeave = (el, done) => {
  // 强制重排，使浏览器记录起始高度后再过渡到 0
  void el.offsetHeight
  el.style.height = '0'
  setTimeout(done, DURATION)
}
const afterLeave = (el) => {
  el.style.height = ''
  el.style.overflow = ''
}

// 箭头图标（内联 SVG，避免依赖组件库）
const ChevronIcon = {
  render() {
    return h(
      'svg',
      {
        class: 'base-collapse-item__arrow-svg',
        viewBox: '0 0 24 24',
        'aria-hidden': 'true'
      },
      [
        h('path', {
          d: 'M9 6l6 6-6 6',
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': '2',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        })
      ]
    )
  }
}
</script>

<style scoped lang="scss">
.base-collapse-item {
  &.is-disabled {
    .base-collapse-item__header {
      cursor: not-allowed;
      color: #c0c4cc;
    }
  }
  &__header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px 12px 0;
    font-size: 14px;
    color: #1f1f21;
    cursor: pointer;
    user-select: none;
    transition: background-color 0.2s ease;
    &:hover {
      background-color: #f6f7fb;
    }
    &:focus-visible {
      outline: 2px solid #1a6aff;
      outline-offset: -2px;
      border-radius: 2px;
    }
  }
  &__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    color: #7d7e87;
    :deep(svg) {
      width: 16px;
      height: 16px;
      display: block;
    }
  }
  &__icon-img {
    width: 16px;
    height: 16px;
    object-fit: contain;
    display: block;
  }
  &__title {
    flex: 1;
    min-width: 0;
    font-weight: 500;
    line-height: 22px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  &__extra {
    display: inline-flex;
    align-items: center;
  }
  &__arrow {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    color: #979797;
    transition:
      transform 0.3s ease,
      color 0.2s ease;
    &.is-open {
      transform: rotate(90deg);
      color: #1a6aff;
    }
  }
  &__arrow-svg {
    width: 16px;
    height: 16px;
    display: block;
  }
  &__content {
    transition: height 0.3s ease;
  }
  &__inner {
    padding: 4px 16px 16px 0;
    color: #3e3f43;
    font-size: 14px;
    line-height: 22px;
  }
}
</style>

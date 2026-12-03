<template>
  <e-tooltip
    :content="content"
    :theme="isLight ? 'light' : 'dark'"
    :placement="isSmallScreen ? 'bottom' : 'top'"
    :transfer="!isSmallScreen"
    :disabled="!isShowTooltip || disableTooltip"
    class="hidden-tooltip"
    :max-width="maxWidth"
  >
    <div
      v-if="disabled"
      @mouseover="visibilityChange($event)"
      class="text-hidden-single-line disabled-text"
    >
      {{ content }}
    </div>
    <div
      v-else
      :class="multiLine ? `text-hidden-multi-line ${multiLine}` : 'text-hidden-single-line'"
      :style="{ color: isEnter ? '#1a6aff' : textColor, cursor: isEnter || isPointer ? 'pointer' : 'default' }"
      @mouseover="visibilityChange($event)"
      @click="onToPage"
    >
      {{ content }}
    </div>
  </e-tooltip>
</template>

<script setup>
import { ref } from 'vue'
const emit = defineEmits(['goToPage'])
const props = defineProps({
  content: String,
  disabled: {
    type: Boolean,
    default: false
  },
  isEnter: {
    type: Boolean,
    default: false
  },
  isPointer: {
    type: Boolean,
    default: false
  },
  textColor: {
    type: String,
    default: '#333'
  },
  multiLine: {
    type: [Boolean, String],
    default: false
  },
  isSmallScreen: {
    type: Boolean,
    default: false
  },
  maxWidth: {
    type: Number,
    default: 470
  },
  disableTooltip: {
    type: Boolean,
    default: false
  },
  isLight: {
    type: Boolean,
    default: false
  }
})
const isShowTooltip = ref(false)

const visibilityChange = (event) => {
  const ev = event.target
  if (props.multiLine) {
    isShowTooltip.value = ev.scrollHeight > ev.clientHeight
  } else {
    isShowTooltip.value = ev.scrollWidth > ev.clientWidth
  }
}

const onToPage = () => {
  if (props.isEnter) {
    emit('goToPage')
  }
}
</script>

<style scoped lang="scss">
.disabled-text {
  cursor: not-allowed;
  color: #666;
}

.text-hidden-single-line {
  width: 100%;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}
.text-hidden-multi-line {
  word-wrap: break-word;
  word-break: break-all;
  white-space: break-spaces;
  color: #1f1f21;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  &.two {
    -webkit-line-clamp: 2;
  }
  &.one {
    -webkit-line-clamp: 1;
  }
}
.hidden-tooltip {
  display: block;
  :deep(.haloe-tooltip-rel) {
    display: block;
  }
}
</style>

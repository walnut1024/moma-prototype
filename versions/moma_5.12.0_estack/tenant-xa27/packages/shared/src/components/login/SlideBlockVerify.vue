<!--
  【底座登录·滑块验证码组件】收敛自 admin/tenant 两包逐字节相同的 views/login/slideBlockVerify.vue：
  多云产品内登录页（DuoyunLoginPage）复用此份；estack 两包登录页仍用各自本地副本，后续收敛时再切换
-->
<template>
  <div
    ref="root"
    class="slide-verify"
    :class="{
      'is-active': dragging,
      'is-verifying': verifying,
      'is-success': status === 'success',
      'is-fail': status === 'fail'
    }"
    :style="{ maxWidth: `${w}px` }"
  >
    <div
      class="captcha-stage"
      :style="{ aspectRatio: `${w} / ${h}` }"
    >
      <div
        v-if="loading"
        class="captcha-loading"
      ></div>
      <img
        v-if="backgroundSrc"
        class="captcha-background"
        :src="backgroundSrc"
        alt=""
        @load="loading = false"
      />
      <img
        v-if="sliderSrc"
        class="captcha-block"
        :src="sliderSrc"
        alt=""
        :style="blockStyle"
      />
      <button
        v-if="show"
        type="button"
        class="refresh-button"
        :aria-label="refreshText"
        @click="refresh"
      >
        ↻
      </button>
    </div>

    <div class="slider-track">
      <div
        class="slider-mask"
        :style="{ width: `${sliderPosition}px` }"
      ></div>
      <button
        type="button"
        class="slider-handle"
        :style="{ transform: `translateX(${sliderPosition}px)` }"
        :disabled="loading || verifying || status === 'success'"
        @pointerdown="startDrag"
      >
        <span v-if="status === 'success'">✓</span>
        <span v-else-if="status === 'fail'">×</span>
        <span v-else>→</span>
      </button>
      <span class="slider-text">{{ currentText }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps({
  captcha: {
    type: Object,
    default: () => ({})
  },
  w: {
    type: Number,
    default: 380
  },
  h: {
    type: Number,
    default: 260
  },
  sliderText: {
    type: String,
    default: '向右拖动滑块完成验证'
  },
  verifyingText: {
    type: String,
    default: '验证中...'
  },
  successText: {
    type: String,
    default: '验证通过'
  },
  failedText: {
    type: String,
    default: '验证失败，请重试'
  },
  refreshText: {
    type: String,
    default: '刷新验证码'
  },
  show: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['verify', 'refresh'])
const root = ref(null)
const loading = ref(true)
const dragging = ref(false)
const verifying = ref(false)
const status = ref('idle')
const sliderPosition = ref(0)
const startX = ref(0)
const startPosition = ref(0)

const normalizeImage = (value) => {
  if (!value || value.startsWith('data:') || value.startsWith('blob:') || /^https?:\/\//.test(value)) return value || ''
  return `data:image/png;base64,${value}`
}

const backgroundSrc = computed(() => normalizeImage(props.captcha.backImage))
const sliderSrc = computed(() => normalizeImage(props.captcha.slidingImage))
const scale = computed(() => (root.value?.clientWidth || props.w) / props.w)
const blockStyle = computed(() => ({
  left: `${(sliderPosition.value * ((root.value?.clientWidth || props.w) - 60 * scale.value)) / Math.max((root.value?.clientWidth || props.w) - 40, 1)}px`,
  top: `${Number(props.captcha.yHeight || 0) * scale.value}px`,
  width: `${60 * scale.value}px`,
  height: `${60 * scale.value}px`
}))
const currentText = computed(() => {
  if (status.value === 'success') return props.successText
  if (status.value === 'fail') return props.failedText
  if (verifying.value) return props.verifyingText
  return props.sliderText
})

const maxSliderPosition = () => Math.max((root.value?.clientWidth || props.w) - 40, 0)

const moveDrag = (event) => {
  if (!dragging.value) return
  const nextPosition = startPosition.value + event.clientX - startX.value
  sliderPosition.value = Math.min(Math.max(nextPosition, 0), maxSliderPosition())
}

const stopDrag = () => {
  if (!dragging.value) return
  dragging.value = false
  window.removeEventListener('pointermove', moveDrag)
  window.removeEventListener('pointerup', stopDrag)
  const ratio = sliderPosition.value / Math.max(maxSliderPosition(), 1)
  verifying.value = true
  emit('verify', {
    capcode: props.captcha.capcode,
    xpos: Math.round(ratio * (props.w - 60))
  })
}

const startDrag = (event) => {
  if (loading.value || verifying.value || status.value === 'success') return
  event.preventDefault()
  dragging.value = true
  status.value = 'idle'
  startX.value = event.clientX
  startPosition.value = sliderPosition.value
  window.addEventListener('pointermove', moveDrag)
  window.addEventListener('pointerup', stopDrag)
}

const reset = () => {
  dragging.value = false
  verifying.value = false
  status.value = 'idle'
  sliderPosition.value = 0
}

const markSuccess = () => {
  verifying.value = false
  status.value = 'success'
}

const markFail = () => {
  verifying.value = false
  status.value = 'fail'
}

const refresh = () => {
  reset()
  loading.value = true
  emit('refresh')
}

watch(
  () => props.captcha.capcode,
  async () => {
    reset()
    loading.value = true
    await nextTick()
  }
)

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', moveDrag)
  window.removeEventListener('pointerup', stopDrag)
})

defineExpose({ markSuccess, markFail, reset })
</script>

<style scoped>
.slide-verify {
  width: 100%;
  user-select: none;
  touch-action: none;
}

.captcha-stage {
  position: relative;
  width: 100%;
  overflow: hidden;
  border-radius: 8px;
  background: #f4f8fd;
  border: 1px solid #dbe6f2;
}

.captcha-background {
  display: block;
  width: 100%;
  height: 100%;
}

.captcha-block {
  position: absolute;
  z-index: 2;
  object-fit: contain;
}

.captcha-loading {
  position: absolute;
  inset: 0;
  z-index: 4;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.55));
  background-size: 200% 100%;
  animation: captcha-loading 1.2s linear infinite;
}

.refresh-button {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 5;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.92);
  border-radius: 50%;
  color: #fff;
  background: rgba(16, 32, 53, 0.5);
  font-size: 22px;
  cursor: pointer;
}

.slider-track {
  position: relative;
  height: 42px;
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid #dbe6f2;
  border-radius: 8px;
  background: #f8fbff;
}

.slider-mask {
  position: absolute;
  inset: 0 auto 0 0;
  background: rgba(20, 119, 255, 0.14);
}

.slider-handle {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 2;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 7px;
  color: #1477ff;
  background: #fff;
  box-shadow: 0 4px 12px rgba(30, 69, 110, 0.18);
  font-size: 20px;
  cursor: grab;
}

.slider-handle:disabled {
  cursor: default;
}

.slider-text {
  position: relative;
  z-index: 1;
  display: block;
  padding: 0 44px;
  color: #718197;
  font-size: 14px;
  line-height: 40px;
  text-align: center;
  pointer-events: none;
}

.is-success .slider-mask {
  background: rgba(82, 204, 186, 0.35);
}

.is-success .slider-handle {
  color: #fff;
  background: #52ccba;
}

.is-fail .slider-mask {
  background: rgba(245, 122, 122, 0.3);
}

.is-fail .slider-handle {
  color: #fff;
  background: #f57a7a;
}

@keyframes captcha-loading {
  from {
    background-position: 100% 0;
  }
  to {
    background-position: -100% 0;
  }
}
</style>

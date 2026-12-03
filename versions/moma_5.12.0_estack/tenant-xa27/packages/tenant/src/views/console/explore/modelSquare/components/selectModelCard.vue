<template>
  <div class="select-model-wrapper">
    <div class="carousel-controls">
      <button
        class="ctrl-btn"
        :disabled="!canPrev"
        @click="onPrev"
      >
        <e-icon
          class="icon-chevron"
          type="chevron-left"
          size="16"
        ></e-icon>
      </button>
      <button
        class="ctrl-btn"
        :disabled="!canNext"
        @click="onNext"
      >
        <e-icon
          class="icon-chevron"
          type="chevron-right"
          size="16"
        ></e-icon>
      </button>
    </div>
    <div
      class="cards-scroll-container"
      ref="scrollContainerRef"
      @mousedown="onMouseDown"
      @mousemove="onMouseMove"
      @mouseup="onMouseUp"
      @mouseleave="onMouseUp"
    >
      <div
        class="cards-track"
        ref="trackRef"
        :class="{ 'is-animating': isAnimating }"
        :style="{ transform: `translateX(${translateX}px)` }"
      >
        <div
          v-for="item in cardList"
          :key="item.name"
          class="compare-card"
          @click.prevent="onClickCard(item)"
        >
          <div
            class="card-cover"
            :style="{ backgroundImage: `url(${item.imgIcon})` }"
          >
            <div class="cover-content">
              <div class="cover-name">{{ item.name }}</div>
              <div class="cover-tag">
                <span>{{ modelTypeGenerateMap[item.type] || item.type }}</span>
              </div>
              <div
                class="cover-api"
                @click.stop="onApiCall(item)"
              >
                API 调用
                <img
                  style="vertical-align: middle"
                  src="@/assets/img/modelSquare/leftArrow.svg"
                />
              </div>
            </div>
          </div>
          <div class="card-info">
            <CheckEllipsis
              :content="item.name"
              text-color="#1f1f21"
            />
            <CheckEllipsis
              class="card-desc"
              :content="item.desc"
              text-color="#3E3F43"
              multi-line="two"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'

const props = defineProps({
  modelList: {
    type: Array,
    default: () => []
  }
})

const modelTypeGenerateMap = {
  TEXT: '文本生成',
  IMAGE: '图片生成',
  AUDIO: '音频生成',
  VIDEO: '视频生成',
  MULTIMODEL: '多模态生成'
}

const cardList = computed(() => props.modelList)

// ===== 拖拽 / 步进滚动 =====
const scrollContainerRef = ref(null)
const trackRef = ref(null)
const translateX = ref(0)
const isAnimating = ref(false)
let animationTimeout = null

const isDragging = ref(false)
const dragStartX = ref(0)
const dragStartTranslateX = ref(0)
const hasDragged = ref(false)

const clampTranslateX = () => {
  if (!scrollContainerRef.value || !trackRef.value) return
  const containerWidth = scrollContainerRef.value.clientWidth
  const trackWidth = trackRef.value.scrollWidth
  const maxTranslate = 0
  const minTranslate = Math.min(0, containerWidth - trackWidth)
  if (translateX.value > maxTranslate) {
    translateX.value = maxTranslate
  } else if (translateX.value < minTranslate) {
    translateX.value = minTranslate
  }
}

const canPrev = computed(() => translateX.value < 0)
// 轨道是否超出容器（超出才可右翻）；挂载后测量一次
const canScroll = ref(false)
const measure = () => {
  if (!scrollContainerRef.value || !trackRef.value) return
  canScroll.value = trackRef.value.scrollWidth > scrollContainerRef.value.clientWidth + 1
}
const canNext = computed(() => {
  if (!canScroll.value) return false
  const containerWidth = scrollContainerRef.value?.clientWidth || 0
  const trackWidth = trackRef.value?.scrollWidth || 0
  const minTranslate = Math.min(0, containerWidth - trackWidth)
  return translateX.value > minTranslate + 1
})

const onMouseDown = (e) => {
  isDragging.value = true
  hasDragged.value = false
  dragStartX.value = e.clientX
  dragStartTranslateX.value = translateX.value
  e.preventDefault()
}
const onMouseMove = (e) => {
  if (!isDragging.value) return
  const deltaX = e.clientX - dragStartX.value
  if (Math.abs(deltaX) > 3) hasDragged.value = true
  translateX.value = dragStartTranslateX.value + deltaX
  clampTranslateX()
}
const onMouseUp = () => {
  if (!isDragging.value) return
  isDragging.value = false
  clampTranslateX()
}

// 一屏 3 张，步进 = (容器宽 + gap) / 3
const step = () => (scrollContainerRef.value ? (scrollContainerRef.value.clientWidth + 16) / 3 : 0)
const animate = () => {
  isAnimating.value = true
  clearTimeout(animationTimeout)
  animationTimeout = setTimeout(() => {
    isAnimating.value = false
  }, 300)
}
const onPrev = () => {
  if (!canPrev.value || isAnimating.value) return
  translateX.value += step()
  clampTranslateX()
  animate()
}
const onNext = () => {
  if (!canNext.value || isAnimating.value) return
  translateX.value -= step()
  clampTranslateX()
  animate()
}

// 数据变化时复位，并在下一帧重测可滚动状态
watch(cardList, () => {
  translateX.value = 0
  nextTick(measure)
})

let ro = null
onMounted(() => {
  measure()
  // 图片/字体加载会改变轨道宽度，监听容器与轨道尺寸变化
  if (window.ResizeObserver) {
    ro = new ResizeObserver(measure)
    if (scrollContainerRef.value) ro.observe(scrollContainerRef.value)
    if (trackRef.value) ro.observe(trackRef.value)
  }
})

onUnmounted(() => {
  clearTimeout(animationTimeout)
  if (ro) ro.disconnect()
})

const emit = defineEmits(['select', 'apiCall'])
const onClickCard = (item) => {
  if (hasDragged.value) return
  emit('select', item)
}
const onApiCall = (item) => {
  if (hasDragged.value) return
  emit('apiCall', item)
}
</script>

<style scoped lang="scss">
.select-model-wrapper {
  position: relative;
  max-width: 1440px;
  margin: 0 auto;
  margin-top: 12px;

  .carousel-controls {
    position: absolute;
    top: -40px;
    right: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    z-index: 10;

    .ctrl-btn {
      width: 41px;
      height: 41px;
      padding: 0;
      border-radius: 50%;
      border: 1.5px solid #cdd3e3;
      background: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: opacity 0.2s ease;
      i {
        color: #1f1f21;
      }
      &:hover:not(:disabled) {
        border-color: #d0d0d0;
      }
      &:disabled {
        border: 1.5px solid #d7d8dc;
        background: #f5f5f6;
        cursor: not-allowed;
        i {
          color: #9d9ea9;
        }
      }
    }
  }

  // 卡片 hover 整卡 scale(1.03) 会向四周溢出（约 12px），
  // 用 padding 容纳放大、负 margin 抵消布局位移，避免放大后贴边/露出背景边
  .cards-scroll-container {
    overflow: hidden;
    cursor: grab;
    user-select: none;
    padding: 12px;
    margin: -12px;
    &:active {
      cursor: grabbing;
    }
  }

  .cards-track {
    display: flex;
    gap: 16px;
    transition: transform 0.05s ease-out;
    will-change: transform;
    &.is-animating {
      transition: transform 0.3s ease;
    }
  }

  .compare-card {
    flex-shrink: 0;
    width: calc((100% - 32px) / 3);
    border-radius: 12px;
    overflow: hidden;
    cursor: pointer;
    transition: transform 0.25s ease;

    &:hover {
      transform: scale(1.03);
      .cover-api {
        opacity: 1;
      }
    }

    .card-cover {
      position: relative;
      width: 100%;
      height: 160px;
      border-radius: 12px;
      overflow: hidden;
      background-size: cover;
      background-position: center;

      &::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(to top, rgba(0, 0, 0, 0.45), transparent 60%);
        pointer-events: none;
      }

      .cover-content {
        position: absolute;
        top: 24px;
        left: 20px;
        z-index: 1;
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-width: calc(100% - 32px);
      }

      .cover-name {
        font-size: 22px;
        font-weight: 500;
        color: #fff;
        line-height: 1.2;
        text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .cover-tag {
        min-width: 80px;
        height: 24px;
        align-self: flex-start;
        padding: 4px 10px;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.2);
        color: #fff;
        font-size: 12px;
        line-height: 16px;
        backdrop-filter: blur(4px);
        text-align: center;
      }

      .cover-api {
        color: #fff;
        font-size: 14px;
        line-height: 23px;
        font-weight: 500;
        margin-top: 20px;
        opacity: 0;
        transition: opacity 0.25s ease;
        cursor: pointer;
        align-self: flex-start;
      }
    }

    .card-info {
      padding: 12px 0 0;
      font-weight: 600;
      font-size: 16px;
      color: #1f1f21;
      text-align: left;

      .card-desc {
        margin-top: 6px;
        font-weight: 400;
        font-size: 12px;
        color: #3e3f43;
        line-height: 20px;
      }
    }
  }
}
</style>

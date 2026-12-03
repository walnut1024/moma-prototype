<template>
  <div class="welcome">
    <div class="welcome-content">
      <div style="display: flex; align-items: center">
        <h1>
          {{ $t('explore.newExperienceCenter.routerWelcomeTitle') }}
          <span class="highlight">{{ $t('explore.newExperienceCenter.routerWelcomeSmartRoute') }}</span>
        </h1>
      </div>
      <div class="welcome-text">
        <div class="desc">{{ $t('explore.newExperienceCenter.routerWelcomeDesc') }}</div>
      </div>
    </div>
    <div class="bottom-content">
      <div
        @click="scrollLeft"
        class="scroll-btn left-btn"
      >
        <span v-show="canScrollLeft">&lt;</span>
      </div>
      <div
        class="scroll-container"
        ref="containerEl"
      >
        <div
          :class="['card-wrapper', { 'no-scroll': cardList.length <= 3 }]"
          ref="wrapperEl"
          :style="{ transform: `translateX(${offset}px)` }"
        >
          <div
            class="card"
            ref="cardEl"
            v-for="item in cardList"
            :key="item.modelName"
          >
            <div class="card-header">
              <img
                :src="item.img"
                @error="item.img = defaultModelIcon"
              />
              <div class="card-content">
                <div class="title">
                  <CheckEllipsis
                    :content="item.modelName"
                    text-color="#1F1F21"
                  />
                </div>
                <div class="desc">
                  <CheckEllipsis
                    :content="item.modelDesc"
                    text-color="#3E3F43"
                  />
                </div>
              </div>
            </div>
            <!-- <div class="card-price">
              <div>
                输入
                <span class="num">{{ item.inputPrice }}</span>
                {{ priceUnitMap[item.priceUnit] }}
              </div>
              <e-divider
                type="vertical"
                style="height: 20px"
              />
              <div>
                输出
                <span class="num">{{ item.outputPrice }}</span>
                {{ priceUnitMap[item.priceUnit] }}
              </div>
            </div> -->
          </div>
        </div>
      </div>
      <div
        @click="scrollRight"
        class="scroll-btn right-btn"
      >
        <span v-show="canScrollRight">&gt;</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { getSmartRouteModelList } from '@/api/smartRoute'
import { queryIcon } from '@/api/modelSquare'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import defaultModelIcon from '@/assets/img/order/base-model-icon-default.svg'

const props = defineProps({
  alternativeModels: {
    type: Array,
    default: () => []
  },
  routeType: {
    type: String,
    default: 'smartRoute'
  }
})

const config = useAppConfig()
const cardList = ref([])
const cardEl = ref(null)
const containerEl = ref(null)
const wrapperEl = ref(null)

/**
 * 异步获取模型图标 blobUrl
 * @param {string} modelName - 模型名称
 * @returns {Promise<string>} blobUrl
 */
const fetchIcon = async (modelName) => {
  try {
    const res = await queryIcon(modelName)
    return URL.createObjectURL(res)
  } catch {
    return defaultModelIcon
  }
}

/**
 * 将 alternativeModels 归一化为模型名称字符串数组
 * 兼容字符串数组 ['DeepSeek-R1'] 和对象数组 [{modelName: 'DeepSeek-R1', ...}]
 */
const alternativeModelNames = computed(() =>
  (props.alternativeModels || []).map((m) => (typeof m === 'string' ? m : m?.modelName || '')).filter(Boolean)
)

/**
 * 获取模型列表数据
 */
const getModelList = async () => {
  try {
    const fetchFn = getSmartRouteModelList
    const res = await fetchFn()
    const result = res?.result || res?.data || res || []
    // 规则路由返回 { providers, models } 对象，智能路由返回数组
    let modelList = []
    if (Array.isArray(result)) {
      modelList = result
    } else if (Array.isArray(result?.models)) {
      modelList = result.models
    }
    if (!modelList.length) {
      cardList.value = []
      return
    }
    // 按模型名称去重
    const modelMap = new Map()
    modelList.forEach((item) => {
      if (!modelMap.has(item.modelName)) {
        modelMap.set(item.modelName, item)
      }
    })
    const uniqueModels = Array.from(modelMap.values())
    const newList = uniqueModels.map((item) => {
      const providers = item.providers || item.modelProviders || []
      return {
        modelName: item.modelName,
        img: defaultModelIcon,
        modelDesc: item.modelIntro || item.modelDesc,
        providers
      }
    })
    cardList.value = newList.filter((item) => alternativeModelNames.value.includes(item.modelName))
    cardList.value.forEach((item) => {
      fetchIcon(item.modelName).then((url) => {
        item.img = url
      })
    })
    // 数据获取后立即计算滚动参数
    nextTick(() => {
      resetScrollCards()
    })
  } catch (error) {
    console.error('获取模型列表失败:', error)
    cardList.value = []
  }
}

/**
 * 跳转到帮助中心
 */
const onGoHelpCenter = () => {
  window.parent.postMessage({ helpCenterUrl: `${opLink('expUrl')}?accessType=helpWindow` })
  // window.open(`${opLink('expUrl')}`, '_blank')
}

// 卡片容器偏移量
const offset = ref(0)
// 是否可以向左滚动
const canScrollLeft = ref(false)
// 是否可以向右滚动
const canScrollRight = ref(true)
// 卡片宽度
let cardWidth = 0
// 最大滚动距离
let maxScrollDistance = 0

onMounted(async () => {
  window.parent.postMessage({ helpCenterUrl: `${opLink('expUrl')}?accessType=helpWindow`, showDialog: false })
  await getModelList()
  // resetScrollCards()
  // 监听窗口大小变化
  window.addEventListener('resize', resetScrollCards)
})

/**
 * 组件卸载时清理事件监听
 */
onUnmounted(() => {
  window.removeEventListener('resize', resetScrollCards)
  cardList.value.forEach((item) => {
    if (item.img && item.img !== defaultModelIcon) URL.revokeObjectURL(item.img)
  })
})

/**
 * 重置滚动卡片参数
 */
const resetScrollCards = () => {
  offset.value = 0
  // 使用 ref 获取元素，确保元素存在
  if (cardEl.value && containerEl.value && wrapperEl.value) {
    // 区分一下多个card和单个card
    const cards = Array.isArray(cardEl.value) ? cardEl.value : [cardEl.value]
    if (cards.length > 0) {
      cardWidth = cards[0].offsetWidth + 12 // 卡片宽度+间距
      maxScrollDistance = wrapperEl.value.scrollWidth - (containerEl.value.offsetWidth - 12)
      updateScrollButtons() // 初始化按钮状态
    }
  }
}

/**
 * 更新滚动按钮状态
 */
const updateScrollButtons = () => {
  canScrollLeft.value = offset.value < 0
  canScrollRight.value = offset.value > -maxScrollDistance
}

/**
 * 向左滚动（显示更左侧的卡片）
 */
const scrollLeft = () => {
  offset.value = Math.min(offset.value + cardWidth * 3, 0)
  updateScrollButtons()
}

/**
 * 向右滚动（显示更右侧的卡片）
 */
const scrollRight = () => {
  offset.value = Math.max(offset.value - cardWidth * 3, -maxScrollDistance)
  updateScrollButtons()
}
</script>

<style scoped lang="scss">
.welcome {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;

  .welcome-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    max-width: 800px;
    margin: 40px auto 0;

    .robot-icon {
      display: inline;
      flex-shrink: 0;
      margin-right: 30px;
      img {
        width: 100px;
        height: 100px;
        object-fit: contain;
      }
    }
    h1 {
      font-size: 32px;
      color: #333;
      font-weight: 500;
      white-space: nowrap;
      margin-bottom: 16px;

      .highlight {
        background: linear-gradient(to right, rgb(26, 106, 255), rgb(152, 28, 248));
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        font-weight: bold;
        padding: 0 2px;
      }
    }

    .welcome-text {
      display: flex;
      flex-direction: column;

      .desc {
        font-weight: 400;
        font-size: 14px;
        color: #333;
        line-height: 22px;
        text-align: center;
      }

      .click-item {
        color: #337dff;
        cursor: pointer;
        transition: opacity 0.2s;
        font-weight: 500;
        &:hover {
          opacity: 0.8;
        }
      }

      .help-center {
        color: #7468f2;
        margin-left: 8px;
        font-size: 14px;
      }
    }
  }
  .bottom-content {
    width: 100%;
    margin-top: auto;
    display: flex;
    align-items: center;
    padding: 0 20px;
  }
}
.scroll-container {
  width: calc(100% - 40px);
  position: relative;
  overflow: hidden;
  padding: 6px;
}
.card-wrapper {
  display: flex;
  gap: 12px;
  transition: transform 1s ease;
}
.no-scroll {
  justify-content: center;
}
.card {
  width: calc((100% - 24px) / 3);
  height: 66px;
  flex-shrink: 0;
  border-radius: 12px;
  box-shadow: 0px 1px 6px 0px rgba(155, 168, 200, 0.4);
  padding: 12px 16px 12px 16px;
  display: flex;
  flex-direction: column;
  .card-header {
    width: 100%;
    display: flex;
    gap: 12px;
    img {
      height: 40px;
      width: 40px;
    }
    .card-content {
      width: calc(100% - 52px);
      display: flex;
      flex-direction: column;
      .title {
        font-size: 16px;
        font-weight: 700;
      }
    }
  }
  .card-price {
    margin-top: 16px;
    display: flex;
    justify-content: space-around;
    font-size: 12px;
    color: #7d7e87;
    .num {
      font-size: 14px;
      color: #1f1f21;
    }
  }
}
.scroll-btn {
  width: 20px;
  height: 20px;
  cursor: pointer;
  font-size: 18px;
  text-align: center;
}
</style>

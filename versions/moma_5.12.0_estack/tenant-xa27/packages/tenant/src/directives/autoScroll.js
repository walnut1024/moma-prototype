import { nextTick } from 'vue'

// _forceScrollToBottom方法，增加 scrollBehavior参数，允许动态指定滚动行为。
// 当传入 'smooth'时使用平滑滚动;
// 当传入 'auto'或其他值时使用瞬间滚动
// 当不传参数时使用指令初始化时的默认配置
export const autoScroll = {
  async mounted(el, binding) {
    const {
      threshold = 50,
      behavior = 'auto',
      autoScrollOnMount = true // 控制是否在挂载时自动滚动到底部，默认为true保持原有行为
    } = binding.value || {}

    el._autoScroll = {
      isLocked: false,
      isScrolling: false,
      thresholdValue: threshold,
      behaviorValue: behavior === 'smooth' ? 'smooth' : 'auto',
      isInitialMount: true, // 新增：标记是否为初始挂载

      checkIsAtBottom: function () {
        const { scrollTop, scrollHeight, clientHeight } = el
        return scrollHeight - (scrollTop + clientHeight) <= this.thresholdValue
      },

      // 修改scrollToBottom方法，接受behavior参数
      scrollToBottom: async function (force = false, scrollBehavior = null) {
        if (this.isLocked && !force) return
        this.isLocked = false
        const targetScrollTop = el.scrollHeight
        // 决定使用哪种滚动行为：优先使用传入的参数，其次使用默认配置
        const actualBehavior = scrollBehavior ? (scrollBehavior === 'smooth' ? 'smooth' : 'auto') : this.behaviorValue
        setTimeout(() => {
          el.scrollTo({
            top: targetScrollTop,
            behavior: actualBehavior
          })
        })
      }
    }

    const context = el._autoScroll

    // MutationObserver 监听内容变化（使用默认行为）
    context.observer = new MutationObserver(async (mutations) => {
      const hasValidMutation = mutations.some((mutation) => mutation.type === 'childList' || mutation.type === 'characterData')

      // 如果是初始挂载阶段且不自动滚动，则跳过
      if (context.isInitialMount && !autoScrollOnMount) {
        // 跳过初始挂载的滚动，但后续变化需要响应
        context.isInitialMount = false
        return
      }

      if (hasValidMutation) {
        await context.scrollToBottom(false) // 使用默认的滚动行为
      }

      // 标记初始挂载阶段结束
      if (context.isInitialMount) {
        context.isInitialMount = false
      }
    })

    context.observer.observe(el, {
      childList: true,
      subtree: true,
      characterData: true
    })

    el.addEventListener('scroll', () => {
      if (!context.checkIsAtBottom()) {
        context.isLocked = true
      } else {
        context.isLocked = false
      }
    })

    // 修改强制滚动方法，支持传入behavior参数
    el._forceScrollToBottom = async (scrollBehavior = null) => {
      await nextTick()
      context.scrollToBottom(true, scrollBehavior)
    }

    // 锁定滚动的方法
    el._lockScroll = () => {
      if (el._autoScroll) {
        el._autoScroll.isLocked = true
      }
    }

    // 解除锁定滚动的方法
    el._unlockScroll = () => {
      if (el._autoScroll) {
        el._autoScroll.isLocked = false
      }
    }
  },

  updated(el, binding) {
    if (el._autoScroll && binding.value) {
      const { threshold = 50, behavior = 'smooth' } = binding.value
      el._autoScroll.thresholdValue = threshold
      el._autoScroll.behaviorValue = behavior === 'smooth' ? 'smooth' : 'auto'
    }
  },

  unmounted(el) {
    if (el._autoScroll?.observer) {
      el._autoScroll.observer.disconnect()
    }
    delete el._autoScroll
    delete el._forceScrollToBottom
    delete el._lockScroll
    delete el._unlockScroll
  }
}

import { ref, nextTick, onBeforeUnmount } from 'vue'

function debounce(fn, delay = 300) {
  let timer = null
  return function (...args) {
    clearTimeout(timer)
    timer = setTimeout(() => fn.apply(this, args), delay)
  }
}

/**
 * 下拉框滚动加载（分页）公共 composable
 *
 * @param {Object} options
 * @param {Function} options.fetchFn - 分页请求函数，接收 { pageNum, pageSize }，返回 { list, total } 或 { list }
 * @param {number} [options.pageSize=20] - 每页条数
 * @param {import('vue').Ref} [options.selectRef] - e-select 组件的 ref，用于获取下拉面板 DOM 绑定滚动事件
 *
 * @returns {Object}
 *   - list: 已加载的数据列表（ref）
 *   - loading: 是否正在加载（ref）
 *   - noMore: 是否已加载全部数据（ref）
 *   - onOpenChange: 下拉面板展开/收起回调，绑定到 @on-open-change
 *   - reset: 重置列表并重新加载第一页
 *   - loadFirstPage: 仅加载第一页（不重置列表，适用于初始化）
 */
export default function useSelectScrollLoad({ fetchFn, pageSize = 20, selectRef, filterFn }) {
  const list = ref([])
  const loading = ref(false)
  const noMore = ref(false)
  const pageNum = ref(1)
  const total = ref(0)

  let scrollTarget = null
  // 拿不到滚动目标时的重试定时器（teleport/transition 异步渲染未完成时延迟重绑）
  let retryTimer = null
  let retryCount = 0
  // rAF 重试上限，约覆盖一次 transition 动画时长
  const MAX_RETRY = 10

  // 记录当前搜索关键词，供滚动加载时携带
  let currentQuery = ''
  // 等待执行的搜索词（当前请求完成后自动触发，避免并发请求）
  let pendingQuery = null

  const getScrollTarget = () => {
    if (!selectRef?.value) return null
    // transfer 模式下 dropdown 被 teleport 到 body，通过 select 内部 refs 获取
    const dropdown = selectRef.value.$refs?.dropdown
    const dropFromRef = dropdown?.$refs?.drop
    if (dropFromRef) return dropFromRef
    // fallback：transfer=false 时面板留在 select 子树内，直接按类名查找更稳定
    // （抽屉/transition 场景下 $refs 链路可能尚未就绪，querySelector 不受时机影响）
    const el = selectRef.value.$el
    if (el && el.querySelector) {
      return el.querySelector('.haloe-select-dropdown')
    }
    return null
  }

  const handleScroll = (e) => {
    const target = e.target
    if (!target) return
    // 距离底部阈值 50px 时触发加载
    const isNearBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 50
    if (isNearBottom && !loading.value && !noMore.value) {
      loadNextPage()
    }
  }

  const bindScrollEvent = () => {
    unbindScrollEvent()
    scrollTarget = getScrollTarget()
    if (scrollTarget) {
      scrollTarget.addEventListener('scroll', handleScroll)
      return
    }
    // 首次拿不到目标（teleport/transition 异步渲染未完成），用 rAF 有限次重试
    if (retryTimer !== null) return
    retryCount = 0
    scheduleRetry()
  }

  const scheduleRetry = () => {
    if (retryCount >= MAX_RETRY) {
      retryCount = 0
      return
    }
    retryCount++
    retryTimer = requestAnimationFrame(() => {
      retryTimer = null
      scrollTarget = getScrollTarget()
      if (scrollTarget) {
        retryCount = 0
        scrollTarget.addEventListener('scroll', handleScroll)
      } else {
        scheduleRetry()
      }
    })
  }

  const unbindScrollEvent = () => {
    if (retryTimer !== null) {
      cancelAnimationFrame(retryTimer)
      retryTimer = null
    }
    if (scrollTarget) {
      scrollTarget.removeEventListener('scroll', handleScroll)
      scrollTarget = null
    }
  }

  const loadNextPage = async () => {
    if (loading.value || noMore.value) return
    loading.value = true
    try {
      const params = { pageNum: pageNum.value, pageSize }
      if (currentQuery) {
        params.name = currentQuery
      }
      const res = await fetchFn(params)
      let newList = res?.list || []
      // 过滤空数据
      if (filterFn) {
        newList = newList.filter(filterFn)
      }
      list.value = [...list.value, ...newList]

      if (res?.total !== undefined) {
        total.value = res.total
        if (list.value.length >= res.total || newList.length < pageSize) {
          noMore.value = true
        }
      } else {
        // 没有 total 字段时，通过返回数量判断
        if (newList.length < pageSize) {
          noMore.value = true
        }
      }
      pageNum.value++
    } catch {
      // 加载失败不翻页，允许重试
    } finally {
      loading.value = false
    }
  }

  /**
   * 下拉面板展开/收起时调用
   * @param {boolean} visible - 面板是否展开
   */
  const onOpenChange = (visible) => {
    if (visible) {
      nextTick(() => {
        bindScrollEvent()
      })
    } else {
      unbindScrollEvent()
      // 面板收起时清除搜索词，下次打开为全量加载
      currentQuery = ''
      pendingQuery = null
    }
  }

  /**
   * 重置：清空列表，从第一页重新加载
   */
  const reset = async () => {
    pageNum.value = 1
    list.value = []
    noMore.value = false
    loading.value = false
    currentQuery = ''
    pendingQuery = null
    await loadNextPage()
  }

  /**
   * 仅加载第一页（不重置已有列表，适用于组件初始化）
   */
  const loadFirstPage = () => {
    pageNum.value = 1
    list.value = []
    noMore.value = false
    currentQuery = ''
    pendingQuery = null
    return loadNextPage()
  }

  onBeforeUnmount(() => {
    unbindScrollEvent()
  })

  /**
   * 远程搜索方法
   * @param {string} query - 搜索关键词
   */
  const remoteMethod = async (query) => {
    if (loading.value) {
      // 当前有请求进行中，记录最新搜索词，等当前请求完成后执行
      pendingQuery = query
      return
    }
    currentQuery = query
    loading.value = true
    try {
      const res = await fetchFn({ pageNum: 1, pageSize, name: query })
      let newList = res?.list || []
      if (filterFn) {
        newList = newList.filter(filterFn)
      }
      list.value = newList
      // 重置分页状态
      pageNum.value = 2 // 下次滚动加载从第 2 页开始
      noMore.value = newList.length < pageSize
    } catch {
      list.value = []
    } finally {
      loading.value = false
      // 请求完成后，如果有等待中的搜索词，立即执行
      if (pendingQuery !== null) {
        const next = pendingQuery
        pendingQuery = null
        remoteMethod(next)
      }
    }
  }

  return {
    list,
    loading,
    noMore,
    onOpenChange,
    reset,
    loadFirstPage,
    remoteMethod: debounce(remoteMethod, 300)
  }
}

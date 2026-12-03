import dayjs from 'dayjs'
import { EMessage } from '@cmss-bfs/haloe-design'
import { t } from '@/i18n/translate'

// 各精度时间范围上限：按日 31 天、按时 7 天、按分钟 24 小时
export const granularityLimitMap = { DAY: 31, HOUR: 7, MINUTE: 24 }
// diff 单位：MINUTE 按小时校验（精确到 24 小时），HOUR/DAY 按天校验
const granularityDiffUnit = { DAY: 'day', HOUR: 'day', MINUTE: 'hour' }

// 各精度默认时间范围与上限，供"时间精度"旁的悬浮提示展示
export const getGranularityHintList = () => [
  {
    label: t('explore.statisticsCenter.byDayLabel'),
    range: t('explore.statisticsCenter.byDayDefaultRange'),
    limit: t('explore.statisticsCenter.byDayMaxLimit')
  },
  {
    label: t('explore.statisticsCenter.byHourLabel'),
    range: t('explore.statisticsCenter.byHourDefaultRange'),
    limit: t('explore.statisticsCenter.byHourMaxLimit')
  }
]

// "资源池"旁的悬浮提示内容（暂为占位文案，集中维护便于后续修改）
export const getPoolHintList = () => [{ text: t('explore.statisticsCenter.defaultPoolHint') }]

// 时间范围快捷选项（取值 today/yesterday/7d/30d/custom）：非自定义按跨度换算起止日期，custom 展开日期选择
export const timePresetList = [
  { value: 'today', label: t('explore.statisticsCenter.presetToday') },
  { value: 'yesterday', label: t('explore.statisticsCenter.presetYesterday') },
  { value: '7d', label: t('explore.statisticsCenter.presetLast7Days') },
  { value: '30d', label: t('explore.statisticsCenter.presetLast30Days') },
  { value: 'custom', label: t('explore.statisticsCenter.presetCustom') }
]

const granularityFormat = {
  DAY: 'yyyy-MM-dd',
  HOUR: 'yyyy-MM-dd HH',
  MINUTE: 'yyyy-MM-dd HH:mm'
}

// 各精度下时间选择器时分列步长（秒列已由 format 去掉 ss 移除，第三项不再生效，保留占位）：步长≥60 即该列只能取 0
// DAY 时分全锁 0（只到日）；HOUR 锁分（可选小时）；MINUTE 时分均可选
const granularitySteps = {
  DAY: [23, 59, 59],
  HOUR: [1, 59, 59],
  MINUTE: [1, 1, 59]
}

// 供 <e-date-picker :time-picker-options> 绑定：
// format 按精度控制显示精度（不含 ss → 秒列不渲染）；steps 按精度锁定时分可选范围
export const getTimePickerOptions = (granularity) => ({
  format: granularityFormat[granularity] || granularityFormat.MINUTE,
  steps: granularitySteps[granularity] || granularitySteps.MINUTE
})

// 按精度套默认时间范围并归零时分秒（保持窗口跨度不变，只做对齐，不触发上限校验误报）
// DAY：今天 00:00:00 ~ 23:59:59；HOUR：上一个完整小时（如 10:52 → 9:00:00 ~ 9:59:59）；MINUTE：近10分钟，begin/end 秒清0
export const applyDefaultRange = (searchForm, granularity) => {
  const now = new Date()
  if (granularity === 'MINUTE') {
    searchForm.beginDate = dayjs(now).subtract(10, 'minute').startOf('minute').format('YYYY-MM-DD HH:mm')
    searchForm.endDate = dayjs(now).startOf('minute').format('YYYY-MM-DD HH:mm')
  } else if (granularity === 'HOUR') {
    // 近1小时 = 上一个完整小时：如 now=10:52 → 9:00:00 ~ 9:59:59
    const prevHour = dayjs(now).subtract(1, 'hour')
    searchForm.beginDate = prevHour.startOf('hour').format('YYYY-MM-DD HH:mm')
    searchForm.endDate = prevHour.endOf('hour').format('YYYY-MM-DD HH:mm')
  } else {
    searchForm.beginDate = dayjs(now).startOf('day').format('YYYY-MM-DD HH:mm')
    searchForm.endDate = dayjs(now).endOf('day').format('YYYY-MM-DD HH:mm')
  }
}

// 快捷项名义跨度（天）：非自定义由后端按 timePreset 计算范围，前端按此换算校验精度上限
// 如 30d 跨度 30 天 > HOUR 上限 7 天 → 30d 只能选 DAY；today/yesterday/7d 选 DAY/HOUR 均在限内
const presetSpanDays = { today: 1, yesterday: 1, '7d': 7, '30d': 30 }

// warning 去重：EMessage 展示时长约 3s，窗口期内的重复校验失败只弹一次，避免连续操作刷屏
let lastWarningAt = 0

// 校验时间范围与精度上限的匹配：custom 按本地起止日期算实际跨度；快捷项按名义跨度换算到校验单位
// 超限弹 warning 并返回 false，否则返回 true
export const validateGranularityRange = (searchForm) => {
  const { timePreset, granularity, beginDate, endDate } = searchForm
  const limit = granularityLimitMap[granularity]
  const unit = granularityDiffUnit[granularity]
  if (!limit) {
    return true
  }
  const diff =
    timePreset === 'custom' ? dayjs(endDate).diff(dayjs(beginDate), unit, true) : (presetSpanDays[timePreset] || 0) * (unit === 'hour' ? 24 : 1)
  if (diff > limit) {
    const now = Date.now()
    if (now - lastWarningAt > 3000) {
      lastWarningAt = now
      const limitText =
        granularity === 'MINUTE'
          ? t('explore.statisticsCenter.limitHoursUnit', { hours: 24 })
          : t('explore.statisticsCenter.limitDaysUnit', { days: limit })
      EMessage.warning(t('explore.statisticsCenter.granularityMaxRangeWarning', { limitText }))
    }
    return false
  }
  return true
}

// 确认时间范围时按精度归一化时分秒（picker 已锁可选范围，此处把提交后端的区间补到精度末尾）
// DAY：开始→当天 00:00:00，结束→当天 23:59:59；HOUR：开始→整点 00:00，结束→该小时 59:59
export const normalizeRangeOnConfirm = (searchForm) => {
  if (searchForm.granularity === 'DAY') {
    if (searchForm.beginDate) {
      searchForm.beginDate = dayjs(searchForm.beginDate).startOf('day').format('YYYY-MM-DD HH:mm')
    }
    if (searchForm.endDate) {
      searchForm.endDate = dayjs(searchForm.endDate).endOf('day').format('YYYY-MM-DD HH:mm')
    }
  } else if (searchForm.granularity === 'HOUR') {
    if (searchForm.beginDate) {
      searchForm.beginDate = dayjs(searchForm.beginDate).startOf('hour').format('YYYY-MM-DD HH:mm')
    }
    if (searchForm.endDate) {
      searchForm.endDate = dayjs(searchForm.endDate).endOf('hour').format('YYYY-MM-DD HH:mm')
    }
  }
}

// 时间范围绝对下限：不可选 90 天前的日期（集中维护，便于后续调整）
export const MAX_LOOKBACK_DAYS = 90

// 判断某日期是否可选：禁未来 + 禁 90 天前。供各页 <e-date-picker :options> 的 disabledDate 调用
// 用纯函数替代曾依赖 picker 内部 ref（pickerPanel.rangeState.from）的写法，避免挂载时机导致限制失效
export const isDateEnabled = (date) => {
  if (!date) return false
  if (date.valueOf() > Date.now()) return false
  if (date.valueOf() < dayjs().subtract(MAX_LOOKBACK_DAYS, 'day').startOf('day').valueOf()) return false
  return true
}

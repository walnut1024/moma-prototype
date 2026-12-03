export const number = value => Number.isFinite(value) ? new Intl.NumberFormat('zh-CN').format(value) : '—'
const yuanFormat = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 6, useGrouping: false })
export const money = value => Number.isFinite(value) ? '¥ ' + yuanFormat.format(value) : '—'
export const time = value => new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
}).format(value)
export const day = value => new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit'
}).format(value)

export const dayMs = 86400000
export const beijingOffsetMs = 8 * 60 * 60 * 1000

export function beijingDayStart(at) {
  return Math.floor((at + beijingOffsetMs) / dayMs) * dayMs - beijingOffsetMs
}

export const micros = amount => Math.round(amount * 1000000)
export const redact = text => text.replace(/demo-xa-[a-f\d]{32}/gi, '[已脱敏]')

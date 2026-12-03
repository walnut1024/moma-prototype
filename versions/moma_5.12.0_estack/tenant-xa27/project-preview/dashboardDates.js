import { beijingDayStart, dayMs } from './demo'

export function beijingDate(at) {
  return new Date(beijingDayStart(at) + dayMs).toISOString().slice(0, 10)
}

export function dashboardDays(days, now = Date.now()) {
  const today = beijingDayStart(now)
  return Array.from({ length: days }, (_, index) => beijingDate(today - (days - 1 - index) * dayMs))
}

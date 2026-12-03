import { beijingOffsetMs, micros } from './format.js'

export const LOG_RETENTION_DAYS = 7

export function monthSpent(state, projectId, now) {
  const date = new Date(now + beijingOffsetMs)
  const monthStart = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) - beijingOffsetMs
  return state.records.reduce((total, record) => {
    if (record.projectId !== projectId || record.status !== 'success' || record.at < monthStart || record.at > now) return total
    return total + micros(record.cost)
  }, 0)
}

export function budgetStopLimit(budget) {
  return Math.round(micros(budget.amount) * (budget.stopAt / 100))
}

export function budgetSummary(state, project, now = Date.now()) {
  const spent = monthSpent(state, project.id, now)
  const budget = project.budget
  return {
    enabled: budget.enabled,
    spent: spent / 1000000,
    amount: budget.amount,
    stopAt: budget.stopAt,
    reached: budget.enabled && spent >= micros(budget.amount),
    stopped: budget.enabled && budget.hardStop && spent >= budgetStopLimit(budget)
  }
}

export function projectBudgetStatus(budget) {
  if (!budget.enabled) return { label: '未开启' }
  if (budget.stopped) return { label: '已停服', color: 'error' }
  if (budget.reached) return { label: budget.spent > budget.amount ? '已超预算' : '已达预算', color: 'warning' }
  return { label: '已开启', color: 'success' }
}

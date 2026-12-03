// demo 领域聚合出口：保持既有 `from './demo'` 与 `from '@workspace/demo'` 的导入路径不变。
export { models, modelName, modelLimit, textGenerationDefaults, normalizeTextParameters } from './models.js'
export {
  projects, accountUsers, DEFAULT_BUDGET_THRESHOLD,
  projectWithDefaults, projectRole, canManage, accessibleProjects
} from './projects.js'
export { LOG_RETENTION_DAYS, budgetSummary } from './budget.js'
export { keyStatus, keyExpirationInput, createDemoKey, ownsBusinessKey } from './keys.js'
export { projectRecords, canReadContent, recordAudit, simulate, metrics, usageChannel } from './records.js'
export { number, money, time, day, dayMs, beijingDayStart } from './format.js'
export { load, save } from './state.js'

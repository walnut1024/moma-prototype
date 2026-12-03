/**
 * 用量降级提示（JIUTIAN-16210）。
 *
 * 后端在数据层不可用时对用量按 0 兜底并下发 usageAvailable=false：页面必须显示「—」而不是 0，
 * 否则用户会把"查不到"当成"没消耗"。有 usageAsOf 时提示数据截止时间，没有时只提示不可用。
 *
 * @param {object} row 列表行（实例或 API key）
 * @param {(key: string, named?: object) => string} t i18n 翻译函数
 * @returns {string} tooltip 文案
 */
export const usageUnavailableTip = (row, t) =>
  row?.usageAsOf ? t('orderManage.usageAsOf', { time: row.usageAsOf }) : t('orderManage.usageUnavailable')

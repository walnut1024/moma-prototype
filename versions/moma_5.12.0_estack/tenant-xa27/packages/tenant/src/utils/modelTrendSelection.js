export const MODEL_TREND_LIMIT = 5

export function rankModelTrendSeries(models) {
  return models
    .map(model => ({
      model,
      total: Array.isArray(model.data) ? model.data.reduce((sum, value) => sum + (Number(value) || 0), 0) : 0
    }))
    .sort((a, b) => b.total - a.total)
    .map(({ model }) => model)
}

export function selectModelTrendSeries(rankedModels, selectedNames) {
  // null 跟随当前指标和周期的前 5 名，空数组保留用户主动清空的结果。
  const selected = selectedNames === null
    ? rankedModels
    : rankedModels.filter(model => selectedNames.includes(model.name))
  return selected.slice(0, MODEL_TREND_LIMIT)
}

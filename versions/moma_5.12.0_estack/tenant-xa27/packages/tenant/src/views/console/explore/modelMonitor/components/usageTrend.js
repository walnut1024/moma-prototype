import { t } from '@/i18n/translate'

export const usageTrendColors = ['#4787FF', '#FF6B35', '#2DD4BF', '#F59E0B', '#8B5CF6', '#5C6E82', '#E11D48', '#16A34A', '#06B6D4', '#84CC16', '#B45309']

// usage-trend 接口各图表类型对应的 points 指标字段（见接口文档 1.3/1.5 节）：
// total/input/output=token 三件套；duration=视频时长秒；image=图片张数；audio=语音时长秒；characters=合成字符数
export const TREND_METRIC_FIELDS = {
  total: 'totalTokens',
  input: 'promptTokens',
  output: 'completionTokens',
  duration: 'videoSeconds',
  image: 'imageCount',
  audio: 'audioSeconds',
  characters: 'characters'
}

// 解析 /model-observations/usage-trend 响应（外壳为 {result: {...}}）：
// - timeAxis 为稠密时间轴，直接作为图表横轴；
// - series 每（服务商, 模型）一条曲线，points 与 timeAxis 严格等长、按索引对齐，无数据桶补 0；
// - 曲线名按文档建议取 "服务商 / 模型名"；全部模型聚合态 provider/modelName 为 null，单曲线兜底命名为「全量模型」；
// - metricField 指定本图取 points 的哪个指标列（不适用指标列为 null，归一为 0 交给图表缩放处理）。
export function parseUsageTrend(res, metricField) {
  const result = res?.result || {}
  return {
    timePoints: result.timeAxis || [],
    series: (result.series || []).map((item) => ({
      name: [item.provider, item.modelName].filter(Boolean).join(' / ') || t('explore.statisticsCenter.allModelsLabel'),
      data: (item.points || []).map((p) => p?.[metricField] ?? 0)
    }))
  }
}

// 模型领域类型（domainType/modelType）值→文案注册表，两包共享单一源头。
// 值集合与后端契约对齐：TEXT/VISION/SPEECH/VECTOR/RERANK/MULTIMODEL/EXTRACT/OTHER 为
// 模型域通用枚举（ModelDomainEnum）；SORT/VOICE 为 APIKey 用量接口（litellm）专用枚举
// （SORT=重排、VOICE=音频，历史展示文案保留）。文案键在 shared 公共域 modelDomain.*，
// 消费方 t() 来自各包 i18n 实例（已 deepMerge shared locale）。
// 筛选选项的「全部」前缀各场景键不同，由调用方以 allOption 自行拼入，注册表不承载。
export const MODEL_DOMAIN = {
  TEXT: 'TEXT',
  VISION: 'VISION',
  SPEECH: 'SPEECH',
  VECTOR: 'VECTOR',
  RERANK: 'RERANK',
  MULTIMODEL: 'MULTIMODEL',
  EXTRACT: 'EXTRACT',
  OTHER: 'OTHER',
  SORT: 'SORT',
  VOICE: 'VOICE'
}

export const MODEL_DOMAIN_TYPES = [
  { value: MODEL_DOMAIN.TEXT, labelKey: 'modelDomain.TEXT' },
  { value: MODEL_DOMAIN.VISION, labelKey: 'modelDomain.VISION' },
  { value: MODEL_DOMAIN.SPEECH, labelKey: 'modelDomain.SPEECH' },
  { value: MODEL_DOMAIN.VECTOR, labelKey: 'modelDomain.VECTOR' },
  { value: MODEL_DOMAIN.RERANK, labelKey: 'modelDomain.RERANK' },
  { value: MODEL_DOMAIN.MULTIMODEL, labelKey: 'modelDomain.MULTIMODEL' },
  { value: MODEL_DOMAIN.EXTRACT, labelKey: 'modelDomain.EXTRACT' },
  { value: MODEL_DOMAIN.OTHER, labelKey: 'modelDomain.OTHER' },
  // APIKey 用量接口（litellm）专用枚举，文案沿历史展示（重排=排序模型、VOICE=音频模型）
  { value: MODEL_DOMAIN.SORT, labelKey: 'modelDomain.SORT' },
  { value: MODEL_DOMAIN.VOICE, labelKey: 'modelDomain.VOICE' }
]

// 值 → 本地化文案；未登记值返回 fallback（默认 '--'）
export const getDomainTypeLabel = (t, value, fallback = '--') => {
  const hit = MODEL_DOMAIN_TYPES.find((item) => item.value === value)
  return hit ? t(hit.labelKey) : fallback
}

// 值子集 → 筛选选项 [{ label, value }]，按传入 values 顺序输出（调用方控制选项顺序）；
// allOption 形如 { label, value: 'All' } 时置首；values 中未登记值跳过
export const buildDomainTypeOptions = (t, values, allOption) => {
  const options = (values || [])
    .map((value) => MODEL_DOMAIN_TYPES.find((item) => item.value === value))
    .filter(Boolean)
    .map((item) => ({ label: t(item.labelKey), value: item.value }))
  return allOption ? [allOption, ...options] : options
}

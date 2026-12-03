const modelNames = [
  'GLM-5.2', 'Kimi-K3', 'DeepSeek-R1', 'Qwen3-Omni-Flash', 'Qwen2.5-72B-Instruct',
  'DeepSeek-V3.2', 'GLM-4.7-Flash', 'Qwen3-Coder-480B-A35B-Instruct', 'MiniMax-M2.5', 'Llama-3.3-70B-Instruct',
  'Gemma-3-27B-IT', 'Mistral-Small-3.2', 'InternVL3-78B', 'Qwen2.5-VL-72B-Instruct', 'Yi-Lightning',
  'SenseVoice', 'CosyVoice', 'BGE-M3', 'BGE-Reranker-V2-M3', 'Agnes-Image-2.5-Flash'
]

export const modelTrendColors = [
  '#1a6aff', '#ef8428', '#21a99a', '#8e5dd7', '#e15f8a',
  '#68a735', '#46699d', '#b99725', '#3da4cc', '#d64d43',
  '#8c7849', '#37664d', '#b17ad1', '#277e9d', '#d7a45f',
  '#636c86', '#c25482', '#79bd74', '#7f92e9', '#4ab9b0'
]

// 只供图例演示，按距最近时间桶的偏移生成数据，让不同周期里重合的时间段可对照。
export function mockModelTrend(bucketCount, mode = 'token') {
  return modelNames.map((name, modelIndex) => ({
    name,
    color: modelTrendColors[modelIndex],
    data: Array.from({ length: bucketCount }, (_, bucketIndex) => {
      const offset = bucketCount - bucketIndex - 1
      const tokens = 2800 - modelIndex * 85 + ((offset * (191 + modelIndex * 47) + modelIndex * 269) % 2100)
      return mode === 'cost' ? Number((tokens * (0.0000016 + modelIndex * 0.00000024)).toFixed(6)) : tokens
    })
  }))
}

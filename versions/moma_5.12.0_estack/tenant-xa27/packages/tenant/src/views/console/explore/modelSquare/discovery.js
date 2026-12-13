const sceneNames = { document:'文档理解', code:'代码生成', picture:'图像生成', movie:'视频生成', speech:'语音识别' }
export const scenes = Object.keys(sceneNames)

export function scenarios(model) {
  const tags = new Set([...model.modelLabels, ...model.tasks, ...(model.scenarios || [])])
  const matches = (key,...names) => tags.has(sceneNames[key]) || names.some(name => tags.has(name))
  const supported = {
    document: matches('document','长文本处理','文档问答','长文档理解'),
    code: matches('code','编程','代码开发'),
    picture: model.outputFormats.includes('IMAGE') || matches('picture','文生图'),
    movie: model.outputFormats.includes('VIDEO') || matches('movie','文生视频'),
    speech: matches('speech','音频理解')
  }
  return scenes.filter(key => supported[key])
}

export const filters = ['kind','ability','publisher','context','parameters','release','input','output','series','provider']
const capabilities = {
  tools: 'functionCallSupported', web: 'webSearchSupported', reasoning: 'reasoningSupported',
  streaming: 'streamingSupported', structured: 'structuredSupported', cache: 'cacheSupported', batch: 'batchSupported'
}
const capabilityKeys = Object.keys(capabilities)
export function abilityLabel(value,label) {
  const scene = scenes.find(key => sceneNames[key] === value)
  if (scene) return label(scene)
  return capabilityKeys.includes(value) ? label(value) : value
}
export function parameterLabel(model) {
  return model.parameterBillions >= 1000 ? model.parameterBillions / 1000 + 'T' : model.modelParams
}
export function contextLabel(tokens) {
  if (!tokens || tokens < 0) return ''
  if (tokens % 1000000 === 0) return tokens / 1000000 + 'M'
  if (tokens % 1048576 === 0) return tokens / 1048576 + 'M'
  if (tokens % 1024 === 0) return tokens / 1024 + 'K'
  if (tokens % 1000 === 0) return tokens / 1000 + 'K'
  return String(tokens)
}

function releaseWindows(date, today) {
  if (!date) return []
  const month = date.slice(0, 7)
  if (date.length === 7) return [month]
  const age = Math.floor((today - Date.parse(date)) / 86400000)
  return [...[7, 30, 90].filter(days => age >= 0 && age < days), month]
}

export function facets(row, today = Date.now()) {
  const parameters = row.parameterBillions
  return {
    kind: [row.kind], publisher: [row.publisher], input: row.inputFormats,
    output: [...row.outputFormats, ...(row.resultTypes || [])],
    context: [8,32,64,128,256,512,1024].filter(k => row.contextSize >= (k === 1024 ? 1000000 : k * 1024)),
    parameters: parameters > 0 ? [parameters < 10 ? 1 : parameters < 100 ? 10 : parameters < 1000 ? 100 : 1000] : [],
    release: releaseWindows(row.modelDate, today),
    series: [row.modelFamily],
    ability: [...new Set([...scenarios(row).map(key => sceneNames[key]), ...row.modelLabels, ...row.tasks,
      ...capabilityKeys.filter(key => row[capabilities[key]])])],
    provider: row.providers.map(item => item.providerName)
  }
}

export function matchesFilters(fields, selected) {
  return filters.every(key => !selected[key]?.length || selected[key].some(value => fields[key].includes(value)))
}

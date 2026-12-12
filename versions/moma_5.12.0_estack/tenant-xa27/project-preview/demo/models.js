import glmIcon from '@/views/static/modelSquare/icon/glm.jpg'
import kimiIcon from '@/views/static/modelSquare/icon/kimi.jpg'
import { modelList } from '@/views/static/modelSquare/mockData/data.js'

// 复用模型广场的样本补齐分配列表，演示项目的初始分配保持原有两项。
function createDemoModels() {
  const extraModels = modelList
    .filter(model => model.domainType === 'TEXT' && model.modelName !== 'GLM-5.2')
    .slice(0, 18)
    .map(model => ({
      id: model.modelName.toLowerCase(),
      name: model.modelName,
      provider: model.modelPublisher || model.providers?.[0]?.providerName || '未提供',
      icon: model.icon,
      description: model.modelDesc,
      rpm: 120,
      tpm: 60000
    }))

  return [
    { id: 'glm-5.2', name: 'GLM-5.2', provider: '智谱 AI', icon: glmIcon, description: '通用对话、内容总结与复杂推理。', rpm: 120, tpm: 60000 },
    { id: 'kimi-k3', name: 'Kimi-K3', provider: '月之暗面', icon: kimiIcon, description: '长文本理解与客服问答。', rpm: 90, tpm: 48000 },
    ...extraModels
  ]
}

export const models = /* @__PURE__ */ createDemoModels()
export const modelName = id => models.find(item => item.id === id)?.name || id

export function modelLimit(project, model) {
  const configured = project.limits[model.id]
  return { rpm: configured?.rpm ?? model.rpm, tpm: configured?.tpm ?? model.tpm }
}

export const textGenerationDefaults = { systemPrompt: '', temperature: 0.7, top_p: 0.9, max_tokens: 16384 }

export function normalizeTextParameters(values = textGenerationDefaults) {
  const bounded = (key, min, max, decimals) => {
    const value = Number.isFinite(values[key]) ? values[key] : textGenerationDefaults[key]
    return Number(Math.max(min, Math.min(value, max)).toFixed(decimals))
  }
  return {
    systemPrompt: typeof values.systemPrompt === 'string' ? values.systemPrompt.slice(0, 8000) : '',
    temperature: bounded('temperature', 0.001, 2, 3),
    top_p: bounded('top_p', 0.001, 1, 3),
    max_tokens: bounded('max_tokens', 1, textGenerationDefaults.max_tokens, 0)
  }
}

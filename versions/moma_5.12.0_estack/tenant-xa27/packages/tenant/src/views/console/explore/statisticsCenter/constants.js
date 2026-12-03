/**
 * 模型观测页面 tab 与后端 ModelDomainEnum 的映射
 * 后端枚举值：TEXT, MULTIMODEL, SPEECH, VISION, VECTOR, RERANK, EXTRACT, OTHER
 */

export const STATISTICS_TAB = {
  /** 语言模型 */
  LANGUAGE: 'language',
  /** 视觉模型 */
  VISION: 'vision',
  /** 多模态模型 */
  MULTIMODAL: 'multimodal',
  /** 语音模型 */
  VOICE: 'voice',
  /** 嵌入模型 */
  EMBEDDING: 'embedding',
  /** 默认 tab（兼容旧代码） */
  DEFAULT: 'language'
}

/**
 * tab 对应的 domainType 列表
 * 用于前端过滤模型列表，保持与后端 ModelDomainEnum 一致
 */
export const TAB_DOMAIN_TYPES = {
  [STATISTICS_TAB.LANGUAGE]: ['TEXT'],
  [STATISTICS_TAB.VISION]: ['VISION'],
  [STATISTICS_TAB.MULTIMODAL]: ['MULTIMODEL'],
  [STATISTICS_TAB.VOICE]: ['SPEECH'],
  [STATISTICS_TAB.EMBEDDING]: ['VECTOR', 'RERANK']
}

/**
 * 根据 domainType 查询对应的 tab
 * @param {string} domainType 模型领域类型
 * @returns {string} tab 名称
 */
export const getTabByDomainType = (domainType) => {
  for (const [tab, types] of Object.entries(TAB_DOMAIN_TYPES)) {
    if (types.includes(domainType)) {
      return tab
    }
  }
  return STATISTICS_TAB.LANGUAGE
}

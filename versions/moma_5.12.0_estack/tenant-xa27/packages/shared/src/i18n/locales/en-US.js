/**
 * 共享层公共 i18n 域（en-US）。域范围与键集约定见 zh-CN.js 头注。
 */
export default {
  common: {
    page: {
      total: 'Total {total} records',
      pageSizePrefix: 'Show',
      pageSizeSuffix: 'items',
      goto: 'Goto',
      pageUnit: '',
      go: 'Go'
    }
  },
  request: {
    serverError: 'Backend service error',
    networkError: 'Backend connection error',
    timeout: 'System API request timed out',
    statusError: 'System API {status} error',
    noPermission: 'No permission'
  },
  language: {
    current: 'Current language',
    switch: 'Switch language',
    zhCN: 'Simplified Chinese',
    zhHK: 'Traditional Chinese',
    enUS: 'English'
  },
  modelDomain: {
    TEXT: 'Text Model',
    VISION: 'Vision Model',
    SPEECH: 'Speech Model',
    VECTOR: 'Vector Model',
    RERANK: 'Rerank Model',
    MULTIMODEL: 'Multimodal Model',
    EXTRACT: 'Content Extraction Model',
    OTHER: 'Other Model',
    SORT: 'Rerank Model',
    VOICE: 'Audio Model'
  }
}

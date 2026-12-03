/**
 * 共享层公共 i18n 域（zh-HK）。域范围与键集约定见 zh-CN.js 头注。
 */
export default {
  common: {
    page: {
      total: '共{total}條記錄',
      pageSizePrefix: '每頁顯示',
      pageSizeSuffix: '條',
      goto: '跳至',
      pageUnit: '頁',
      go: '前往'
    }
  },
  request: {
    serverError: '後台服務異常',
    networkError: '後端接口連接異常',
    timeout: '系統接口請求超時',
    statusError: '系統接口{status}異常',
    noPermission: '暫無權限'
  },
  language: {
    current: '目前語言',
    switch: '切換語言',
    zhCN: '簡體中文',
    zhHK: '繁體中文',
    enUS: '英文'
  },
  modelDomain: {
    TEXT: '文本模型',
    VISION: '視覺模型',
    SPEECH: '語音模型',
    VECTOR: '向量模型',
    RERANK: '排序模型',
    MULTIMODEL: '多模態模型',
    EXTRACT: '內容提取模型',
    OTHER: '其他模型',
    SORT: '排序模型',
    VOICE: '音頻模型'
  }
}

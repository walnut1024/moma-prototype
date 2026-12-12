// 共享请求、语言和模型领域文案。与租户文案合并时每个叶子键只保留一份。
export default {
  request: {
    serverError: '后台服务异常',
    networkError: '后端接口连接异常',
    timeout: '系统接口请求超时',
    statusError: '系统接口{status}异常',
    noPermission: '暂无权限'
  },
  language: {
    current: '当前语言',
    switch: '切换语言',
    zhCN: '简体中文',
    zhHK: '繁体中文',
    enUS: '英文'
  },
  modelDomain: {
    TEXT: '文本模型',
    VISION: '视觉模型',
    SPEECH: '语音模型',
    VECTOR: '向量模型',
    RERANK: '排序模型',
    MULTIMODEL: '多模态模型',
    EXTRACT: '内容提取模型',
    OTHER: '其他模型',
    // APIKey 用量接口（litellm）专用：SORT=重排（文案同 RERANK）、VOICE=音频
    SORT: '排序模型',
    VOICE: '音频模型'
  }
}

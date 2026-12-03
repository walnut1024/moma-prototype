/**
 * 共享层公共 i18n 域（zh-CN）。
 * 仅收两包共用的域：request（请求层错误文案）/ language（语言名）/ common.page（EPage 分页文案）/
 * modelDomain（模型领域类型文案，消费方经 @moma/shared modelDomain.js 注册表引用）。
 * 约定：叶子键归属唯一——同一叶子路径不得再出现在 tenant/admin 的 locale 文件里
 * （pnpm check 强校验）；包内自有文案继续放各自 locales，组合发生在各包 i18n/index.js（deepMerge）。
 */
export default {
  common: {
    page: {
      total: '共{total}条记录',
      pageSizePrefix: '每页显示',
      pageSizeSuffix: '条',
      goto: '跳至',
      pageUnit: '页',
      go: '前往'
    }
  },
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

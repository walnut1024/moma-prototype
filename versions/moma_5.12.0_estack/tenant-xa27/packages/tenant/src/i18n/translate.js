// 普通 .js 工具文件可用的 t（useI18n 依赖 Vue 组件上下文，工具文件中不可用）；
// 实现由 shared createI18nKit 经包内实例生成（见 ./index.js），此处仅保持历史 import 路径稳定
export { t, t as default } from './index'

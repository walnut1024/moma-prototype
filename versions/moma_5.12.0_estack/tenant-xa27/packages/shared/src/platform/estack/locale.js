/**
 * estack 底座语言能力。
 * 语言 cookie 键：estack 公共头部与平台各产品共享 estack_lang，应用启动时读取作为初始语言，
 * 应用内切换时写回同一键，实现与底座头部/其他产品的语言状态联动。
 */
export const locale = {
  cookieKey: 'estack_lang'
}

/**
 * duoyun(ECSC 公共算力服务平台) 底座语言能力。
 * 语言 cookie 键与平台会话 cookie（pubdutToken）同族命名：pubdut_lang。
 * 应用启动时读取作为初始语言，应用内切换时写回同一键，与平台侧共享语言状态。
 */
export const locale = {
  cookieKey: 'pubdut_lang'
}

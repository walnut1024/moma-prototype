// 两包品牌名兜底单一源头：运行时品牌以各包 config.json 的 branding/BRANDING 为准
// （项目差异登记 packages/<包>/public/config.<项目>.json，线上可被 ConfigMap 覆盖），
// 本文件仅作配置缺省时的深层兜底与静态场景硬编码（登录页/构建期标题/菜单/问卷），品牌变更改 config 与此处即可。
// 项目级品牌（雄安/江苏）属运行时差异，仍按规范在两包 config.<项目>.json 各自维护，不进代码常量；
// 语言包受 check-core.js new Function 求值限制无法 import 本常量，需字面量同步维护。
export const MOMA_PRODUCT_NAME = 'MoMA 模型服务平台'
export const ADMIN_CONSOLE_TITLE = 'MoMA后台运营系统'

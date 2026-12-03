/**
 * 【底座能力契约】每个底座实现（platform/<底座>/index.js）必须提供的能力面。
 * 新增底座 = 新增目录实现本契约 + platform/index.js 注册 + 构建期 VITE_PLATFORM 选择；
 * 业务代码统一经 getPlatform() 消费，禁止直连具体底座模块（历史直连逐步收敛）。
 *
 * 契约成员（estack 为参照实现）：
 * - id: string                      底座标识（estack / duoyun）
 * - session.setCmecToken(token)     写会话 cookie（estack：accessToken+Authorization 双写；duoyun：pubdutToken）
 * - session.getCmecToken()          读会话 token（请求头 Bearer 来源；duoyun 读平台种的 pubdutToken）
 * - session.deleteCookie(name)      删指定 cookie
 * - session.onSessionExpire()       401/登出时的本地清理（estack 删 Authorization；duoyun token 归平台，no-op）
 * - header.load({ onLoaded })       注入底座公共头部（consoleHeader js/css + $DecloudHeader()），
 *                                   内部负责给新增 DOM 打底座标记属性，onLoaded() 注入完成回调
 * - header.unload()                 卸载头部（按底座标记属性清理 DOM 与全局变量）
 * - env: getPublicConfigs()         底座地址 3 原语（ORIGIN / PAGE_BASE / API_BASE）
 * - url.originUrl/pageUrl/apiUrl    跳转与接口地址纯拼接：originUrl=底座源（跨产品页面/外链）、
 *                                   pageUrl=本产品页面（PAGE_BASE）、apiUrl=接口（API_BASE，与 axios 的
 *                                   VITE_APP_BASE_URL 同值）；三者 http(s) 完整地址与空值原样返回，
 *                                   调用方按目标类型显式选择
 * - eventBus.setupOrderEventBus()   父平台 iframe 通信（无 iframe 集成的底座为安全 no-op）
 * - authApi                         底座用户体系 API；可选能力组——产品侧登录 login/getSliderCaptcha/verifySliderCaptcha
 *                                   （登录由产品登录页承担的底座实现，如 estack draco / duoyun evelynn；登录外置平台
 *                                   统一门户的底座可不实现）与 listAvailableProjects（可用项目/业务系统列表）、
 *                                   getCurrentUser（当前登录用户，tenant init.js 取 tenantId）——
 *                                   调用方按能力分发，未实现的底座走各自默认链路
 * - requestHeaders                  所有后端请求需携带的全局请求头（duoyun: sid；estack: 空），
 *                                   由 request 拦截器与 SSE 等直连调用点统一注入
 * - locale.cookieKey                底座语言 cookie 键（estack：estack_lang；duoyun：pubdut_lang）——
 *                                   语言状态由底座 cookie 承载：应用启动读取为初始语言、应用内切换写回，
 *                                   与底座公共头部/平台其他产品共享语言状态（应用统一经 getPlatform().locale.cookieKey
 *                                   取键，不引入应用私有的语言 cookie）
 */
export {}

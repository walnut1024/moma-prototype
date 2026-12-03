/**
 * 【底座会话·duoyun(ECSC) 实现】
 * ECSC 接入标准 §2：token cookie「pubdutToken」（公共 Nginx 同域）。两种来源：
 * - 生产：平台统一门户登录后种下，产品只读
 * - dev 联调：产品侧登录页（loginDuoyun.vue，调 evelynn 登录接口）经 setCmecToken 写入
 * - 请求拦截器读 pubdutToken 拼成 Bearer 头；401/登出时产品侧删除该 cookie（token 已失效，
 *   不删会导致登录页「cookie 判已登录→控制台 401」来回弹）
 */
const TOKEN_COOKIE = 'pubdutToken'

export function setCmecToken(token, expiresIn = 60 * 60 * 24 * 7) {
  // 写 pubdutToken：生产由平台种下，dev 联调由产品侧登录页写入（同名 cookie，业务请求 Bearer 来源不变）
  const maxAge = Number(expiresIn) || 60 * 60 * 24 * 7
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${TOKEN_COOKIE}=${token}; path=/; max-age=${maxAge}; SameSite=Lax${secure}`
}

export function getCmecToken() {
  const match = document.cookie.match(new RegExp('(^| )' + TOKEN_COOKIE + '=([^;]+)'))
  return match ? match[2] : null
}

export function deleteCookie(name) {
  document.cookie = `${name}=; path=/; max-age=0`
}

export function onSessionExpire() {
  // 401/登出：删除已失效的 pubdutToken（生产该 cookie 归平台，删除后下次跳门户登录重新种下）
  deleteCookie(TOKEN_COOKIE)
}

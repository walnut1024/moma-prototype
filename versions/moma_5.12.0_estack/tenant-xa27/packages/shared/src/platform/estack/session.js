/**
 * 【底座会话·estack 实现】token Cookie 读写（底座命名约定：同时写 accessToken 与 Authorization 两个名字）
 * - 请求拦截器读 accessToken 拼成 Bearer 头
 * - 登出时两个都删，避免名字不一致导致删不掉
 */
export function setCmecToken(token, expiresIn = 60 * 60 * 24 * 7) {
  // const maxAge = Number(expiresIn) || 60 * 60 * 24 * 7
  /**设置cookie过期为会话级 */
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `accessToken=${token}; path=/; SameSite=Lax${secure}`
  document.cookie = `Authorization=${token}; path=/; SameSite=Lax${secure}`
}

export function getCmecToken() {
  const match = document.cookie.match(new RegExp('(^| )accessToken=([^;]+)'))
  return match ? match[2] : null
}

export function deleteCookie(name) {
  document.cookie = `${name}=; path=/; max-age=0`
}

export function onSessionExpire() {
  // 401/登出时的本地清理：删产品侧写下的 Authorization（accessToken 保留给 demo 登录态判定等历史路径）
  deleteCookie('Authorization')
}

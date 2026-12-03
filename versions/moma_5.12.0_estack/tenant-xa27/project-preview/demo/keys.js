import { beijingOffsetMs, dayMs } from './format.js'

export function ownsBusinessKey(state, key) {
  return !!state.identity && !!key && (key.ownerId === state.identity.userId ||
    state.projects.some(project => project.id === key.projectId && project.canManage))
}

export function keyStatus(key, now = Date.now()) {
  if (key.deletedAt) return '已删除'
  if (!key.active) return '已停用'
  if (key.expiresAt != null && now >= key.expiresAt) return '已过期'
  return '生效中'
}

export function keyExpirationInput(expiresAt) {
  return expiresAt == null ? '' : new Date(expiresAt + beijingOffsetMs).toISOString().slice(0, 19)
}

export function migrateKey({ budget, expiresOn, ...key }) {
  // 日期型旧值在北京时间次日零点失效，保持旧 Key 的有效期。
  const legacyExpiration = expiresOn ? Date.parse(expiresOn + 'T00:00:00+08:00') + dayMs : NaN
  return {
    rpm: null, tpm: null, budgetYuan: null, deletedAt: null, ...key,
    expiresAt: key.expiresAt ?? (Number.isFinite(legacyExpiration) ? legacyExpiration : null)
  }
}

async function fingerprint(secret) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function createDemoKey(projectId, name) {
  const id = crypto.randomUUID()
  const payload = crypto.randomUUID().replaceAll('-', '')
  const secret = 'demo-xa-' + payload
  return {
    secret,
    key: {
      id, name, description: '', projectId, digest: await fingerprint(secret),
      masked: 'demo-xa-••••' + payload.slice(-6), at: Date.now(), active: true,
      expiresAt: null, rpm: null, tpm: null, budgetYuan: null, deletedAt: null
    }
  }
}

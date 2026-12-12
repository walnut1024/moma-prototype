import { PRIVATE_SITE, readPublicSiteSetting, SITE_BRAND_ENDPOINT } from '@prototype/site-config.mjs'
import { loadTenant, tenantBase } from './live.js'
import '@cmss-bfs/haloe/dist/styles/haloe.css'
import '@/styles/index.scss'
import '@workspace/style.css'
import '@workspace/module-headers.css'

async function loadConfiguration() {
  const response = await fetch(tenantBase + 'config.json')
  if (!response.ok) throw Error('无法载入租户控制台配置')
  return response.json()
}

async function loadEntry() {
  const { getCurrentLocale, loadDictionary } = await import('@/i18n')
  await loadDictionary(getCurrentLocale())
  return import('./entry.js')
}

Promise.all([
  loadConfiguration(),
  loadTenant(),
  PRIVATE_SITE ? readPublicSiteSetting(SITE_BRAND_ENDPOINT) : null,
  loadEntry()
]).then(([config, initial, site, { mountTenant }]) => {
  mountTenant(config, initial, site?.brand)
}).catch(error => {
  if (error.status === 401) return
  const root = document.querySelector('#app')
  root.textContent = error.message
  root.setAttribute('role', 'alert')
})

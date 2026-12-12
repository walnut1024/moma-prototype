<template>
  <div
    class="tool-access-page scroll-wrapper"
    v-html="htmlContent"
    ref="rootRef"
  />
</template>

<script setup>
import { ref, watch, nextTick } from 'vue'
import { getCurrentLocale, t } from '@/i18n'
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import workbuddyLogo from './assets/workbuddy.png'
import ccSwitchLogo from './assets/ccswitch.png'
import traeLogo from './assets/trae.png'
import deepseekHarnessLogo from './assets/deepseek-harness.svg'

const config = useAppConfig()
const toolLogos = {
  'workbuddy.png': workbuddyLogo,
  'ccswitch.png': ccSwitchLogo,
  'trae.png': traeLogo,
  'deepseek-harness.svg': deepseekHarnessLogo
}

function scopeRules(rules) {
  for (const rule of rules) {
    if (rule.type === CSSRule.MEDIA_RULE) {
      scopeRules(rule.cssRules)
    } else if (rule.type === CSSRule.STYLE_RULE) {
      rule.selectorText = rule.selectorText
        .split(',')
        .map((selector) => {
          const target = selector.trim()
          return [':root', 'html', 'body'].includes(target) ? '.tool-access-page' : '.tool-access-page ' + target
        })
        .join(', ')
    }
  }
}

const guides = {
  'zh-CN': () => import('./tool-access.zh-CN.html?raw'),
  'zh-HK': () => import('./tool-access.zh-HK.html?raw'),
  'en-US': () => import('./tool-access.en-US.html?raw')
}
const htmlContent = ref('')

function renderGuide(html) {
  // raw HTML 的相对图片地址交给 Vite 解析，确保深层路由和不同底座下均能加载。
  const withBundledLogos = html.replace(/src="\.\/assets\/([\w.-]+)"/g, (source, fileName) =>
    Object.hasOwn(toolLogos, fileName) ? `src="${toolLogos[fileName]}"` : source
  )
  // 独立指南的全局样式须限制在工具页内，避免改变控制台顶栏和布局。
  return withBundledLogos.replace(/<style>([\s\S]*?)<\/style>/, (_, css) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    scopeRules(sheet.cssRules)
    return '<style>' + Array.from(sheet.cssRules, (rule) => rule.cssText).join('\n') + '</style>'
  })
}

const rootRef = ref(null)
let observer = null

const initPage = () => {
  const root = rootRef.value
  if (!root) return

  // 站内跳转（如前往模型广场）：data-page-url 携带产品相对路径，按底座页面基底解析
  // （duoyun=/ecsc/web/moma/、estack=/estack/web/moma/），MAAS_CONSOLE 可整体覆盖（与订购完成页跳模型广场同款）
  root.querySelectorAll('a[data-page-url]').forEach((a) => {
    a.href = config.MAAS_CONSOLE || pageUrl(a.dataset.pageUrl)
  })

  const scriptTag = root.querySelector('script')
  if (scriptTag) {
    try {
      new Function(scriptTag.textContent)()
    } catch (e) {
      // script execution failed
    }
  }

  const backTopBtn = root.querySelector('#back-top')
  if (backTopBtn) {
    backTopBtn.addEventListener('click', () => {
      root.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }

  const sections = [...root.querySelectorAll('article section[id]')]
  const tocLinks = root.querySelectorAll('.toc a')
  if (sections.length && tocLinks.length) {
    observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting)
        if (!visible.length) return
        const id = visible[0].target.id
        tocLinks.forEach((a) => a.classList.toggle('current', a.hash === `#${id}`))
      },
      { root: root, rootMargin: '-90px 0px -60% 0px' }
    )
    sections.forEach((s) => observer.observe(s))
  }
}

watch(getCurrentLocale, async (locale, _, onCleanup) => {
  let active = true
  onCleanup(() => {
    active = false
    observer?.disconnect()
  })
  htmlContent.value = ''
  try {
    const { default: html } = await guides[locale]()
    if (!active) return
    htmlContent.value = renderGuide(html)
    await nextTick()
    if (active) initPage()
  } catch (error) {
    if (active) {
      console.error(error)
      htmlContent.value = t('request.networkError')
    }
  }
}, { immediate: true })
</script>

<style scoped lang="scss">
.tool-access-page {
  width: 100%;
  height: 100%;
  overflow-y: auto;
}
</style>

<style lang="scss">
body.xa-tenant .console-home .tool-access-page {
  --tool-access-border: #e1e5ee;
  --tool-access-muted: #626d81;

  background: var(--xa-page-background);
  font-family: inherit;
  font-size: var(--xa-body-size);
  line-height: var(--xa-body-leading);
  scroll-padding-top: 20px;

  .main {
    max-width: none;
    padding: var(--xa-card-padding);
  }

  :is(.heading, .tool, .article, .toc) {
    background: var(--xa-card-background);
    border-radius: var(--xa-card-radius);
    padding: var(--xa-card-padding);
    box-shadow: none;
  }

  .heading {
    gap: 20px;
    margin-bottom: 20px;
  }

  .heading h1 {
    margin: 0;
    color: #031129;
    font-size: 20px;
    line-height: 28px;
    font-weight: 600;
  }

  :is(.tool-name, .article-title h2, .section-heading h2, .article h3, .steps h4) {
    color: #031129;
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }

  .subtitle {
    margin: 4px 0 0;
  }

  .search {
    min-height: 32px;
    padding: 4px 10px;
    border-color: #cdd3e3;
    border-radius: 4px;
  }

  .search:focus-within {
    border-color: var(--blue);
    box-shadow: none;
  }

  :is(.search input, .notice, .params, .faq summary) {
    font-size: var(--xa-control-size);
    line-height: var(--xa-control-leading);
  }

  :is(.subtitle, .tool-desc, .tool-meta, .article-title p, .doc-link, .toc a) {
    color: var(--tool-access-muted);
    font-size: var(--xa-helper-size);
    line-height: var(--xa-helper-leading);
  }

  .notice {
    margin-bottom: 24px;
    padding: 12px 16px;
    border-radius: 8px;
  }

  .section-heading {
    margin-bottom: 16px;
  }

  .tools {
    margin-bottom: 24px;
  }

  .tool {
    border: 1px solid transparent;
    transform: none;
    transition: border-color 0.15s;
  }

  .tool:is(:hover, [aria-pressed='true']) {
    border-color: #80abff;
  }

  .tool:focus-visible {
    outline: 2px solid var(--blue);
    outline-offset: 2px;
  }

  .tool-top {
    gap: 8px;
    margin-bottom: 8px;
  }

  .tool-meta span {
    padding: 0;
    background: transparent;
  }

  .tool-logo {
    width: 40px;
    height: 40px;
  }

  .article {
    border: 0;
  }

  .article-top {
    align-items: center;
    gap: 12px;
    padding-bottom: 20px;
    margin-bottom: 24px;
    border-color: var(--tool-access-border);
  }

  .article-top .tool-logo {
    width: 44px;
    height: 44px;
  }

  .doc-link {
    color: var(--blue);
  }

  .params {
    border-color: var(--tool-access-border);
    border-radius: 8px;
  }

  .params th {
    background: var(--xa-page-background);
  }

  .toc {
    top: 20px;
    padding: 20px;
  }

  :is(.toc a:hover, .toc a.current) {
    color: var(--blue);
  }

  :is(.tools, .content-layout) {
    gap: var(--xa-card-gap);
  }

  @media (max-width: 1150px) {
    .tools {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 620px) {
    .main {
      padding: 16px;
    }

    .tools {
      grid-template-columns: 1fr;
    }

    :is(.heading, .tool, .article) {
      padding: 20px;
    }
  }
}
</style>

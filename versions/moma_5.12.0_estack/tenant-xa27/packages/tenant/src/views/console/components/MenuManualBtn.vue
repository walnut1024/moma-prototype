<template>
  <button
    type="button"
    class="manual-fab"
    @click="onDownload"
  >
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 3C7.58 3 4 6.58 4 11s3.58 8 8 8 8-3.58 8-8-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6z"
        fill="currentColor"
        opacity="0.15"
      />
      <path
        d="M12 16l-4-4 1.4-1.4L11 12.2V7h2v5.2l1.6-1.6L16 12l-4 4z"
        fill="currentColor"
      />
      <path
        d="M8 18v-1h8v1H8z"
        fill="currentColor"
      />
    </svg>
    <span class="fab-label">用户手册</span>
  </button>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { locale } = useI18n()
// 手册地址：优先读顶层 MANUAL_URL 配置，未配置时用默认（agreements 下的雄安手册，随语言切换中英文）
const config = useAppConfig()
const manualUrl = computed(() => {
  if (config?.MANUAL_URL) {
    return config.MANUAL_URL.startsWith('http') ? config.MANUAL_URL : `${import.meta.env.BASE_URL}${String(config.MANUAL_URL).replace(/^\//, '')}`
  }
  const file = locale.value === 'en-US' ? 'xiongan-user-manual-EN.docx' : 'xiongan-user-manual.docx'
  return `${import.meta.env.BASE_URL}agreements/${file}`
})
const manualFileName = computed(() => config?.MANUAL_NAME || '用户使用手册.docx')

// 不放 href，避免浏览器状态栏悬浮时显示 docx 地址；点击时程序化触发下载
const onDownload = () => {
  const a = document.createElement('a')
  a.href = manualUrl.value
  a.download = manualFileName.value
  document.body.appendChild(a)
  a.click()
  a.remove()
}
</script>

<style lang="scss" scoped>
.manual-fab {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px 0 8px;
  background: #ffffff;
  border: 1px solid #dbe6f2;
  border-radius: 18px;
  box-shadow: 0 4px 16px rgba(30, 69, 110, 0.12);
  color: #4b6078;
  font-size: 12px;
  text-decoration: none;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease,
    transform 0.2s ease;

  &:hover {
    border-color: #1a6aff;
    color: #1a6aff;
    box-shadow: 0 6px 20px rgba(20, 119, 255, 0.2);
    transform: translateY(-2px);
  }

  svg {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
  }

  .fab-label {
    white-space: nowrap;
  }
}
</style>

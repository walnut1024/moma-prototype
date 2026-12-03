<template>
  <v-md-preview
    :text="text"
    @copy-code-success="handleCopyCodeSuccess"
  ></v-md-preview>
</template>

<script setup>
import { createApp } from 'vue'
import App from '@/App.vue'
import VMdPreview from '@kangc/v-md-editor/lib/preview'
import '@kangc/v-md-editor/lib/style/preview.css'
import githubTheme from '@kangc/v-md-editor/lib/theme/github.js'
import '@kangc/v-md-editor/lib/theme/style/github.css'
import hljs from 'highlight.js'
import createLineNumbertPlugin from '@kangc/v-md-editor/lib/plugins/line-number/index'
import '@kangc/v-md-editor/lib/plugins/copy-code/copy-code.css'
import createCopyCodePlugin from '@kangc/v-md-editor/lib/plugins/copy-code/index'
import '@kangc/v-md-editor/lib/plugins/copy-code/copy-code.css'
import createKatexPlugin from '@kangc/v-md-editor/lib/plugins/katex/npm'
import 'katex/dist/katex.min.css'
import { useProxy } from '@/utils/vueApis'
import { useI18n } from 'vue-i18n'

VMdPreview.use(githubTheme, {
  Hljs: hljs
})
VMdPreview.use(createLineNumbertPlugin())
VMdPreview.use(createCopyCodePlugin())
VMdPreview.use(createKatexPlugin())
const app = createApp(App)
app.use(VMdPreview)

const { t } = useI18n()

const props = defineProps({
  text: {
    type: String,
    default: ''
  }
})

const proxy = useProxy()
const handleCopyCodeSuccess = (code) => {
  console.log(code)
  proxy.$Message.success(t('explore.common.copySuccess'))
}
</script>

<style scoped lang="scss">
:deep(.github-markdown-body) {
  font-size: 14px;
  p {
    margin-bottom: 5px;
  }
}
:deep(.github-markdown-body div[class*='v-md-pre-wrapper-'].line-numbers-mode::after) {
  height: calc(100% - 16px);
}
</style>

<template>
  <e-modal
    v-model="visible"
    :title="title"
    width="820"
    footer-hide
    :transfer="true"
    class="agreement-modal"
  >
    <div class="agreement-body">
      <div
        v-if="loading"
        class="agreement-loading"
      >
        <e-spin fix>
          <span>加载中...</span>
        </e-spin>
      </div>
      <div
        v-else
        class="agreement-content"
        v-html="htmlContent"
      ></div>
    </div>
  </e-modal>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: ''
  },
  src: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['update:modelValue'])

const visible = ref(props.modelValue)
const loading = ref(false)
const htmlContent = ref('')

watch(
  () => props.modelValue,
  (val) => {
    visible.value = val
    if (val && props.src) {
      loadDocx()
    }
  },
  { immediate: true }
)

watch(visible, (val) => {
  emit('update:modelValue', val)
})

async function loadDocx() {
  loading.value = true
  htmlContent.value = ''
  try {
    // mammoth 体积大且仅此处使用，动态 import 拆包，避免拖慢首访页面
    const { default: mammoth } = await import('mammoth/mammoth.browser.js')
    const res = await fetch(props.src)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const arrayBuffer = await res.arrayBuffer()
    const result = await mammoth.convertToHtml(
      { arrayBuffer },
      {
        styleMap: [
          "p[style-name='Title'] => h1:fresh",
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh",
          "p[style-name='Heading 3'] => h3:fresh",
          'b => strong'
        ]
      }
    )
    let html = result.value || '<p style="text-align:center;color:#999">文档内容为空</p>'
    html = postProcessHtml(html)
    htmlContent.value = html
  } catch {
    htmlContent.value = '<p style="text-align:center;color:#999">文档加载失败，请稍后重试</p>'
  } finally {
    loading.value = false
  }
}

function postProcessHtml(html) {
  // 第一个 <p> → <h1>（文档标题）
  html = html.replace(/^<p>([\s\S]*?)<\/p>/, '<h1>$1</h1>')
  // 整段加粗的 <p><strong>...</strong></p> → <h2>（章节标题）
  html = html.replace(/<p><strong>([^<]{2,})<\/strong><\/p>/g, '<h2>$1</h2>')
  // 中文数字开头的短段落 <p>一、定义</p> → <h2>（章节标题）
  html = html.replace(/<p>([一二三四五六七八九十百]+、[^<]{2,30})<\/p>/g, '<h2>$1</h2>')
  // 数字编号条目 <p>1.1 xxx</p> → 编号用 span 包裹，增加编号与内容的间距
  html = html.replace(/<p>(\d+\.\d+)/g, '<p class="sub-item"><span class="item-num">$1</span>')
  return html
}
</script>

<style scoped lang="scss">
.agreement-body {
  max-height: 70vh;
  overflow-y: auto;
  position: relative;
  min-height: 200px;
}

.agreement-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.agreement-content {
  padding: 8px 16px 24px;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 14px;
  line-height: 1.85;
  color: #333;

  :deep(h1) {
    font-size: 22px;
    font-weight: 700;
    color: #1a1a1a;
    margin: 24px 0 16px;
    text-align: center;
    line-height: 1.4;
  }

  :deep(h2) {
    font-size: 18px;
    font-weight: 700;
    color: #1a1a1a;
    margin: 20px 0 12px;
  }

  :deep(h3) {
    font-size: 16px;
    font-weight: 600;
    color: #333;
    margin: 16px 0 10px;
  }

  :deep(h4) {
    font-size: 15px;
    font-weight: 600;
    color: #333;
    margin: 14px 0 8px;
  }

  :deep(p) {
    margin: 8px 0;
    text-indent: 2em;
  }

  :deep(p.sub-item) {
    margin-top: 14px;
    color: #222;
  }

  :deep(.item-num) {
    margin-right: 8px;
  }

  :deep(strong) {
    font-weight: 700;
    color: #1a1a1a;
  }

  :deep(ul),
  :deep(ol) {
    margin: 8px 0 8px 2em;
    padding-left: 1em;
  }

  :deep(li) {
    margin: 4px 0;
    line-height: 1.8;
  }

  :deep(table) {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0;
    font-size: 13px;

    td,
    th {
      border: 1px solid #ddd;
      padding: 6px 10px;
      text-align: left;
    }

    th {
      background: #f5f7fa;
      font-weight: 600;
    }
  }

  :deep(a) {
    color: #1477ff;
    text-decoration: none;
  }
}
</style>

<style lang="scss">
.agreement-modal .haloe-modal-body {
  padding: 16px 24px;
}

.agreement-modal .haloe-modal-header {
  padding: 16px 24px;
}
</style>

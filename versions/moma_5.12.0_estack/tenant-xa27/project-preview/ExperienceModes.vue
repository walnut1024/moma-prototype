<template>
  <nav class="xa-experience-modes" aria-label="模型体验">
    <span aria-current="true">文本模型</span>
    <a v-for="[task, label] of media" :key="task" :href="tenantXa27MediaHref(editionBase, task, projectId)">{{ label }}</a>
  </nav>
</template>

<script setup>
import { editionBase } from '@preview/live.js'
import { tenantXa27MediaHref } from '../../src/tenant-xa27-navigation.mjs'

defineProps({ projectId: String })
const media = [['image', '图片生成'], ['video', '视频生成'], ['voice', '语音识别']]
</script>

<style scoped>
.xa-experience-modes { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.xa-experience-modes a { padding: 4px; color: #1a6aff; }
.xa-experience-modes a:focus-visible { outline: 2px solid #1a6aff; outline-offset: 2px; }
.xa-experience-modes [aria-current] { font-weight: 600; }
</style>

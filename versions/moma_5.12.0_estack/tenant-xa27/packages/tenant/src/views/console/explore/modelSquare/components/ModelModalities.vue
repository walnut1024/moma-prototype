<template>
  <span class="model-modalities">
    <img v-for="type in model.inputFormats" :key="'in-'+type" :src="icons[type]" :alt="label(type)" :title="label(type)" />
    <img v-if="model.inputFormats?.length && model.outputFormats?.length" :src="arrow" alt="→" />
    <img v-for="type in model.outputFormats" :key="'out-'+type" :src="icons[type]" :alt="label(type)" :title="label(type)" />
  </span>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import arrow from '@/assets/img/experience/modelArrow.svg'
import TEXT from '@/assets/img/experience/modelText.svg'
import AUDIO from '@/assets/img/experience/modelAudio.svg'
import VIDEO from '@/assets/img/experience/modelVideo.svg'
import IMAGE from '@/assets/img/experience/modelImage.svg'

defineProps({ model: { type: Object, required: true } })
const { t } = useI18n()
const icons = { TEXT, AUDIO, VIDEO, IMAGE }
const label = type => t('explore.modelSquare.discovery.' + type)
</script>

<style scoped>
.model-modalities { display: inline-flex; align-items: center; gap: 10px; }
img { width: 13px; height: 13px; object-fit: contain; }
</style>

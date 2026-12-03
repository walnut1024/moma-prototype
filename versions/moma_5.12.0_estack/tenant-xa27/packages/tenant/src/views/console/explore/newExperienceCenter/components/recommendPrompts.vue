<template>
  <div class="recommend-prompts">
    <div
      v-for="item in recommendList"
      :key="item.title"
      class="prompt-item"
      @click="onSelect(item)"
    >
      <span class="prompt-title">{{ item.title }}</span>
      <SvgIcon
        name="goToArrow"
        :width="16"
        :height="16"
        color="#5C6A87"
      />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const emit = defineEmits(['select-prompt'])
const { t } = useI18n()

const recommendList = computed(() => [
  {
    title: t('explore.newExperienceCenter.recommendPrompt1Title'),
    prompt: t('explore.newExperienceCenter.recommendPrompt1Prompt')
  },
  {
    title: t('explore.newExperienceCenter.recommendPrompt2Title'),
    prompt: t('explore.newExperienceCenter.recommendPrompt2Prompt')
  },
  {
    title: t('explore.newExperienceCenter.recommendPrompt3Title'),
    prompt: t('explore.newExperienceCenter.recommendPrompt3Prompt')
  },
  {
    title: t('explore.newExperienceCenter.recommendPrompt4Title'),
    prompt: t('explore.newExperienceCenter.recommendPrompt4Prompt')
  }
])

const onSelect = (item) => {
  emit('select-prompt', item.prompt)
}
</script>

<style lang="scss" scoped>
.recommend-prompts {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  margin-top: 40px;

  .prompt-item {
    display: flex;
    align-items: center;
    gap: 8px;
    width: fit-content;
    max-width: 100%;
    height: 38px;
    padding: 0 16px;
    background: #fff;
    border: 1px solid #ebebed;
    border-radius: 40px;
    cursor: pointer;
    transition: background 0.2s ease;

    .prompt-title {
      font-size: 14px;
      color: #1f1f21;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }

    .svg-icon {
      flex-shrink: 0;
    }

    &:hover {
      background: rgba(246, 247, 251, 0.9);
      border-color: rgba(235, 235, 237, 0.5);
    }
  }
}
</style>

<template>
  <section class="experience-key">
    <div class="experience-key__head">
      <div class="experience-key__intro">
        <h2 class="experience-key__title">{{ $t('apiKeyManage.experienceTitle') }}</h2>
        <p v-if="!readOnly" class="experience-key__desc">{{ $t('apiKeyManage.experienceDescription') }}</p>
      </div>
      <div v-if="!readOnly" class="experience-key__head-actions">
        <e-button
          v-if="!apiKey"
          type="primary"
          :loading="busy"
          @click="emit('create')"
        >
          {{ $t('apiKeyManage.experienceCreate') }}
        </e-button>
        <e-button
          v-else
          :loading="busy"
          @click="emit('regenerate')"
        >
          {{ $t('apiKeyManage.experienceRegenerate') }}
        </e-button>
      </div>
    </div>

    <div
      v-if="apiKey"
      class="experience-key__card"
    >
      <dl class="experience-key__info">
        <div class="experience-key__field">
          <dt>{{ $t('apiKeyManage.name') }}</dt>
          <dd>{{ apiKey.name || '--' }}</dd>
        </div>
        <div class="experience-key__field">
          <dt>{{ $t('apiKeyManage.apiKey') }} ID</dt>
          <dd class="experience-key__mono experience-key__id">
            <span class="experience-key__id-text" :title="apiKey.id">{{ apiKey.id || '--' }}</span>
            <e-tooltip
              v-if="apiKey.id"
              :content="$t('apiKeyManage.copyId')"
              placement="top"
              transfer
            >
              <e-icon
                class="experience-key__copy"
                type="copy"
                color="#1a6aff"
                size="15"
                @click="emit('copy-id', apiKey.id)"
              />
            </e-tooltip>
          </dd>
        </div>
        <div class="experience-key__field">
          <dt>{{ $t('apiKeyManage.experienceMaskedKey') }}</dt>
          <dd class="experience-key__mono">{{ maskedKey }}</dd>
        </div>
        <div class="experience-key__field">
          <dt>{{ $t('common.status') }}</dt>
          <dd>
            <span
              class="experience-key__status"
              :class="active ? 'is-active' : 'is-disabled'"
            >
              {{ active ? $t('apiKeyManage.experienceStatusActive') : $t('apiKeyManage.experienceStatusDisabled') }}
            </span>
          </dd>
        </div>
        <div class="experience-key__field">
          <dt>{{ $t('apiKeyManage.createdTime') }}</dt>
          <dd>{{ apiKey.createdTime || '--' }}</dd>
        </div>
      </dl>
      <div v-if="!readOnly" class="experience-key__ops">
        <e-button
          v-if="active"
          type="text"
          :loading="busy"
          @click="emit('disable')"
        >
          {{ $t('apiKeyManage.experienceDisable') }}
        </e-button>
      </div>
    </div>
    <p
      v-else
      class="experience-key__empty"
    >
      {{ $t('common.noData') }}
    </p>

    <e-modal
      v-if="!readOnly"
      v-model="revealVisible"
      :title="$t('apiKeyManage.experienceRevealTitle')"
      width="560"
      :mask-closable="false"
      @on-visible-change="onRevealVisibleChange"
    >
      <div class="experience-key__reveal-body">
        <p class="experience-key__reveal-tip">{{ $t('apiKeyManage.experienceRevealTip') }}</p>
        <code>{{ revealedKey }}</code>
      </div>
      <template #footer>
        <e-button @click="emit('copy')">
          {{ $t('apiKeyManage.copy') }}
        </e-button>
        <e-button
          type="primary"
          @click="dismissReveal"
        >
          {{ $t('common.close') }}
        </e-button>
      </template>
    </e-modal>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  readOnly: Boolean,
  apiKey: {
    type: Object,
    default: null
  },
  revealedKey: {
    type: String,
    default: ''
  },
  busy: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['create', 'regenerate', 'copy', 'copy-id', 'disable', 'dismiss-reveal'])

const active = computed(() => props.apiKey?.status !== 'disabled')

// 页面与详情常驻掩码占位，不拼接待还原的 API Key 字符。
const maskedKey = computed(() => props.readOnly ? props.apiKey?.secretPreview : 'sk-exp-••••••••••••')

const revealVisible = ref(false)

watch(
  () => props.revealedKey,
  (value) => {
    if (value) revealVisible.value = true
  },
  { immediate: true }
)

const dismissReveal = () => {
  revealVisible.value = false
  emit('dismiss-reveal')
}

const onRevealVisibleChange = (visible) => {
  if (!visible) emit('dismiss-reveal')
}
</script>

<style scoped lang="scss">
.experience-key {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 24px;
  padding: 20px;
  border: 1px solid #e5ecff;
  border-radius: 12px;
  background: linear-gradient(90deg, rgba(26, 106, 255, 0.04) 0%, #ffffff 62%);
}

.experience-key__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.experience-key__intro {
  min-width: 0;
}

.experience-key__title {
  margin: 0;
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
  color: #1f1f21;
}

.experience-key__desc {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: #7d7e87;
}

.experience-key__head-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.experience-key__card {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 16px 18px;
  border: 1px solid #eef0f4;
  border-radius: 10px;
  background: #ffffff;
}

.experience-key__info {
  flex: 1 1 640px;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px 16px;
  margin: 0;
  min-width: 0;
}

.experience-key__field {
  min-width: 0;

  dt {
    font-size: 12px;
    line-height: 18px;
    color: #8586a7;
  }

  dd {
    margin: 4px 0 0;
    font-size: 13px;
    line-height: 20px;
    color: #1f1f21;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.experience-key__mono {
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-variant-numeric: tabular-nums;
}

.experience-key__status {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 12px;

  &.is-active {
    background: #e8f7ef;
    color: #12a05c;
  }

  &.is-disabled {
    background: #f2f4f9;
    color: #7d7e87;
  }
}

.experience-key__ops {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 4px;
}

.experience-key__empty {
  margin: 0;
  padding: 20px 12px;
  text-align: center;
  font-size: 13px;
  color: #8586a7;
  border: 1px dashed #dfe5f2;
  border-radius: 10px;
  background: #fafbff;
}

.experience-key__id {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: normal;
}

.experience-key__id-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.experience-key__copy {
  flex: 0 0 auto;
  cursor: pointer;
}

.experience-key__reveal-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;

  code {
    display: block;
    min-width: 0;
    padding: 10px 12px;
    border-radius: 6px;
    background: #fafbff;
    border: 1px solid #e5ecff;
    color: #1f1f21;
    font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
    font-size: 13px;
    line-height: 20px;
    word-break: break-all;
  }
}

.experience-key__reveal-tip {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: #a15c00;
}

@media (max-width: 1080px) {
  .experience-key__info {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .experience-key__info {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

<template>
  <div class="model-trend-picker">
    <span v-if="currentSelection.length" class="model-trend-count">{{ t('modelTrend.selected', { count: currentSelection.length }) }}</span>
    <button class="model-trend-text" type="button" aria-haspopup="dialog" @click="openPicker">{{ t('modelTrend.choose') }}</button>
    <Teleport to="body">
      <dialog ref="dialog" class="model-trend-dialog" :aria-label="t('modelTrend.choose')" @keydown.esc="onEscape">
        <header class="model-trend-header">
          <h2>{{ t('modelTrend.choose') }}</h2>
          <input ref="searchInput" v-model="search" type="search" :placeholder="t('modelTrend.search')" :aria-label="t('modelTrend.search')" autocomplete="off" />
        </header>
        <div class="model-trend-list">
          <label v-for="model in matches" :key="model.name" class="model-trend-option">
            <input v-model="draft" :value="model.name" type="checkbox" :disabled="atLimit && !draft.includes(model.name)" />
            <i class="model-trend-swatch" :style="{ backgroundColor: model.color }" aria-hidden="true"></i>
            <span>{{ model.name }}</span>
          </label>
          <p v-if="!matches.length" class="model-trend-no-matches">{{ t('modelTrend.noMatches') }}</p>
        </div>
        <footer class="model-trend-footer">
          <div>
            <span class="model-trend-count" aria-live="polite">{{ t('modelTrend.selectionCount', { count: draft.length, limit: MODEL_TREND_LIMIT }) }}</span>
            <div class="model-trend-bulk">
              <span v-if="atLimit && models.length > MODEL_TREND_LIMIT" class="model-trend-count">{{ t('modelTrend.limitReached') }}</span>
              <button class="model-trend-text" type="button" :disabled="!draft.length" @click="draft = []">{{ t('modelTrend.clear') }}</button>
            </div>
          </div>
          <div class="model-trend-actions">
            <e-button @click="dialog.close()">{{ t('common.cancel') }}</e-button>
            <e-button type="primary" @click="apply">{{ t('modelTrend.apply') }}</e-button>
          </div>
        </footer>
      </dialog>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { MODEL_TREND_LIMIT, selectModelTrendSeries } from '@/utils/modelTrendSelection'

const props = defineProps({
  models: { type: Array, required: true },
  modelValue: { type: Array, default: null }
})
const emit = defineEmits(['update:modelValue'])
const { t } = useI18n()
const dialog = ref(null)
const searchInput = ref(null)
const search = ref('')
const draft = ref([])
const currentSelection = computed(() => selectModelTrendSeries(props.models, props.modelValue).map(model => model.name))
const atLimit = computed(() => draft.value.length >= MODEL_TREND_LIMIT)
const matches = computed(() => {
  const query = search.value.trim().toLowerCase()
  return props.models.filter(model => model.name.toLowerCase().includes(query))
})

function openPicker() {
  draft.value = [...currentSelection.value]
  search.value = ''
  dialog.value.showModal()
  searchInput.value.focus()
}

function apply() {
  const names = selectModelTrendSeries(props.models, draft.value).map(model => model.name)
  if (names.length !== currentSelection.value.length || names.some((name, index) => name !== currentSelection.value[index])) {
    emit('update:modelValue', names)
  }
  dialog.value.close()
}

function onEscape(event) {
  if (event.isComposing) return
  event.preventDefault()
  dialog.value.close()
}
</script>

<style scoped lang="scss">
.model-trend-picker, .model-trend-bulk, .model-trend-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.model-trend-count { color: #666c78; font-size: 12px; white-space: nowrap; }
.model-trend-text {
  min-height: 28px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #1a6aff;
  font: inherit;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;

  &:hover:enabled { text-decoration: underline; }
  &:disabled { color: #9d9ea9; cursor: not-allowed; }
}
.model-trend-text:focus-visible, .model-trend-header input:focus-visible {
  outline: 2px solid #1a6aff;
  outline-offset: 2px;
}
.model-trend-dialog {
  box-sizing: border-box;
  width: min(480px, calc(100% - 24px));
  max-height: min(640px, calc(100dvh - 32px));
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: var(--xa-card-background, #fff);
  color: #1f1f21;
  box-shadow: 0 2px 12px rgba(155, 168, 200, .5);

  &[open] { display: flex; flex-direction: column; }
  &::backdrop { background: rgba(0, 0, 0, .3); }
}
.model-trend-header {
  padding: 20px 20px 12px;

  h2 { margin: 0 0 12px; color: #031129; font-size: 18px; font-weight: 600; }
  input {
    box-sizing: border-box;
    width: 100%;
    min-height: 36px;
    padding: 0 10px;
    border: 1px solid #cdd3e3;
    border-radius: 4px;
    background: #fff;
    color: inherit;
    font: inherit;
  }
}
.model-trend-list { min-height: 0; overflow-y: auto; padding: 0 16px 10px; }
.model-trend-option {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 6px 4px;
  border-bottom: 1px solid #ebebed;
  font-size: 13px;
  overflow-wrap: anywhere;
  cursor: pointer;

  &:hover { background: #f6f8fb; }
  &:has(input:disabled) { color: #6f7480; cursor: not-allowed; }
  input { margin: 0; accent-color: #1a6aff; }
}
.model-trend-swatch { width: 9px; height: 9px; border-radius: 50%; }
.model-trend-no-matches { margin: 0; padding: 24px 0; text-align: center; color: #7d7e87; }
.model-trend-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 20px;
  border-top: 1px solid #e1e5ee;
}
.model-trend-bulk { display: flex; margin-top: 2px; }
</style>

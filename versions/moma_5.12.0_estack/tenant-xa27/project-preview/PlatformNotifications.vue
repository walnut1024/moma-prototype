<template>
  <e-dropdown v-if="accountId" class="platform-notifications" trigger="custom" placement="bottom-end"
    :visible="open" :transfer="false" @on-clickoutside="open = false" @keydown.esc="dismiss">
    <button ref="trigger" class="notification-trigger" type="button" :aria-label="label"
      :aria-expanded="open" :aria-controls="panelId" @click="open = !open">
      <e-icon type="bell" :size="20" aria-hidden="true" />
    </button>
    <template #list>
      <section :id="panelId" :aria-labelledby="titleId">
        <h2 :id="titleId">{{ label }}</h2>
        <p v-if="loadFailed" class="notification-status" role="status">
          {{ english ? 'Could not load announcements.' : '暂时无法加载公告' }}
        </p>
        <p v-else-if="!announcements" class="notification-status" role="status">
          {{ english ? 'Loading announcements…' : '正在加载公告…' }}
        </p>
        <p v-else-if="!announcements.length" class="notification-status" role="status">
          <e-icon type="bell" :size="20" aria-hidden="true" />
          {{ english ? 'No announcements' : '暂无公告' }}
        </p>
        <ul v-else class="announcement-list" tabindex="0" :aria-label="english ? 'Announcements' : '平台公告'">
          <li v-for="announcement in announcements" :key="announcement.id">
            <h3>{{ announcement.title }}</h3>
            <p>{{ announcement.body }}</p>
          </li>
        </ul>
      </section>
    </template>
  </e-dropdown>
</template>

<script setup>
import { computed, ref, useId, watch } from 'vue'
import { useRoute } from 'vue-router'
import { marketRequest } from '../tenant-preview/live.js'
import { workspaceState } from './workspaceNavigation'

const props = defineProps({ english: Boolean })
const route = useRoute()
const panelId = useId()
const titleId = useId()
const trigger = ref(null)
const open = ref(false)
const announcements = ref(null)
const loadFailed = ref(false)
const accountId = computed(() => workspaceState.value.identity?.userId)
const label = computed(() => props.english ? 'Notifications' : '通知中心')

watch([() => route.fullPath, () => workspaceState.value.identity?.key], () => { open.value = false })
watch([open, accountId], async ([visible, id], _previous, onCleanup) => {
  announcements.value = null
  loadFailed.value = false
  if (!visible || !id) return
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  try {
    const data = await marketRequest('announcements', undefined, { signal: controller.signal, cache: 'no-store' })
    if (controller.signal.aborted) return
    if (data.accountId === id) announcements.value = data.announcements
    else loadFailed.value = true
  } catch {
    if (!controller.signal.aborted) loadFailed.value = true
  }
})

function dismiss(event) {
  if (!open.value) return
  event.stopPropagation()
  open.value = false
  trigger.value?.focus()
}
</script>

<style scoped>
.platform-notifications { flex: none; }
.notification-trigger {
  display: grid;
  place-items: center;
  inline-size: 40px;
  block-size: 40px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #4e607b;
  cursor: pointer;
}
.notification-trigger:is(:hover, [aria-expanded='true']) {
  background: #eef4ff;
  color: #1757c1;
}
.notification-trigger:focus-visible,
.announcement-list:focus-visible {
  outline: 2px solid #1757c1;
  outline-offset: -2px;
}
.platform-notifications :deep(.haloe-select-dropdown) {
  /* Align both header popovers to the header gutter. */
  inset: calc(100% + 4px) var(--moma-header-gutter) auto auto !important;
  inline-size: min(290px, calc(100dvw - 2 * var(--moma-header-gutter)));
  padding: 0;
  border: 1px solid #e7edf7;
  border-radius: 13px;
  background: #fff;
  box-shadow: 0 12px 34px rgb(19 36 61 / 16%);
  color: #14243d;
}
.platform-notifications h2 {
  margin: 0;
  padding: 14px 16px;
  border-block-end: 1px solid #e7edf7;
  font-size: 14px;
  font-weight: 600;
}
.notification-status {
  display: grid;
  justify-items: center;
  gap: 7px;
  margin: 0;
  padding: 24px 12px;
  color: #4e607b;
}
.announcement-list {
  max-block-size: min(340px, calc(100dvh - var(--moma-header-height) - 62px));
  margin: 0;
  padding: 0 16px;
  overflow: auto;
  overflow-wrap: anywhere;
  overscroll-behavior: contain;
  list-style: none;
}
.announcement-list li { padding-block: 12px; }
.announcement-list li + li { border-block-start: 1px solid #e7edf7; }
.announcement-list h3 { margin: 0 0 4px; font-size: 14px; font-weight: 600; }
.announcement-list p { margin: 0; color: #4e607b; white-space: pre-wrap; }

@media (pointer: coarse) {
  .notification-trigger { inline-size: 44px; block-size: 44px; }
}
</style>

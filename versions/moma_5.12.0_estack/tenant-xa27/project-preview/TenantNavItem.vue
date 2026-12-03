<template>
  <e-tooltip class="tenant-nav__hint" :disabled="!collapsed" :content="label" placement="right" theme="light" transfer>
    <button type="button" class="tenant-nav__item" :class="{ active }" :aria-label="label"
      :aria-current="active ? 'page' : undefined" @click="$emit('select')">
      <span class="workspace-sidebar-icon" :class="icon" aria-hidden="true"></span>
      <span class="tenant-nav__label">{{ label }}</span>
    </button>
  </e-tooltip>
</template>

<script setup>
defineProps({ label: String, icon: String, active: Boolean, collapsed: Boolean })
defineEmits(['select'])
</script>

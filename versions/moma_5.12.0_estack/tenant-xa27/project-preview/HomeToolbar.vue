<template>
  <div class="home-toolbar">
    <ViewScopeTabs />
    <div v-if="$slots.balance" class="home-toolbar-context">
      <slot name="balance" />
    </div>
  </div>
</template>

<script setup>
import ViewScopeTabs from './ViewScopeTabs.vue'
</script>

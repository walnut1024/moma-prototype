<template>
  <span class="project-budget-status" :class="{ 'project-budget-status--inactive': !budget.enabled }">
    <e-tag :color="status.color" :dark="budget.enabled">{{ status.label }}</e-tag>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { projectBudgetStatus } from './demo/budget'

const props = defineProps({ budget: { type: Object, required: true } })
const status = computed(() => projectBudgetStatus(props.budget))
</script>

<style scoped>
.project-budget-status {
  display: inline-flex;
  flex: none;
  color: var(--workspace-text);
  font-weight: 500;
  vertical-align: middle;
}
.project-budget-status--inactive :deep(.haloe-tag) {
  background-color: #e9edf3;
}
.project-budget-status--inactive :deep(.haloe-tag-text) {
  color: #586780;
}
</style>

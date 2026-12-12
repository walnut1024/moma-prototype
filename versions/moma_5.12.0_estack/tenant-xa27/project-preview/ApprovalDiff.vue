<template>
  <e-table v-if="rows.length" :columns="columns" :data="rows" size="small" />
</template>
<script setup>
import { computed } from 'vue'
import { diffRows } from '../tenant-preview/approvals.js'
const props = defineProps({ before: null, after: null })
const rows = computed(() => diffRows(props.before, props.after))
const columns = [
  { title: '变更项', key: 'field', minWidth: 120 },
  { title: '当前值', key: 'before', minWidth: 140 },
  { title: '拟改值', key: 'after', minWidth: 140 }
]
</script>

<template>
  <div class="xa-usage-snapshot">
    <span>{{ $t('explore.statisticsCenter.snapshotUpdatedAt') }}</span>
    <time v-if="timestamp" :datetime="new Date(timestamp).toISOString()">{{ formatted }} {{ $t('explore.statisticsCenter.snapshotTimezone') }}</time>
    <span v-else>—</span>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ timestamp: Number })
const format = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
})
const formatted = computed(() => props.timestamp ? format.format(props.timestamp) : '')
</script>

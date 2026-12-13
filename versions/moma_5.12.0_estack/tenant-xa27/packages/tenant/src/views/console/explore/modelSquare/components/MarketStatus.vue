<template>
  <span v-if="access.status" class="market-status" :data-status="access.status">
    {{ $t(access.status === 'ordered' ? 'explore.modelSquare.ordered' : 'explore.modelSquare.access.' + access.status) }}
  </span>
  <span v-if="access.paused" class="market-status" data-status="paused">{{ $t('explore.modelSquare.access.paused') }}</span>
</template>
<script setup>
defineProps({ access: { type: Object, required: true } })
</script>
<style scoped>
.market-status {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
  background: #f1f3f7;
  color: #505f76;
}
.market-status:is([data-status="ordered"], [data-status="partial"]) { color: #087350; background: #e6f7ee; }
.market-status[data-status="authorized"] { color: #1757c1; background: #eaf2ff; }
.market-status[data-status="paused"] { color: #994507; background: #fff1df; }
.market-status[data-status="upcoming"] { color: #6242a4; background: #f3eeff; }
</style>

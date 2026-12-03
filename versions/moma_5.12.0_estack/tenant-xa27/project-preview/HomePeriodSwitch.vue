<template>
  <div class="home-period-switch" role="group" :aria-label="label">
    <button v-for="days in [7, 3]" :key="days" type="button" :aria-pressed="modelValue === days"
      @click="$emit('update:modelValue', days)">近 {{ days }} 天</button>
  </div>
</template>

<script setup>
defineProps({ modelValue: Number, label: String })
defineEmits(['update:modelValue'])
</script>

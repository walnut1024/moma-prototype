<template>
  <div class="empty">
    <img
      src="@/assets/img/evalNoData.png"
      width="140"
    />
    <div class="info">
      <span class="desc">{{ descText }}</span>
      <e-button
        v-if="showOperation"
        type="text"
        @click="handleClick"
        :loading="loading"
        class="link-text"
        >{{ operateText }}</e-button
      >
      <e-icon
        v-if="showIcon"
        type="skip"
        size="12"
        class="click-item"
        @click="handleClick"
      ></e-icon>
    </div>
  </div>
</template>
<script setup>
defineProps({
  descText: String,
  operateText: String,
  showOperation: {
    type: Boolean,
    default: true
  },
  showIcon: {
    type: Boolean,
    default: true
  },
  loading: {
    type: Boolean,
    default: false
  }
})
const emit = defineEmits(['handleClick'])
const handleClick = () => {
  emit('handleClick')
}
</script>
<style scoped>
.empty {
  margin: 40px 0;
  .info {
    vertical-align: middle;
    font-size: 12px;

    .desc {
      color: #555555;
    }

    .link-text {
      height: auto;
      vertical-align: baseline;
      padding: 0;
      font-size: 12px;
    }
  }
}
</style>

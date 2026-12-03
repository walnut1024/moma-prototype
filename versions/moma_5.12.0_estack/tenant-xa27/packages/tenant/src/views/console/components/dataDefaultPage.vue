<template>
  <div class="console-default-container">
    <div class="console-default-content">
      <img
        :src="info.img"
        alt=""
      />
      <div class="default-title">{{ info.title }}</div>
      <div class="default-tips">{{ info.tips }}</div>
      <div class="default-btn">
        <e-button
          type="primary"
          @click="onToGo"
          id="maas-console-data-icpfile-button"
          >{{ info.btnPrimary }}</e-button
        >
      </div>
    </div>
  </div>
</template>

<script setup>
const emit = defineEmits(['onToHelpCenter', 'onToGo'])
const props = defineProps({
  info: Object
})

const onToHelpCenter = () => {
  emit('onToHelpCenter')
}
const onToGo = () => {
  emit('onToGo')
}
</script>

<style lang="scss" scoped>
.console-default-container {
  height: calc(100vh - 150px);
  min-height: 616px;
  background: #fff;
  padding-top: 60px;
  .default-title {
    font-size: 18px;
    color: #333;
    font-weight: 600;
  }
  .default-tips {
    margin-top: 16px;
    margin-bottom: 20px;
    color: #555;
    font-size: 14px;
  }
  .default-btn {
    display: flex;
  }
}
</style>

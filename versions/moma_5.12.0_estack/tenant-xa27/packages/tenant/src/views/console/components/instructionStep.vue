<template>
  <div class="instruction-step">
    <div class="img">
      <img :src="img" />
    </div>
    <div class="title">
      <span class="num">{{ num }}</span>
      <span class="name">{{ name }}</span>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  name: String,
  num: String,
  img: String
})
</script>

<style scoped lang="scss">
.instruction-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  .img {
    height: 136px;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
    margin-bottom: 15px;
  }
  .title {
    display: flex;
    align-items: center;
    .num {
      font-size: 24px;
      font-weight: 500;
      margin-right: 5px;
      color: #ddd;
    }
    .name {
      font-size: 20px;
      color: #031129;
    }
  }
}
</style>

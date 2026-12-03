<template>
  <div class="introduce-card">
    <div class="title">
      {{ title }}
    </div>
    <div
      class="desc"
      v-if="desc"
    >
      {{ desc }}
    </div>
    <div class="img">
      <img :src="img" />
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  title: String,
  desc: String,
  num: String,
  img: String
})
</script>

<style scoped lang="scss">
.introduce-card {
  width: 100%;
  height: 100%;
  position: relative;
  padding: 20px 0 10px 30px;
  .title {
    font-size: 20px;
    color: #031129;
    font-weight: 500;
  }
  .desc {
    font-size: 14px;
    color: #031129;
    margin-top: 12px;
    width: calc(100% - 120px);
  }
  .num {
    font-size: 40px;
    color: #ddd;
    position: absolute;
    bottom: 0;
    font-weight: 500;
  }
  .img {
    position: absolute;
    bottom: 5px;
    right: 0;
  }
}
</style>

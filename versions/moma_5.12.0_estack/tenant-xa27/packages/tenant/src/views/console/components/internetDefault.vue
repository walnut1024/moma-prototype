<template>
  <div class="abnormal"><div class="main"><div class="detail">{{ redirecting ? '跳转中...' : '' }}</div></div></div>
</template>

<script setup>
import { ref } from 'vue'
const redirecting = ref(true)
const p = window.location.pathname
const hash = window.location.hash
if (hash) {
  window.location.replace('/ecsc/web/moma/console/welcome' + hash)
} else {
  window.history.replaceState(null, '', '/ecsc/web/moma/console/welcome')
  window.location.reload()
}
</script>

<style lang="scss" scoped>
.abnormal {
  height: 100vh;
  overflow: auto;
  background-color: #f6f7fb;
  position: relative;

  .main {
    height: calc(100% - 40px);
    margin: 20px;
    .detail {
      height: 100%;
      min-height: 450px;
      background-color: #fff;
      padding: 80px;
      display: flex;
      flex-direction: column;
      align-items: center;
      img {
        width: 390px;
        height: 192px;
      }
      .abnormal-information {
        text-align: center;
        color: #0f0f10;
        .top {
          margin-top: 40px;
          margin-bottom: 12px;
          font-size: 16px;
          font-weight: 600;
          line-height: normal;
        }
        .tip {
          font-size: 14px;
          font-weight: 400;
          margin-bottom: 10px;
        }
      }
    }
  }
}
</style>

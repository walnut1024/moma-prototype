<template>
  <div class="right-container xa-market-browse">
    <router-view />
  </div>
</template>

<script setup></script>

<style scoped lang="scss">
:global(:is(html, body, #app):has(.xa-market-browse)) {
  min-inline-size: 0;
}

.right-container {
  height: 100%;
}
</style>

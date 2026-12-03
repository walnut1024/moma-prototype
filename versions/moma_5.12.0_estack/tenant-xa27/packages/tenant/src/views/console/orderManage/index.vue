<template>
  <router-view v-slot="{ Component }">
    <keep-alive :include="['orderList']">
      <component :is="Component" />
    </keep-alive>
  </router-view>
</template>
<script setup></script>

<style scoped lang="scss"></style>

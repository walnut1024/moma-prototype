<template>
  <div
    style="margin-top: 10px"
    class="custom-page"
  >
    <slot />
  </div>
</template>

<script></script>
<style scoped lang="scss">
.custom-page {
  :deep(.haloe-page) {
    .haloe-page-item {
      border-radius: 2px;
      margin: 0 3px;
      border: none !important;
    }
    .haloe-page-item-active {
      background-color: #e8f0ff;
    }
    .haloe-page-prev,
    .haloe-page-next {
      border: none;
      background: none;
    }
    .haloe-select-selection {
      border-radius: 2px;
    }
    .haloe-page-options-elevator {
      input {
        border-radius: 2px;
      }
    }
    .page-button-go {
      border-radius: 4px;
    }
  }
}
</style>

<template>
  <div class="subtype-tabs">
    <div class="tab-container">
      <button
        v-for="item in tabs"
        :key="item.type"
        type="button"
        :class="['tab-item', item.active ? 'active' : '']"
        @click="$emit('select', item)"
      >
        {{ item.name }}
      </button>
    </div>
  </div>
</template>

<script setup>
// 子类型页签：横向按钮组，点击通过 select 事件抛出，由父组件维护 active 状态
defineProps({
  // [{ type: string, name: string, active: boolean }]
  tabs: {
    type: Array,
    default: () => []
  }
})

defineEmits(['select'])
</script>

<style lang="scss" scoped>
.subtype-tabs {
  display: inline-block;
  .tab-container {
    box-sizing: border-box;
    width: 100%;
    min-height: 44px;
    padding: 5px;
    background: #f6f7fb;
    display: flex;
    align-items: center;
    border-radius: 8px;
    gap: 4px;

    .tab-item {
      height: 34px;
      flex: 1;
      border: 0;
      padding: 0 6px;
      background: transparent;
      color: #20242d;
      font: inherit;
      font-size: 14px;
      line-height: 1.2;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 6px;
      cursor: pointer;
      text-align: center;
      white-space: nowrap;
      transition:
        color 0.2s ease,
        background-color 0.2s ease,
        box-shadow 0.2s ease;

      &:hover {
        color: #4787ff;
      }

      &.active {
        background: #fff;
        color: #1a6aff;
        font-weight: 400;
        box-shadow: 0 5px 14px rgba(41, 91, 173, 0.08);
      }

      &:focus-visible {
        outline: 2px solid #1a6aff;
        outline-offset: -2px;
      }
    }
  }
}
</style>

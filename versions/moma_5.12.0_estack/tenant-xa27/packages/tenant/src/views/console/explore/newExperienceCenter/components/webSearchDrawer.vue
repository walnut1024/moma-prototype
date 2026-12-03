<template>
  <e-drawer
    v-model="searchDrawer"
    :title="$t('explore.newExperienceCenter.searchResult')"
    width="700"
  >
    <div class="search-content">
      <div
        class="search-item"
        v-for="(item, index) in searchList"
        :key="index"
        @click="onClickSearchLink(item)"
      >
        <div class="search-title">
          <div class="title-text">{{ item.title }}</div>
          <div class="title-icon">{{ index + 1 }}</div>
        </div>
        <div class="search-content">{{ item.snippet }}</div>
      </div>
    </div>
  </e-drawer>
</template>

<script setup>
import { ref, watch } from 'vue'
const searchDrawer = ref(false)
const props = defineProps({
  searchList: Array
})

const onClickSearchLink = (item) => {
  window.open(item.link)
}
watch(
  () => searchDrawer.value,
  () => {
    window.parent.postMessage({ isShowMask: searchDrawer.value })
  }
)
defineExpose({ searchDrawer })
</script>

<style scoped lang="scss">
.search-content {
  .search-item {
    margin-bottom: 20px;
    padding: 10px;
    cursor: pointer;
    .search-name {
      font-size: 14px;
      color: #1f1f1f;
      margin-bottom: 20px;
    }
    .search-title {
      margin-bottom: 10px;
      display: flex;
      .title-text {
        width: calc(100% - 30px);
        margin-right: 10px;
        font-size: 16px;
        color: #1a6aff;
        font-weight: 500;
        text-overflow: ellipsis;
        white-space: nowrap;
        overflow: hidden;
      }
      .title-icon {
        text-align: center;
        line-height: 18px;
        width: 18px;
        height: 18px;
        background: #eff1f7;
        border-radius: 50%;
      }
    }
    .search-content {
      font-size: 14px;
      color: #7d7e87;
      word-wrap: break-word;
      word-break: break-all;
      white-space: break-spaces;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    &:hover {
      background: #f6f7fb;
    }
  }
}
</style>

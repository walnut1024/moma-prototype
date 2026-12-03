<template>
  <section class="xa-list home-hot-models" aria-labelledby="home-hot-title">
    <div class="home-card-heading">
      <h2 id="home-hot-title">热门模型</h2>
      <router-link class="home-inline-link" :to="{ name: 'modelSquareList' }">查看全部</router-link>
    </div>
    <div v-if="models.length" class="home-hot-grid">
      <router-link v-for="model in models" :key="model.modelName" class="home-hot-model"
        :to="{ name: 'modelDetail', query: { modelName: model.modelName } }">
        <div class="home-hot-model-name"><img :src="icon" alt="" /><strong>{{ model.modelName }}</strong></div>
        <p>{{ model.modelDesc }}</p>
        <small v-if="model.providers?.length">服务商：{{ model.providers.map(provider => provider.displayName || provider.providerName).join('、') }}</small>
        <small v-if="model.contextSize" class="home-hot-context">上下文窗口：{{ getContextSizeKLabel(model.contextSize) }}</small>
      </router-link>
    </div>
    <p v-else class="table-empty">暂无热门模型</p>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { queryModelCardList } from '@/api/modelSquare'
import { getContextSizeKLabel } from '@/utils'
import icon from '@/assets/img/agent/agentModelDefault.svg'

const models = ref([])
onMounted(async () => {
  try {
    const result = await queryModelCardList('GLOBAL', {
      pageNo: 1, pageSize: 100, heatSortOrder: 'DESC',
      inputFormats: [], outputFormats: [], modelFamilies: [], providerNames: []
    })
    models.value = (result.dataRows || []).filter(item => item.hot).slice(0, 3)
  } catch {
    models.value = []
  }
})
</script>

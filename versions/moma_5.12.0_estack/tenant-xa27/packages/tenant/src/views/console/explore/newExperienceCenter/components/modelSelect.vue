<template>
  <div class="model-select-compact">
    <e-select
      v-model="inferenceId"
      :placeholder="$t('explore.newExperienceCenter.selectModel')"
      @on-change="onChangeInferenceId"
      :disabled="disabledStatus"
      id="maas-console-experienceCenter-selection"
      size="small"
      style="width: 180px"
    >
      <e-option
        v-for="item in modelList"
        :value="item.inferenceId"
        :key="item.inferenceId"
        :disabled="item.inferenceStatus !== 'RUNNING'"
        :id="`maas-console-experienceCenter-selectitem-${item.modelName}`"
      >
        {{ item.inferenceName + `${item.inferenceStatus !== 'RUNNING' ? $t('explore.newExperienceCenter.deployFirst') : ''}` }}
      </e-option>
    </e-select>
    <e-tooltip
      :content="$t('explore.newExperienceCenter.newConversation')"
      placement="top"
      transfer
    >
      <e-button
        icon="add"
        @click="onAddSession"
        :disabled="disabledStatus"
        size="small"
        id="maas-console-experienceCenter-add-session"
      />
    </e-tooltip>
  </div>
  <!-- <div class="history">
    <div class="select-add">
      <e-select
        style="margin-right: 5px"
        v-model="inferenceId"
        :placeholder="$t('explore.newExperienceCenter.selectModel')"
        @on-change="onChangeInferenceId"
        :disabled="disabledStatus"
        id="maas-console-experienceCenter-selection"
      >
        <e-option
          v-for="item in modelList"
          :value="item.inferenceId"
          :key="item.inferenceId"
          :disabled="item.inferenceStatus !== 'RUNNING'"
          :id="`maas-console-experienceCenter-selectitem-${item.modelName}`"
        >
          {{ item.inferenceName + `${item.inferenceStatus !== 'RUNNING' ? $t('explore.newExperienceCenter.deployFirst') : ''}` }}
        </e-option>
      </e-select>
      <e-tooltip
        :content="$t('explore.newExperienceCenter.newConversation')"
        placement="top"
        transfer
      >
        <e-button
          icon="add"
          @click="onAddSession"
          :disabled="disabledStatus"
          style="width: 36px"
          id="maas-console-experienceCenter-newtalk-button"
        ></e-button>
      </e-tooltip>
    </div>
    <div class="history-title">
      {{ $t('explore.newExperienceCenter.historyRecord') }}
      <div class="divide" />
    </div>
    <div class="search">
      <e-search
        is-enter
        :placeholder="$t('explore.newExperienceCenter.searchHistoryRecord')"
        @on-submit="searchHistory"
        @on-blur="searchHistory"
        @on-clear="searchHistory"
        id="maas-console-experienceCenter-history-input-valve"
      />
    </div>
    <div
      :class="['history-item', 'scroll-wrapper']"
      v-if="historyList.length"
    >
      <div
        v-for="(item, index) in historyList"
        :key="item.sessionId"
        @click="onChangeSession(item)"
        :class="['item', item.active ? 'active' : '', disabledStatus ? 'disabled' : '']"
      >
        <div class="text">{{ item.sessionLabel }}</div>
        <div class="icon">
          <e-icon
            type="delete"
            @click="onDeleteSession($event, item)"
            :id="index === 0 ? 'maas-console-experienceCenter-history-delete-span' : `maas-console-experienceCenter-history-delete-span-${index}`"
          ></e-icon>
        </div>
      </div>
    </div>
    <div
      v-else
      class="noData"
    >
      {{ $t('explore.newExperienceCenter.noHistoryRecord') }}
    </div>
  </div> -->
</template>

<script setup>
import { onMounted, ref, computed } from 'vue'
import { queryHistoryMessages, querySessionList, deleteSession } from '@/api/experience'
import { queryPlatformInferences } from '@/api/modelSquare'
import { useProxy } from '@/utils/vueApis'
import { useRoute } from 'vue-router'
import store from '@/store'
import { useI18n } from 'vue-i18n'

const emit = defineEmits(['updateSessionObj', 'updateMessageList', 'updateServerStatus'])
const route = useRoute()
const { t } = useI18n()
const proxy = useProxy()
const { startLoading, finishLoading, status } = store.loadingStore
const inferenceId = ref('')
const modelList = ref([])
const keywords = ref('')
const historyList = ref([])
const historySessionId = ref('')
const props = defineProps({
  disabledStatus: Boolean
})
const modelId = computed(() => {
  if (inferenceId.value) {
    return modelList.value.find((item) => item.inferenceId === inferenceId.value)?.modelId
  } else {
    return ''
  }
})

const poolId = computed(() => {
  if (inferenceId.value) {
    return modelList.value.find((item) => item.inferenceId === inferenceId.value)?.poolId
  } else {
    return ''
  }
})

const apiUrl = computed(() => {
  if (inferenceId.value) {
    return modelList.value.find((item) => item.inferenceId === inferenceId.value)?.apiUrl
  } else {
    return ''
  }
})

const inferenceName = computed(() => {
  if (inferenceId.value) {
    return modelList.value.find((item) => item.inferenceId === inferenceId.value)?.inferenceName
  } else {
    return ''
  }
})

onMounted(() => {
  emit('updateServerStatus', true, true)
  queryPlatformInferences()
    .then((res) => {
      emit('updateServerStatus', false, !!res.length)
      if (res.length) {
        modelList.value = res
        if (route.query.inferenceId) {
          inferenceId.value = route.query.inferenceId
          const passedInferenceName = route.query.inferenceName
          if (passedInferenceName) {
            const matchedModel = res.find((item) => item.inferenceId === inferenceId.value)
            if (!matchedModel) {
              modelList.value.push({
                inferenceId: inferenceId.value,
                inferenceName: passedInferenceName,
                inferenceStatus: 'RUNNING',
                modelName: passedInferenceName
              })
            }
          }
        } else {
          // 默认优先选择DeepSeek-R1
          const deepSeekItems = res.filter((item) => item.inferenceStatus === 'RUNNING' && item.modelName.includes('DeepSeek-R1'))
          if (deepSeekItems && deepSeekItems.length) {
            inferenceId.value = deepSeekItems[0].inferenceId
          } else {
            // 选择列表第一个
            inferenceId.value = res.filter((item) => item.inferenceStatus === 'RUNNING')[0]?.inferenceId
          }
        }
        queryHistory()
        emit('updateSessionObj', {
          sessionId: '',
          inferenceId: inferenceId.value,
          inferenceName: inferenceName.value,
          modelId: modelId.value,
          poolId: poolId.value,
          apiUrl: apiUrl.value
        })
      }
    })
    .catch(() => {
      emit('updateServerStatus', false, false)
    })
})

const queryHistory = () => {
  querySessionList(keywords.value, 'TEXT').then((res) => {
    historyList.value = res.map((item) => ({
      ...item,
      active: item.sessionId === historySessionId.value
    }))
  })
}

// 创建一个新的会话
const onAddSession = () => {
  if (inferenceId.value) {
    emit('updateSessionObj', {
      sessionId: '',
      inferenceId: inferenceId.value,
      inferenceName: inferenceName.value,
      modelId: modelId.value,
      poolId: poolId.value,
      apiUrl: apiUrl.value
    })
    historyList.value = historyList.value.map((item) => ({
      ...item,
      active: false
    }))
    historySessionId.value = ''
    emit('updateMessageList', [])
  } else {
    proxy.$Message.info(t('explore.newExperienceCenter.selectModelFirst'))
  }
}

const searchHistory = (value) => {
  keywords.value = value
  if (inferenceId.value) {
    queryHistory()
  }
}

// 点击左侧历史记录 弃用
const onChangeSession = (item) => {
  if (historySessionId.value !== item.sessionId) {
    historySessionId.value = item.sessionId
    historyList.value = historyList.value.map((s) => {
      s.active = s.sessionId === historySessionId.value
      return s
    })
    emit('updateSessionObj', {
      sessionId: item.sessionId,
      inferenceId: item.inferenceId,
      inferenceName: inferenceName.value,
      modelId: modelId.value,
      poolId: poolId.value,
      apiUrl: apiUrl.value
    })
    startLoading()
    queryHistoryMessages(item.sessionId)
      .then((res) => {
        finishLoading()
        if (res.length) {
          const messageArray = []
          res.map((item) => {
            messageArray.push({
              ...item,
              role: 'user'
            })
            messageArray.push({
              ...item,
              role: 'answer'
            })
          })
          emit('updateMessageList', messageArray)
        } else {
          emit('updateMessageList', [])
        }
      })
      .catch(() => {
        finishLoading()
        emit('updateMessageList', [])
      })
  }
}

const onChangeInferenceId = () => {
  keywords.value = ''
  historySessionId.value = ''
  queryHistory()
  onAddSession()
}

// 如果是新开会话，发送后，需更新左侧的历史记录
const refreshHistory = (sessionId) => {
  if (!historyList.value.find((s) => s.sessionId === sessionId)) {
    querySessionList(keywords.value, 'TEXT').then((res) => {
      if (res.length) {
        historyList.value = res.map((item) => ({
          ...item,
          active: false
        }))
        historySessionId.value = res[0].sessionId
        historyList.value[0].active = true
      }
    })
  }
}

// 删除历史记录
const onDeleteSession = (event, item) => {
  event.stopPropagation()
  proxy.$Modal.confirm({
    okText: t('common.confirm'),
    title: t('explore.newExperienceCenter.deleteThisRecord'),
    width: 315,
    loading: true,
    cancelText: t('common.cancel'),
    content: t('explore.newExperienceCenter.deleteCannotRecover'),
    onOk: () => {
      return deleteSession(item.sessionId)
        .then(() => {
          proxy.$Message.success(t('explore.newExperienceCenter.deleteSuccess'))
          proxy.$Modal.remove()
          queryHistory()
          // 如果删除的是当前的记录，则新开对话
          if (historySessionId.value === item.sessionId) {
            onAddSession()
          }
        })
        .catch(() => {
          proxy.$Modal.cancelLoading()
        })
    }
  })
}

defineExpose({ refreshHistory })
</script>

<style scoped lang="scss">
.model-select-compact {
  display: flex;
  align-items: center;
  gap: 8px;

  :deep(.e-select) {
    width: 180px;
  }
}
.history {
  height: 100%;
  .select-add {
    display: flex;
    justify-content: space-between;
    margin-bottom: 40px;
    padding-left: 20px;
    padding-right: 15px;
  }
  .search {
    padding: 0 20px;
    margin-bottom: 10px;
  }
  :deep(.haloe-select-selection) {
    width: 207px;
  }
  :deep(.haloe-btn),
  :deep(.haloe-input) {
    border-radius: 16px;
  }
  .history-title {
    color: #555;
    font-size: 14px;
    margin-bottom: 15px;
    display: flex;
    align-items: center;
    padding: 0 20px;
    .divide {
      height: 1px;
      background: #bbb;
      flex: 1;
      margin-left: 10px;
    }
  }
  .history-item {
    overflow-y: auto;
    height: calc(100% - 145px);
    .item {
      font-size: 12px;
      color: #555;
      cursor: pointer;
      width: 100%;
      height: 30px;
      line-height: 30px;
      padding: 0 20px;
      display: flex;
      align-items: center;
      .text {
        text-overflow: ellipsis;
        white-space: nowrap;
        overflow: hidden;
        margin-right: 10px;
        flex: 1;
      }
      .icon {
        height: 100%;
        display: none;
      }
      &:hover {
        background: #eaf2ff;
        .icon {
          display: block;
          margin-left: auto;
          &:hover {
            color: #337dff;
          }
        }
      }
      &.active {
        color: #337dff;
      }
      &.disabled {
        cursor: not-allowed;
        pointer-events: none;
        opacity: 0.5;
      }
    }
  }
  .noData {
    padding: 0 20px;
    text-align: center;
    color: #555;
  }
}
</style>

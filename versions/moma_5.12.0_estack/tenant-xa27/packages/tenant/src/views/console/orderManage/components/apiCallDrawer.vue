<template>
  <e-drawer
    v-model="apiCallVisible"
    :title="$t('orderManage.common.quickConfig')"
    width="800"
    @on-close="handleClose"
    class-name="params-drawer"
  >
    <div class="apiCall-wrapper">
      <div>
        <div class="title">
          <div class="border" />
          {{ $t('orderManage.apiCallDrawer.modelName') }}
        </div>
        <div class="api-url-wrapper">
          <div class="api-url-value">
            <div>{{ $t('orderManage.apiCallDrawer.specifyInConfig') }}</div>
            <br />
            <span>
              <span class="url">
                cm-code-latest
                <e-tooltip
                  :content="$t('common.copy')"
                  transfer
                  placement="top"
                >
                  <img
                    class="copy-icon"
                    :src="copyIcon"
                    @click.stop="handleCopyApiUrl('cm-code-latest')"
                  />
                </e-tooltip>
              </span>
              {{ $t('orderManage.apiCallDrawer.orUseModelName') }}
              <span
                class="api-style"
                @click="goToHelp"
              >
                {{ $t('orderManage.codingPlan.configGuide') }}
              </span>
            </span>
          </div>
        </div>
      </div>
      <div style="margin-bottom: 20px">
        <div class="title">
          <div class="border" />
          {{ $t('orderManage.apiCallDrawer.requestUrl') }}
        </div>
        <div class="text-info">
          {{ $t('orderManage.codingPlan.supportToolsAlert')
          }}<span
            class="api-style"
            @click="goToHelp"
          >
            {{ $t('orderManage.codingPlan.configGuide') }}
          </span>
        </div>
        <div class="api-url-wrapper">
          <div class="api-url-value">
            <span>
              {{ $t('orderManage.apiCallDrawer.openaiProtocol') }}
              <span class="url">
                {{ config.codingPlan?.url?.[currentPoolId]?.OPENAI }}
                <e-tooltip
                  :content="$t('common.copy')"
                  transfer
                  placement="top"
                >
                  <img
                    class="copy-icon"
                    :src="copyIcon"
                    @click.stop="handleCopyApiUrl(config.codingPlan?.url?.[currentPoolId]?.OPENAI)"
                  />
                </e-tooltip>
              </span>
            </span>
          </div>
          <div class="api-url-value">
            <span>
              {{ $t('orderManage.apiCallDrawer.anthropicProtocol') }}
              <span class="url">
                {{ config.codingPlan?.url?.[currentPoolId]?.ANTHROPIC }}
                <e-tooltip
                  :content="$t('common.copy')"
                  transfer
                  placement="top"
                >
                  <img
                    class="copy-icon"
                    @click.stop="handleCopyApiUrl(config.codingPlan?.url?.[currentPoolId]?.ANTHROPIC)"
                  />
                </e-tooltip>
              </span>
            </span>
          </div>
        </div>
      </div>
      <div>
        <div class="title">
          <div class="border" />
          {{ $t('orderManage.apiCallDrawer.getApiKey') }}
        </div>
        <div class="text-info">
          {{ $t('orderManage.apiCallDrawer.apiKeyTip') }}
        </div>
        <apiKeyTable :table-data="tableData.slice(0, 3)" />
        <div
          @click.stop="onGoApiKey"
          class="api-key-style"
        >
          {{ $t('orderManage.apiCallDrawer.viewAllApiKey') }}
          <e-icon
            type="skip"
            style="vertical-align: baseline"
          >
          </e-icon>
        </div>
      </div>
    </div>
  </e-drawer>
</template>

<script setup>
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref, nextTick, defineExpose, computed, defineProps, onMounted, defineEmits, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { queryApiKeyList } from '@/api/experience'
import store from '@/store'
import { useRoute } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
import apiKeyTable from '@/views/console/explore/newExperienceCenter/components/apiKeyTable.vue'
import useClipboard from 'vue-clipboard3'
const { t } = useI18n()
const { toClipboard } = useClipboard()
const config = useAppConfig()
const { userInfo } = store.userStore
const route = useRoute()
const proxy = useProxy()
const apiCallVisible = ref(false)
const tableData = ref([])
const currentPoolId = ref('CIDC-RP-48')
const emit = defineEmits(['goToHelp', 'goToApikey'])
const onGoApiKey = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.apikeyManage)}?poolId=${route.query.poolId}&from=maas`, '_blank')
}

const handleCopyApiUrl = (url) => {
  toClipboard(url)
  proxy.$Message.success(t('common.copySuccess'))
}

const currentUserName = computed(() => store.user.userInfo.username)
const handleQueryApiKeyList = () => {
  queryApiKeyList(false).then((res) => {
    // 兼容 API 返回数组或 { list: [], total: 0 } 两种格式
    const list = Array.isArray(res) ? res : res?.list || []
    list.forEach((item) => {
      if (tableData.value.length > 0) {
        let historyKey = tableData.value.find((el) => el.id === item.id)
        item.isEncript = historyKey ? historyKey.isEncript : true
      } else {
        item.isEncript = true
      }
    })
    tableData.value = list.filter((item) => item.creatorStatus !== 'DISABLED')
  })
}

const handleClose = () => {
  apiCallVisible.value = false
  window.parent.postMessage({ isShowMask: false })
}

watch(
  () => apiCallVisible.value,
  () => {
    window.parent.postMessage({ isShowMask: apiCallVisible.value })
  }
)
const goToHelp = () => {
  emit('goToHelp')
}
const goToApikey = () => {
  emit('goToApikey')
}
onMounted(() => {
  handleQueryApiKeyList()
})
defineExpose({
  apiCallVisible,
  setPoolId: (id) => {
    currentPoolId.value = id
  }
})
</script>
<style scoped lang="scss">
.api-key-style {
  margin-top: 10px;
  cursor: pointer;
  color: rgb(26, 106, 255);
  font-size: 12px;
  width: 120px;
}
.api-style {
  cursor: pointer;
  color: rgb(26, 106, 255);
}
.model-name-wrapper {
  padding: 16px 24px;
  background: #fafbfd;
  border-radius: 4px;
  margin-top: 8px;
  font-size: 14px;
  .api-url-value {
    word-break: break-all;
    height: 26px;
    .url {
      padding: 4px 8px;
      margin-left: 10px;
      background: #f0f2fa;
      .copy-icon {
        width: 16px;
        height: 16px;
        margin-left: 5px;
        margin-bottom: -3px;
        cursor: pointer;
        content: url('@/assets/img/experience/newCopy.svg');
        &:hover {
          content: url('@/assets/img/experience/newCopyHover.svg');
        }
      }
    }
  }
}
.api-url-wrapper {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 24px;
  background: #fafbfd;
  border-radius: 4px;
  margin-top: 8px;
  font-size: 14px;
  .api-url-value {
    word-break: break-all;
    display: flex;
    align-items: center;
    height: 26px;
    .url {
      padding: 4px 8px;
      margin-left: 10px;
      background: #f0f2fa;
      .copy-icon {
        width: 16px;
        height: 16px;
        margin-left: 5px;
        margin-bottom: -3px;
        cursor: pointer;
        content: url('@/assets/img/experience/newCopy.svg');
        &:hover {
          content: url('@/assets/img/experience/newCopyHover.svg');
        }
      }
    }
  }
}
.apiCall-wrapper {
  position: relative;
  height: 100%;
}
.text-info {
  font-size: 14px;
  color: rgb(125, 126, 135);
  line-height: 22px;
  padding-top: 0;
}

.title {
  display: flex;
  align-items: center;
  font-size: 16px;
  font-weight: 500;
  color: rgb(31, 31, 33);
  .border {
    height: 18px;
    width: 4px;
    background: rgb(26, 106, 255);
    margin-right: 10px;
  }
}
:deep(.cluster-table) {
  width: 100%;
}
</style>

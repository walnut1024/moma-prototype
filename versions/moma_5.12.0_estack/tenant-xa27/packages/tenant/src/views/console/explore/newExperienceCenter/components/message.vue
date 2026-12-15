<template>
  <div class="message">
    <div
      v-if="messageList.length === 0"
      class="empty-talk"
    >
      <img src="@/assets/img/experience/empty-talk.svg" />
      <span>{{ $t('explore.newExperienceCenter.messageNotStarted') }}</span>
      <span>{{ $t('explore.newExperienceCenter.messageClickToStart') }}</span>
    </div>
    <div
      v-for="(item, index) in messageList"
      :key="index"
      class="message-item"
    >
      <!-- 清除上下文提示 -->
      <div
        v-if="item.role === 'clear-context'"
        class="divider-text context-cleared"
      >
        {{ $t('explore.newExperienceCenter.messageContextCleared') }}
      </div>
      <!-- 用户消息 -->
      <div
        class="item-content user-content"
        v-else-if="item.role === 'user'"
      >
        <div class="dialogue question">
          <!-- <div v-if="item.uploadList?.length" class="upload-list">
            <div
              class="file-item"
              v-for="(file, idx) in item.uploadList"
              :key="idx + file.fileName"
            >
              <DocumentCard
                :file="file"
                style="background: #f6f7fb"
              />
            </div>
          </div> -->
          <div
            v-if="item.attachments?.length"
            class="upload-list"
          >
            <div
              class="file-item"
              v-for="file in item.attachments"
              :key="file.fileId"
            >
              <DocumentCard
                :file="file"
                style="background: #f6f7fb"
              />
            </div>
          </div>
          <div class="question-prompt">
            <pre class="desc">{{ item.prompt }}</pre>
          </div>
        </div>
      </div>

      <div
        class="item-content answer-content"
        v-else
      >
        <div class="dialogue answer">
          <div
            class="smart-route-model"
            v-if="item.selectModel"
          >
            <img
              src="@/assets/img/experience/smart-route.svg"
              :alt="$t('explore.newExperienceCenter.messageSmartRouteAlt')"
              style="width: 20px"
            />
            {{ $t('explore.newExperienceCenter.messageRouteModelName') }}{{ getModelName(item.selectModel) }}
          </div>
          <div
            class="show-deep search"
            v-if="item.showWebSearch"
            @click="onShowSearchInfo(item)"
          >
            <img
              src="@/assets/img/webSearch.svg"
              alt=""
              class="web-search-icon"
            />
            <span>{{ $t('explore.newExperienceCenter.searchedPages', { count: item.searchContents && item.searchContents.length }) }}</span>
            <e-icon
              type="chevron-right"
              size="14"
            />
          </div>

          <img
            src="@/assets/img/govStartLoading.svg"
            v-if="!item.sentence && item.showStartLoading"
          />

          <!-- 深度思考状态 -->
          <div
            v-if="item.showDeepThink"
            class="show-deep"
            @click="onShowDeepInfo(index, item)"
          >
            <img src="@/assets/img/experience/new-deepthink.svg" />
            <span v-if="item.deepThinkLoading">{{ $t('explore.newExperienceCenter.thinking') }}</span>
            <span v-if="!item.deepThinkLoading">
              {{ $t('explore.newExperienceCenter.deepThinkComplete')
              }}<span v-if="item.deepThinkTime !== undefined && item.deepThinkTime > 0">{{
                $t('explore.newExperienceCenter.thinkTime', { time: item.deepThinkTime })
              }}</span>
            </span>
            <e-icon
              :type="item.expandDeepThink ? 'caret-up1' : 'caret-down1'"
              color="#999999"
            />
          </div>
          <!-- 深度思考内容 -->
          <div
            class="deep-info"
            v-if="item.expandDeepThink"
          >
            <Preview :text="item.deepThinkContent" />
          </div>
          <!-- 回答内容 -->
          <Preview
            :text="
              String(item.sentence ?? '').replace($t('explore.newExperienceCenter.systemError'), $t('explore.newExperienceCenter.experienceBusy'))
            "
          />
          <!-- 加载状态 -->
          <img
            src="@/assets/img/govBtnLoading.svg"
            v-if="item.deepThinkLoading || item.showDotLoading"
            width="16px"
          />
          <div
            class="knowledge-list"
            v-if="item.showKnowledge"
          >
            <div class="knowledge-title">
              <img src="@/assets/img/experience/knowledgeBase.svg" />
              <span>{{ $t('explore.newExperienceCenter.referenceKnowledge', { count: item.knowledgeList.length }) }}</span>
            </div>
            <div class="knowledge-body">
              <div
                class="knowledge-item"
                v-for="(knowledge, index) in item.knowledgeList"
                :key="index"
              >
                <img src="@/assets/img/experience/knowledge-icon.svg" />
                {{ knowledge.replace(/"(?![^"]*"[^"]*")/g, '') }}
              </div>
            </div>
          </div>
          <!-- 停止生成提示 -->
          <div
            class="stop-generate"
            v-if="item.showStopGenerate"
          >
            {{ $t('explore.newExperienceCenter.stopGenerateLabel') }}
          </div>
          <div
            class="btn-group"
            v-if="item.showBtnGroup"
          >
            <div
              @click="onClickCopy(item)"
              class="message-operation"
              v-if="item.sentence || item.deepThinkContent"
            >
              <e-icon
                type="copy"
                size="16"
              />
              <span>{{ $t('explore.newExperienceCenter.copy') }}</span>
            </div>
            <div
              @click="onClickReAnswer(item)"
              class="message-operation"
              :inert="readOnly"
              v-if="index === messageList.length - 1"
            >
              <SvgIcon
                name="reGenerate"
                :width="16"
                :height="16"
                color="#5C6A87"
              />
              <span>{{ $t('explore.newExperienceCenter.regenerate') }}</span>
            </div>
          </div>
          <div
            class="token-group"
            v-if="item.showToken"
          >
            <div class="token-item">
              {{ $t('explore.newExperienceCenter.firstToken') }}
              <span style="color: rgb(31, 31, 33); margin-left: 5px">{{ (item.firstTokenTime * 0.001).toFixed(2) }}</span
              >s
            </div>
            <div class="token-item">
              {{ $t('explore.newExperienceCenter.output') }} <span style="color: rgb(31, 31, 33); margin-left: 5px">{{ item.averageToken }}</span
              >tokens/s
            </div>
            <div class="token-item">
              {{ $t('explore.newExperienceCenter.totalTime') }}<span style="color: rgb(31, 31, 33); margin-left: 5px">{{ item.totalTime }}</span
              >s
            </div>
            <div class="token-item">
              {{ $t('explore.newExperienceCenter.totalCall') }}
              <span style="color: rgb(31, 31, 33); margin-left: 5px">{{ item.promptTokens + item.completionTokens }}</span
              >tokens
              <e-tooltip
                transfer
                theme="light"
                placement="top"
                max-width="529"
                transfer-class-name="token-tooltip"
              >
                <e-icon
                  type="info-circle"
                  style="cursor: pointer; margin-left: 5px"
                >
                </e-icon>
                <template #content>
                  <div style="padding: 5px">
                    <p style="color: rgb(31, 31, 33); font-weight: 500; font-size: 14px">{{ $t('explore.newExperienceCenter.tokensCallDesc') }}</p>
                    <p style="margin: 10px 0">
                      <span
                        style="
                          display: inline-block;
                          color: rgb(92, 106, 135);
                          background-color: rgb(225, 229, 238);
                          padding: 4px 8px;
                          border-radius: 4px;
                        "
                        >{{ $t('explore.newExperienceCenter.currentRoundTokens') }}</span
                      >
                      =
                      <span
                        style="
                          display: inline-block;
                          color: rgb(92, 106, 135);
                          background-color: rgb(225, 229, 238);
                          padding: 4px 8px;
                          border-radius: 4px;
                        "
                        >{{ $t('explore.newExperienceCenter.inputTokens') }}</span
                      >
                      +
                      <span
                        style="
                          display: inline-block;
                          color: rgb(92, 106, 135);
                          background-color: rgb(225, 229, 238);
                          padding: 4px 8px;
                          border-radius: 4px;
                        "
                        >{{ $t('explore.newExperienceCenter.outputTokens') }}</span
                      >
                    </p>
                    <li>{{ $t('explore.newExperienceCenter.inputTokensInclude') }}</li>
                    <li>{{ $t('explore.newExperienceCenter.tokenCalcDesc') }}</li>
                    <li>
                      {{ $t('explore.newExperienceCenter.tokenCalcDesc')
                      }}<span
                        @click="goToComputer"
                        style="color: rgb(26, 106, 255); cursor: pointer"
                        >{{ $t('explore.newExperienceCenter.tokenCalculator') }}</span
                      >
                    </li>
                  </div>
                </template>
              </e-tooltip>
            </div>
          </div>
        </div>
      </div>
    </div>

    <WebSearchDrawer
      ref="webSearchDrawerRef"
      :search-list="searchList"
    />
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { nextTick, ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Preview from './preview.vue'
import DotLoading from '@/assets/img/dotLoading.svg'
import { useProxy } from '@/utils/vueApis'
import useClipboard from 'vue-clipboard3'
import WebSearchDrawer from './webSearchDrawer.vue'
import { getFileIcon } from '@/views/console/constants'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import DocumentCard from '@/views/console/components/documentCard.vue'
import { useRoute } from 'vue-router'
const config = useAppConfig()
const { toClipboard } = useClipboard()
const emit = defineEmits(['onShowDeepInfo', 'clickReAnswer'])
const { t } = useI18n()
const proxy = useProxy()
const route = useRoute()
const webSearchDrawerRef = ref()
const props = defineProps({
  readOnly: Boolean,
  messageList: Array,
  uploadList: Array,
  alternativeModels: Array
})
const searchList = ref([])
const dotString = `<span class="dot-loading"><img src="${DotLoading}" /></span>`
const validUploadList = computed(() => {
  return props.uploadList.filter((item) => item.isValidFile)
})
const onShowDeepInfo = (index, item) => {
  emit('onShowDeepInfo', index, item)
}

const onClickReAnswer = (item) => {
  emit('clickReAnswer', item)
}

const onClickCopy = async (item) => {
  await toClipboard(item.sentence || ' ')
  proxy.$Message.success(t('explore.common.copySuccess'))
}

const onShowSearchInfo = (item) => {
  if (item.searchContents && item.searchContents.length) {
    searchList.value = item.searchContents
    webSearchDrawerRef.value.searchDrawer = true
    nextTick(() => {
      document.querySelector('.haloe-drawer-body').scrollTo(0, 0)
    })
  }
}
// Token 计算器：优先 config.TOKEN_CALCULATOR_URL，未配置时跳本平台 tokenCalculator 页面
const tokenCalculatorUrl = computed(() => config?.TOKEN_CALCULATOR_URL || `${window.location.origin}/estack/web/moma/console/tokenCalculator`)

const goToComputer = () => {
  const sep = tokenCalculatorUrl.value.includes('?') ? '&' : '?'
  window.open(`${tokenCalculatorUrl.value}${sep}poolId=${route.query.poolId || ''}&from=maas`, '_blank')
}

const getModelName = (val) => {
  const name = props.alternativeModels.find((item) => item.toLowerCase() === val.toLowerCase())
  return name || val
}
</script>

<style scoped lang="scss">
.message-operation[inert] { opacity: .45; pointer-events: none; }
.message {
  display: flex;
  flex-direction: column;
  min-height: 100%;
}
.empty-talk {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  img {
    width: 140px;
    height: 140px;
  }
  span {
    color: #7d7e87;
  }
}
.message-item {
  margin-bottom: 36px;
  background: transparent;
  .item-content {
    // 左间距:内容:右间距 = 1:4:1，配合 margin: 0 auto 居中
    width: calc(100% * 2 / 3);
    margin: 0 auto;
    display: flex;
    &.user-content {
      margin: auto;
      .desc {
        line-height: 20px;
        font-size: 16px;
        color: #1f1f21;
        white-space: pre-wrap;
        width: fit-content;
        border-top-left-radius: 12px;
        border-top-right-radius: 12px;
        border-bottom-left-radius: 12px;
        max-width: 100%;
        padding: 10px 10px;
        margin: 0 0 0 30px;
        background-color: rgb(232, 240, 255);
      }
      .question-icon {
        margin: 0px;

        img {
          width: 30px;
          height: 32px;
        }
      }
    }
    &.answer-content {
      border-radius: 12px;
      :deep(.github-markdown-body) {
        font-size: 16px;
      }
      .answer-icon {
        margin-right: 0;

        img {
          width: 40px;
          height: 40px;
        }
      }
      .dialogue.answer {
        background: transparent;
        box-shadow: none;
        position: relative;
      }
    }
  }
  .dialogue {
    background: #fff;
    box-shadow: 1px 1px 6px 0px rgba(217, 217, 217, 1);
    border-radius: 4px;
    width: 100%;
    word-wrap: break-word;
    word-break: break-all;
    overflow: hidden;

    &.question {
      display: flex;
      flex-direction: column;
      justify-content: right;
      background: transparent;
      box-shadow: none;
    }
    pre {
      width: 100%;
      white-space: break-spaces;
    }
    .stop-generate {
      color: #7d7e87;
      width: fit-content;
      font-size: 14px;
    }
    .show-deep {
      font-size: 14px;
      border-radius: 20px;
      background: #f6f7fb;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      width: fit-content;
      height: 36px;
      padding: 8px 20px;
      margin-bottom: 12px;
      color: rgb(31, 31, 33);
      &.search {
        &:hover {
          color: #1a6aff;
          background: #eff1f7;

          .web-search-icon {
            content: url('@/assets/img/webSearchHover.svg');
          }
        }
      }

      img {
        margin-right: 5px;
      }

      i {
        margin-left: 5px;
      }
    }
    .deep-info {
      color: #8b8b8b;
      margin-bottom: 10px;
      padding-left: 13px;
      position: relative;
      border-left: 1px solid #e1e5ee;

      :deep(.github-markdown-body) {
        font-size: 14px !important;
        p {
          color: #8b8b8b;
        }
      }
    }
  }
  .knowledge-list {
    margin-top: 10px;
    .knowledge-title {
      font-size: 14px;
      color: rgb(92, 106, 135);
    }
    .knowledge-body {
      margin-top: 10px;
      padding: 10px 15px;
      color: rgb(92, 106, 135);
      font-size: 12px;
      background-color: rgba(242, 245, 255, 0.8);
      border-radius: 4px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      .knowledge-item {
        display: flex;
        align-items: center;
        gap: 5px;
      }
    }
  }
  .btn-group {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    font-size: 14px;
    bottom: 12px;
    left: 24px;
    margin-top: 4px;
    width: 100%;
    .message-operation {
      height: 28px;
      display: flex;
      align-items: center;
      cursor: pointer;
      color: #5c6a87;
      margin-right: 10px;
      padding: 0 6px;
      border-radius: 4px;
      &:hover {
        background-color: #f6f7fb;
      }
      i,
      svg {
        margin-right: 5px;
      }
    }
  }
  &:last-child {
    margin-bottom: 0;
  }
  .token-group {
    display: flex;
    flex-wrap: wrap; // 允许换行避免压缩
    gap: 8px; // 减小间距，适应窄容器
    align-items: center;
    margin-top: 12px;
    margin-bottom: 0;
    min-width: 0; // 允许flex子项收缩
    .token-item {
      padding: 2px 8px; // 减小内边距，节省空间
      display: flex;
      justify-content: center;
      align-items: center;
      height: 20px; // 减小高度
      min-width: fit-content; // 保证内容不被过度压缩
      color: rgb(125, 126, 135);
      font-size: 11px; // 稍微减小字体
      background-color: rgb(245, 248, 255);
      border-radius: 45px;
      white-space: nowrap; // 防止文字换行
      flex-shrink: 0; // 防止被过度压缩
    }

    // 在多模型布局中，当容器宽度小于400px时进一步优化
    @media (max-width: 400px) {
      gap: 4px;
      .token-item {
        padding: 1px 6px;
        height: 18px;
        font-size: 10px;
      }
    }
  }
  .token-use {
    display: inline-block;
    color: rgb(92, 106, 135);
    background-color: rgb(225, 229, 238);
    padding: 4px 8px;
    border-radius: 4px;
  }
}
.divider-text {
  display: flex;
  align-items: center;
  color: rgb(125, 126, 135);
  font-size: 12px;
  text-align: center;
  margin: 16px 0;

  &.context-cleared {
    margin: 16px 0 0 0; // 顶部间距16px，底部间距0
    padding: 8px 16px;
    border-radius: 4px;
  }
}
.divider-text::before,
.divider-text::after {
  content: '';
  flex: 1;
  height: 1.3px;
  background-color: #e5e7eb;
  margin: 0 auto;
}
:deep(.dot-loading) {
  display: inline-block;

  img {
    background: none;
    margin-bottom: -5px;
  }
}
:deep(.github-markdown-body) {
  padding: 0;

  p {
    color: #1f1f21;
  }

  pre {
    margin-bottom: 0;
  }

  hr {
    height: 1px;
  }
}

:deep(.citation) {
  display: inline-block;
  min-width: 18px;
  height: 18px;
  line-height: 18px;
  background: #eff1f7;
  color: #1f1f21;
  text-align: center;
  border-radius: 18px;
  margin: 0 5px;
  padding: 0 2px;
  font-size: 12px;
  cursor: pointer;
}
:deep(.search-tooltip) {
  position: relative;
  display: inline-block;

  .tooltiptext {
    visibility: hidden;
    width: 380px;
    border: 1px solid rgb(255, 255, 255);
    border-radius: 4px;
    box-shadow: 1px 1px 7px 0px rgb(217, 217, 217);
    background: rgb(255, 255, 255);
    color: #1f1f21;
    text-align: center;
    padding: 12px;
    position: absolute;
    z-index: 999;
    bottom: 135%;
    left: 50%;
    margin-left: -190px;
    opacity: 0;
  }

  &:hover .tooltiptext {
    visibility: visible;
    opacity: 1;
  }
}

.upload-list {
  display: flex;
  flex-wrap: wrap;
  justify-content: right;
}
.question-prompt {
  display: flex;
  flex-wrap: wrap;
  justify-content: right;
}
.file-item {
  display: flex;
  align-items: center;
  margin-right: 10px;
  margin-bottom: 10px;
  padding: 8px;
  border-radius: 6px;
}

.file-item:nth-child(3n) {
  margin-right: 0;
}

.smart-route-model {
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  gap: 12px;
  height: 36px;
  width: fit-content;
  padding: 8px 12px;
  border-radius: 8px;
  background: #eff1f7;
  font-size: 14px;
  color: #1f1f21;
}
</style>

<template>
  <div :class="['session', { 'multi-model': props.sessionObj?.length > 1, 'is-welcome': !messageListMap[0]?.length }]">
    <div class="multimodel-info-wrapper">
      <div
        v-if="props.sessionObj?.length == 0"
        class="model-info-container"
      >
        <!-- 已开通模型服务：显示可点击的选择按钮，点击打开模型选择弹窗 -->
        <div
          v-if="hasInit || hasSigned"
          class="model-select-container"
        >
          <div
            class="model-select-btn"
            @click="openModelSelect"
          >
            <div>{{ $t('explore.newExperienceCenter.selectModel') }}</div>
          </div>
        </div>
        <!-- 未开通模型服务：显示提示 -->
        <div
          v-else
          class="wrap-subscribe"
        >
          <e-tooltip
            theme="light"
            placement="top"
          >
            <div class="model-select-container">
              <div class="model-select-btn">
                <div>{{ $t('explore.newExperienceCenter.selectModel') }}</div>
              </div>
            </div>
            <template #content>
              <img
                style="margin-right: 10px"
                src="@/assets/img/experience/system-info.png"
              />
              <div>
                <p>
                  {{ $t('explore.newExperienceCenter.notOpenedYet') }}
                  <span
                    style="color: rgb(26, 106, 255); cursor: pointer; font-weight: 500"
                    @click="goSubscribeLink"
                  >
                    {{ $t('explore.newExperienceCenter.goPurchase')
                    }}<e-icon
                      style="vertical-align: middle"
                      type="skip"
                      size="14"
                      color="rgb(26, 106, 255)" /></span
                  >{{ $t('explore.newExperienceCenter.afterPurchaseUse') }}
                </p>
              </div>
            </template>
          </e-tooltip>
        </div>
      </div>
      <div
        v-for="(model, index) in props.sessionObj"
        :key="index"
        class="model-info-container"
      >
        <div class="model-select-container">
          <div
            class="model-select-btn"
            @mouseenter="showModelInfo = true"
            @mouseleave="showModelInfo = false"
            @click="editModelSelect(index)"
          >
            <img
              v-if="getModelIcon(model.inferenceName || getDefaultModelName())"
              :src="getModelIcon(model.inferenceName || getDefaultModelName())"
              class="model-icon"
              alt="模型图标"
            />
            <div
              class="model-name"
              :style="{
                marginLeft: getModelIcon(model.inferenceName || getDefaultModelName()) ? '8px' : '0',
                width: getModelIcon(model.inferenceName || getDefaultModelName()) ? 'calc(100% - 60px)' : 'calc(100% - 40px)'
              }"
            >
              <CheckEllipsis :content="model.inferenceName || getDefaultModelName()" />
            </div>
            <div
              v-if="isSmartRoute && model.strategy"
              class="smart-route-strategy"
            >
              {{ strategyMap[model.strategy] || model.strategy }}
            </div>
            <e-icon
              type="chevron-down"
              :size="14"
              style="margin-left: 8px"
            >
            </e-icon>
          </div>
          <button
            v-if="!model.disabled && !isSmartRoute && !sharedHistory"
            type="button"
            class="model-params-button"
            :aria-label="$t('explore.newExperienceCenter.paramsConfig')"
            :title="$t('explore.newExperienceCenter.paramsConfig')"
            :disabled="buttonLoading"
            @click="onShowParams(index)"
          >
            <img src="@/assets/img/experience/talkParams.svg" alt="" />
          </button>
          <!-- 暂时隐藏智能路由相关功能，后续放开注释 -->
          <div
            v-if="false && smartRouteMenuEnabled && isSmartRouteWhite && props.sessionObj?.length === 1"
            @click="toggleSmartRouter"
            style="cursor: pointer"
          >
            <div
              v-if="isSmartRoute"
              class="smart-router-btn"
            >
              <img
                src="@/assets/img/experience/smart-route-close.svg"
                alt="关闭智能路由"
                style="width: 15px"
              />
              <div>{{ $t('explore.newExperienceCenter.modelTalkCloseSmartRoute') }}</div>
            </div>
            <div
              v-else
              class="smart-router-btn"
            >
              <img
                src="@/assets/img/experience/smart-route.svg"
                alt="智能路由"
                style="width: 15px"
              />
              <div>{{ $t('explore.newExperienceCenter.modelTalkSmartRoute') }}</div>
            </div>
          </div>
        </div>

        <div class="action-buttons inner-action-button">
          <div
            class="action-button history-session-btn"
            v-if="!(isSmartRoute ? smartRouteSendDisabled : model.disabled) && showApiCallButton"
            @click="openApiCallDrawer(index)"
            :class="{ disabled: buttonLoading }"
          >
            <e-tooltip
              :content="$t('explore.newExperienceCenter.apiCall')"
              placement="top"
              transfer
            >
              <img
                src="@/assets/img/experience/apiCall.svg"
                alt="API调用"
                style="height: 13px"
              />
            </e-tooltip>
          </div>
          <div
            v-if="multimodelCompare"
            class="action-button history-session-btn"
            @click="removeModel(index)"
            :class="{ disabled: buttonLoading }"
          >
            <e-tooltip
              :content="$t('explore.newExperienceCenter.modelTalkRemoveModel')"
              placement="top"
              transfer
            >
              <e-icon
                type="close"
                size="18"
                color="rgb(92, 106, 135)"
              >
              </e-icon
            ></e-tooltip>
          </div>
          <slot v-if="index === 0" name="toolbar" />
        </div>
      </div>
    </div>
    <div
      :class="['session-wrap', 'scroll-wrapper']"
      ref="sessionWrap"
    >
      <RouterWelcom
        v-if="isSmartRoute && props.sessionObj?.length > 0 && messageListMap[0].length === 0"
        :key="props.sessionObj[0].inferenceId + props.sessionObj[0]?.alternativeModels?.join(',')"
        :alternative-models="props.sessionObj[0].alternativeModels || []"
        :route-type="enableRuleRoute && props.sessionObj[0].domainType === 'ruleRoute' ? 'ruleRoute' : 'smartRoute'"
      />
      <Welcome v-else-if="!messageListMap[0]?.length" />
      <!-- 遍历多模型 -->
      <div
        v-else
        class="message-grid-container"
        :style="{
          'grid-template-columns': getGridColumns(props.sessionObj.length),
          height: '100%'
        }"
      >
        <div
          v-for="(model, modelIndex) in props.sessionObj"
          :key="modelIndex"
          class="model-item"
          :class="['session-wrap', 'hide-scrollbar', `model-session-${modelIndex}`]"
          :ref="(el) => (modelScrollRefs[modelIndex] = el)"
          v-auto-scroll
        >
          <Message
            :read-only="sharedHistory"
            :message-list="messageListMap[modelIndex] || []"
            :upload-list="uploadList"
            :alternative-models="model.alternativeModels || []"
            @onShowDeepInfo="(itemIndex, item) => onShowDeepInfo(modelIndex, itemIndex, item)"
            @clickReAnswer="(item) => clickReAnswer(modelIndex, item)"
          />
        </div>
      </div>
    </div>

    <div
      class="bottom-container"
      :class="{ 'in-chat': sessionObj.sessionId }"
      :style="{
        marginTop: sessionObj.sessionId ? '30px' : '0',
        marginBottom: '8px',
        width:
          props.sessionObj?.length > 1 ? `calc(100% * ${props.sessionObj?.length * 5 - 1} / ${props.sessionObj?.length * 5})` : 'calc(100% * 2 / 3)'
      }"
    >
      <div
        class="token-style"
        v-if="!isLiteEnv"
      >
        <div class="wrap-subscribe">
          <div style="display: flex">
            <div
              v-if="messageListMap?.[0]?.length && !allSessionsNull"
              class="new-session"
              @click="onNewSession"
              :class="{ disabled: buttonLoading }"
            >
              <img
                src="@/assets/img/experience/new-session.svg"
                width="15"
              />
              <span class="highlight">{{ $t('explore.newExperienceCenter.modelTalkNewSession') }}</span>
            </div>
          </div>
        </div>
        <div class="action-buttons inner-action-button">
          <div
            style="margin-left: 10px"
            v-if="!sharedHistory"
            class="action-button clear-context"
            @click="onClearContext"
            :class="{ disabled: buttonLoading }"
          >
            <e-tooltip
              :content="$t('explore.newExperienceCenter.modelTalkClearContext')"
              placement="top"
            >
              <SvgIcon
                name="clearContext"
                :width="20"
                :height="20"
                color="#5C6A87"
              />
            </e-tooltip>
          </div>
          <div
            class="action-button history-session-btn"
            @click="onShowHistory"
            :class="{ disabled: buttonLoading }"
          >
            <e-tooltip
              :content="$t('explore.newExperienceCenter.modelTalkHistorySession')"
              placement="top"
            >
              <SvgIcon
                name="talkHistory"
                :width="20"
                :height="20"
                color="#5C6A87"
              />
            </e-tooltip>
          </div>
        </div>
      </div>
      <div v-if="sharedHistory" class="session-input shared-session-notice">
        {{ $t('xaActivity.sharedHistory') }}
      </div>
      <div
        v-else
        class="session-input"
        :class="expericenceDisabled || globalDisabled ? 'disabled-input' : ''"
      >
        <div
          v-if="knowledgeTooltipRef?.knowledgeOpen && resultNamesList.length > 0"
          class="display-select-knowledge"
        >
          {{ selectedKnowledgeName }}
        </div>
        <UploadFilesList
          v-if="uploadList?.length > 0"
          :upload-list="uploadList"
          @on-remove="onHandleRemoveFile"
        />
        <e-input
          ref="inputTextRef"
          v-model="promptText"
          type="textarea"
          :rows="4"
          :maxlength="GlobalContextSize"
          :placeholder="placeholderContent"
          @on-keydown="handleKeyDown"
          @on-change="debouncedChangeText"
          style="width: 100%; margin-top: 10px"
          :disabled="expericenceDisabled || globalDisabled"
          id="maas-console-experienceCenter-input-value"
        />
        <div
          class="send"
          :class="expericenceDisabled || globalDisabled ? 'disabled-send' : ''"
        >
          <div
            style="display: flex"
            class="bottom-tool"
          >
            <div
              class="model-compare-tooltip"
              v-if="!isLiteEnv && !isSmartRoute"
            >
              <e-tooltip
                placement="top"
                transfer
                :max-width="330"
                :disabled="props.sessionObj.length < 3"
                :content="$t('explore.newExperienceCenter.modelTalkModelLimitTip')"
              >
                <div
                  class="multi-model-compare"
                  v-if="modelCompareEnable"
                  @click="enterModelCompare"
                  :class="{ disabled: buttonLoading || props.sessionObj.length >= 3 }"
                >
                  <e-icon
                    type="add"
                    :size="14"
                  />
                  <span class="text">{{ $t('explore.newExperienceCenter.modelTalkAddModelCompare') }}</span>
                </div>
              </e-tooltip>
            </div>
            <div
              class="web-search"
              :class="{
                selected: !!webSearchSelected,
                disabled: webSearchDisabled
              }"
              @click="onClickSearchIcon"
              v-if="showWebSearch"
            >
              <e-tooltip
                :disabled="!webSearchDisabled"
                :content="$t('explore.newExperienceCenter.webSearchKnowledgeConflict')"
                placement="top"
              >
                <img
                  src="@/assets/img/webSearch.svg"
                  class="web-search-icon"
                />
                {{ $t('explore.newExperienceCenter.webSearch') }}
              </e-tooltip>
            </div>
            <div
              class="deep-think"
              :class="{
                selected: deepThinkSelected
              }"
              @click="onClickThinkIcon"
              v-if="showDeepThinkBtn"
            >
              <img
                src="@/assets/img/experience/deep-think.svg"
                class="web-search-icon"
              />
              {{ $t('explore.newExperienceCenter.deepThink') }}
            </div>
            <e-tooltip
              :disabled="knowledgeDisabled || globalDisabled"
              placement="top"
              :max-width="333"
              theme="light"
            >
              <div
                v-if="
                  isKnowledgeEnabled &&
                  (userInfo?.customerType === CUSTOMER_TYPE.ENTERPRISE || config.platform?.allowInternet) &&
                  !knowledgeDisabled &&
                  !isSmartRoute
                "
                class="knowledge_base"
                :class="{
                  selected: knowledgeTooltipRef?.knowledgeOpen,
                  disabled: knowledgeDisabled || globalDisabled
                }"
                @click="onClickKnowledgeIcon"
              >
                <img
                  src="@/assets/img/experience/knowledgeBase.svg"
                  class="knowledge-icon"
                />
                {{ $t('explore.newExperienceCenter.knowledgeBase') }}
                <img
                  src="@/assets/img/experience/arrowDown.svg"
                  class="knowledge-icon-arrow"
                />
              </div>
              <template #content>
                <knowledgeTooltip
                  v-if="isKnowledgeEnabled && (userInfo?.customerType === CUSTOMER_TYPE.ENTERPRISE || config.platform?.allowInternet)"
                  ref="knowledgeTooltipRef"
                  :knowledge-list="knowledgeData"
                  @onManageKnowledge="manageKnowledge"
                />
              </template>
            </e-tooltip>
            <div class="knowledge-disabled">
              <e-tooltip
                :disabled="!knowledgeDisabled"
                :content="$t('explore.newExperienceCenter.webSearchKnowledgeConflict')"
                placement="top"
                :max-width="333"
              >
                <div
                  v-if="
                    isKnowledgeEnabled && (userInfo?.customerType === CUSTOMER_TYPE.ENTERPRISE || config.platform?.allowInternet) && knowledgeDisabled
                  "
                  class="knowledge_base"
                  :class="{
                    selected: knowledgeTooltipRef?.knowledgeOpen,
                    disabled: knowledgeDisabled || globalDisabled
                  }"
                  @click="onClickKnowledgeIcon"
                >
                  <img
                    src="@/assets/img/experience/knowledgeBase.svg"
                    class="knowledge-icon"
                  />
                  {{ $t('explore.newExperienceCenter.knowledgeBase') }}
                  <img
                    src="@/assets/img/experience/arrowDown.svg"
                    class="knowledge-icon-arrow"
                  />
                </div>
              </e-tooltip>
            </div>
            <div :class="['empty-input', { disabled: globalDisabled }]">
              <e-tooltip
                theme="light"
                :disabled="!globalDisabled"
                placement="top"
              >
                <template #content>
                  <img
                    style="margin-right: 10px"
                    src="@/assets/img/experience/system-info.png"
                  />
                  <div>
                    <p>
                      {{ $t('explore.newExperienceCenter.modelTalkModelUnavailablePrefix') }}
                      <span
                        style="color: rgb(26, 106, 255); cursor: pointer; font-weight: 500"
                        @click="openModelSelect"
                        >{{ $t('explore.newExperienceCenter.modelTalkModelSelectSwitch') }}
                      </span>
                      {{ $t('explore.newExperienceCenter.modelTalkModelUnavailableSuffix') }}
                    </p>
                  </div>
                </template>
              </e-tooltip>
            </div>
          </div>
          <div class="right-panel">
            <!-- <div
              v-if="(userInfo?.customerType === CUSTOMER_TYPE.ENTERPRISE || config.platform?.allowInternet) && !globalDisabled"
              :class="['prompt-btn', { disabled: buttonLoading }]"
              @click="onClickPrompt"
            >
              <e-tooltip
                :content="$t('explore.newExperienceCenter.modelTalkPromptTemplate')"
                transfer
                placement="top"
              >
                <img
                  src="@/assets/img/experience/bulb.svg"
                  width="24"
                />
              </e-tooltip>
            </div> -->
            <InputActions
              ref="inputActionsRef"
              :is-file-disabled="isNotSubscribed"
              :upload-url="uploadUrl"
              :sse-url="sseUrl"
              :up-load-path="uploadPath"
              :is-exp-file="true"
              v-show="showAttachments"
            />
            <!-- <KnowledgeStore :visible="visible" /> -->
            <div class="tokenizer">
              <span v-if="tokenRequest"> {{ tokenCount }} </span>
              <span v-else> <e-spin /></span>
              <span>tokens</span>
            </div>
            <div class="word-count">{{ promptText.length || 0 }} / {{ GlobalContextSize }}</div>
            <div class="send-msg">
              <e-tooltip
                :max-width="200"
                placement="top"
                :content="$t('explore.newExperienceCenter.modelTalkInvalidModelTip')"
                transfer
                :disabled="!smartRouteSendDisabled"
              >
                <e-button
                  class="send-btn"
                  @click="handleSendButtonClick"
                  :disabled="(sendButtonDisabled && isPromptEmpty) || isBtnDisabled || smartRouteSendDisabled"
                  id="maas-console-experienceCenter-input-send-span"
                >
                  <!-- isBtnDisabled上传文件禁用 -->
                  <div v-if="!buttonLoading">
                    <img
                      src="@/assets/img/agentSendDefault.svg"
                      alt="send-default"
                      v-if="(sendButtonDisabled && isPromptEmpty) || isBtnDisabled || smartRouteSendDisabled"
                    />
                    <img
                      class="send-active-img"
                      src="@/assets/img/agentSendActive.svg"
                      alt="send"
                      v-else
                    />
                  </div>
                  <div
                    class="loading-btn-wrapper"
                    v-else
                  >
                    <e-tooltip
                      transfer
                      :content="$t('explore.newExperienceCenter.stopGenerate')"
                      placement="top"
                    >
                      <SvgIcon
                        class="send-btn-svg"
                        name="sendStop"
                        :width="28"
                        :height="28"
                        color="#1A6AFF"
                        alt="send-loading"
                    /></e-tooltip>
                  </div>
                </e-button>
              </e-tooltip>
            </div>
          </div>
        </div>
      </div>

      <RecommendPrompts
        v-if="!messageListMap?.[0]?.length"
        @select-prompt="onSelectRecommendPrompt"
      />
    </div>
    <!-- disclaimer 移出 bottom-container，始终固定在页面底部 -->
    <div class="disclaimer">
      <span v-if="sample && !sharedHistory">{{ $t('xaActivity.localExperience') }}</span>
      <ModelCostNotice v-else-if="!sample" />
      <span v-if="!sample">{{ $t('explore.newExperienceCenter.disclaimer') }}</span>
    </div>
    <loading-circle :is-show-loading="store.loadingStore.status" />
    <ProjectModal
      ref="projectModalRef"
      :type="currentType"
      :all-projects="allProjects"
      :pool-id="sessionObj.poolId"
      :model-id="sessionObj.modelId"
    />
    <HistoryDialog
      v-model="showHistoryDialog"
      :read-only="sample && latestHistorySession?.readOnly"
      :current-session-id="currentSessionIds"
      :current-session="sessionObj"
      @select-session="handleSelectHistorySession"
      @create-new-session="onNewSession"
    />
    <apiCallDrawer
      v-for="(model, index) in sessionObj"
      :key="index"
      :ref="(el) => (apiCallDrawerRefs[index] = el)"
      :is-init="hasInit"
      :is-signed="hasSigned"
      :token-num="tokenNum"
      :exp-end="isExpEnd"
      :session-obj="model"
      @goModelToken="(params) => onModelToken(params, index)"
      @updateExpstatus="(params) => updateExpstatus(params, index)"
    />
    <paramsDialog
      v-for="(item, index) in sessionObj"
      :key="`params-dialog-${index}-${item.inferenceId}`"
      :ref="(el) => (paramsDialogRef[index] = el)"
      :max-tokens-uplimit="parseInt(item.maxTokensUplimit) || undefined"
      :api-example="item.apiExample"
      :model-id="item.inferenceId"
      :is-api-call-enabled="true"
      :request-url="item.requestUrl"
      @okParams="(params) => handleOkParams(params, index)"
      @lastParams="(params) => handleLastParams(params, index)"
    />
    <knowledgeDialog
      ref="knowledgeDialogRef"
      :knowledge-list="knowledgeData"
      @fresh-knowledge="getKnowledgeList"
    />
    <modelSelectModal
      v-if="smartRouteWhiteLoaded"
      ref="modelSelectModalRef"
      :model-list="allModel"
      :is-init="hasInit"
      :is-signed="hasSigned"
      :is-exp-end="isExpEnd"
      :token-num="tokenNum"
      :domain-type="defaultDomainType"
      :sub-type="defaultSubType"
      :is-smart-route="isSmartRoute"
      :has-smart-route="isSmartRouteWhite"
      :has-rule-route="enableRuleRoute"
      :session-obj="sessionObj"
      @updateFilter="updateFilter"
      @updatedSelectModel="handleSelectModel"
      @cancelModal="closemodelSelect"
      @selectModel="onokmodelSelect"
      @updateExpstatus="updateExpstatus"
      @changePool="onChangePool"
      @selectSmartRoute="onSelectSmartRoute"
      @selectRuleRoute="onSelectRuleRoute"
    />
    <MarketingInstruction
      ref="marketingRef"
      @updateExperienceInfo="updateExperienceInfo"
    />
    <FeedBackInfo ref="feedBackInfoRef" />
    <smartRouteApiCallDrawer
      ref="apiCallDrawerRef"
      :session-obj="sessionObj[0]"
    />
    <promptDrawer
      ref="promptDrawerRef"
      @insert-prompt="insertPrompt"
    />
    <!-- zxty API Key 创建弹窗 -->
    <createApiKeyModal
      ref="createApiKeyModalRef"
      default-description="zxty"
      @refresh="onApiKeyCreated"
    />
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { ref, nextTick, watch, onUnmounted, onMounted, computed, onBeforeUnmount, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import Message from './message.vue'
import Welcome from './welcome.vue'
import RouterWelcom from './routerWelcome.vue'
import HistoryDialog from './historyDialog.vue'
import InputActions from '@/views/console/components/inputActions.vue'
import UploadFilesList from '@/views/console/components/uploadFilesList.vue'
import paramsDialog from './paramsDialog.vue'
import ModelCostNotice from './modelCostNotice.vue'
import knowledgeDialog from './knowledgeDialog.vue'
import apiCallDrawer from './apiCallDrawer.vue'
import smartRouteApiCallDrawer from '@/views/console/smartRoute/components/apiCallDrawer.vue'
import modelSelectModal from './allModelSelectModal.vue'
import createApiKeyModal from '@/views/console/apiKeyManage/components/createApiModal.vue'
import { queryApiKeyList } from '@/api/apiKey'
import { aesDecrypt } from '@/utils/rsaDecrypt.js'
import promptDrawer from './promptDrawer.vue'
import RecommendPrompts from './recommendPrompts.vue'
import { BASE_EXP_URL, CUSTOMER_TYPE, isConfigEnabled, cryptKey } from '@/utils/common'
import { getExtractSuccessFiles, uploadStatusMap, canSendMsg, getFileSize } from '@/views/console/constants'
import {
  createSession,
  queryTokenRemain,
  queryHistoryMessages,
  querySessionList,
  deleteSession,
  deleteMessage,
  queryExperienceStatus,
  deleteUploadFile,
  checkContextLength,
  closeSession,
  queryTokenizerModels,
  queryTokenizerResult,
  queryAudioExperienceStatus
} from '@/api/experience'
import FeedBackInfo from '@/views/console/components/feedBackInfo'
import { useModelToken } from '@/utils/useModelToken'
import { queryKnowledgeList, queryKnowledgeInfo } from '@/api/knowledge'
import { formatNumberWithCommas } from '@/views/console/constants'
import knowledgeTooltip from './knowledgeTooltip.vue'
const systemMessage = ref('')
const { t } = useI18n()
import { useProxy } from '@/utils/vueApis'
import store from '@/store'
import { useRoute } from 'vue-router'
import { debounce, last } from 'lodash-es'
import { filterTypeModelbyFamilyPools } from '@/api/modelSquare'
import ProjectModal from '@/views/console/explore/modelSquare/components/projectModal.vue'
import { cloneDeep } from 'lodash-es'
import dayjs from 'dayjs'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import deepSeekIcon from '@/assets/img/experience/DeepSeek.svg'
import qwenIcon from '@/assets/img/experience/Qwen.svg'
import llamaIcon from '@/assets/img/experience/Meta3x.png'
import glmIcon from '@/assets/img/experience/zhipuqingyan.svg'
import internlmIcon from '@/assets/img/experience/internlm.svg'
import jiutianIcon from '@/assets/img/experience/jiutian.svg'
import MarketingInstruction from './marketingInstruction.vue'
import { pageUrl } from '@moma/shared'
import { workspaceState } from '@workspace/workspaceNavigation'

const config = useAppConfig()

// 智能路由功能开关：与菜单 featureKey 同源（config.features?.smartRoute，默认开启），
// 关闭时隐藏体验中心的智能路由相关入口（切换按钮、选择模型弹窗的路由 tab）
const smartRouteMenuEnabled = isConfigEnabled(config, 'smartRoute', true)
// 江苏政务特有功能开关
const enableRuleRoute = computed(() => config?.features?.enableRuleRoute === true)
// 体验中心 API 调用按钮：江苏显示，雄安/develop 隐藏
const showApiCallButton = computed(() => config?.features?.showApiCallButton === true)
const { userInfo } = store.userStore
const route = useRoute()
const proxy = useProxy()
const props = defineProps({
  sessionObj: Array,
  messages: Array,
  projectExperience: Object
})
const emit = defineEmits(['updateSessionObj', 'updateHistoryList', 'updateDisabledStatus', 'updateMessageList'])
const sharedHistory = computed(() => props.sessionObj?.some(item => props.projectExperience?.isReadOnlyHistory?.(item?.sessionId)))
const sample = computed(() => workspaceState.value.sampleExperience === true)
const defaultDomainType = 'TEXT'
const defaultSubType = 'TEXT'
// 是否是智能路由模式
const isSmartRoute = ref(false)
const isSmartRouteWhite = ref(true)
const smartRouteWhiteLoaded = ref(false)
// 输入问题
const tokenizerSupported = ref(props.projectExperience?.modelNames || [])
const promptText = ref('')
const sessionWrap = ref(null)
const showGenerate = ref(false) // 显示停止生成按钮
const messageList = ref([]) // 消息对话列表
const messageListMap = ref([])
const buttonLoading = ref(false)
const smartButtonLoading = ref(false)
const tokenNum = ref(0)
// 多模型独立的 SSE 控制器列表
const ctrlList = ref([])
// 全局控制器用于停止所有连接
const globalCtrl = ref(new AbortController())
// 各模型滚动容器 ref（由 v-auto-scroll 指令托管，每个容器独立维护滚动锁定状态，天然支持多流式输出）
const modelScrollRefs = ref([])
const showUseUpTip = ref(false)
const showModelInfo = ref(false)
const multimodelCompare = computed(() => props.sessionObj?.length > 1)
const allProjects = ref([])
const currentType = ref('')
const projectModalRef = ref(null)
const paramsDialogRef = ref([])
const knowledgeDialogRef = ref(null)
const apiCallDrawerRef = ref(null)
const apiCallDrawerRefs = ref([])
const promptDrawerRef = ref(null)
const modelSelectModalRef = ref(null)
const feedBackInfoRef = ref(null)
// 江苏政务：zxty API Key
const zxtyApiKey = ref('')
const createApiKeyModalRef = ref(null)
const marketingRef = ref(null)
const startTime = ref()
const systemPromptMap = ref([])
const maxTokensMap = ref([])
const topPMap = ref([])
const temperatureMap = ref([])
const compareId = ref(null)
// 用于跟踪是否是多模型对比模式
const isMultiModelCompare = computed(() => props.sessionObj?.length > 1)

const currentSessionIds = computed(() => {
  // 获取所有模型的sessionId，用于多模型会话的唯一标识
  return (
    props.sessionObj
      ?.filter((model) => model?.sessionId) // 过滤掉没有sessionId的模型
      ?.map((model) => model.sessionId) || []
  ) // 提取所有sessionId
})
const getGridColumns = (count) => {
  if (count === 1) return '1fr' // 1个模型：占满所有空间
  if (count === 2) return '1fr 1fr' // 2个模型：平分（2列，每列1份）
  if (count === 3) return '1fr 1fr 1fr' // 3个模型：三等分（3列，每列1份）
  return 'repeat(auto-fit, minmax(300px, 1fr))'
}
const showWebSearch = computed(() => {
  if (!Array.isArray(props.sessionObj) || props.sessionObj.length === 0) {
    return false
  }
  return props.sessionObj?.every((item) => {
    return item?.webSearchSupported && (config.WEB_SEARCH_POOL_ID || []).includes(item?.poolId)
  })
})
const globalDisabled = computed(() => {
  if (!Array.isArray(props.sessionObj) || props.sessionObj.length === 0) {
    return false
  }
  return props.sessionObj?.every((item) => {
    return item?.disabled
  })
})
// 文件解析上传（file-extract/upload）能力开关：未部署文件解析模型的项目，
// 在 config.json 配置 ENABLE_FILE_EXTRACT=false 隐藏上传入口；未配置时保持原有逻辑
const isFileExtractEnabled = computed(() => isConfigEnabled(config, 'fileExtract', true))
const showAttachments = computed(() => {
  if (!isFileExtractEnabled.value) {
    return false
  }
  if (!Array.isArray(props.sessionObj) || props.sessionObj.length === 0) {
    return false
  }
  return props.sessionObj?.every((item) => {
    return item?.attachmentSupported
  })
})

// 监听 showAttachments 的变化，当为 false 时清空上传文件列表并中止解析任务
watch(
  () => showAttachments.value,
  (newValue, oldValue) => {
    // 当 showAttachments 从 true 变为 false 时
    if (oldValue === true && newValue === false) {
      // 使用 onHandleRemoveFile 逐个移除文件，正确处理文件删除和中止解析
      if (inputActionsRef.value?.uploadList) {
        for (let i = inputActionsRef.value.uploadList.length - 1; i >= 0; i--) {
          const item = inputActionsRef.value.uploadList[i]
          onHandleRemoveFile(i, item)
        }
      }
      inputActionsRef.value.uploadList = []
      // 通知父组件更新禁用状态
      emit('updateDisabledStatus', buttonLoading.value)
    }
  }
)
const GlobalContextSize = computed(() => {
  if (!Array.isArray(props.sessionObj) || props.sessionObj.length === 0) {
    return undefined
  }
  const validContextSizes = props.sessionObj.map((item) => item?.contextSize).filter((size) => size != null && typeof size === 'number')
  if (props.projectExperience) validContextSizes.push(2000)
  return validContextSizes.length ? Math.min(...validContextSizes) : undefined
})
const showDeepThinkBtn = computed(() => {
  // 适配多模型：sessionObj是数组，所有模型都必须支持thinkingModeSwitchSupported才展示
  if (!Array.isArray(props.sessionObj) || props.sessionObj.length === 0) {
    return false
  }
  // 检查所有模型是否都支持深度思考开关
  return props.sessionObj.every((item) => item.thinkingModeSwitchSupported === true)
})

const goSubscribeLink = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService`, '_blank')
}
const isLiteEnv = computed(() => config.platform?.liteEnv)
const isKnowledgeEnabled = computed(() => {
  // ENABLE_KNOWLEDGE 未配置时，保持原有逻辑（由客户类型和 ALLOW_INTERNET 决定）；显式为 false 时禁用
  if (config.features?.knowledge === undefined) return false
  return [true, 1, '1', 'true'].includes(config.features?.knowledge)
})
const hasInit = ref(false)
const hasSigned = ref(false)
const expericenceDisabled = ref(false)
const uploadPath = ref('/experience-center/document/upload')

const deepThinkSelected = ref(false)

const enableThinking = computed(() => {
  if (showDeepThinkBtn.value) {
    return deepThinkSelected.value
  } else {
    return null
  }
})
const webSearchSelected = ref(false)
const webSearchDisabled = ref(false)
const knowledgeDisabled = ref(false)
const knowledgeTooltipRef = ref(null)
const showSearchPanel = ref(false)
const allPlatformModels = ref({})
const showHistoryDialog = ref(false)
const isExpEnd = ref(false)
const hasAudioInit = ref(false)
const audioTimeRemain = ref(0)
const audioCharRemain = ref(0)
const audioExpEnd = ref(true)
const uploadUrl = `${BASE_EXP_URL}/experience-center/file-extract/upload`
const sseUrl = `${import.meta.env.VITE_APP_BASE_URL}${BASE_EXP_URL}/experience-center/file-extract/sse-stream`

const smartRouteSendDisabled = computed(() => {
  if (isSmartRoute.value) {
    // 是否有免费额度
    const hasFreeQuota = hasInit.value && !isExpEnd.value && tokenNum.value > 0
    // 智能路由不可用且无免费额度时不可使用
    return !props.sessionObj[0]?.subscribed && !hasFreeQuota
  } else {
    return false
  }
})
// 计算发送按钮的禁用状态
const sendButtonDisabled = computed(() => {
  const disabledCondition =
    !buttonLoading.value &&
    (!promptText.value?.trim() || (GlobalContextSize.value && promptText.value?.length > GlobalContextSize.value) || !hasExtractSuccess.value)
  return disabledCondition
})
const dropdownRef = ref(null)
const toolTipVisible = ref(false)
const { onModelToken } = useModelToken()
const handleClickOutside = (event) => {
  if (dropdownRef.value && !dropdownRef.value.$el.contains(event.target)) {
    toolTipVisible.value = false
  }
}

// 江苏政务：zxty API Key 创建成功回调
const onApiKeyCreated = async () => {
  const res = await queryApiKeyList(true)
  const zxtyKey = res?.find((k) => k.description === 'zxty')
  if (zxtyKey) {
    zxtyApiKey.value = aesDecrypt(zxtyKey.apiKey, cryptKey) || ''
  }
}
const knowledgeData = ref([])
const pageInfo = reactive({
  offset: 1,
  limit: 50,
  totalPage: 0,
  totalSize: 0
})
const getKnowledgeList = () => {
  queryKnowledgeList({
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    keyword: '',
    createdTimeSortOrder: 'DESC',
    createdBy: ''
  })
    .then((res) => {
      knowledgeData.value = [...res.dataRows]
      pageInfo.totalSize = res.totalSize
      pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
    })
    .finally(() => pageInfo.offset++)
}
const inputTextRef = ref(null)

const insertPrompt = (prompt) => {
  promptText.value += prompt
  // 如果promptText长度超过GlobalContextSize则截断（无限制时不截断）
  if (GlobalContextSize.value && promptText.value.length > GlobalContextSize.value) {
    promptText.value = promptText.value.substring(0, GlobalContextSize.value)
    proxy.$Message.warning(t('explore.newExperienceCenter.modelTalkCharLimitWarning', { limit: GlobalContextSize.value }))
  } else {
    proxy.$Message.success(t('explore.newExperienceCenter.modelTalkInsertSuccess'))
  }
  // 计算tokens
  debouncedChangeText()
}

const onSelectRecommendPrompt = (prompt) => {
  promptText.value = prompt
  // 如果promptText长度超过GlobalContextSize则截断（无限制时不截断）
  if (GlobalContextSize.value && promptText.value.length > GlobalContextSize.value) {
    promptText.value = promptText.value.substring(0, GlobalContextSize.value)
    proxy.$Message.warning(t('explore.newExperienceCenter.modelTalkCharLimitWarning', { limit: GlobalContextSize.value }))
  }
  // 计算tokens
  debouncedChangeText()
}

const modelCompareEnable = computed(() => {
  // 多模型对比功能开启条件：至少有一个模型可用，且当前模型数量小于3
  if ((props.sessionObj.length === 1 && props.sessionObj[0].disabled == false) || props.sessionObj.length > 1) {
    return true
  }
  return false
})

const getMarketingInfo = () => {
  queryExperienceStatus().then(async (res) => {
    if (res?.result) {
      expericenceDisabled.value = !res?.result?.init
      hasInit.value = res?.result?.init
      hasSigned.value = res?.result?.signed
    }
  })
}

onBeforeUnmount(() => {
  // 关闭所有会话连接
  closeSession()

  // 清理定时器（如果有的话）
  if (tokenRequestTimer.value) {
    clearTimeout(tokenRequestTimer.value)
  }

  // 清理SSE连接
  globalCtrl.value.abort()
  ctrlList.value.forEach((ctrl) => {
    if (ctrl) ctrl.abort()
  })
})
// 上传文件
const inputActionsRef = ref(null)
const uploadList = computed(() => {
  if (inputActionsRef.value) {
    return inputActionsRef.value.uploadList
  }
  return []
})
// 移除文件 删除
const onHandleRemoveFile = (index, item) => {
  if (item.uploadFileId) {
    deleteUploadFile(item.uploadFileId)
      .then((res) => {
        if (res.result) {
          inputActionsRef?.value.onRemove(index, item)
        } else {
          proxy.$message.error(t('explore.newExperienceCenter.removeFailed'))
        }
      })
      .catch((err) => {
        proxy.$message.error(t('explore.newExperienceCenter.removeFailed'))
      })
  } else {
    inputActionsRef?.value.onRemove(index, item)
  }
}
// 用于计算上传文件是否全部解析成功, 只有全部解析成功才能发送信息
const hasExtractSuccess = computed(() => {
  if (inputActionsRef.value) {
    if (inputActionsRef.value.uploadList.length === 0) {
      return true
    }
    return inputActionsRef.value.uploadList.some((item) => item.extractStatus === uploadStatusMap.EXTRACT_SUCCESS)
  } else {
    return true
  }
})
// 查看全部解释成功的文件id
// EXTRACT_SUCCESS
const allSuccessFileIds = computed(() => {
  if (inputActionsRef.value) {
    return inputActionsRef.value.uploadList?.filter((item) => item.extractStatus === uploadStatusMap.EXTRACT_SUCCESS).map((item) => item.uploadFileId)
  } else {
    return []
  }
})
// 查看全部解释成功的文件名字
const allSuccessNames = computed(() => {
  if (inputActionsRef.value) {
    return inputActionsRef.value.uploadList
      ?.filter((item) => item.extractStatus === uploadStatusMap.EXTRACT_SUCCESS)
      .map((item) => item.fileInfo.name)
  } else {
    return []
  }
})

const allSuccessAttachments = computed(() => {
  if (inputActionsRef.value) {
    return inputActionsRef.value.uploadList
      ?.filter((item) => item.extractStatus === uploadStatusMap.EXTRACT_SUCCESS)
      .map((item) => ({
        fileName: item.fileInfo.name,
        fileSize: getFileSize(item.fileInfo.size),
        fileId: item.fileId,
        storagePath: item.storagePath,
        fileType: item.fileType,
        parsedStoragePath: item.parsedStoragePath
      }))
  } else {
    return []
  }
})

const openModelSelect = () => {
  window.parent.postMessage({ isShowMask: true })
  modelSelectModalRef.value.modelSelectModal = true
}

const resetSelectModalType = async () => {
  // 当模型选择弹窗不为文本类型时，切换类型
  if (modelSelectModalRef.value.currentType !== defaultDomainType) {
    modelSelectModalRef.value.currentType = defaultDomainType
    // 重新获取模型列表
    await fetchAllPlatformModels()
  }
}

const editModelSelect = async (index) => {
  if (buttonLoading.value) return
  modelSelectType.value = 'switch'
  currentEditIndex.value = index
  // 重置模型选择弹窗类型
  await resetSelectModalType()
  window.parent.postMessage({ isShowMask: true })
  if (!props.sessionObj[index].inferenceName && !props.sessionObj[index].modelFamily) {
    updateFilter()
  } else {
    modelSelectModalRef.value.selectedModel = props.sessionObj[index].inferenceName
    modelSelectModalRef.value.selectedModelFamily = props.sessionObj[index].modelFamily
    modelSelectModalRef.value.currentFamily = findFamilyByinferenceName(allPlatformModels.value, props.sessionObj[index].inferenceName)
    setSelectedByInferenceId(allPlatformModels.value, props.sessionObj[index].inferenceId)
    modelSelectModalRef.value.currentModels = allPlatformModels.value[modelSelectModalRef.value.currentFamily]
  }
  modelSelectModalRef.value.modelSelectModal = true
}
const closemodelSelect = (item) => {
  modelSelectModalRef.value.modelSelectModal = false
}
// 通过modelname找到当前modelname下selected为true的模型对象
const getSelectedInferenceIdByModelName = (models, targetModelName) => {
  // 校验输入有效性
  if (!models || typeof models !== 'object' || Array.isArray(models) || !targetModelName) {
    console.warn('无效的输入参数')
    return null
  }

  // 遍历所有模型系列（如'deepseek'、'通义千问'）
  for (const modelFamily of Object.values(models)) {
    // 遍历系列下的模型组，匹配模型组名称（groupKey即modelName）
    for (const [groupKey, modelGroup] of Object.entries(modelFamily)) {
      if (groupKey !== targetModelName) continue

      // 找到目标模型组后，遍历其items
      if (modelGroup?.items && Array.isArray(modelGroup.items)) {
        for (const item of modelGroup.items) {
          // 找到selected为true的item，返回其inferenceId
          if (item.selected === true && item.inferenceId) {
            return item.inferenceId
          }
        }
      }
      return null
    }
  }

  // 未找到目标模型组
  return null
}
const modelSelectType = ref('switch') // switch 切换模型 add 添加模型
const onokmodelSelect = (modelName) => {
  modelSelectModalRef.value.modelSelectModal = false
  const target = getSelectedInferenceIdByModelName(allPlatformModels.value, modelName)
  beforeSelcetModel(target, compareId.value)
}
const onSelectSmartRoute = (item) => {
  modelSelectModalRef.value.modelSelectModal = false
  beforeSelcetSmartRoute(item)
}

// 江苏政务：规则路由选择（enableRuleRoute=true 时生效）
const onSelectRuleRoute = (item) => {
  modelSelectModalRef.value.modelSelectModal = false
  beforeSelcetSmartRoute(item)
}

const beforeSelcetSmartRoute = (model) => {
  window.parent.postMessage({ isShowMask: true })
  proxy.$Modal.confirm({
    title: t('explore.newExperienceCenter.modelTalkSwitchRouteConfirm'),
    width: 430,
    content: t('explore.newExperienceCenter.modelTalkSwitchRouteContent'),
    onOk: () => {
      confirmSelectSmartRoute(model)
      window.parent.postMessage({ isShowMask: false })
    },
    onCancel: () => {
      window.parent.postMessage({ isShowMask: false })
    }
  })
}
const confirmSelectSmartRoute = async (model) => {
  try {
    // 如果是从模型切换为智能路由，记录上一个模型
    if (!isSmartRoute.value) {
      beforeSmartRouteModel.value = props.sessionObj[0]?.inferenceId
    }
    await nextTick()
    emit('updateMessageList', 0, [], 1) // 设置为单模型模式
    const currentIndex = 0
    const currentSession = props.sessionObj[currentIndex]
    if (currentSession?.sessionId) {
      try {
        if (isMultiModelCompare.value) {
          // 多模型情况：切换模型时需要删除现有会话
          await deleteSession(currentSession.sessionId)
        } else {
          // 单模型情况：切换模型时保留会话，只重置compareId
          if (currentSession?.sessionId) {
            compareId.value = null
          }
        }

        // 切换模型不清空历史对话
        const message = messageListMap.value[currentIndex]
        if (message.length > 0 && message[message.length - 1].role !== 'clear-context') {
          message.push({
            role: 'clear-context'
          })
        }

        // 重置当前模型的相关状态
        reAnswerPromptMap.value[currentIndex] = ''
        messageIdMap.value[currentIndex] = ''
        totalStartTimeMap.value[currentIndex] = null
        isFirstThinkEventMap.value[currentIndex] = true
        isFirstAnswerEventMap.value[currentIndex] = true
        isFirstMessageMap.value[currentIndex] = true
      } catch (deleteError) {
        // 只在多模型删除会话失败时才会进入此错误处理
        console.error(`删除模型${currentIndex + 1}会话失败:`, deleteError)
        proxy.$Message.error(t('explore.newExperienceCenter.modelTalkDeleteSessionFailed'))
        return
      }
    }
    // 执行模型选择，传入当前的compareId
    await onChangeSmartRoute(model, 0, compareId.value)
  } catch (error) {
    console.error('选择模型失败', error)
  }
}

const onChangeSmartRoute = async (model, index, currentCompareId = null) => {
  let inferenceId
  let inferenceName
  let modelName
  let subscribeRequired
  let subscribed
  let apiUrl
  let requestUrl
  let apiExample
  let maxTokensUplimit
  let disabled
  let poolId
  let modelId
  let attachmentSupported
  let agentSupported
  let contextSize
  let allowDisableThinking
  let thinkingModeSwitchSupported
  let apiExamplePython
  let apiExampleJava
  let apiExampleGolang
  let apiExampleCurl
  let webSearchSupported
  let modelFamily
  try {
    if (buttonLoading.value) {
      return
    }
    let selectedModel = model
    if (selectedModel) {
      inferenceId = selectedModel.id
      inferenceName = selectedModel.name || t('explore.newExperienceCenter.allModelSelectSmartRouteName')
      modelName = selectedModel.name || t('explore.newExperienceCenter.allModelSelectSmartRouteName')
      subscribeRequired = true
      subscribed = selectedModel.usable
      apiUrl = ''
      requestUrl = ''
      apiExample = ''
      modelFamily = ''
      maxTokensUplimit = Math.min(selectedModel.contextSize / 2, 16 * 1024)
      contextSize = selectedModel.contextSize
      poolId = 'CIDC-RP-48'
      modelId = selectedModel.id
      attachmentSupported = true
      disabled = !selectedModel.usable
      agentSupported = false
      allowDisableThinking = false
      thinkingModeSwitchSupported = false
      apiExamplePython = ''
      apiExampleJava = ''
      apiExampleGolang = ''
      apiExampleCurl = ''
      webSearchSupported = false
    } else {
      // 如果在平台模型中也找不到，直接返回
      return
    }

    // 多模型对比模式下，如果当前模型有sessionId，则设为null（因为已在confirmSearchModel中删除了会话）
    const currentSession = props.sessionObj[index]

    const newSession = {
      inferenceId: inferenceId,
      inferenceName: inferenceName,
      modelName: modelName,
      sessionId: null, // 切换模型，sessionid都要重置
      poolId: poolId,
      modelId: modelId,
      subscribeRequired,
      subscribed,
      apiUrl,
      requestUrl,
      apiExample,
      maxTokensUplimit,
      attachmentSupported,
      disabled,
      agentSupported,
      contextSize,
      allowDisableThinking,
      thinkingModeSwitchSupported,
      apiExamplePython,
      apiExampleJava,
      apiExampleGolang,
      apiExampleCurl,
      webSearchSupported,
      modelFamily,
      strategy: selectedModel.strategy,
      alternativeModels: selectedModel.alternativeModels,
      endpoint: selectedModel.endpoint,
      domainType: selectedModel.domainType
    }

    // 更新会话信息
    emit('updateSessionObj', index, newSession)

    // 多模型对比模式：如果是添加模型，需要保持compareId
    // 如果传入了compareId，更新全局compareId
    if (currentCompareId && isMultiModelCompare.value) {
      compareId.value = currentCompareId
    }

    const allAllowDisableThinking = props.sessionObj.every((item) => {
      // 替换当前模型后检查所有模型
      const tempSession = [...props.sessionObj]
      tempSession[index] = newSession
      return tempSession.every((s) => s.allowDisableThinking === true)
    })

    // 初始化深度思考选中状态
    deepThinkSelected.value = allAllowDisableThinking ? false : true

    messageList.value = []
    webSearchSelected.value = false
    knowledgeDisabled.value = false
    tokenCount.value = 0
    isSmartRoute.value = true
  } catch (error) {
    console.error('选择智能路由失败', error)
    proxy.$Message.error(t('explore.newExperienceCenter.selectModelFailed'))
  }
}
const strategyMap = computed(() => ({
  EFFECTIVE: t('explore.newExperienceCenter.modelTalkStrategyEffective'),
  COST_EFFICIENT: t('explore.newExperienceCenter.modelTalkStrategyCostEfficient'),
  BALANCED: t('explore.newExperienceCenter.modelTalkStrategyBalanced')
}))

const getDisabled = (model, isExpEnd, tokenNum) => {
  //郑州、哈尔滨模型特殊处理：不判断签约活动，但仍需检查是否付费及订阅
  if ((config.order?.subscribeRequiredPoolIds || []).includes(model.poolId)) {
    return {
      isDisabled: model.subscribeRequired && !model.subscribed,
      reason: 3
    }
  }

  // 基础条件：付费模型且未订阅
  const isPayModelUnsubscribed = model.subscribeRequired && !model.subscribed

  // 体验未初始化
  if (!(hasInit.value || hasSigned.value)) {
    const isInnerUser = userInfo?.isInnerUser === true
    //免费模型不可用, 内循环用户和普通用户显示提示不同
    if (!model.subscribeRequired) {
      return { isDisabled: true, reason: isInnerUser ? 4 : 5 }
    }

    return { isDisabled: isPayModelUnsubscribed, reason: 3 }
  }

  // 体验已初始化
  if (isExpEnd || tokenNum === 0) {
    // 未领取新免费活动,提示领取
    if (!hasSigned.value) {
      return { isDisabled: isPayModelUnsubscribed, reason: 3 }
    }
    return {
      isDisabled: isPayModelUnsubscribed,
      reason: isExpEnd ? 1 : 2
    }
  }

  // 默认情况：所有模型可用
  return { isDisabled: false, reason: 0 }
}

const recommendModelsAvailable = ref([])

// 设置当前模型名下只有一个资源池为选中状态
const updateSelectedByInferenceId = (allModels, targetInferenceId) => {
  // 标记是否已找到目标模型组
  let targetGroupFound = false

  // 遍历模型系列（deepseek/通义千问）
  Object.values(allModels).forEach((modelFamily) => {
    // 若已找到目标组，无需继续遍历其他系列
    if (targetGroupFound) return

    // 遍历模型组（如DeepSeek-R1、Qwen1.5-14B-Chat）
    Object.values(modelFamily).forEach((modelGroup) => {
      // 若已找到目标组，无需继续遍历其他组
      if (targetGroupFound) return

      // 检查当前组是否包含目标item
      const hasTargetItem = modelGroup.items?.some((item) => item.inferenceId === targetInferenceId)

      // 仅处理包含目标item的模型组
      if (hasTargetItem && Array.isArray(modelGroup.items)) {
        modelGroup.items.forEach((item) => {
          // 目标item设为true，同组其他设为false
          item.selected = item.inferenceId === targetInferenceId
        })
        // 标记已找到目标组，停止后续遍历
        targetGroupFound = true
      }
    })
  })
}
// 更新pool选择
const onChangePool = (data) => {
  // 设置当前模型实例只有一个资源池为选中状态
  updateSelectedByInferenceId(allPlatformModels.value, data.inferenceId)
}
const updateFilter = async (keyword, selectedModelName, domainType) => {
  // 重新获取模型列表
  await fetchAllPlatformModels(keyword, domainType)
  nextTick(() => {
    // 保持之前的模型选择状态
    const selectModel = findAvailableModelByName(allPlatformModels.value, selectedModelName)
    if (selectModel) {
      setSelectedByInferenceId(allPlatformModels.value, selectModel.inferenceId)
    }
  })
}
// 文本和图片理解支持tokenNum
const getTokenNum = (model) => {
  if (model.domainType === 'TEXT') {
    return tokenNum.value
  } else if (model.domainType === 'VISION' && model.subTypes?.includes(defaultSubType)) {
    return tokenNum.value
  } else if (model.domainType == 'SPEECH') {
    if (model.subTypes?.includes('AUDIO_GENERATION_TEXT')) {
      return audioCharRemain.value
    } else return audioTimeRemain.value
  } else return 100
}

const getExpEnd = (model) => {
  if (model.domainType == 'SPEECH') {
    return audioExpEnd.value
  } else return isExpEnd.value
}
// 获取平台所有模型
const fetchAllPlatformModels = async (keyword, domainType) => {
  try {
    const filterData = {
      domainType: domainType || defaultDomainType,
      keyword: keyword
    }
    const res = props.projectExperience ? props.projectExperience.models(filterData) : await filterTypeModelbyFamilyPools(filterData)
    if (res && res !== null) {
      allPlatformModels.value = {}

      // 遍历模型系列（deepseek/通义千问）
      Object.entries(res).forEach(([familyKey, modelGroups]) => {
        allPlatformModels.value[familyKey] = {}
        let familiyIcon
        // 遍历每个模型组（如DeepSeek-R1、Qwen1.5-14B-Chat）
        Object.entries(modelGroups).forEach(([modelName, modelItems]) => {
          // 同一模型名下多个供应商/多资源池的推理，按 inferenceName（供应商/模型）拆分为多个模型组，全部展示
          // 按 inferenceId 去重后按 inferenceName 分组，保持接口返回顺序
          const itemsByInferenceName = new Map()
          modelItems.forEach((item) => {
            if (!itemsByInferenceName.has(item.inferenceName)) {
              itemsByInferenceName.set(item.inferenceName, [])
            }
            itemsByInferenceName.get(item.inferenceName).push(item)
          })

          itemsByInferenceName.forEach((items, inferenceName) => {
            // 1. 处理每个模型item，添加selected、disabled、disabled_type
            const processedItems = items.map((item) => {
              familiyIcon = item.modelIcon
              const { isDisabled, reason } = getDisabled(item, getExpEnd(item), getTokenNum(item))
              return {
                ...item,
                value: item.inferenceId,
                name: item.inferenceName,
                apiUrl: item.apiUrl,
                requestUrl: item.requestUrl,
                apiExample: item.apiExample,
                maxTokensUplimit: item?.customConfig?.maxTokensToSample || null,
                contextSize: item?.customConfig?.contextSize
                  ? Math.floor((item.customConfig.contextSize - (item.customConfig.maxTokensToSample || 0)) / 1024) * 1000
                  : null,
                selected: false, // 每个item默认未选中
                disabled: isDisabled, // item的禁用状态
                disabled_type: reason // 禁用原因
              }
            })
            const poolList = [...new Set(processedItems.map((item) => item.poolId))]
            // 2. 处理模型组的状态
            // 判断模型组是否全禁用：所有item都禁用则整个模型禁用
            const isGroupDisabled = processedItems.every((item) => item.disabled)
            // 3. 确定模型组的disabled_type
            // 若组全禁用，取第一个item的disabled_type；否则为0（或默认值）
            const groupDisabledType = isGroupDisabled
              ? processedItems[0]?.disabled_type || 0 // 取第一个item的禁用类型
              : 0

            // 4. 若所有item都未禁用，设置默认选中项
            if (!isGroupDisabled) {
              const targetItem = processedItems.find(
                (item) => !item.disabled && item.poolId.includes('CIDC-RP-48') // 优先选择呼池
              )

              // 若找到目标item则选中它，否则选中第一个未禁用的item
              if (targetItem) {
                targetItem.selected = true
              } else {
                // 找第一个未禁用的item
                const firstEnabledItem = processedItems.find((item) => !item.disabled)
                if (firstEnabledItem) {
                  firstEnabledItem.selected = true
                }
              }
            }
            allPlatformModels.value[familyKey][inferenceName] = {
              familyKey: familyKey,
              items: processedItems, // 存储处理后的item列表
              selected: false, // 模型组默认未选中
              disabled: isGroupDisabled, // 模型组的禁用状态
              disabled_type: groupDisabledType,
              pool_list: poolList, //前模型组包含的所有资源池ID
              familiyIcon
            }
          })
        })
      })
      // 设置推荐模型
      if (filterData.domainType === defaultDomainType) {
        if (props.projectExperience) recommendModelsAvailable.value = []
        const recommended =
          findAvailableModelByName(allPlatformModels.value, 'DeepSeek-R1') ||
          findAvailableModelByName(allPlatformModels.value, 'DeepSeek-V3') ||
          findAvailableModelByName(allPlatformModels.value, 'Qwen2.5-72B-Instruct') ||
          findAvailableModelByName(allPlatformModels.value, 'DeepSeek-R1-Distill-Llama-70B') ||
          findAvailableModelByName(allPlatformModels.value, 'DeepSeek-R1-Distill-Qwen-32B') ||
          findAvailableModelByName(allPlatformModels.value, 'Glm-4-9B-Chat')
        // 兜底：推荐模型都不可用时，选模型列表的第一个可用模型
        if (!recommended) {
          for (const modelGroups of Object.values(allPlatformModels.value)) {
            if (!modelGroups || typeof modelGroups !== 'object') continue
            for (const modelGroup of Object.values(modelGroups)) {
              if (!modelGroup || !Array.isArray(modelGroup.items)) continue
              const first = modelGroup.items.find((item) => !item.disabled)
              if (first) {
                recommendModelsAvailable.value = [first]
                break
              }
            }
            if (recommendModelsAvailable.value?.[0]) break
          }
          if (!recommendModelsAvailable.value?.[0]) recommendModelsAvailable.value = [null]
        } else {
          recommendModelsAvailable.value = [recommended]
        }
      }
      // 初始化默认选择
      const families = Object.keys(allPlatformModels.value)
      if (modelSelectModalRef.value) {
        if (families.length > 0) {
          // 默认选择第一个模型系列
          modelSelectModalRef.value.currentFamily = families[0]
          const firstFamilyModels = allPlatformModels.value[families[0]]
          modelSelectModalRef.value.currentModels = firstFamilyModels
        } else {
          //无模型数据时的清空处理
          modelSelectModalRef.value.currentFamily = ''
          modelSelectModalRef.value.currentModels = []
        }
      }
      console.log('处理后的数据', allPlatformModels)
      return true
    }
    return false
  } catch (error) {
    console.error('获取平台模型失败:', error)
    proxy.$Message.error(t('explore.newExperienceCenter.selectModelFailed'))
    return false
  }
}

const findModelById = (models, targetId) => {
  // 校验输入：models必须是对象且不为空
  if (!models || typeof models !== 'object' || Array.isArray(models)) return null

  // 遍历模型系列（如'deepseek'、'通义千问'）
  for (const [_, modelGroups] of Object.entries(models)) {
    // 校验模型系列的值是否为对象（包含多个模型组）
    if (!modelGroups || typeof modelGroups !== 'object' || Array.isArray(modelGroups)) continue

    // 遍历模型组（如'DeepSeek-R1'、'Qwen1.5-14B-Chat'）
    for (const [__, modelGroup] of Object.entries(modelGroups)) {
      // 校验模型组是否包含items数组
      if (!modelGroup || !Array.isArray(modelGroup.items)) continue

      // 在当前模型组的items中查找目标inferenceId
      const foundModel = modelGroup.items.find((item) => item.inferenceId === targetId && !item.disabled)
      if (foundModel) {
        return foundModel
      }
    }
  }

  // 遍历完所有层级仍未找到
  return null
}

// 根据modelName找到可用的资源池模型示例
const findAvailableModelByName = (models, targetName) => {
  // 校验输入：models必须是对象且不为空
  if (!models || typeof models !== 'object' || Array.isArray(models)) return null

  // 遍历模型系列（如'deepseek'、'通义千问'）
  for (const [_, modelGroups] of Object.entries(models)) {
    // 校验模型系列的值是否为对象（包含多个模型组）
    if (!modelGroups || typeof modelGroups !== 'object' || Array.isArray(modelGroups)) continue

    // 遍历模型组（如'DeepSeek-R1'、'Qwen1.5-14B-Chat'）
    for (const [__, modelGroup] of Object.entries(modelGroups)) {
      // 校验模型组是否包含有效的items数组
      if (!modelGroup || !Array.isArray(modelGroup.items)) continue

      // 在当前模型组的items中查找：
      // 1. inferenceName 或 modelName 匹配目标名称（模型组 key 为 inferenceName，硬编码推荐名按 modelName 匹配）
      // 2. disabled为false（可用状态）
      const foundModel = modelGroup.items.find((item) => (item.inferenceName === targetName || item.modelName === targetName) && !item.disabled)

      if (foundModel) {
        return foundModel // 返回第一个匹配的可用模型
      }
    }
  }

  // 遍历完所有层级仍未找到可用模型
  return null
}

const findFamilyByinferenceName = (models, targetName) => {
  // 校验输入
  if (!models || typeof models !== 'object' || Array.isArray(models)) return null

  // 遍历模型系列（顶层key：如'deepseek'）
  for (const familyKey of Object.keys(models)) {
    const modelGroups = models[familyKey]
    // 校验模型系列的值是否为对象
    if (!modelGroups || typeof modelGroups !== 'object' || Array.isArray(modelGroups)) continue

    // 遍历当前系列下的所有模型组
    for (const [_, modelGroup] of Object.entries(modelGroups)) {
      // 校验模型组是否包含items数组
      if (!modelGroup || !Array.isArray(modelGroup.items)) continue

      // 检查当前模型组的items中是否有匹配的inferenceName
      const hasMatch = modelGroup.items.some((item) => item.inferenceName === targetName)
      if (hasMatch) {
        return familyKey // 找到后返回对应的模型系列key
      }
    }
  }

  // 未找到匹配的模型系列
  return null
}

//根据inferenceId 将对应的modelname和相应id的item设为true；其他的modelname设为false，item不改动
const setSelectedByInferenceId = (models, targetId) => {
  // 遍历找到目标item及其所属模型组
  const [targetGroup, targetItem] = Object.values(models).flatMap(
    (family) =>
      Object.values(family)
        .map((group) => [group, group.items?.find((item) => item.inferenceId === targetId)])
        .find(([_, item]) => item) || []
  )

  if (!targetGroup || !targetItem) return // 未找到则退出

  // 处理所有模型组的选中状态：目标组为true，其他为false
  Object.values(models).forEach((family) => Object.values(family).forEach((group) => (group.selected = group === targetGroup)))

  // 确定要选中的item（目标可用则选目标，否则选同组第一个可用）
  const activeItem = !targetItem.disabled ? targetItem : targetGroup.items.find((item) => !item.disabled)

  // 更新组内item选中状态
  targetGroup.items.forEach((item) => (item.selected = activeItem ? item.inferenceId === activeItem.inferenceId : false))
}

const allModel = computed(() => {
  return allPlatformModels.value
})

// 根据模型名来更新selected状态，多选时需要修改逻辑
const setModelGroupSelectedByModelName = (models, targetModelName) => {
  // 校验输入有效性
  if (!models || typeof models !== 'object' || Array.isArray(models)) {
    console.warn('模型数据结构无效')
    return
  }

  // 遍历所有模型系列（如'deepseek'、'通义千问'）
  Object.values(models).forEach((modelFamily) => {
    // 遍历系列下的每个模型组（如'DeepSeek-R1'、'Qwen1.5-14B-Chat'）
    Object.entries(modelFamily).forEach(([groupKey, modelGroup]) => {
      // 模型组的标识即为groupKey（如"DeepSeek-R1"），直接与目标名称匹配
      const isTargetGroup = groupKey === targetModelName

      // 设置当前模型组的selected状态
      modelGroup.selected = isTargetGroup

      // 同步 item 级 selected：清除全部，再将目标组首个可用 item 设为 selected
      // 保证 getSelectedInferenceIdByModelName 能取到正确的 inferenceId
      if (Array.isArray(modelGroup.items)) {
        modelGroup.items.forEach((it) => (it.selected = false))
        if (isTargetGroup) {
          const activeItem = modelGroup.items.find((it) => !it.disabled)
          if (activeItem) {
            activeItem.selected = true
          }
        }
      }
    })
  })
}
const handleSelectModel = async (modelName, item) => {
  // 根据模型名来更新selected状态，多选时需要修改逻辑
  setModelGroupSelectedByModelName(allPlatformModels.value, modelName)
}

const beforeSelcetModel = (model, currentCompareId = null) => {
  const currentIndex = currentEditIndex.value
  let hasMessages = false

  hasMessages = messageListMap.value[currentIndex]?.length > 0
  const currentModel = props.sessionObj[currentIndex]?.inferenceId
  const isDifferentModel = currentModel !== model

  // 只有在switch模式下且切换到不同模型且有消息时才显示确认提示
  if (modelSelectType.value === 'switch' && isDifferentModel && hasMessages) {
    window.parent.postMessage({ isShowMask: true })
    proxy.$Modal.confirm({
      title: t('explore.newExperienceCenter.confirmSwitchModel'),
      width: 430,
      content: t('explore.newExperienceCenter.modelTalkSwitchModelContent'),
      onOk: () => {
        confirmSearchModel(model, currentCompareId)

        // 切换模型后滚动到对话底部
        forceScrollToBottom(currentIndex)

        window.parent.postMessage({ isShowMask: false })
      },
      onCancel: () => {
        window.parent.postMessage({ isShowMask: false })
      }
    })
  } else {
    // add模式或者不需要确认的情况下直接执行
    confirmSearchModel(model, currentCompareId)
  }
}
const currentEditIndex = ref(0)

// 添加定时器引用用于清理
const tokenRequestTimer = ref(null)
const confirmSearchModel = async (model, currentCompareId = null) => {
  try {
    await nextTick()
    const currentIndex = currentEditIndex.value
    const currentSession = props.sessionObj[currentIndex]
    if (modelSelectType.value === 'switch' && currentSession?.sessionId) {
      try {
        if (isMultiModelCompare.value) {
          // 多模型情况：切换模型时需要删除现有会话
          await deleteSession(currentSession.sessionId)
        } else {
          // 单模型情况：切换模型时保留会话，只重置compareId
          if (currentSession?.sessionId) {
            compareId.value = null
          }
        }

        // 切换模型不清空历史对话
        const message = messageListMap.value[currentIndex]
        if (message.length > 0 && message[message.length - 1].role !== 'clear-context') {
          message.push({
            role: 'clear-context'
          })
        }

        // 重置当前模型的相关状态
        reAnswerPromptMap.value[currentIndex] = ''
        messageIdMap.value[currentIndex] = ''
        totalStartTimeMap.value[currentIndex] = null
        isFirstThinkEventMap.value[currentIndex] = true
        isFirstAnswerEventMap.value[currentIndex] = true
        isFirstMessageMap.value[currentIndex] = true
      } catch (deleteError) {
        // 只在多模型删除会话失败时才会进入此错误处理
        console.error(`删除模型${currentIndex + 1}会话失败:`, deleteError)
        proxy.$Message.error(t('explore.newExperienceCenter.modelTalkDeleteSessionFailed'))
        return
      }
    }
    // 执行模型选择，传入当前的compareId
    await onSelectModel(model, currentEditIndex.value, currentCompareId || compareId.value)
    isSmartRoute.value = false
  } catch (error) {
    console.error('选择模型失败', error)
  }
}
// SSE连接
const sseConnect = async (sessionId, inferenceId, text, fileItem, modelIndex, reAnswer) => {
  const modelCtrl = new AbortController()
  try {
    ctrlList.value[modelIndex] = modelCtrl
    const model = props.sessionObj[modelIndex]

    // 1. 单模型上下文检查
    if (allSuccessFileIds.value?.length === 1 || fileItem?.attachments?.length === 1) {
      const res = await checkContextLength(
        inferenceId,
        {
          attachments: fileItem?.attachments || allSuccessAttachments.value,
          contextSize: model.contextSize
        },
        { signal: modelCtrl.signal }
      )
      systemMessage.value = res.result.fileContent
      if (res.result?.systemWarnMessage) {
        proxy.$Message.warning({
          content: res.result.systemWarnMessage,
          duration: 5,
          closable: true,
          background: false
        })
      }
    }

    // 如果没有文件附件，清空系统消息
    if ((fileItem?.attachments?.length ? fileItem?.attachments : allSuccessAttachments.value).length === 0) {
      systemMessage.value = null
    }
    const currentSystemPrompt = systemPromptMap.value[modelIndex] || ''
    const currentMaxTokens = parseInt(maxTokensMap.value[modelIndex] ?? (props.projectExperience ? model.maxTokensUplimit : 2048))
    const currentTopP = parseFloat(topPMap.value[modelIndex] ?? 0.9)
    const currentTemperature = parseFloat(temperatureMap.value[modelIndex] ?? 0.7)

    // 2. 构造请求参数（与历史消息格式对齐）
    const isRetrival = knowledgeTooltipRef.value?.knowledgeOpen == true && selectedKnowledgeId.value != ''
    const canSearch = webSearchSelected.value && showWebSearch.value
    const params = JSON.stringify({
      prompt: typeof text === 'string' ? text : promptText.value,
      sessionId,
      // 只有在重新回答时才传递messageId，正常对话时不传递
      messageId: reAnswer ? messageIdMap.value[modelIndex] : '',
      search: canSearch,
      retrieval: isRetrival,
      databaseIds: isRetrival ? selectedKnowledgeId.value : null,
      retrievalConfig: isRetrival && retrievalConfig.value ? retrievalConfig.value : null,
      attachments: fileItem?.attachments || allSuccessAttachments.value,
      systemMessage: systemMessage.value,
      systemPrompt: currentSystemPrompt,
      maxTokens: currentMaxTokens,
      topP: currentTopP,
      temperature: currentTemperature,
      ...(enableThinking.value !== null && { enableThinking: enableThinking.value }),
      smartRoute: model.domainType === 'ruleRoute' ? false : isSmartRoute.value,
      ruleRoute: enableRuleRoute.value && model.domainType === 'ruleRoute',
      ruleEndpoint: enableRuleRoute.value && model.domainType === 'ruleRoute' ? model.endpoint : null,
      endpoint: model.endpoint || null,
      apiKey: zxtyApiKey.value || ''
    })
    const lastDatabaseName = JSON.parse(params).retrieval ? resultNamesList.value : null
    reAnswerPromptMap.value[modelIndex] = JSON.parse(params).prompt

    // 3. 构造用户消息（与历史消息格式完全对齐）
    const extractedFiles = getExtractSuccessFiles(uploadList.value)
    const userMsg = {
      role: 'user',
      prompt: JSON.parse(params).prompt,
      allSuccessNames: allSuccessNames.value,
      uploadList: extractedFiles,
      attachments: fileItem?.attachments || allSuccessAttachments.value,
      messageId: messageIdMap.value[modelIndex] || '',
      systemMessage: systemMessage.value
    }

    // 4. 构造回答消息（与历史消息格式完全对齐）
    const answerMsg = {
      role: 'answer',
      showStartLoading: true,
      showWebSearch: false,
      showKnowledge: false,
      knowledgeList: [],
      searchContents: [],
      showDeepThink: false,
      deepThinkLoading: false,
      expandDeepThink: true,
      isFirstAnswer: true,
      deepThinkContent: '',
      deepThinkTime: 0,
      sentence: '',
      showStopGenerate: false,
      showDotLoading: false,
      showBtnGroup: false,
      showToken: false,
      attachments: fileItem?.attachments || allSuccessAttachments.value,
      messageId: messageIdMap.value[modelIndex] || '',
      systemMessage: systemMessage.value,
      prompt: promptText.value,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      totalTime: 0,
      firstTokenTime: 0,
      averageToken: 0,
      thinking: '', // 对齐历史消息的thinking字段
      usage: {} // 对齐历史消息的usage字段
    }

    // 5. 推进消息到对应模型的列表（初始化+追加）
    if (!Array.isArray(messageListMap.value[modelIndex])) {
      messageListMap.value[modelIndex] = [] // 初始化当前模型的消息列表
    }
    messageListMap.value[modelIndex].push(userMsg)
    messageListMap.value[modelIndex].push(answerMsg)

    // 6. 清空输入框（延迟清空uploadList，确保所有模型的SSE连接都建立后再清空）
    if (!isMultiModelCompare.value || modelIndex === props.sessionObj.length - 1) {
      // 单模型模式或最后一个模型时才清空uploadList
      inputActionsRef.value.uploadList = []
    }
    promptText.value = ''
    const lastMessage = last(messageListMap.value[modelIndex])
    // 7. 发送消息时始终滚动所有模型到底部（强制滚动会同时解除容器的滚动锁定）
    await nextTick(() => {
      scrollAllModelsToBottom()
    })

    // 8. 建立SSE连接 - 记录开始时间（排除预处理时间）
    totalStartTimeMap.value[modelIndex] = dayjs()
    lastMessage.isFirstAnswer = true
    if (!sample.value && model.poolId) {
      sessionStorage.setItem('pool_id', model.poolId)
    }
    const streamOptions = {
      signal: modelCtrl.signal,
      onopen: (response) => {
        if (!response.ok) {
          console.error(`模型${modelIndex} SSE连接失败，响应状态:`, response.status)
          lastMessage.showStartLoading = false
          // 不要在这里立即设置buttonLoading，让stopSse处理
          stopSse(modelIndex)
        } else {
          clearFileList()
          if (!sample.value && sessionId && typeof emit === 'function') {
            emit('updateHistoryList', sessionId)
          }
        }
      },
      onmessage: async (ev) => {
        showGenerate.value = true
        const data = JSON.parse(ev.data)
        messageIdMap.value[modelIndex] = data.messageId

        // 首次消息时间（每个模型独立）
        if (isFirstMessageMap.value[modelIndex]) {
          lastMessage.firstTokenTime = dayjs().diff(totalStartTimeMap.value[modelIndex], 'millisecond')
          isFirstMessageMap.value[modelIndex] = false
        }

        if (data.selectModel) {
          lastMessage.selectModel = data.selectModel
        }

        // 错误处理
        if (ev.event === 'error') {
          const errorMsg = (data.content || data.errorMessage || t('explore.newExperienceCenter.serverBusy')).replace(
            t('explore.newExperienceCenter.modelTalkServerError'),
            t('explore.newExperienceCenter.serverBusy')
          )
          lastMessage.sentence = lastMessage.sentence ? `${lastMessage.sentence}\n${errorMsg}` : errorMsg
          lastMessage.showStartLoading = false
          lastMessage.showBtnGroup = true
          stopSse(modelIndex)
        }
        // 网页搜索
        else if (ev.event === 'SEARCH') {
          lastMessage.showWebSearch = true
          lastMessage.searchContents = data.searchContents || []
          lastMessage.thinking = lastMessage.deepThinkContent // 对齐历史消息的thinking字段
        }
        // 深度思考
        else if (ev.event === 'THINKING') {
          if (isFirstThinkEventMap.value[modelIndex]) {
            startTime.value = dayjs()
            isFirstThinkEventMap.value[modelIndex] = false
          }
          lastMessage.showStartLoading = false
          lastMessage.showDeepThink = true
          lastMessage.deepThinkLoading = true
          lastMessage.deepThinkContent = handleSearchUrl(lastMessage.searchContents, data.content)
          lastMessage.thinking = lastMessage.deepThinkContent // 对齐历史消息的thinking字段
        }
        // 正常回答
        else {
          lastMessage.showStartLoading = false
          lastMessage.showDotLoading = true
          if (data.content && lastMessage.isFirstAnswer) {
            lastMessage.expandDeepThink = false
            lastMessage.deepThinkLoading = false
            lastMessage.isFirstAnswer = false
          }
          // 格式化回答内容（与历史消息处理逻辑一致）；content 为空的终止事件
          // （LiteLLM 链的 finish_reason/usage 块 delta 为空，以无名事件转发）不清空已渲染回答
          lastMessage.sentence = data.content
            ? handleSearchUrl(lastMessage.searchContents, data.content)
                .replace(/\\\[([\s\S]*?)\\\]/g, '$$$ $1 $$$')
                .replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$')
            : lastMessage.sentence
          // 首次回答时间
          if (isFirstAnswerEventMap.value[modelIndex] && data.content) {
            lastMessage.deepThinkTime = dayjs().diff(startTime.value, 'second')
            isFirstAnswerEventMap.value[modelIndex] = false
          }
        }

        // 流式输出过程中的滚动由 v-auto-scroll 指令的 MutationObserver 自动处理
        // （用户上滑锁定的容器不会跟随，回到底部后自动恢复）

        // 回答完成（Token统计）
        if (data.usage) {
          lastMessage.promptTokens = data.usage.promptTokens
          lastMessage.completionTokens = data.usage.completionTokens
          lastMessage.totalTokens = data.usage.totalTokens
          const elapsedMs = dayjs().diff(totalStartTimeMap.value[modelIndex], 'millisecond')
          lastMessage.totalTime = Math.max(0.001, Number((elapsedMs / 1000).toFixed(2)))
          const completionTokens = Number(lastMessage.completionTokens) || 0
          lastMessage.averageToken = completionTokens === 0 ? 0 : Number((completionTokens / lastMessage.totalTime).toFixed(2))
        }
        if (data.finishReason === 'STOP') {
          lastMessage.showBtnGroup = true
          lastMessage.showToken = Boolean(data.usage)

          if (JSON.parse(params).retrieval) {
            lastMessage.showKnowledge = true
            lastMessage.knowledgeList = lastDatabaseName
          }
          stopSse(modelIndex)
        } else if (data.finishReason === 'LENGTH') {
          lastMessage.sentence = `${lastMessage.sentence || ''}\n${t('explore.newExperienceCenter.replyLengthLimit')}`
          stopSse(modelIndex)
        }
      },
      onclose: () => stopSse(modelIndex),
      onerror: (err) => {
        console.error(`模型${modelIndex} SSE错误:`, err)
        lastMessage.sentence = err.message || t('explore.newExperienceCenter.modelTalkSseError')
        lastMessage.showStartLoading = false
        stopSse(modelIndex)
      }
    }
    if (!props.projectExperience) throw new Error('当前调用项目不可用')
    await props.projectExperience.stream(inferenceId, JSON.parse(params), streamOptions)
  } catch (error) {
    if (modelCtrl.signal.aborted || ctrlList.value[modelIndex] !== modelCtrl) return
    console.error(`模型${modelIndex} SSE连接失败:`, error)

    // 清理失败的SSE连接
    if (ctrlList.value[modelIndex]) {
      ctrlList.value[modelIndex].abort()
      ctrlList.value[modelIndex] = null
    }

    // 检查是否所有连接都已失败或停止
    const activeConnections = ctrlList.value.filter((ctrl) => ctrl && !ctrl.signal.aborted)
    if (activeConnections.length === 0) {
      buttonLoading.value = false
      showGenerate.value = false
      emit('updateDisabledStatus', buttonLoading.value)
    }

    const modelMessages = messageListMap.value[modelIndex] || []
    const lastAnswerMsg = modelMessages.findLast((item) => item.role === 'answer')
    if (lastAnswerMsg) {
      lastAnswerMsg.showStartLoading = false
    }
  }
}
const stopSse = (modelIndex) => {
  // 停止指定模型的SSE连接
  if (ctrlList.value[modelIndex]) {
    ctrlList.value[modelIndex].abort()
    // 设为null而不是splice，避免改变数组索引
    ctrlList.value[modelIndex] = null
  }
  const modelMessages = messageListMap.value[modelIndex] || []
  const lastAnswerMsg = modelMessages.findLast((item) => item.role === 'answer')
  if (lastAnswerMsg) {
    lastAnswerMsg.showStartLoading = false
    lastAnswerMsg.showDotLoading = false
    lastAnswerMsg.showBtnGroup = true
  }

  // 检查是否所有模型的SSE连接都已停止
  // 确保ctrlList数组中没有活跃的控制器
  const activeConnections = ctrlList.value.filter((ctrl) => ctrl && !ctrl.signal.aborted)
  const allConnectionsStopped = activeConnections.length === 0

  if (allConnectionsStopped) {
    buttonLoading.value = false
    showGenerate.value = false
    emit('updateDisabledStatus', buttonLoading.value)
  }
}

// 可以发送消息
const fileExtractSuccess = computed(() => {
  return canSendMsg(inputActionsRef.value && inputActionsRef.value.uploadList)
})
const isBtnDisabled = computed(() => {
  return sharedHistory.value || expericenceDisabled.value || globalDisabled.value || (!!uploadList.value.length && !fileExtractSuccess.value)
})

const summaryText = computed(() => t('explore.newExperienceCenter.summaryText'))

const placeholderContent = computed(() => {
  return inputActionsRef.value && inputActionsRef.value.uploadList.some((item) => item.extractStatus === uploadStatusMap.EXTRACT_SUCCESS)
    ? summaryText.value
    : t('explore.newExperienceCenter.inputPlaceholderShort')
})

const isPromptEmpty = computed(() => placeholderContent.value !== summaryText.value)

const handleSearchUrl = (list, text) => {
  const regex = /\[citation:(\d+)\]/g
  if (list && list.length) {
    return text.replace(regex, (match, citationIndex) => {
      const index = parseInt(citationIndex, 10) - 1
      const href = list[index] ? list[index]?.link : ''
      // 构造 <a> 标签
      if (href) {
        return `<a class="citation" href="${href}" target="_blank">${citationIndex}</a>`
      } else {
        return `<span class="citation">${citationIndex}</span>`
      }
    })
  } else {
    return text.replace(regex, '<span class="citation">$1</span>')
  }
}
const reAnswerPromptMap = ref([])
const messageIdMap = ref([])
const totalStartTimeMap = ref([])
const isFirstThinkEventMap = ref([])
const isFirstAnswerEventMap = ref([])
const isFirstMessageMap = ref([])

// 强制滚动指定模型到底部（v-auto-scroll 的强制滚动会同时解除该容器的滚动锁定）
const forceScrollToBottom = (modelIndex) => {
  if (modelIndex < 0 || modelIndex >= props.sessionObj.length) return
  const modelContainer = modelScrollRefs.value[modelIndex]
  modelContainer?._forceScrollToBottom?.()
}

// 批量滚动所有模型到底部
const scrollAllModelsToBottom = () => {
  props.sessionObj.forEach((_, modelIndex) => {
    forceScrollToBottom(modelIndex)
  })
}

// 暴露给父组件的滚动方法
const scrollToBottom = (modelIndex = 0) => {
  forceScrollToBottom(modelIndex)
}

// 查询剩余token
const queryToken = async () => {
  if (props.projectExperience) return
  try {
    const res = await queryTokenRemain()
    if (res && typeof res.result === 'number') {
      tokenNum.value = res.result
      showUseUpTip.value = tokenNum.value === 0
    } else {
      proxy.$Message.error(t('explore.newExperienceCenter.getTokenFailed'))
    }
  } catch (error) {
    proxy.$Message.error(t('explore.newExperienceCenter.getTokenFailedRetry'))
  }
}
const sendMessage = async (text, fileItem) => {
  if (sharedHistory.value || expericenceDisabled.value || globalDisabled.value) return
  const validModels = props.sessionObj?.filter((item) => item?.inferenceId) || []
  if (validModels.length === 0) {
    proxy.$Message.warning(t('explore.newExperienceCenter.selectModelFirst'))
    return
  }
  const generation = new AbortController()
  try {
    globalCtrl.value = generation
    ctrlList.value = []
    buttonLoading.value = true

    // 1. 前置校验：上下文长度检查（取第一个有效模型）
    const model = props.sessionObj[0]
    const validModels = props.sessionObj?.filter((item) => item?.inferenceId) || []
    if (validModels.length === 0) throw new Error('无可用的模型配置')

    if (allSuccessFileIds.value?.length > 1 || fileItem?.attachments?.length > 1) {
      const resContent = await checkContextLength(validModels[0].inferenceId, {
        attachments: fileItem?.attachments || allSuccessAttachments.value,
        contextSize: model.contextSize
      })
      systemMessage.value = resContent.result.fileContent
      if (resContent.result?.systemWarnMessage) {
        proxy.$Message.warning({
          content: resContent.result.systemWarnMessage,
          duration: 5,
          closable: true,
          background: false
        })
        buttonLoading.value = false
        return
      }
    }
    await queryToken()
    if (generation.signal.aborted) return
    tokenCount.value = 0

    // 2. 处理会话创建逻辑
    const sessionLabel =
      promptText.value.length > 20 ? promptText.value.substring(0, 20) + '...' : promptText.value || t('explore.newExperienceCenter.newDialog')
    let currentCompareId = compareId.value

    // 3. 多模型对比模式的特殊处理
    let preProcessedModelIndex = -1 // 标记预处理过的模型索引
    if (isMultiModelCompare.value && !currentCompareId) {
      // 场景1：初始多模型对比，还没有compareId
      // 先为第一个没有sessionId的模型创建会话获取compareId
      const firstModelWithoutSession = validModels.find((model) => !model.sessionId)
      if (firstModelWithoutSession) {
        const firstRes = await createSession({
          inferenceId: firstModelWithoutSession.inferenceId,
          sessionLabel: sessionLabel
          // 不传compareId，让后端自动分配
        })

        if (generation.signal.aborted) return
        if (firstRes?.result?.compareId) {
          currentCompareId = firstRes.result.compareId
          compareId.value = currentCompareId
          // 更新第一个模型的sessionId
          const firstIndex = validModels.indexOf(firstModelWithoutSession)
          emit('updateSessionObj', firstIndex, { ...firstModelWithoutSession, sessionId: firstRes.result.sessionId })
          preProcessedModelIndex = firstIndex // 标记已处理的模型索引
        } else {
          throw new Error('第一个模型创建会话失败，无法获取compareId')
        }
      }
    }

    // 4. 并发处理剩余模型
    const modelResults = []
    await Promise.all(
      validModels.map(async (model, modelIndex) => {
        if (generation.signal.aborted) return
        try {
          // 跳过已经预处理过的模型
          if (modelIndex === preProcessedModelIndex) {
            // 已预处理的模型，需要从创建结果中获取sessionId
            isFirstThinkEventMap.value[modelIndex] = true
            isFirstAnswerEventMap.value[modelIndex] = true
            isFirstMessageMap.value[modelIndex] = true
            // 重新获取更新后的sessionId
            const updatedModel = props.sessionObj[modelIndex]
            await sseConnect(updatedModel.sessionId, updatedModel.inferenceId, text, fileItem, modelIndex, false)
            modelResults.push({ index: modelIndex, success: true, msg: '预处理模型SSE连接成功' })
            return
          }

          const { sessionId: modelSessionId, inferenceId: modelInferenceId } = model
          isFirstThinkEventMap.value[modelIndex] = true
          isFirstAnswerEventMap.value[modelIndex] = true
          isFirstMessageMap.value[modelIndex] = true

          if (modelSessionId) {
            // 已有sessionId，直接连接SSE
            await sseConnect(modelSessionId, modelInferenceId, text, fileItem, modelIndex, false)
            modelResults.push({ index: modelIndex, success: true, msg: 'SSE连接成功' })
          } else {
            // 无sessionId：创建会话
            let createParams = {
              inferenceId: modelInferenceId,
              sessionLabel: sessionLabel
            }

            // 多模型对比模式：传入compareId（优先使用currentCompareId，否则使用全局compareId）
            if (isMultiModelCompare.value) {
              const targetCompareId = currentCompareId || compareId.value
              if (targetCompareId) {
                createParams.compareId = targetCompareId
              }
            }

            const res = await createSession(createParams)
            if (generation.signal.aborted) return

            if (res?.result) {
              // 如果创建会话返回了compareId，更新全局compareId
              if (res.result.compareId && !compareId.value) {
                compareId.value = res.result.compareId
              }

              // 更新父组件sessionId
              emit('updateSessionObj', modelIndex, { ...model, sessionId: res.result.sessionId })
              // 连接SSE
              await sseConnect(res.result.sessionId, modelInferenceId, text, fileItem, modelIndex, false)
              nextTick(() => {
                scrollAllModelsToBottom()
              })
              modelResults.push({ index: modelIndex, success: true, msg: '创建会话并连接成功' })
            } else {
              throw new Error(`模型${modelIndex + 1}创建会话返回空`)
            }
          }
        } catch (modelError) {
          console.error(`模型${modelIndex + 1}处理失败:`, modelError)
          modelResults.push({ index: modelIndex, success: false, msg: modelError.message })
        }
      })
    )

    if (generation.signal.aborted) return
    // 4. 失败提示
    const failedModels = modelResults.filter((item) => !item.success)
    if (failedModels.length > 0 && failedModels.length < validModels.length) {
      const failMsg = `${t('explore.newExperienceCenter.modelTalkPartialFailed')}${failedModels.map((item) => t('explore.newExperienceCenter.modelTalkModelPartialFailed', { index: item.index + 1, msg: item.msg })).join('；')}`
      proxy.$Message.warning({ content: failMsg, duration: 6, closable: true })
    } else if (failedModels.length === validModels.length) {
      throw new Error('所有模型处理均失败')
    }
  } catch (error) {
    if (generation.signal.aborted) return
    buttonLoading.value = false
    proxy.$Message.error(t('explore.newExperienceCenter.serverBusy'))
  } finally {
    if (!generation.signal.aborted) showGenerate.value = false
  }
}
const onStop = () => {
  try {
    // 终止全局控制器，停止所有SSE连接
    globalCtrl.value.abort()
    globalCtrl.value = new AbortController() // 重置全局控制器

    // 记录哪些模型有活跃的SSE连接（正在进行的对话）
    const activeModels = []
    ctrlList.value.forEach((ctrl, index) => {
      if (ctrl) {
        activeModels.push(index)
        ctrl.abort()
        ctrlList.value[index] = null
      }
    })

    // 清空控制器数组
    ctrlList.value = []

    // 重置全局状态
    buttonLoading.value = false
    showGenerate.value = false

    activeModels.forEach(modelIndex => {
      const modelMessages = messageListMap.value[modelIndex] || []
      const lastAnswerMsg = modelMessages.findLast((item) => item.role === 'answer')
      if (lastAnswerMsg) {
        lastAnswerMsg.showStopGenerate = true
        lastAnswerMsg.deepThinkLoading = false
        lastAnswerMsg.showDotLoading = false
        lastAnswerMsg.showBtnGroup = true
        lastAnswerMsg.showToken = false
        lastAnswerMsg.showStartLoading = false

        // 计算思考时间
        if (startTime.value) {
          lastAnswerMsg.deepThinkTime = dayjs().diff(startTime.value, 'second')
        }
      }
      // 重置模型独立标识
      isFirstMessageMap.value[modelIndex] = true
      isFirstAnswerEventMap.value[modelIndex] = false
    })

    // 触发状态更新 + 查询Token
    emit('updateDisabledStatus', buttonLoading.value)
    queryToken()
  } catch (error) {
    console.error('停止会话流程异常:', error)
    proxy?.$Message?.error(t('explore.newExperienceCenter.modelTalkStopGenerateFailed'))
    // 确保在异常情况下也重置buttonLoading
    buttonLoading.value = false
    showGenerate.value = false
    emit('updateDisabledStatus', buttonLoading.value)
  }
}
// 清空 uploadList 的信息
const clearFileList = () => {
  if (inputActionsRef.value?.uploadList) {
    inputActionsRef.value.uploadList.splice(0) // 原地清空
  }
}
const handleKeyDown = (event) => {
  if (event.isComposing || event.keyCode === 229) return
  if (event.shiftKey && event.key === 'Enter') {
    event.preventDefault()
    promptText.value += '\n'
    nextTick(() => {
      scrollAllModelsToBottom()
    })
  } else if (event.key === 'Enter') {
    event.preventDefault()
    if (!buttonLoading.value && !isBtnDisabled.value && !smartRouteSendDisabled.value &&
      (!sendButtonDisabled.value || !isPromptEmpty.value)) {
      if (!isPromptEmpty.value && !promptText.value) {
        promptText.value = summaryText.value
      }
      sendMessage(promptText.value)
    } else if (buttonLoading.value) {
      proxy.$Message.warning(t('explore.newExperienceCenter.modelTalkWaitPrevAnswer'))
    }
  }
}

const onShowDeepInfo = (modelIndex, itemIndex, item) => {
  if (!messageListMap.value[modelIndex]) return
  item.expandDeepThink = !item.expandDeepThink
}

// 重新回答
const clickReAnswer = (modelIndex, item) => {
  if (!messageListMap.value[modelIndex]) return
  // 移除当前模型最后2条消息
  messageListMap.value[modelIndex] = messageListMap.value[modelIndex].slice(0, -2)
  // 发送重新回答请求（只对指定模型）
  const prompt = reAnswerPromptMap.value[modelIndex]
  sendMessageForSingleModel(modelIndex, prompt, { ...item })
}

// 为单个模型发送消息的函数（用于重新生成）
const sendMessageForSingleModel = async (modelIndex, text, fileItem) => {
  if (sharedHistory.value || expericenceDisabled.value || globalDisabled.value) return
  const generation = new AbortController()
  try {
    globalCtrl.value = generation
    buttonLoading.value = true

    // 1. 前置校验
    const model = props.sessionObj[modelIndex]
    if (!model?.inferenceId) throw new Error(t('explore.newExperienceCenter.modelTalkModelUnavailable2', { index: modelIndex + 1 }))

    if (allSuccessFileIds.value?.length > 1 || fileItem?.attachments?.length > 1) {
      const resContent = await checkContextLength(model.inferenceId, {
        attachments: fileItem?.attachments || allSuccessAttachments.value,
        contextSize: model.contextSize
      })
      systemMessage.value = resContent.result.fileContent
      if (resContent.result?.systemWarnMessage) {
        proxy.$Message.warning({
          content: resContent.result.systemWarnMessage,
          duration: 5,
          closable: true,
          background: false
        })
        buttonLoading.value = false
        return
      }
    }

    await queryToken()
    if (generation.signal.aborted) return
    tokenCount.value = 0

    // 2. 初始化模型状态
    isFirstThinkEventMap.value[modelIndex] = true
    isFirstAnswerEventMap.value[modelIndex] = true
    isFirstMessageMap.value[modelIndex] = true

    // 3. 检查是否有sessionId，没有则创建会话
    let sessionId = model.sessionId
    if (!sessionId) {
      const sessionLabel = text.length > 20 ? text.substring(0, 20) + '...' : text || t('explore.newExperienceCenter.newDialog')
      const createParams = {
        inferenceId: model.inferenceId,
        sessionLabel: sessionLabel
      }

      // 如果是多模型对比模式且有compareId，传入compareId
      if (isMultiModelCompare.value && compareId.value) {
        createParams.compareId = compareId.value
      }

      const res = await createSession(createParams)
      if (generation.signal.aborted) return
      if (res?.result) {
        // 如果创建会话返回了compareId，更新全局compareId
        if (res.result.compareId && !compareId.value) {
          compareId.value = res.result.compareId
        }

        sessionId = res.result.sessionId
        // 更新父组件sessionId
        emit('updateSessionObj', modelIndex, { ...model, sessionId })
      } else {
        throw new Error(t('explore.newExperienceCenter.modelTalkCreateSessionFailed'))
      }
    }

    // 4. 连接SSE
    await sseConnect(sessionId, model.inferenceId, text, fileItem, modelIndex, true)
  } catch (error) {
    if (generation.signal.aborted) return
    buttonLoading.value = false
    proxy.$Message.error(t('explore.newExperienceCenter.serverBusy'))
  } finally {
    if (!generation.signal.aborted) showGenerate.value = false
  }
}
const onClickSearchIcon = () => {
  if (knowledgeTooltipRef.value?.knowledgeOpen) return
  webSearchSelected.value = !webSearchSelected.value
  if (webSearchSelected.value) {
    knowledgeDisabled.value = true
  } else {
    knowledgeDisabled.value = false
  }
}

const onClickThinkIcon = () => {
  // 多模型下，所有模型都必须允许关闭深度思考才能切换
  if (!Array.isArray(props.sessionObj) || !props.sessionObj.every((item) => item.allowDisableThinking === true)) {
    return
  }
  deepThinkSelected.value = !deepThinkSelected.value
}
const onClickKnowledgeIcon = () => {
  if (webSearchSelected.value || knowledgeDisabled.value || globalDisabled.value) return
  // if (!knowledgeTooltipRef.value?.knowledgeOpen) {
  //   knowledgeTooltipRef.value.knowledgeOpen = true
  // }
  // if (knowledgeTooltipRef.value?.knowledgeOpen) {
  //   webSearchDisabled.value = true
  // }
  knowledgeTooltipRef.value.knowledgeOpen = !knowledgeTooltipRef.value?.knowledgeOpen
  webSearchDisabled.value = !knowledgeTooltipRef.value?.knowledgeOpen
}

// 筛选知识库名字的函数
const resultNamesList = ref([])
const resultIdsList = ref([])
const retrievalConfig = ref(null)
const selectedKnowledgeName = computed(() => {
  return t('explore.newExperienceCenter.basedOnMyKnowledge') + resultNamesList.value.join(',')
})

const selectedKnowledgeId = computed(() => {
  return resultIdsList.value.join(',')
})

const filterNames = (knowledgeList, idSet) => {
  return knowledgeList.filter((item) => idSet.has(item.id)).map((item) => '"' + item.name + '"')
}
const filterIds = (knowledgeList, idSet) => {
  return knowledgeList.filter((item) => idSet.has(item.id)).map((item) => item.id)
}
watch(
  () => knowledgeTooltipRef.value?.knowledgeOpen,
  (val) => {
    if (!val) {
      webSearchDisabled.value = false
      // proxy.$Message.info('知识库已停用')
    } else {
      proxy.$Message.success(t('explore.newExperienceCenter.knowledgeEnabled'))
      webSearchDisabled.value = true
    }
  },
  { immediate: false }
)

watch(
  () => knowledgeTooltipRef.value?.selectedIds,
  (val) => {
    if (val.size > 0) {
      resultNamesList.value = filterNames(knowledgeData.value, val)
      resultIdsList.value = filterIds(knowledgeData.value, val)
      queryKnowledgeInfo([...val][0]).then((res) => {
        retrievalConfig.value = res.retrievalConfig
      })
    } else {
      resultNamesList.value = []
      resultIdsList.value = []
    }
  },
  { deep: true }
)
const enterModelCompare = async () => {
  modelSelectType.value = 'add'
  // 模型选择框打开为上一次选择的模型
  await resetSelectModalType()
  const length = props.sessionObj.length
  modelSelectModalRef.value.selectedModel = props.sessionObj[length - 1].inferenceName
  modelSelectModalRef.value.selectedModelFamily = props.sessionObj[length - 1].modelFamily
  modelSelectModalRef.value.currentFamily = findFamilyByinferenceName(allPlatformModels.value, props.sessionObj[length - 1].inferenceName)
  setSelectedByInferenceId(allPlatformModels.value, props.sessionObj[length - 1].inferenceId)
  modelSelectModalRef.value.currentModels = allPlatformModels.value[modelSelectModalRef.value.currentFamily]
  window.parent.postMessage({ isShowMask: true })
  modelSelectModalRef.value.modelSelectModal = true
}

const removeAtIndex = (arr, targetIndex) => {
  return arr.filter((_, index) => index !== targetIndex)
}
const clearModelOperate = async (index) => {
  if (ctrlList.value[index]) {
    ctrlList.value[index].abort()
  }
  // 清理对应索引的所有组件引用和状态
  messageListMap.value = removeAtIndex(messageListMap.value, index)
  messageIdMap.value = removeAtIndex(messageIdMap.value, index)
  reAnswerPromptMap.value = removeAtIndex(reAnswerPromptMap.value, index)
  totalStartTimeMap.value = removeAtIndex(totalStartTimeMap.value, index)
  isFirstThinkEventMap.value = removeAtIndex(isFirstThinkEventMap.value, index)
  isFirstAnswerEventMap.value = removeAtIndex(isFirstAnswerEventMap.value, index)
  isFirstMessageMap.value = removeAtIndex(isFirstMessageMap.value, index)
  systemPromptMap.value = removeAtIndex(systemPromptMap.value, index)
  maxTokensMap.value = removeAtIndex(maxTokensMap.value, index)
  topPMap.value = removeAtIndex(topPMap.value, index)
  temperatureMap.value = removeAtIndex(temperatureMap.value, index)

  const newParamsDialogRef = removeAtIndex(paramsDialogRef.value, index)
  const newApiCallDrawerRefs = removeAtIndex(apiCallDrawerRefs.value, index)
  const newCtrlList = removeAtIndex(ctrlList.value, index)

  // 重新赋值以确保Vue的响应式系统能正确追踪变化
  paramsDialogRef.value = newParamsDialogRef
  apiCallDrawerRefs.value = newApiCallDrawerRefs
  ctrlList.value = newCtrlList

  // 等待DOM更新后，重新绑定组件引用
  await nextTick()

  // 重新绑定剩余模型的组件引用，确保参数对话框显示正确的值
  props.sessionObj.forEach((model, newIndex) => {
    if (paramsDialogRef.value[newIndex]?.formItem) {
      // 优先使用已保存的参数值，如果没有则使用模型的默认值
      paramsDialogRef.value[newIndex].formItem.max_tokens =
        maxTokensMap.value[newIndex] || (model.maxTokensUplimit ? parseInt(model.maxTokensUplimit) || 0 : 0)
      paramsDialogRef.value[newIndex].formItem.systemPrompt = systemPromptMap.value[newIndex] || ''
      paramsDialogRef.value[newIndex].formItem.top_p = topPMap.value[newIndex] || 0.9
      paramsDialogRef.value[newIndex].formItem.temperature = temperatureMap.value[newIndex] || 0.7
    }
  })
}

const removeModel = async (index) => {
  const targetModel = props.sessionObj[index]
  if (!targetModel) {
    proxy.$Message.warning(t('explore.newExperienceCenter.modelTalkRemoveNotFound'))
    return
  }
  const { sessionId, inferenceId } = targetModel
  // 如果有对话信息提示
  if (messageListMap.value[index].length > 0) {
    window.parent.postMessage({ isShowMask: true })
    proxy.$Modal.confirm({
      title: t('explore.newExperienceCenter.modelTalkRemoveConfirmTitle'),
      width: 430,
      content: t('explore.newExperienceCenter.modelTalkRemoveContent'),
      okText: t('explore.newExperienceCenter.modelTalkRemoveOkText'),
      onOk: async () => {
        try {
          if (sessionId) {
            const deleteRes = await deleteSession(sessionId)
            if (!deleteRes.result) {
              throw new Error(t('explore.newExperienceCenter.modelTalkRemoveSessionFailed'))
            }
          }
          emit('updateSessionObj', 'remove', index)
          await clearModelOperate(index)
        } catch (error) {
          console.error(`移除模型${index}失败：`, error)
          proxy.$Message.error(t('explore.newExperienceCenter.modelTalkRemoveFailedRetry'))
        } finally {
          window.parent.postMessage({ isShowMask: false })
        }
      },
      onCancel: () => {
        window.parent.postMessage({ isShowMask: false })
      }
    })
  } else {
    emit('updateSessionObj', 'remove', index)
    await clearModelOperate(index)
  }
}
// 如果正在生成回答，则不执行新建会话
const onNewSession = async () => {
  try {
    if (buttonLoading.value) {
      return
    }

    if (props.sessionObj.length == 0) {
      proxy.$Message.warning(t('explore.newExperienceCenter.selectModelFirst'))
      return
    }

    if (allSessionsNull.value) {
      proxy.$Message.success({
        content: t('explore.newExperienceCenter.alreadyNewDialog')
      })
      return
    }

    // 重置compareId，新会话需要新的compareId
    compareId.value = null

    // 为所有模型创建新会话
    const newSessions = props.sessionObj.map((model, index) => ({
      ...model, // 保留原有的所有属性
      sessionId: null
    }))
    // 新建会话，默认第一个模型
    if (sharedHistory.value && !findModelById(allPlatformModels.value, newSessions[0].inferenceId)) {
      await switchToRecommendedModel()
    } else {
      emit('updateSessionObj', 0, newSessions[0])
    }
    emit('updateMessageList', 0, [], 1)
    // // 批量更新会话信息
    // newSessions.forEach((newSession, index) => {
    //   emit('updateSessionObj', index, newSession)
    //   // 重置对应模型的消息列表
    //   emit('updateMessageList', index, [], props.sessionObj.length)
    // })

    // 重置状态
    messageList.value = []
    messageListMap.value = [] // 清空所有模型的消息列表
    promptText.value = ''
    tokenCount.value = 0
    showSearchPanel.value = false
    // 查询剩余token
    await queryToken()
  } catch (error) {
    console.error('创建新会话失败', error)
    proxy.$Message.error(t('explore.newExperienceCenter.createSessionFailed'))
  }
}

// 监听sessionObj变化，同步maxTokens和弹窗表单，模型切换会用到
const lastSessionModelIds = ref([])

const generateParamValue = (
  index,
  oldModelIds,
  newModelIds,
  historyValue, // 历史值
  defaultValue, // 默认值（模型变化时用）
  customLogic = null // maxTokens需要解析模型字段
) => {
  // 1. 精准判断当前索引模型是否变化
  const oldModelId = oldModelIds[index]
  const currentModelId = newModelIds[index]
  const isChanged = !oldModelId || oldModelId !== currentModelId

  // 2. 模型变化 → 用默认值/自定义逻辑；未变化 → 用历史值（无则用默认值）
  if (isChanged) {
    return customLogic ? customLogic() : defaultValue
  } else {
    return historyValue ?? defaultValue
  }
}

watch(
  () => props.sessionObj,
  (newSessionList) => {
    if (!Array.isArray(newSessionList)) return
    const currentMessagesLength = messageListMap.value.length || 0
    const newSessionLength = newSessionList.length
    // 1. 获取新模型的唯一标识
    const newModelIds = newSessionList.map((item) => item.inferenceId)
    // 2. 遍历每个索引，单独判断是否模型变化
    maxTokensMap.value = newSessionList.map((item, index) =>
      generateParamValue(index, lastSessionModelIds.value, newModelIds, maxTokensMap.value[index], 0, () =>
        item.maxTokensUplimit ? parseInt(item.maxTokensUplimit) : 0
      )
    )
    topPMap.value = newSessionList.map((_, index) => generateParamValue(index, lastSessionModelIds.value, newModelIds, topPMap.value[index], 0.9))
    temperatureMap.value = newSessionList.map((_, index) =>
      generateParamValue(index, lastSessionModelIds.value, newModelIds, temperatureMap.value[index], 0.7)
    )
    systemPromptMap.value = newSessionList.map((_, index) =>
      generateParamValue(index, lastSessionModelIds.value, newModelIds, systemPromptMap.value[index], '')
    )
    newSessionList.forEach((item, index) => {
      if (paramsDialogRef.value[index]?.formItem) {
        // 优先使用已保存的值，如果没有则使用模型的默认值
        paramsDialogRef.value[index].formItem.max_tokens = maxTokensMap.value[index] || parseInt(item.maxTokensUplimit) || 0
      }
    })
    apiCallDrawerRefs.value = apiCallDrawerRefs.value.slice(0, newSessionList.length)

    if (newSessionLength > currentMessagesLength) {
      // 有新模型添加，为新模型初始化空的消息列表和相关状态
      for (let i = currentMessagesLength; i < newSessionLength; i++) {
        // 新模型的消息列表初始化为空数组
        if (!messageListMap.value[i]) {
          messageListMap.value[i] = []
        }
        // 初始化相关状态
        if (!reAnswerPromptMap.value[i]) {
          reAnswerPromptMap.value[i] = ''
        }
        if (!messageIdMap.value[i]) {
          messageIdMap.value[i] = ''
        }
        if (!totalStartTimeMap.value[i]) {
          totalStartTimeMap.value[i] = null
        }
        if (!isFirstThinkEventMap.value[i]) {
          isFirstThinkEventMap.value[i] = true
        }
        if (!isFirstAnswerEventMap.value[i]) {
          isFirstAnswerEventMap.value[i] = true
        }
        if (!isFirstMessageMap.value[i]) {
          isFirstMessageMap.value[i] = true
        }
      }
    } else if (newSessionLength < currentMessagesLength) {
      messageListMap.value = messageListMap.value.slice(0, newSessionLength)
      reAnswerPromptMap.value = reAnswerPromptMap.value.slice(0, newSessionLength)
      messageIdMap.value = messageIdMap.value.slice(0, newSessionLength)
      totalStartTimeMap.value = totalStartTimeMap.value.slice(0, newSessionLength)
      isFirstThinkEventMap.value = isFirstThinkEventMap.value.slice(0, newSessionLength)
      isFirstAnswerEventMap.value = isFirstAnswerEventMap.value.slice(0, newSessionLength)
      isFirstMessageMap.value = isFirstMessageMap.value.slice(0, newSessionLength)
    }
    // 同步深度思考状态：所有模型都允许关闭才可以切换
    const allAllowDisableThinking = newSessionList.every((item) => item.allowDisableThinking === true)
    if (!allAllowDisableThinking) {
      deepThinkSelected.value = true // 不允许关闭则强制选中
    }
    lastSessionModelIds.value = newModelIds
  },
  { immediate: true, deep: true }
)

watch(
  () => props.messages,
  async (newMessagesList) => {
    if (!Array.isArray(newMessagesList)) return
    // 遍历处理每个模型的消息
    newMessagesList.forEach((modelMessages, modelIndex) => {
      if (!Array.isArray(modelMessages)) return

      // 复制并格式化消息（保留原有逻辑）
      const processedMessages = cloneDeep(modelMessages).map((item) => {
        item.deepThinkLoading = false
        item.sentence = item.sentence
          ? handleSearchUrl(item.searchContents, item.sentence)
              .replace(/\\\[([\s\S]*?)\\\]/g, '$$$ $1 $$$')
              .replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$')
          : ''
        item.showBtnGroup = true
        item.showToken = false

        // 处理web搜索展示
        if (item.searchContents && item.searchContents.length) {
          item.showWebSearch = true
        }
        if (item.thinking) {
          item.showDeepThink = true
          item.expandDeepThink = false
          item.deepThinkContent = handleSearchUrl(item.searchContents, item.thinking)
        }
        return item
      })
      messageListMap.value[modelIndex] = processedMessages
      reAnswerPromptMap.value[modelIndex] = processedMessages[processedMessages.length - 2]?.prompt || ''
      messageIdMap.value[modelIndex] = processedMessages[processedMessages.length - 1]?.messageId || ''
    })
    await nextTick(() => {
      // 加载历史消息时滚动所有模型到底部
      scrollAllModelsToBottom()
    })
  },
  { deep: true, immediate: true }
)

watch(
  // 监听所有模型的sessionId变化
  () => props.sessionObj.map((item) => item?.sessionId),
  (newSessionIds, oldSessionIds) => {
    newSessionIds.forEach((newVal, modelIndex) => {
      const oldVal = oldSessionIds[modelIndex]
      // 仅sessionId从无到有/发生变化时滚动
      if (newVal && (newVal !== oldVal || !oldVal)) {
        nextTick(() => {
          scrollAllModelsToBottom()
        })
      }
    })
  },
  { deep: true, immediate: true }
)

const tokenRequest = ref(true)
const tokenCount = ref(0)
const getTokenizer = () => {
  if (promptText.value) {
    tokenRequest.value = false
    const firstModelName =
      Array.isArray(props.sessionObj) && props.sessionObj.length > 0 && props.sessionObj[0]?.modelName ? props.sessionObj[0].modelName : 'DeepSeek-R1'
    queryTokenizerResult({
      // 不支持的模型，选择deepseek-R1 tokenizer
      modelName: tokenizerSupported.value?.includes(firstModelName) ? firstModelName : 'DeepSeek-R1',
      text: promptText.value
    })
      .then((res) => {
        tokenCount.value = formatNumberWithCommas(res?.result?.tokenCount)
      })
      .finally(() => {
        tokenRequest.value = true
      })
  } else {
    tokenCount.value = 0
  }
}
const onChangeText = () => {
  getTokenizer()
}
const debouncedChangeText = debounce(onChangeText, 100)

// 清理防抖函数的定时器
const clearDebouncedTimer = () => {
  debouncedChangeText.cancel?.()
}

// 处理点击外部关闭搜索面板
const handleOutsideClick = (event) => {
  if (showSearchPanel.value) {
    const searchPanelEl = document.querySelector('.search-panel')
    const moreModelItemEl = document.querySelector('.more-models-item')

    if (searchPanelEl && !searchPanelEl.contains(event.target) && moreModelItemEl && !moreModelItemEl.contains(event.target)) {
      showSearchPanel.value = false
    }
  }
}
const switchToRecommendedModel = async () => {
  modelSelectType.value = 'switch'
  const firstRecommendedModel = recommendModelsAvailable.value?.[0]
  if (firstRecommendedModel?.value && firstRecommendedModel?.name) {
    await onSelectModel(firstRecommendedModel.value, 0)
    modelSelectModalRef.value.selectedModel = firstRecommendedModel.name
    modelSelectModalRef.value.selectedModelFamily = firstRecommendedModel.modelFamily
    modelSelectModalRef.value.currentFamily = findFamilyByinferenceName(allPlatformModels.value, firstRecommendedModel.name)
    setSelectedByInferenceId(allPlatformModels.value, firstRecommendedModel.value)
    modelSelectModalRef.value.currentModels = allPlatformModels.value[modelSelectModalRef.value.currentFamily]
  }
}

const fetchSessions = async (domainType) => {
  try {
    const res = await querySessionList('', domainType)
    if (!Array.isArray(res)) {
      return null
    }
    // 按创建时间降序排序，获取最新的会话
    return res.find(session => !session.readOnly) || (sample.value && res[0]) || null
  } catch (error) {
    console.error(`获取${domainType}类型历史会话失败:`, error)
    return null
  }
}
const smartRouteList = ref([])
const ruleRouteList = ref([])

// 智能路由列表接口（/smart-route/List）已下线，待切换新接口后恢复调用
const getSmartRouteList = async () => {
  // try {
  //   let res = await getSmartRouteExperienceList()
  //   const list = Array.isArray(res) ? res : res?.result || res?.data || []
  //   if (list.length) {
  //     smartRouteList.value = list
  //   }
  // } catch (error) {
  //   console.error('获取智能路由列表失败', error)
  // }
}

// 江苏政务：获取规则路由列表（enableRuleRoute=true 时调用）
// 规则路由列表接口（/rule-route/list）已下线，待切换新接口后恢复调用
const getRuleRouteList = async () => {
  if (!enableRuleRoute.value) return
  // try {
  //   let res = await getRuleExperienceList()
  //   const list = Array.isArray(res) ? res : res?.result || res?.data || []
  //   if (list.length) {
  //     ruleRouteList.value = list
  //   }
  // } catch (error) {
  //   console.error('获取规则路由列表失败', error)
  // }
}

const initSmartRouteSelect = async () => {
  try {
    smartButtonLoading.value = true
    // 优先按 strategy 匹配，兼容旧的 smartRouteId 参数
    const smartRouteStrategy = route.query.smartRouteStrategy
    const smartRouteId = route.query.smartRouteId
    await getSmartRouteList()
    const smartRoute =
      (smartRouteStrategy && smartRouteList.value.find((item) => item.strategy === smartRouteStrategy)) ||
      (smartRouteId && smartRouteList.value.find((item) => item.id === smartRouteId)) ||
      smartRouteList.value[0] ||
      {}
    if (smartRoute?.id) {
      await nextTick()
      // 单模型会话处理
      // 调整会话数量
      emit('updateMessageList', 0, [], 1) // 设置为单模型模式
      const currentIndex = 0
      const currentSession = props.sessionObj[currentIndex]
      if (currentSession?.sessionId) {
        try {
          if (isMultiModelCompare.value) {
            // 多模型情况：切换模型时需要删除现有会话
            await deleteSession(currentSession.sessionId)
          } else {
            // 单模型情况：切换模型时保留会话，只重置compareId
            if (currentSession?.sessionId) {
              compareId.value = null
            }
          }

          // 切换模型不清空历史对话
          const message = messageListMap.value[currentIndex]
          if (message.length > 0 && message[message.length - 1].role !== 'clear-context') {
            message.push({
              role: 'clear-context'
            })
          }

          // 重置当前模型的相关状态
          reAnswerPromptMap.value[currentIndex] = ''
          messageIdMap.value[currentIndex] = ''
          totalStartTimeMap.value[currentIndex] = null
          isFirstThinkEventMap.value[currentIndex] = true
          isFirstAnswerEventMap.value[currentIndex] = true
          isFirstMessageMap.value[currentIndex] = true
        } catch (deleteError) {
          // 只在多模型删除会话失败时才会进入此错误处理
          console.error(`删除模型${currentIndex + 1}会话失败:`, deleteError)
          proxy.$Message.error(t('explore.newExperienceCenter.modelTalkDeleteSessionFailed'))
          return
        }
      }
      onChangeSmartRoute(
        {
          ...smartRoute,
          domainType: 'smartRoute',
          subTypes: ['TEXT']
        },
        0
      )
    }
  } finally {
    smartButtonLoading.value = false
  }
}

// 江苏政务：规则路由初始化（enableRuleRoute=true 时生效）
const initRuleRouteSelect = async () => {
  if (!enableRuleRoute.value) return
  try {
    await getRuleRouteList()
    const ruleRouteId = route.query.ruleRouteId
    const ruleRoute = ruleRouteList.value.find((item) => item.id === ruleRouteId) || ruleRouteList.value[0] || {}
    if (ruleRoute?.id) {
      await nextTick()
      emit('updateMessageList', 0, [], 1)
      onChangeSmartRoute(
        {
          ...ruleRoute,
          domainType: 'ruleRoute',
          subTypes: ['TEXT']
        },
        0
      )
    }
  } catch (error) {
    console.error('初始化规则路由失败', error)
  }
}

// onMounted 并行预取的最新 TEXT 历史会话（undefined=未预取，null=无历史会话或查询失败）
const latestHistorySession = ref(undefined)

const initModelSelect = async () => {
  // 检查URL中是否有inferenceId和inferenceName参数
  const urlInferenceId = props.projectExperience?.initialModel || route.query.inferenceId
  const urlModelName = props.projectExperience ? urlInferenceId : route.query.inferenceName
  const urlEnableSearch = route.query.enableSearch
  const urlEnabledThink = route.query.enableThink
  // 优先复用 onMounted 预取的历史会话；无缓存时（如关闭智能路由后再次初始化）重新拉取
  const historySession = latestHistorySession.value !== undefined ? latestHistorySession.value : await fetchSessions('TEXT')
  // 如果有上一个模型的信息，或者URL中有inferenceId和inferenceName参数，则使用它们
  if ((beforeSmartRouteModel.value || (urlInferenceId && urlModelName)) && modelSelectModalRef.value) {
    // 查找匹配的模型
    let matchedModel =
      findModelById(allPlatformModels.value, beforeSmartRouteModel.value) ||
      findModelById(allPlatformModels.value, urlInferenceId) ||
      findAvailableModelByName(allPlatformModels.value, urlModelName)
    if (!matchedModel) {
      console.warn('模型不存在,选择推荐')
      const firstRecommendedModel = recommendModelsAvailable.value?.[0]
      if (firstRecommendedModel?.value && firstRecommendedModel?.name) {
        await onSelectModel(firstRecommendedModel.value, 0)
        modelSelectModalRef.value.selectedModel = firstRecommendedModel.name
        modelSelectModalRef.value.selectedModelFamily = firstRecommendedModel.modelFamily
        modelSelectModalRef.value.currentFamily = findFamilyByinferenceName(allPlatformModels.value, firstRecommendedModel.name)
        setSelectedByInferenceId(allPlatformModels.value, firstRecommendedModel.value)
        modelSelectModalRef.value.currentModels = allPlatformModels.value[modelSelectModalRef.value.currentFamily]
      }
    } else {
      await onSelectModel(matchedModel.value, 0)
      modelSelectModalRef.value.selectedModel = matchedModel.name
      modelSelectModalRef.value.selectedModelFamily = matchedModel.modelFamily
      modelSelectModalRef.value.currentFamily = findFamilyByinferenceName(allPlatformModels.value, matchedModel.name)
      setSelectedByInferenceId(allPlatformModels.value, matchedModel.value)
      modelSelectModalRef.value.currentModels = allPlatformModels.value[modelSelectModalRef.value.currentFamily]
      if (urlEnableSearch && matchedModel.webSearchSupported) {
        webSearchSelected.value = true
        knowledgeDisabled.value = true
      }
      if (urlEnabledThink && matchedModel.thinkingModeSwitchSupported) {
        deepThinkSelected.value = true
      }
      //更新模型信息
      emit('updateSessionObj', 0, {
        sessionId: null,
        inferenceId: matchedModel.inferenceId,
        inferenceName: matchedModel.inferenceName,
        modelName: matchedModel.modelName,
        apiUrl: matchedModel.apiUrl,
        requestUrl: matchedModel.requestUrl,
        apiExample: matchedModel.apiExample,
        maxTokensUplimit: matchedModel.customConfig?.maxTokensToSample,
        contextSize: matchedModel.contextSize,
        subscribeRequired: matchedModel.subscribeRequired,
        subscribed: matchedModel.subscribed,
        modelFamily: matchedModel.modelFamily,
        poolId: matchedModel.poolId,
        attachmentSupported: matchedModel.attachmentSupported,
        disabled: matchedModel.disabled,
        agentSupported: matchedModel.agentSupported,
        allowDisableThinking: matchedModel.allowDisableThinking,
        thinkingModeSwitchSupported: matchedModel.thinkingModeSwitchSupported,
        apiExamplePython: matchedModel.apiExamplePython,
        apiExampleJava: matchedModel.apiExampleJava,
        apiExampleGolang: matchedModel.apiExampleGolang,
        apiExampleCurl: matchedModel.apiExampleCurl,
        webSearchSupported: matchedModel.webSearchSupported
      })
    }
  } else {
    // 标记：是否存在无效模型
    let hasInvalidModel = false
    const validSessionObjs = []
    // 查看历史会话
    if (historySession && historySession.inferenceIds?.length > 0) {
      try {
        const inferenceIds = historySession.inferenceIds
        const inferenceNames = historySession.inferenceNames

        // 判断无效+暂存有效
        for (let i = 0; i < inferenceIds.length; i++) {
          const matchedModel =
            findModelById(allPlatformModels.value, inferenceIds[i]) || findAvailableModelByName(allPlatformModels.value, inferenceNames[i])

          // 发现无效模型
          if (!matchedModel) {
            console.warn(`模型 ${inferenceNames[i]} 不可用`)
            hasInvalidModel = true
            break
          }
          validSessionObjs.push({
            index: i,
            data: {
              sessionId: null,
              inferenceId: inferenceIds[i],
              inferenceName: inferenceNames[i],
              modelName: matchedModel.modelName,
              modelFamily: matchedModel.modelFamily,
              apiUrl: matchedModel.apiUrl,
              requestUrl: matchedModel.requestUrl,
              apiExample: matchedModel.apiExample,
              subscribeRequired: matchedModel.subscribeRequired,
              subscribed: matchedModel.subscribed,
              poolId: matchedModel.poolId,
              modelId: matchedModel.modelId,
              attachmentSupported: matchedModel.attachmentSupported,
              disabled: matchedModel.disabled,
              maxTokensUplimit: matchedModel.maxTokensUplimit,
              agentSupported: matchedModel.agentSupported,
              contextSize: matchedModel.contextSize,
              allowDisableThinking: matchedModel.allowDisableThinking,
              thinkingModeSwitchSupported: matchedModel.thinkingModeSwitchSupported,
              apiExamplePython: matchedModel.apiExamplePython,
              apiExampleJava: matchedModel.apiExampleJava,
              apiExampleGolang: matchedModel.apiExampleGolang,
              apiExampleCurl: matchedModel.apiExampleCurl,
              webSearchSupported: matchedModel.webSearchSupported
            }
          })
        }
        if (!hasInvalidModel && validSessionObjs.length > 0) {
          validSessionObjs.forEach((item) => {
            emit('updateSessionObj', item.index, item.data)
          })
        }
      } catch (error) {
        console.error('恢复历史模型失败:', error)
        hasInvalidModel = true
      }
    }
    // 有无效模型 / 无历史模型 → 走推荐模型
    if (hasInvalidModel || !historySession || historySession.inferenceIds?.length === 0) {
      if (recommendModelsAvailable.value?.[0]) {
        await switchToRecommendedModel()
      } else {
        //没有可用模型，兜底
        emit('updateSessionObj', 0, {})
      }
    }
  }
}
const getSmartRouteWhite = async () => {
  try {
    let res = true
    if (res) {
      isSmartRouteWhite.value = true
    }
  } catch (error) {
  } finally {
    smartRouteWhiteLoaded.value = true
  }
}
onMounted(async () => {
  // 第一阶段：无相互依赖的初始化接口并行请求（内部均有异常兜底；queryApiKeyList 额外 catch 防止中断后续流程）
  const [apiKeyRes, historySession] = await Promise.all([
    props.projectExperience ? null : queryApiKeyList(true).catch(() => null),
    fetchSessions('TEXT'),
    checkExperienceStatus(),
    checkAudioStatus(),
    queryToken(),
    getSmartRouteWhite()
  ])
  // 预取的历史会话供 initModelSelect 复用，避免重复请求
  latestHistorySession.value = historySession
  // 等待 v-if="smartRouteWhiteLoaded" 条件渲染完成，确保 modelSelectModalRef 已挂载
  await nextTick()
  // 获取zxty的apiKey
  const zxtyKey = apiKeyRes?.find((k) => k.description === 'zxty')
  if (zxtyKey) {
    zxtyApiKey.value = aesDecrypt(zxtyKey.apiKey, cryptKey) || ''
  } else if (!props.projectExperience) {
    proxy.$Message.warning(t('explore.newExperienceCenter.modelTalkNoZxtyApiKeyTip'))
    createApiKeyModalRef.value.modalVisible = true
  }

  // 获取平台所有模型（依赖体验状态/token数量计算模型禁用态，需在第一阶段完成后执行）
  const modelsLoaded = await fetchAllPlatformModels('', 'TEXT')

  // 获取支持tokenizer的模型列表
  queryTokenizerModels().then((res) => {
    tokenizerSupported.value = [...res.result, ...(props.projectExperience?.modelNames || [])]
  })

  if (!modelsLoaded) {
    console.error('平台模型加载失败')
    return
  }
  document.addEventListener('click', handleClickOutside)

  // 政企用户支持知识库
  if (isKnowledgeEnabled.value && (userInfo?.customerType === CUSTOMER_TYPE.ENTERPRISE || config.platform?.allowInternet)) {
    getKnowledgeList()
  }
  const urlIsSmartRoute = route.query.isSmartRoute === 'true'
  const urlRuleRouteId = route.query.ruleRouteId
  if (enableRuleRoute.value && urlRuleRouteId) {
    // 江苏政务：规则路由模式
    initRuleRouteSelect()
  } else if (urlIsSmartRoute && isSmartRouteWhite.value) {
    // 如果是智能路由模式，查找并选中智能路由
    initSmartRouteSelect()
  } else {
    initModelSelect()
  }
})

onUnmounted(() => {
  // 终止全局控制器和所有模型控制器
  globalCtrl.value.abort()
  ctrlList.value.forEach((ctrl) => {
    if (ctrl) ctrl.abort()
  })
  // 清空控制器数组
  ctrlList.value = []

  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('click', handleOutsideClick)

  // 清理其他事件监听器
  window.removeEventListener('resize', () => {
    nextTick()
  })

  // 清理所有防抖函数定时器
  clearDebouncedTimer()

  // 清理定时器
  if (tokenRequestTimer.value) {
    clearTimeout(tokenRequestTimer.value)
    tokenRequestTimer.value = null
  }

  // 清理大型响应式数据防止内存泄漏
  messageListMap.value = []
  reAnswerPromptMap.value = []
  messageIdMap.value = []
  totalStartTimeMap.value = []
  isFirstThinkEventMap.value = []
  isFirstAnswerEventMap.value = []
  isFirstMessageMap.value = []
  systemPromptMap.value = []
  maxTokensMap.value = []
  topPMap.value = []
  temperatureMap.value = []

  // 清理组件引用
  paramsDialogRef.value = []
  apiCallDrawerRefs.value = []

  // 重置状态
  buttonLoading.value = false
  showGenerate.value = false
})

const isNotSubscribed = computed(() => {
  const disabledCondition = !buttonLoading.value && globalDisabled.value
  return disabledCondition
})

// 检查是否所有模型都没有sessionId
const allSessionsNull = computed(() => props.sessionObj.every((model) => !model.sessionId))

// 清理多模型状态，用于切换到单模型时的清理工作
const clearMultiModelState = () => {
  // 清理消息列表
  messageListMap.value = []
  reAnswerPromptMap.value = []
  messageIdMap.value = []
  totalStartTimeMap.value = []
  isFirstThinkEventMap.value = []
  isFirstAnswerEventMap.value = []
  isFirstMessageMap.value = []

  // 清理SSE控制器
  ctrlList.value = []

  // 重置compareId
  compareId.value = null

  // 重置全局状态
  buttonLoading.value = false
  showGenerate.value = false
}

defineExpose({ queryToken, showWebSearch, scrollToBottom, clearMultiModelState, hasDraft: () => !!promptText.value.trim() })

const onShowParams = (index) => {
  window.parent.postMessage({ isShowMask: true })
  if (index < 0 || index >= paramsDialogRef.value.length) {
    console.error(`paramsDialog 索引 ${index} 不存在`)
    return
  }
  // 2. 定位到对应索引的 dialog 实例，修改显隐属性
  const targetDialog = paramsDialogRef.value[index]
  if (targetDialog) {
    // 确保表单数据与当前模型同步
    const currentModel = props.sessionObj[index]
    if (currentModel && targetDialog.formItem) {
      // 优先使用已保存的参数，如果没有则使用模型的默认值
      targetDialog.formItem.max_tokens = maxTokensMap.value[index] || parseInt(currentModel.maxTokensUplimit) || 0
      // 同步其他已保存的参数
      targetDialog.formItem.systemPrompt = systemPromptMap.value[index] || ''
      targetDialog.formItem.top_p = topPMap.value[index] ?? 0.9
      targetDialog.formItem.temperature = temperatureMap.value[index] ?? 0.7
    }
    targetDialog.operationVisible = true // 打开对应 dialog
  } else {
    console.error(`未找到索引 ${index} 对应的 paramsDialog 实例`)
  }
}
const manageKnowledge = () => {
  window.parent.postMessage({ isShowMask: true })
  knowledgeDialogRef.value.knowledgeVisible = true
}
// 清除上下文
const onClearContext = async () => {
  if (sharedHistory.value || buttonLoading.value) {
    return
  }

  try {
    // 遍历所有模型，调用deleteMessage清空session历史消息
    for (let modelIndex = 0; modelIndex < props.sessionObj.length; modelIndex++) {
      const session = props.sessionObj[modelIndex]
      if (session?.sessionId) {
        await deleteMessage(session.sessionId)
      }
    }

    // 所有模型的消息列表加入清除上下文提示
    messageListMap.value.map((item, index) => {
      if (item.length > 0 && item[item.length - 1].role !== 'clear-context') {
        item.push({
          role: 'clear-context'
        })
        // 推送清除上下文提示后滚动到底部
        forceScrollToBottom(index)
      }
    })

    // 重置相关状态
    reAnswerPromptMap.value = reAnswerPromptMap.value.map(() => '')
    messageIdMap.value = messageIdMap.value.map(() => '')
    totalStartTimeMap.value = totalStartTimeMap.value.map(() => null)
    isFirstThinkEventMap.value = isFirstThinkEventMap.value.map(() => true)
    isFirstAnswerEventMap.value = isFirstAnswerEventMap.value.map(() => true)
    isFirstMessageMap.value = isFirstMessageMap.value.map(() => true)

    proxy.$Message.success(t('explore.newExperienceCenter.modelTalkClearContextSuccess'))
  } catch (error) {
    console.error('清除上下文失败:', error)
    proxy.$Message.error(t('explore.newExperienceCenter.modelTalkClearContextFailed'))
  }
}

// 显示历史会话
const onShowHistory = () => {
  if (buttonLoading.value) {
    return
  }
  window.parent.postMessage({ isShowMask: true })
  showHistoryDialog.value = true
}

// 拉取并处理指定会话的历史消息（只获取不提交，由调用方决定何时 emit 更新，避免加载期间清空当前会话）
const fetchHistoryMessages = async (session) => {
  if (!session.sessionId) {
    console.warn('会话ID为空，跳过历史消息获取')
    return []
  }

  const messages = await queryHistoryMessages(session.sessionId)
  return messages
    .map((msg) => ({
      ...msg,
      role: 'user',
      prompt: msg.prompt,
      sentence: msg.sentence,
      thinking: msg.thinking,
      searchContents: msg.searchContents
    }))
    .reduce((acc, msg) => {
      // 原有处理逻辑不变
      acc.push({
        role: 'user',
        prompt: msg.prompt,
        messageId: msg.messageId,
        attachments: msg.attachments
      })
      acc.push({
        role: 'answer',
        sentence: msg.sentence,
        messageId: msg.messageId,
        attachments: msg.attachments,
        showBtnGroup: true,
        showToken: false,
        completionTokens: msg.usage?.completionTokens || 0,
        promptTokens: msg.usage?.promptTokens || 0,
        totalTime: 0,
        averageToken: 0,
        selectModel: msg.selectModel,
        ...(msg.thinking
          ? {
              showDeepThink: true,
              expandDeepThink: false,
              deepThinkContent: msg.thinking,
              deepThinkTime: 0,
              deepThinkLoading: false
            }
          : {}),
        ...(msg.searchContents
          ? {
              showWebSearch: true,
              searchContents: msg.searchContents
            }
          : {})
      })
      return acc
    }, [])
}

const handleSessionObj = (index, session, matchedModel) => {
  emit('updateSessionObj', index, {
    sessionId: session.sessionId,
    inferenceId: matchedModel.value,
    inferenceName: matchedModel.name,
    modelName: matchedModel.modelName,
    apiUrl: matchedModel.apiUrl,
    requestUrl: matchedModel.requestUrl,
    apiExample: matchedModel.apiExample,
    subscribeRequired: matchedModel.subscribeRequired,
    subscribed: matchedModel.subscribed,
    poolId: matchedModel.poolId,
    modelId: matchedModel.modelId,
    attachmentSupported: matchedModel.attachmentSupported,
    disabled: matchedModel.disabled,
    maxTokensUplimit: matchedModel.maxTokensUplimit,
    agentSupported: matchedModel.agentSupported,
    contextSize: matchedModel.contextSize,
    allowDisableThinking: matchedModel.allowDisableThinking,
    thinkingModeSwitchSupported: matchedModel.thinkingModeSwitchSupported,
    apiExamplePython: matchedModel.apiExamplePython,
    apiExampleJava: matchedModel.apiExampleJava,
    apiExampleGolang: matchedModel.apiExampleGolang,
    apiExampleCurl: matchedModel.apiExampleCurl,
    webSearchSupported: matchedModel.webSearchSupported
  })
}
const handleSelectHistorySession = async (session) => {
  try {
    let handleResult = false
    if (session.isSmartRoute) {
      const isInferenceIds = session.inferenceIds && Array.isArray(session.inferenceIds) && session.inferenceIds.length > 1
      const isInferenceNames = session.inferenceNames && Array.isArray(session.inferenceNames) && session.inferenceNames.length > 1
      handleResult = await handleSmartRouteHistorySession(session)
    } else {
      isSmartRoute.value = false
      // 检查是否是多模型对比会话 - 适配新的数据结构
      const isMultiSession = session.sessionIds && Array.isArray(session.sessionIds) && session.sessionIds.length > 1
      const isInferenceIds = session.inferenceIds && Array.isArray(session.inferenceIds) && session.inferenceIds.length > 1
      const isInferenceNames = session.inferenceNames && Array.isArray(session.inferenceNames) && session.inferenceNames.length > 1

      // 使用传递过来的会话数量信息，或者根据数据结构计算
      const sessionCount = session.sessionCount || session.sessionIds?.length || (session.sessionId ? 1 : 0)

      if (isMultiSession || isInferenceIds || isInferenceNames) {
        // 多模型对比会话处理
        handleResult = await handleMultiModelHistorySession(session)
      } else {
        // 单模型会话处理
        handleResult = await handleSingleModelHistorySession(session)
      }
    }
    return handleResult
  } catch (error) {
    compareId.value = null
    console.error('加载历史会话失败:', error)
    proxy.$Message.error(t('explore.newExperienceCenter.loadHistoryFailed'))
    return false
  }
}
// 处理智能路由历史会话
const handleSmartRouteHistorySession = async (session) => {
  let matchedModel = null
  // 重新获取智能路由列表
  await getSmartRouteList()
  // 适配新的数据结构：优先使用数组结构，兼容旧的单个字段结构
  if (session.inferenceIds && session.inferenceIds.length > 0) {
    matchedModel = smartRouteList.value.find((item) => item.id === session.inferenceIds[0]) || null
  } else if (session.inferenceId) {
    matchedModel = smartRouteList.value.find((item) => item.id === session.inferenceId) || null
  }
  if (!matchedModel?.id) {
    proxy.$Message.warning(t('explore.newExperienceCenter.modelTalkRouteUnavailable'))
    return false
  }

  compareId.value = session.compareId || null
  // 确定sessionId - 适配新的数据结构
  const sessionId = session.sessionIds?.[0] || session.sessionId
  // 先拉取历史消息，成功后再一次性提交，避免加载期间清空当前会话
  const processedMessages = await fetchHistoryMessages({ sessionId })
  // 更新会话信息，包含完整的模型信息
  handleSmartRouteSessionObj(0, { ...session, sessionId }, matchedModel)
  // 提交消息列表（同时裁剪为单模型模式）
  emit('updateMessageList', 0, processedMessages, 1)

  // 重置状态
  webSearchSelected.value = false
  knowledgeDisabled.value = false

  // 查询剩余token
  await queryToken()

  return true // 添加返回值表示处理成功
}
const handleSmartRouteSessionObj = (index, session, matchedModel) => {
  isSmartRoute.value = true
  emit('updateSessionObj', index, {
    sessionId: session.sessionId,
    inferenceId: matchedModel.id,
    inferenceName: matchedModel.name,
    modelName: matchedModel.name,
    apiUrl: '',
    requestUrl: '',
    apiExample: '',
    subscribeRequired: false,
    subscribed: matchedModel.usable,
    poolId: 'CIDC-RP-48',
    modelId: matchedModel.id,
    attachmentSupported: true,
    disabled: !matchedModel.usable,
    maxTokensUplimit: Math.min(matchedModel.contextSize / 2, 16 * 1024),
    agentSupported: false,
    contextSize: matchedModel.contextSize,
    allowDisableThinking: false,
    thinkingModeSwitchSupported: false,
    apiExamplePython: '',
    apiExampleJava: '',
    apiExampleGolang: '',
    apiExampleCurl: '',
    webSearchSupported: false,
    strategy: matchedModel.strategy,
    alternativeModels: matchedModel.alternativeModels,
    endpoint: matchedModel.endpoint,
    domainType: matchedModel.domainType
  })
}
// 处理单模型历史会话
const handleSingleModelHistorySession = async (session) => {
  let matchedModel = null
  const sessionId = session.sessionIds?.[0] || session.sessionId
  // 重置模型选择弹窗类型
  await resetSelectModalType()
  // 适配新的数据结构：优先使用数组结构，兼容旧的单个字段结构
  if (session.inferenceIds && session.inferenceIds.length > 0) {
    // 新的数组结构
    matchedModel =
      findModelById(allPlatformModels.value, session.inferenceIds[0]) ||
      findAvailableModelByName(allPlatformModels.value, session.inferenceNames?.[0])
  } else if (session.inferenceId) {
    // 兼容旧的单个字段结构
    matchedModel =
      findModelById(allPlatformModels.value, session.inferenceId) || findAvailableModelByName(allPlatformModels.value, session.inferenceName)
  }

  if (!matchedModel && props.projectExperience?.isReadOnlyHistory?.(sessionId)) {
    const name = session.inferenceNames?.[0] || session.inferenceName
    matchedModel = { name, modelName: name, value: session.inferenceIds?.[0] || session.inferenceId, disabled: true }
  }
  if (!matchedModel) {
    proxy.$Message.warning(t('explore.newExperienceCenter.modelTalkHistoryModelUnavailable'))
    compareId.value = null
    // 如果历史会话的模型不可用，使用默认推荐模型
    await switchToRecommendedModel()
    return false
  }

  compareId.value = session.compareId || null
  // 先拉取历史消息，成功后再一次性提交，避免加载期间清空当前会话
  const processedMessages = await fetchHistoryMessages({ sessionId })
  // 更新会话信息，包含完整的模型信息
  handleSessionObj(0, { ...session, sessionId }, matchedModel)
  // 提交消息列表（同时裁剪为单模型模式）
  emit('updateMessageList', 0, processedMessages, 1)

  // 重置状态
  webSearchSelected.value = false
  knowledgeDisabled.value = false

  // 查询剩余token
  await queryToken()

  return true // 添加返回值表示处理成功
}

// 处理多模型对比历史会话
const handleMultiModelHistorySession = async (session) => {
  // 适配新的数据结构：优先使用数组结构，兼容旧的单个字段结构
  let sessionIds, inferenceIds, inferenceNames

  if (session.sessionIds && Array.isArray(session.sessionIds)) {
    // 新的数组结构
    sessionIds = session.sessionIds
    inferenceIds = session.inferenceIds || []
    inferenceNames = session.inferenceNames || []
  } else {
    // 兼容旧的单个字段结构
    sessionIds = [session.sessionId]
    inferenceIds = [session.inferenceId]
    inferenceNames = [session.inferenceName]
  }

  // 验证数据完整性
  if (sessionIds.length !== inferenceIds.length || sessionIds.length !== inferenceNames.length) {
    console.warn('历史会话数据不完整，将使用默认推荐模型')
    await switchToRecommendedModel()
    return false
  }

  // 重置模型选择弹窗类型
  await resetSelectModalType()
  // 为每个模型创建会话对象
  const sessionObjects = []
  let hasUnavailableModel = false

  for (let i = 0; i < sessionIds.length; i++) {
    const matchedModel =
      findModelById(allPlatformModels.value, inferenceIds[i]) || findAvailableModelByName(allPlatformModels.value, inferenceNames[i])

    if (!matchedModel) {
      console.warn(`模型 ${inferenceNames[i]} 不可用`)
      hasUnavailableModel = true
      break
    }

    const sessionObj = {
      sessionId: sessionIds[i],
      inferenceId: inferenceIds[i],
      inferenceName: inferenceNames[i],
      modelName: matchedModel.modelName,
      modelFamily: matchedModel.modelFamily,
      apiUrl: matchedModel.apiUrl,
      requestUrl: matchedModel.requestUrl,
      apiExample: matchedModel.apiExample,
      subscribeRequired: matchedModel.subscribeRequired,
      subscribed: matchedModel.subscribed,
      poolId: matchedModel.poolId,
      modelId: matchedModel.modelId,
      attachmentSupported: matchedModel.attachmentSupported,
      disabled: matchedModel.disabled,
      maxTokensUplimit: matchedModel.maxTokensUplimit,
      agentSupported: matchedModel.agentSupported,
      contextSize: matchedModel.contextSize,
      allowDisableThinking: matchedModel.allowDisableThinking,
      thinkingModeSwitchSupported: matchedModel.thinkingModeSwitchSupported,
      apiExamplePython: matchedModel.apiExamplePython,
      apiExampleJava: matchedModel.apiExampleJava,
      apiExampleGolang: matchedModel.apiExampleGolang,
      apiExampleCurl: matchedModel.apiExampleCurl,
      webSearchSupported: matchedModel.webSearchSupported,
      domainType: matchedModel.domainType,
      subTypes: matchedModel.subTypes
    }

    sessionObjects.push({ sessionObj, matchedModel })
  }

  if (hasUnavailableModel || sessionObjects.length === 0) {
    proxy.$Message.warning(t('explore.newExperienceCenter.modelTalkHistoryUnavailableModel'))
    compareId.value = null
    await switchToRecommendedModel()
    return false
  }

  if (session.compareId) {
    compareId.value = session.compareId
  }
  // 并行拉取所有模型的历史消息，成功后再一次性提交，避免加载期间清空当前会话
  const allModelsMessages = await Promise.all(sessionObjects.map(({ sessionObj }) => fetchHistoryMessages(sessionObj)))

  // 更新所有模型的会话信息
  sessionObjects.forEach(({ sessionObj }, index) => {
    emit('updateSessionObj', index, sessionObj)
  })

  // 确保sessionObj数组长度正确匹配实际的会话数量
  const actualSessionCount = sessionObjects.length

  // 等待DOM更新后再调整消息列表，确保sessionObj已经更新
  await nextTick()
  allModelsMessages.forEach((processedMessages, index) => {
    emit('updateMessageList', index, processedMessages, actualSessionCount)
  })

  // 重置状态
  webSearchSelected.value = false
  knowledgeDisabled.value = false

  // 查询剩余token
  await queryToken()
  return true
}
// 如果正在生成回答，则不执行模型切换

const onSelectModel = async (value, index, currentCompareId = null) => {
  let inferenceId
  let inferenceName
  let modelName
  let subscribeRequired
  let subscribed
  let apiUrl
  let requestUrl
  let apiExample
  let maxTokensUplimit
  let disabled
  let poolId
  let modelId
  let attachmentSupported
  let agentSupported
  let contextSize
  let allowDisableThinking
  let thinkingModeSwitchSupported
  let apiExamplePython
  let apiExampleJava
  let apiExampleGolang
  let apiExampleCurl
  let webSearchSupported
  let modelFamily
  try {
    if (buttonLoading.value) {
      return
    }
    let selectedModel = findModelById(allPlatformModels.value, value)
    if (selectedModel) {
      inferenceId = selectedModel.value
      inferenceName = selectedModel.name
      modelName = selectedModel.modelName
      subscribeRequired = selectedModel.subscribeRequired
      subscribed = selectedModel.subscribed
      apiUrl = selectedModel.apiUrl
      requestUrl = selectedModel.requestUrl
      apiExample = selectedModel.apiExample
      modelFamily = selectedModel.modelFamily
      maxTokensUplimit = selectedModel.maxTokensUplimit
      contextSize = selectedModel.contextSize
      poolId = selectedModel.poolId
      modelId = selectedModel.modelId
      attachmentSupported = selectedModel.attachmentSupported
      disabled = selectedModel.disabled
      agentSupported = selectedModel.agentSupported
      allowDisableThinking = selectedModel.allowDisableThinking
      thinkingModeSwitchSupported = selectedModel.thinkingModeSwitchSupported
      apiExamplePython = selectedModel.apiExamplePython
      apiExampleJava = selectedModel.apiExampleJava
      apiExampleGolang = selectedModel.apiExampleGolang
      apiExampleCurl = selectedModel.apiExampleCurl
      webSearchSupported = selectedModel.webSearchSupported
    } else {
      // 如果在平台模型中也找不到，直接返回
      return
    }
    if (modelSelectType.value == 'add') {
      index = props.sessionObj.length
    }

    // 多模型对比模式下，如果当前模型有sessionId，则设为null（因为已在confirmSearchModel中删除了会话）
    const currentSession = props.sessionObj[index]

    const newSession = {
      inferenceId: inferenceId,
      inferenceName: inferenceName,
      modelName: modelName,
      sessionId: null, // 切换模型，sessionid都要重置
      poolId: poolId,
      modelId: modelId,
      subscribeRequired,
      subscribed,
      apiUrl,
      requestUrl,
      apiExample,
      maxTokensUplimit,
      attachmentSupported,
      disabled,
      agentSupported,
      contextSize,
      allowDisableThinking,
      thinkingModeSwitchSupported,
      apiExamplePython,
      apiExampleJava,
      apiExampleGolang,
      apiExampleCurl,
      webSearchSupported,
      modelFamily
    }

    // 更新会话信息
    emit('updateSessionObj', index, newSession)

    // 多模型对比模式：如果是添加模型，需要保持compareId
    // 如果传入了compareId，更新全局compareId
    if (currentCompareId && isMultiModelCompare.value) {
      compareId.value = currentCompareId
    }

    if (!tokenizerSupported.value?.includes(newSession.modelName)) {
      proxy.$Message.info(t('explore.newExperienceCenter.notSupportTokenizer'))
    }

    const allAllowDisableThinking = props.sessionObj.every((item) => {
      // 替换当前模型后检查所有模型
      const tempSession = [...props.sessionObj]
      tempSession[index] = newSession
      return tempSession.every((s) => s.allowDisableThinking === true)
    })

    // 初始化深度思考选中状态
    deepThinkSelected.value = allAllowDisableThinking ? false : true

    messageList.value = []
    webSearchSelected.value = false
    knowledgeDisabled.value = false
    tokenCount.value = 0
    // emit('updateMessageList', index, [])
    // 查询剩余token
    await queryToken()
  } catch (error) {
    console.error('选择模型失败', error)
    proxy.$Message.error(t('explore.newExperienceCenter.selectModelFailed'))
  }
}

const getModelIcon = (modelName) => {
  if (props.projectExperience?.modelIcons[modelName]) return props.projectExperience.modelIcons[modelName]
  //todo 由于模型广场获取的图标规格未同意，目前模型图标是固定的，后续优化
  if (!modelName) return deepSeekIcon
  const modelNameLower = modelName.toLowerCase()
  if (modelNameLower.includes('deepseek')) {
    return deepSeekIcon
  } else if (modelNameLower.includes('qwen')) {
    return qwenIcon
  } else if (modelNameLower.includes('llama3')) {
    return llamaIcon
  } else if (modelNameLower.includes('glm')) {
    return glmIcon
  } else if (modelNameLower.includes('internlm')) {
    return internlmIcon
  } else if (modelNameLower.includes('jiutian')) {
    return jiutianIcon
  } else {
    // 默认图标
    // return deepSeekIcon;
    return ''
  }
}
// 查询体验状态的方法
const checkExperienceStatus = async () => {
  if (props.projectExperience) {
    hasInit.value = true
    expericenceDisabled.value = false
    return
  }
  try {
    const res = await queryExperienceStatus()
    if (res?.result) {
      expericenceDisabled.value = !res?.result?.init
      isExpEnd.value = res.result.expEnd || false
      hasInit.value = res?.result?.init
      hasSigned.value = res?.result?.signed
      // 如果不是内循环账号弹窗领取免费
      if (!hasSigned.value && !userInfo?.isInnerUser) {
        if (res?.result.isCustomer) {
          marketingRef.value.isModalVisible = true
        } else {
          // isCustomer 为 false  知道了
          feedBackInfoRef.value.isModalVisible = true
        }
      }
    }
  } catch (error) {
    console.error('查询体验状态失败:', error)
  }
}

// 查询语音状态
const checkAudioStatus = async () => {
  try {
    const audioRes = await queryAudioExperienceStatus()
    const asrRes = audioRes.result?.find((item) => {
      return item.expType == 'ASR'
    })
    const ttsRes = audioRes.result?.find((item) => {
      return item.expType == 'TTS'
    })
    if (asrRes || ttsRes) {
      hasAudioInit.value = asrRes.init
      audioExpEnd.value = asrRes.expEnd || false
      audioTimeRemain.value = asrRes.remainDuration ?? 0
      audioCharRemain.value = ttsRes.remainCharacters ?? 0
    }
  } catch (error) {
    console.error('查询体验状态失败:', error)
  }
}
const getDefaultModelName = () => {
  // 如果URL中传入了inferenceName，优先使用它
  if (route.query.inferenceName && allPlatformModels.value !== {}) {
    const urlModelName = findAvailableModelByName(allPlatformModels.value, route.query.inferenceName)
    return urlModelName?.inferenceName
  }
  // 否则使用可用推荐模型列表的第一个
  return recommendModelsAvailable.value?.[0]?.name || t('explore.newExperienceCenter.selectModel')
}

const openApiCallDrawer = (modelIndex) => {
  if (isSmartRoute.value) {
    apiCallDrawerRef.value.apiCallVisible = true
  } else {
    // 1. 索引合法性校验
    if (modelIndex === undefined || modelIndex < 0 || modelIndex >= props.sessionObj.length) {
      proxy.$Message.warning(t('explore.newExperienceCenter.modelTalkModelNotExistWarn', { index: modelIndex + 1 }))
      return
    }

    // 2. 获取对应模型的抽屉实例
    const targetDrawer = apiCallDrawerRefs.value[modelIndex]
    if (!targetDrawer) {
      proxy.$Message.warning(t('explore.newExperienceCenter.modelTalkDrawerNotMounted', { index: modelIndex + 1 }))
      return
    }
    targetDrawer.apiCallVisible = true
  }
}

const onClickPrompt = () => {
  promptDrawerRef.value.visible = true
}
// 添加处理发送按钮点击的新方法
const handleSendButtonClick = () => {
  if (buttonLoading.value) {
    onStop()
    return
  }
  // 如果按钮被禁用，检查原因并提示用户
  if (sendButtonDisabled.value) {
    // if (isExpEnd.value && isSubscribeRequired.value && !isSubscribed.value) {
    //   proxy.$Message.info('当前模型是付费模型，您的免费额度已用完，请前往订购模型服务')
    //   return
    // }

    // if (isSubscribeRequired.value && !isSubscribed.value && tokenNum.value === 0) {
    //   proxy.$Message.info('您的体验资格已过期或剩余token数量不足')
    //   return
    // }
    if (promptText.value?.length === 0 && placeholderContent.value === summaryText.value) {
      promptText.value = placeholderContent.value
      // 传递正确的fileItem参数，确保多模型对比时attachments数据不丢失
      const currentAttachments = allSuccessAttachments.value
      sendMessage(promptText.value, { attachments: currentAttachments })
      return
    }

    if (promptText.value?.length === 0) {
      proxy.$Message.warning(t('explore.newExperienceCenter.inputQuestion'))
      return
    }
    return
  }

  // 正常发送消息
  // 传递正确的fileItem参数，确保多模型对比时attachments数据不丢失
  const currentAttachments = allSuccessAttachments.value
  sendMessage(promptText.value, { attachments: currentAttachments })
}

const updateExperienceInfo = async () => {
  getMarketingInfo()
  queryToken()
  await fetchAllPlatformModels('')
  await switchToRecommendedModel()
}

const updateExpstatus = async () => {
  modelSelectModalRef.value.modelSelectModal = false
  apiCallDrawerRef.value.apiCallVisible = false
  marketingRef.value.isModalVisible = true
}

const handleOkParams = (params, modelIndex) => {
  if (modelIndex === undefined || modelIndex < 0) return
  // 按模型索引存储参数
  const targetDialog = paramsDialogRef.value[modelIndex]
  systemPromptMap.value[modelIndex] = targetDialog.formItem.systemPrompt
  maxTokensMap.value[modelIndex] = targetDialog.formItem.max_tokens
  topPMap.value[modelIndex] = targetDialog.formItem.top_p
  temperatureMap.value[modelIndex] = targetDialog.formItem.temperature
}

const handleLastParams = (params, modelIndex) => {
  if (modelIndex === undefined || modelIndex < 0 || !paramsDialogRef.value[modelIndex]) return
  // 按模型索引获取参数并回显
  const targetDialog = paramsDialogRef.value[modelIndex]
  const currentModel = props.sessionObj[modelIndex]
  targetDialog.formItem.systemPrompt = systemPromptMap.value[modelIndex] || ''
  // 优先使用已保存的maxTokens，如果没有则使用模型的默认值
  targetDialog.formItem.max_tokens = maxTokensMap.value[modelIndex] || (currentModel ? parseInt(currentModel.maxTokensUplimit) || 0 : 0)
  targetDialog.formItem.top_p = topPMap.value[modelIndex] ?? 0.9
  targetDialog.formItem.temperature = temperatureMap.value[modelIndex] ?? 0.7
}

const beforeSmartRouteModel = ref(null)
const toggleSmartRouter = async () => {
  if (buttonLoading.value || smartButtonLoading.value) {
    return
  }
  if (!isSmartRoute.value) {
    beforeSmartRouteModel.value = props.sessionObj[0]?.inferenceId
    // 打开智能路由时重新初始化选择智能路由
    initSmartRouteSelect()
  } else {
    isSmartRoute.value = !isSmartRoute.value
    await nextTick()
    // 单模型会话处理
    // 调整会话数量
    emit('updateMessageList', 0, [], 1) // 设置为单模型模式
    const currentIndex = 0
    const currentSession = props.sessionObj[currentIndex]
    if (currentSession?.sessionId) {
      try {
        if (isMultiModelCompare.value) {
          // 多模型情况：切换模型时需要删除现有会话
          await deleteSession(currentSession.sessionId)
        } else {
          // 单模型情况：切换模型时保留会话，只重置compareId
          if (currentSession?.sessionId) {
            compareId.value = null
          }
        }

        // 切换模型不清空历史对话
        const message = messageListMap.value[currentIndex]
        if (message.length > 0 && message[message.length - 1].role !== 'clear-context') {
          message.push({
            role: 'clear-context'
          })
        }

        // 重置当前模型的相关状态
        reAnswerPromptMap.value[currentIndex] = ''
        messageIdMap.value[currentIndex] = ''
        totalStartTimeMap.value[currentIndex] = null
        isFirstThinkEventMap.value[currentIndex] = true
        isFirstAnswerEventMap.value[currentIndex] = true
        isFirstMessageMap.value[currentIndex] = true
      } catch (deleteError) {
        // 只在多模型删除会话失败时才会进入此错误处理
        console.error(`删除模型${currentIndex + 1}会话失败:`, deleteError)
        proxy.$Message.error(t('explore.newExperienceCenter.modelTalkDeleteSessionFailed'))
        return
      }
    }
    smartButtonLoading.value = true
    // 关闭智能路由时重新初始化选择模型
    fetchAllPlatformModels('', 'TEXT')
      .then(async () => {
        await initModelSelect()
      })
      .finally(() => {
        smartButtonLoading.value = false
      })
  }
}
</script>

<style scoped lang="scss">
.tool-name {
  margin-left: 5px;
}
.inner-action-button {
  margin-top: 0;
}
.line-divider {
  border-top: 1px solid #e0e0e0; /* 中灰色细线 */
  width: 100%;
  margin-top: 6px;
  margin-bottom: 5px;
}
:deep(.haloe-dropdown-item) {
  padding: 10px 10px 10px 12px !important;
}
.session {
  display: flex;
  flex-direction: column;
  position: relative;
  min-height: 500px;
  align-items: center;
  height: 100%;
  padding-bottom: 46px; // 底部预留费用提示和免责声明的空间
  box-sizing: border-box;
  background-color: #fff;
  .top-shadow {
    width: 100%;
    height: 5px;
    position: absolute;
    bottom: 256px;
    left: 0;
    z-index: 1000;
    background-color: rgba(255, 255, 255, 0.6);
    box-shadow: 0px 0px 15px 15px rgba(255, 255, 255, 0.8);
  }
  .multimodel-info-wrapper {
    width: 100%;
    height: 60px;
    line-height: 60px;
    // 移除Grid布局（改为让单个model-info-container占满）
    display: block;
    border-bottom: 1px solid rgb(228, 228, 228);
    .model-info-container {
      // 关键：让model-info-container占满屏幕
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between; // 左右分栏：左（模型区）右（操作区）
      padding: 0 24px; // 统一内边距
      transition: all 0.2s ease;

      // 模型选择区（左侧）：占满剩余空间
      .model-select-container {
        flex: 1;
        display: flex;
        align-items: center;
        min-width: 0; // 允许收缩

        .model-select-btn {
          border: none;
          background-color: transparent;
          display: flex;
          align-items: center;
          box-shadow: none;
          font-size: 14px;
          font-weight: 400;
          color: rgb(31, 31, 33);
          padding: 0;
          cursor: pointer;
          min-width: 0;

          .model-icon {
            width: 20px;
            height: 20px;
            flex-shrink: 0; // 图标不收缩
          }

          .model-name {
            flex: 1;
            min-width: 0;
            :deep(.text-hidden-single-line) {
              color: #1f1f21 !important;
              cursor: pointer !important;
            }
          }
        }

        .model-params-button {
          display: grid;
          flex: none;
          place-items: center;
          margin-inline: auto -4px;
          width: 32px;
          height: 32px;
          border: 0;
          border-radius: 6px;
          background: transparent;
          cursor: pointer;

          img { width: 16px; height: 16px; }
          &:hover:not(:disabled) { background: #eaf1ff; color: #1a6aff; }
          &:focus-visible { outline: 2px solid #1a6aff; outline-offset: 2px; }
          &:disabled { opacity: 0.5; cursor: not-allowed; }
        }

        .api-call {
          cursor: pointer;
          color: rgb(26, 106, 255);
          font-weight: 400;
          font-size: 12px;
          white-space: nowrap;
          padding: 2px 6px;
          border-radius: 4px;
          transition: background-color 0.2s;
          flex-shrink: 0; // API按钮不收缩
        }
      }

      // 操作按钮区（右侧）：固定在最右边
      .action-buttons.inner-action-button {
        display: flex;
        align-items: center;
        .action-button {
          :deep(.haloe-tooltip-rel) {
            height: 20px;
            line-height: 20px;
          }
        }
      }

      &:not(:last-child) {
        border-right: 1px solid #e5e7eb;
        // padding-right: 8px;
      }
    }
  }
  .action-buttons {
    display: flex;
    gap: 5px;
    z-index: 1;
    align-items: center;
    .action-button {
      // width: 76px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.3s;
      &:hover {
        transform: scale(1.05);
      }

      &.disabled {
        opacity: 0.5;
        cursor: not-allowed;
        pointer-events: none;
      }

      img {
        width: 24px;
        height: 24px;
      }

      .tooltip {
        display: none;
        position: absolute;
        top: -40px;
        left: 50%;
        transform: translateX(-50%);
        background-color: #333;
        color: white;
        padding: 6px 12px;
        border-radius: 4px;
        font-size: 14px;
        white-space: nowrap;
        z-index: 103;

        &:after {
          content: '';
          position: absolute;
          top: 100%;
          left: 50%;
          transform: translateX(-50%);
          border-width: 6px;
          border-style: solid;
          border-color: #333 transparent transparent transparent;
        }
      }

      &:hover .tooltip {
        display: block;
      }

      &.api-call-btn,
      &.clear-context,
      &.history-session-btn {
        &:hover {
          svg {
            color: #1a6aff;
          }
        }
      }
    }
  }
  .session-wrap {
    overflow-y: auto;
    scroll-behavior: smooth;
    width: 100%;
    height: 100%;
    margin: auto 0;
    &:only-child {
      justify-content: center;
      align-items: center;
    }
  }

  .message-grid-container {
    width: 100%;
    height: 100%;
    display: grid;
    align-items: stretch;
  }

  // 多模型场景：multi-model 挂在 .session 根节点上
  &.multi-model {
    .message-grid-container {
      :deep(.message-item) {
        .item-content {
          // 左间距:内容:右间距 = 1:8:1，配合 margin: 0 auto 居中
          width: calc(100% * 4 / 5) !important;
        }
      }
    }
    .multimodel-info-wrapper {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    }
  }

  // 展示 RouterWelcom / Welcome 时：welcome + bottom-container 在 session 内垂直居中
  &.is-welcome {
    justify-content: center;
    .multimodel-info-wrapper {
      position: absolute;
      top: 0;
      left: 0;
      z-index: 3;
    }
    .session-wrap {
      flex: none;
      height: auto;
      margin: 0;
    }
  }

  // disclaimer 始终固定在页面底部
  > .disclaimer {
    position: absolute;
    bottom: 6px;
    left: 0;
    width: 100%;
    font-size: 12px;
    color: #7d7e87;
    text-align: center;
    padding: 0 12px;
  }

  // 单个模型项：Grid子项，撑满单元格
  .model-item {
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: center;
    box-sizing: border-box;
    &:not(:last-child) {
      border-right: 1px solid #e5e7eb;
    }
  }

  // Message 组件：容器内滚动
  :deep(.message) {
    width: 100% !important;
    height: 100% !important;
    box-sizing: border-box;
    display: block !important;
    // overflow-y: auto !important;
    // overflow-x: hidden !important;
    padding-top: 16px;
    padding-bottom: 20px;
    // 优化滚动条
    scrollbar-width: thin;
    &::-webkit-scrollbar {
      width: 6px;
    }
    &::-webkit-scrollbar-thumb {
      background-color: #ddd;
      border-radius: 3px;
    }

    @media (max-width: 768px) {
      margin-top: 12px;
      padding-bottom: 16px;
    }
  }

  .model-item:not(:last-child) {
    border-right: 1px solid #e5e7eb;
  }

  .bottom-container {
    width: 100%;
    // max-width: 1440px;
    padding: 0;
    border-radius: 12px;
    z-index: 2;
    // 初始状态
    transition: transform 0.3s ease; // 添加过渡效果
    position: relative;
    .token-help {
      cursor: pointer;
      color: rgb(26, 106, 255);
    }
    .input-wrapper {
      position: relative;
      width: 100%;
      padding-top: 40px;
    }

    .bottom-btns {
      display: flex;
      justify-content: space-between;
      margin-bottom: 12px;
      margin-top: 8px;
    }
    .token-style {
      display: flex;
      justify-content: space-between;
      margin-bottom: 10px;
    }
    .action-buttons {
      position: relative;
      display: flex;
      gap: 12px;
      z-index: 1;
      align-items: center;

      .action-button {
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.3s;
        position: relative;
        &:hover {
          transform: scale(1.05);
        }

        &.disabled {
          opacity: 0.5;
          cursor: not-allowed;
          pointer-events: none;
        }

        img {
          width: 24px;
          height: 24px;
        }

        .tooltip {
          display: none;
          position: absolute;
          top: -40px;
          left: 50%;
          transform: translateX(-50%);
          background-color: #333;
          color: white;
          padding: 6px 12px;
          border-radius: 4px;
          font-size: 14px;
          white-space: nowrap;
          z-index: 103;

          &:after {
            content: '';
            position: absolute;
            top: 100%;
            left: 50%;
            transform: translateX(-50%);
            border-width: 6px;
            border-style: solid;
            border-color: #333 transparent transparent transparent;
          }
        }

        &:hover .tooltip {
          display: block;
        }
      }
    }
    .prompt-btn {
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0 4px;
      &:hover {
      }
      &.disabled {
        opacity: 0.5;
        cursor: not-allowed;
        pointer-events: none;
      }
    }
    .token-icon-wrapper {
      display: flex;
      align-items: center;
      gap: 4px;
      z-index: 101;
      position: absolute;
      right: 0;
      bottom: 0px;
      .token-icon {
        width: 16px;
        height: 16px;
      }

      .token-number {
        color: #999;
        font-size: 12px;
        white-space: nowrap;
      }

      .token-tooltip {
        display: none;
        position: absolute;
        left: 50%;
        top: auto;
        bottom: 100%;
        transform: translateX(-50%);
        margin-bottom: 8px;
        padding: 8px 12px;
        border-radius: 4px;
        background: rgba(0, 0, 0, 0.75);
        color: white;
        font-size: 14px;
        white-space: nowrap;

        &:after {
          content: '';
          position: absolute;
          left: 50%;
          bottom: -6px;
          top: auto;
          transform: translateX(-50%);
          width: 0;
          height: 0;

          border: {
            left: 6px solid transparent;
            right: 6px solid transparent;
            top: 6px solid rgba(0, 0, 0, 0.75);
            bottom: none;
          }
        }
      }

      &:hover {
        .token-tooltip {
          display: block;
        }
      }
    }

    .session-input {
      position: relative;
      width: 100%;
      padding: 4px 20px 14px 20px;
      border-radius: 12px;
      mix-blend-mode: pass-through;
      background: #fff;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      border: 1px solid transparent;
      background-image: linear-gradient(#fff, #fff), linear-gradient(to right, rgba(26, 106, 255, 0.5), rgba(152, 9, 227, 0.5));
      background-origin: border-box;
      background-clip: padding-box, border-box;
      .display-select-knowledge {
        word-break: break-all;
        display: flex;
        align-items: center;
        padding: 5px 15px;
        width: 100%;
        border-radius: 4px;
        color: rgb(31, 31, 33);
        font-size: 14px;
        background-color: rgba(242, 245, 255, 0.8);
      }
      .send {
        width: 100%;
        background: #fff;
        display: flex;
        align-items: center;
        justify-content: space-between;
        .bottom-tool {
          :deep(.haloe-tooltip-inner) {
            padding: 0 !important;
            border-radius: 8px !important;
            max-height: 327px;
          }
        }
        .right-panel {
          display: flex;
          align-items: center;
        }
        .knowledge-disabled {
          :deep(.haloe-tooltip-popper) {
            display: flex;
            border-radius: 4px !important;
            padding: 5px 8px;
            // inset: auto auto 55px 200px !important;
          }
        }
        .web-search {
          border-radius: 16px;
          background: #eff1f7;
          // border: 1px solid #cdd3e3;
          margin-top: 5px;
          height: 28px;
          width: 104px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          cursor: pointer;
          color: #3e3f43;
          :deep(.haloe-tooltip-rel) {
            display: flex;
          }
          :deep(.haloe-tooltip-popper) {
            display: flex;
            border-radius: 4px !important;
            padding: 5px 8px;
            inset: auto auto 55px -10px !important;
          }

          &.selected {
            color: #1a6aff;
            background: #e8f0ff;
            .web-search-icon {
              content: url('@/assets/img/webSearchActive.svg');
            }
          }

          &:hover {
            color: #4787ff;
            background: #f6f7fb;
            .web-search-icon {
              content: url('@/assets/img/webSearchHover.svg');
            }
          }
          &.disabled {
            cursor: not-allowed;
            color: rgb(157, 158, 169);
            background-color: rgb(239, 241, 247);
            .web-search-icon {
              content: url('@/assets/img/webSearchDisabled.svg');
            }
          }
          img {
            margin-right: 5px;
          }
        }
        .deep-think {
          border-radius: 16px;
          background: #eff1f7;
          // border: 1px solid #cdd3e3;
          margin-top: 5px;
          margin-left: 5px;
          height: 28px;
          width: 104px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          cursor: pointer;
          color: #3e3f43;
          :deep(.haloe-tooltip-rel) {
            display: flex;
          }
          :deep(.haloe-tooltip-popper) {
            display: flex;
            border-radius: 4px !important;
            padding: 5px 8px;
            inset: auto auto 55px 0px !important;
          }

          &.selected {
            color: #1a6aff;
            background: #e8f0ff;
            .web-search-icon {
              content: url('@/assets/img/experience/deep-think-enabled.svg');
            }
          }

          &:hover {
            color: #4787ff;
            background: #f6f7fb;
            .web-search-icon {
              content: url('@/assets/img/experience/deep-think-enabled.svg');
            }
          }

          img {
            margin-right: 5px;
          }
        }
        .knowledge_base {
          display: flex;
          align-items: center;
          padding-left: 15px;
          cursor: pointer;
          color: rgb(62, 63, 67);
          width: 110px;
          height: 28px;
          border-radius: 4px;
          border: 1px solid rgb(205, 211, 227);
          margin-left: 7px;
          margin-top: 5px;
          &:hover {
            background-color: #f6f7fb;
          }
          &.selected {
            color: #1a6aff;
            background: #e8f0ff;

            .knowledge-icon {
              content: url('@/assets/img/experience/knowledgeBaseActive.svg');
            }
          }
          &.disabled {
            cursor: not-allowed;
            color: rgb(157, 158, 169);
            background-color: rgb(239, 241, 247);
            .knowledge-icon {
              content: url('@/assets/img/experience/knowledgeBaseDisabled.svg');
            }
          }
          img {
            margin-top: 3px;
            margin-right: 5px;
          }
          .knowledge-icon-arrow {
            margin-left: 15px;
            margin-bottom: 3px;
          }
        }
        .tokenizer {
          display: flex;
          align-items: center;
          color: #9d9ea9;
          font-size: 12px;
          line-height: 18px;
          margin-right: 12px;
          span:nth-child(2) {
            margin-left: 5px;
          }
        }
        .word-count {
          color: #9d9ea9;
          margin-right: 16px;
        }
        .send-msg {
          height: 28px;
        }
        .empty-input {
          display: flex;
          margin: 5px 12px 0 12px;
          align-items: center;
          color: rgb(125, 126, 135);
          font-size: 14px;
          line-height: 18px;
          &.disabled {
            cursor: not-allowed;
          }
          :deep(.haloe-tooltip-popper) {
            max-width: 574px;
            padding: 9px 12px;
            border-radius: 8px !important;
            inset: auto auto 70px 250px !important;
          }
          :deep(.haloe-tooltip-inner) {
            display: flex;
            border: none !important;
            box-shadow: none !important;
            align-items: center;
            color: rgb(31, 31, 33);
            font-size: 14px;
            line-height: 24px;
            max-width: 574px;
            background-color: none !important;
          }
          :deep(.haloe-tooltip-arrow) {
            left: 30px !important;
          }
        }
        .send-btn {
          background: none;
          border: none;
          border-radius: 12px;
          //margin-left: auto;
          padding-left: 0;
          padding-right: 0;
          img {
            width: 28px;
            height: 28px;
          }
          .send-active-img {
            &:hover {
              content: url('@/assets/img/agentSendHover.svg');
            }
            &:active {
              content: url('@/assets/img/agentSendFocus.svg');
            }
          }
        }
      }

      // .disabled-send {
      //   background: #f5f5f6;
      // }
      :deep(textarea.haloe-input) {
        resize: none;
        border: none;
        font-size: 14px;
        padding: 0;
      }

      :deep(textarea.haloe-input-disabled) {
        resize: none;
        border: none !important;
        background-color: transparent !important;
      }
    }
    .new-session {
      display: flex;
      align-items: center;
      position: relative;
      border-radius: 4px;
      mix-blend-mode: pass-through;
      height: 32px;
      padding: 6px 16px;
      background: #fff;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      border: 1px solid transparent;
      background-image: linear-gradient(#fff, #fff), linear-gradient(to right, rgba(26, 106, 255, 0.5), rgba(152, 9, 227, 0.5));
      background-origin: border-box;
      background-clip: padding-box, border-box;
      img {
        cursor: pointer;
      }
      .highlight {
        background: linear-gradient(to right, rgb(26, 106, 255), rgb(152, 28, 248));
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        font-weight: bold;
        padding: 0 2px;
        font-size: 14px;
        font-weight: 400;
        margin-left: 5px;
        cursor: pointer;
      }
      &.disabled {
        opacity: 0.5;
        cursor: not-allowed;
        pointer-events: none;
      }
    }
    .multi-model-compare {
      cursor: pointer;
      display: flex;
      align-items: center;
      position: relative;
      mix-blend-mode: pass-through;
      background: #fff;
      height: 26px;
      padding: 0 8px;
      .haloe-icon {
        color: #9ba8c8;
      }
      .text {
        font-size: 12px;
        color: #3e3f43;
        margin-left: 4px;
      }
      &:hover {
        background-color: #e8f0ff;
        border-radius: 16px;
        .haloe-icon {
          color: #1a6aff;
        }
        .text {
          color: #1a6aff;
        }
      }
      &.disabled {
        opacity: 0.5;
        cursor: not-allowed;
        pointer-events: none;
      }
    }

    &.in-chat {
      transform: translate(0, 0);
    }
  }
}
.hide-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.hide-scrollbar::-webkit-scrollbar {
  display: none;
}

.scroll-wrapper {
  &::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }

  /* 设置滚动条轨道的样式 */
  &::-webkit-scrollbar-track {
    background: transparent;
    border-radius: 5px;
  }

  /* 设置滚动条的样式 */
  &::-webkit-scrollbar-thumb {
    background: rgb(176, 187, 211);
    border-radius: 2px;
  }

  /* 滚动条鼠标悬停时样式 */
  &::-webkit-scrollbar-thumb:hover {
    background: #999;
  }
}

:deep(.haloe-input-word-count) {
  right: 18px;
}

.wrap-subscribe {
  :deep(.haloe-tooltip-popper) {
    max-width: 574px;
  }
  :deep(.haloe-tooltip-inner) {
    display: flex;
    border: none !important;
    box-shadow: none !important;
    align-items: center;
    color: rgb(31, 31, 33);
    font-size: 14px;
    line-height: 24px;
    max-width: 574px;
    background-color: none !important;
  }
  :deep(.haloe-tooltip-arrow) {
    left: 30px !important;
  }
}
.model-compare-tooltip {
  :deep(.haloe-tooltip-popper) {
    max-width: 574px;
    inset: auto auto 240px 100px !important;
  }
  :deep(.haloe-tooltip-inner) {
    display: flex;
    border-radius: 14px !important;
    align-items: center;
    color: white;
    font-size: 14px;
    line-height: 24px;
    max-width: 574px;
    background-color: none !important;
  }
  :deep(.haloe-tooltip-arrow) {
    left: 80px !important;
  }
}
.search-panel {
  position: absolute;
  width: 240px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15);
  padding: 16px;
  z-index: 1000;

  .search-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;

    span {
      font-size: 12px;
      font-weight: 500;
      color: #333;
    }
  }

  .search-input {
    flex: 1;
    :deep(.haloe-input-wrapper) {
      border-radius: 0px;
      border: none;
      border-bottom: 1px solid #e5e6eb;
      &:hover,
      &:focus {
        background: transparent;
        border: none;
        border-bottom: 1px solid rgb(26, 106, 255);
        box-shadow: none;
      }
    }
    :deep(.haloe-input) {
      background: transparent;
      border-radius: 0px;
      border: none;
      height: 36px;

      input {
        background: transparent;

        &::placeholder {
          color: #999;
        }
      }
    }

    .search-icon {
      width: 16px;
      height: 16px;
      margin-left: 4px;
      position: absolute;
      bottom: 9px;
      right: 8px;
      opacity: 0.5;
    }
  }

  .search-results {
    max-height: 160px;
    overflow-y: auto;

    .search-result-item {
      display: flex;
      align-items: center;
      padding: 12px 16px;
      border-radius: 8px;
      cursor: pointer;
      transition: background-color 0.2s;

      &:hover {
        background-color: #f5f7fa;
      }

      .model-name {
        font-size: 14px;
        color: #333;
        vertical-align: middle;
        flex: 1;
        min-width: 0;
        overflow: hidden;
      }
    }

    .no-result {
      padding: 24px 0;
      text-align: center;
      color: #999;
      font-size: 14px;
    }
  }
}

.session {
  .message-item {
    position: relative;
    z-index: 1;

    .answer-content {
      margin-bottom: 20px; // 减小底部间距，因为已经有了容器的padding
    }

    .btn-group {
      background: #fff;
      z-index: 2;
    }

    &:last-child {
      margin-bottom: 20px; // 减小最后一项的底部间距
    }
  }
}

.loading-btn-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;

  .send-btn-svg {
    &:hover {
      color: #4787ff;
    }
    &:active {
      color: #1458d7;
    }
  }
}

.model-group-title {
  position: relative;
  width: 100%;
  height: 36px;
  border-top-left-radius: 8px;
  border-top-right-radius: 8px;
  padding: 8px 20px;
  margin-bottom: 8px;

  .model-group-text {
    font-family: PingFang SC;
    font-size: 12px;
    font-weight: 400;
    line-height: 20px;
    letter-spacing: 0px;
    color: #7d7e87;
  }
}

.drop-up {
  top: auto;
  position: absolute;
  left: 15px;
  bottom: 60px !important;
}
.api-part-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  color: gray;
  img {
    width: 24px;
    height: 24px;
    filter: grayscale(50%) opacity(0.7);
  }
  .default-icon {
    display: block;
  }
}

.smart-router-btn {
  font-size: 14px;
  display: flex;
  gap: 4px;
}
.smart-route-strategy {
  margin-left: 4px;
  padding: 4px 8px;
  border-radius: 4px;
  background-color: #f5f7fa;
  font-size: 12px;
  color: #5c6a87;
}
</style>

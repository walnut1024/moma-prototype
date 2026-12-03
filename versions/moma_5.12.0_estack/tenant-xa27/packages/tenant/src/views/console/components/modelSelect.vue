<template>
  <e-modal
    v-model="modelSelectModal"
    class-name="agent-model-select-modal"
    width="860"
    @on-cancel="onCancelModal"
    :mask-closable="false"
    :closable="false"
  >
    <div class="modal-container">
      <div class="header-bg">
        <div class="header-left">
          <img
            src="@/assets/img/experience/model-select.svg"
            width="45"
          />
          <div class="title">{{ $t('consoleComponents.modelSelect.title') }}</div>
        </div>
      </div>
      <!-- <div class="title-resource">
        免费使用的模型仅支持
        <span style="font-weight: 700">华北-呼和浩特</span>
        资源池，付费模型按照订购资源池支持切换。当您订购多个资源池付费模型时，需在使用时选择资源池，以用于用量统计及计费。
      </div> -->
      <div class="model-tab">
        <e-tabs
          v-model="activeTab"
          @on-click="onClickTab"
        >
          <e-tab-pane
            :label="$t('consoleComponents.modelSelect.modelSquare')"
            name="PLATFORM"
          >
            <div />
          </e-tab-pane>
          <e-tab-pane
            :label="$t('consoleComponents.modelSelect.myModels')"
            name="USER"
          >
            <div />
          </e-tab-pane>
          <e-tab-pane
            :label="$t('consoleComponents.modelSelect.modelAccess')"
            name="CUSTOM"
          >
            <div />
          </e-tab-pane>
        </e-tabs>
        <div class="search-wrapper">
          <e-input
            v-model="queryModel"
            :placeholder="$t('consoleComponents.modelSelect.searchPlaceholder')"
            suffix="search"
            style="width: 200px"
            @on-enter="handleSubmit"
            @on-click="handleSubmit"
          >
          </e-input>
        </div>
      </div>
      <div
        class="model-content"
        v-if="activeTab === 'PLATFORM'"
      >
        <div
          class="content-wrapper"
          v-if="Object.keys(allPlatformModels).length"
        >
          <div class="model-families">
            <div class="title-header-model">{{ $t('consoleComponents.modelSelect.modelSeries') }}</div>
            <div :class="['model-list', 'scroll-wrapper']">
              <div
                class="model-item"
                v-for="(value, key) in allPlatformModels"
                :key="key"
                :class="{ selected: currentFamily === key }"
                @click="onSelectFamily(key)"
              >
                <div class="model-name">
                  <div class="model-icon">
                    <img
                      :src="Object.values(value)[0]?.familyIcon"
                      width="28"
                      height="28"
                    />
                  </div>
                  <span>{{ key }}</span>
                </div>
              </div>
            </div>
          </div>
          <div class="model-filter">
            <div class="title-header-model">{{ $t('consoleComponents.modelSelect.model') }}</div>
            <div :class="['model-list', 'scroll-wrapper']">
              <div
                v-for="(item, modelName) in currentPlatformModels"
                :key="modelName"
                :class="`model-item  ${item.selected ? 'selected' : ''} ${item.disabled ? 'disabled' : ''}`"
                @click="onSelectModel(item)"
              >
                <img
                  v-if="!item.items[0].subscribeRequired"
                  src="@/assets/img/experience/free-model.svg"
                  class="free-model"
                />
                <div
                  class="radio-button"
                  :class="{ checked: item.selected }"
                >
                  <div
                    class="check-mark"
                    v-if="item.selected"
                  ></div>
                </div>
                <div
                  class="model-wrapper"
                  v-if="item.disabled"
                >
                  <e-tooltip
                    :disabled="!item.disabled"
                    theme="light"
                    placement="top"
                    :max-width="480"
                    style="display: block; width: 100%"
                    transfer
                  >
                    <div class="model-name">{{ modelName }}</div>

                    <div class="model-desc ellipsis">
                      <span v-if="item.disabled">{{ item.items[0].inferenceDesc || '--' }}</span>
                    </div>
                    <template #content>
                      <div class="different-disabled">
                        <img
                          style="margin-right: 10px"
                          src="@/assets/img/experience/go-subscribe.svg"
                        />
                        <div v-if="item.disabledType === 1">
                          <span
                            class="click-item"
                            @click="goSubscribeLink"
                          >
                            {{ $t('consoleComponents.modelSelect.goSubscribe') }}
                            <e-icon
                              type="skip"
                              size="14"
                              style="vertical-align: baseline"
                          /></span>
                          {{ $t('consoleComponents.modelSelect.continueUse') }}
                        </div>
                        <div v-if="item.disabledType === 2">
                          <span
                            class="click-item"
                            @click="goSubscribeLink"
                          >
                            {{ $t('consoleComponents.modelSelect.goSubscribe') }}
                            <e-icon
                              type="skip"
                              size="14"
                              style="vertical-align: baseline"
                          /></span>
                          {{ $t('consoleComponents.modelSelect.continueUse') }}
                        </div>
                        <div v-if="item.disabledType === 3">
                          <div v-if="item.poolList.some((el) => config.order?.subscribeRequiredPoolIds.includes(el)) || isInnerUser">
                            <p style="margin-bottom: 10px">
                              {{ $t('consoleComponents.modelSelect.thisModelIs') }}
                              <span style="color: #f2a005">{{ $t('consoleComponents.modelSelect.paidModel') }}</span
                              >，{{ $t('consoleComponents.modelSelect.youCan') }}
                              <span
                                class="click-item"
                                @click="goSubscribeLink"
                                >{{ $t('consoleComponents.modelSelect.goSubscribe') }}
                                <e-icon
                                  type="skip"
                                  size="14"
                                />
                              </span>
                              {{ $t('consoleComponents.modelSelect.useModel') }}
                            </p>
                          </div>
                          <div v-else>
                            <p>
                              {{ $t('consoleComponents.modelSelect.thisModelIs') }}
                              <span style="color: #f2a005">{{ $t('consoleComponents.modelSelect.paidModel') }}</span
                              >，{{ $t('consoleComponents.modelSelect.youCan') }}
                            </p>
                            <p>{{ $t('consoleComponents.modelSelect.paidUse') }}</p>
                            <p>
                              <span
                                class="click-item"
                                @click="goSubscribeLink"
                                style="margin-right: 24px"
                                >{{ $t('consoleComponents.modelSelect.goBuy') }}</span
                              >
                            </p>
                          </div>
                        </div>
                        <div v-if="item.disabledType === 4">{{ $t('consoleComponents.modelSelect.innerUserNoFreeModel') }}</div>
                        <div v-if="item.disabledType === 5"></div>
                        <div v-if="item.disabledType === 6">{{ $t('consoleComponents.modelSelect.incompatibleWithPluginMcp') }}</div>
                        <div v-if="item.disabledType === 7">{{ $t('consoleComponents.modelSelect.notSupported') }}</div>
                      </div>
                    </template>
                  </e-tooltip>
                </div>
                <div
                  class="model-wrapper"
                  v-else
                >
                  <div class="model-name">{{ modelName }}</div>
                  <div class="model-desc">
                    <CheckEllipsis
                      :content="item.items[0].inferenceDesc"
                      placement="top"
                      text-color="#7F7F9E"
                    />
                  </div>
                </div>
                <div>
                  <PoolPop
                    :btn-text="getBtnText(item)"
                    :disabled="item.disabled"
                    :model-list="item.items"
                    :support-pool="item.poolList"
                    @onChangePool="(poolObj) => onChangePool(poolObj)"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div
          class="no-data"
          v-else
        >
          <img
            src="@/assets/img/evalNoData.png"
            width="140"
          />
          <div style="vertical-align: middle">{{ $t('consoleComponents.modelSelect.noModel') }}</div>
        </div>
      </div>
      <div
        class="model-content"
        v-if="activeTab === 'USER'"
      >
        <div
          class="content-wrapper"
          v-if="currentUserModels.length"
        >
          <div class="model-list-content">
            <div class="title-header-model">{{ $t('consoleComponents.modelSelect.model') }}</div>
            <div :class="['model-list', 'scroll-wrapper']">
              <div
                v-for="item in currentUserModels"
                :key="item.inferenceId"
                :class="`model-item ${item.selected ? 'selected' : ''} ${item.disabled ? 'disabled' : ''}`"
                @click="onSelectModel(item)"
              >
                <div
                  class="radio-button"
                  :class="{ checked: item.selected }"
                >
                  <div
                    class="check-mark"
                    v-if="item.selected"
                  ></div>
                </div>
                <div
                  class="model-wrapper"
                  v-if="item.disabled"
                >
                  <e-tooltip
                    :disabled="!item.disabled"
                    theme="light"
                    placement="top"
                    :max-width="480"
                    style="display: block; width: 100%"
                    transfer
                  >
                    <div class="model-name">{{ item.inferenceName }} | {{ item.modelName }}</div>

                    <div class="model-desc ellipsis">
                      {{ item.modelDesc }}
                    </div>
                    <template #content>
                      <div class="different-disabled">
                        <img
                          style="margin-right: 10px"
                          src="@/assets/img/experience/go-subscribe.svg"
                        />
                        <div>
                          {{ $t('consoleComponents.modelSelect.stoppedInference') }}
                          <span
                            class="click-item"
                            @click="onClickModelDeploy"
                          >
                            {{ $t('consoleComponents.modelSelect.goEnable') }}
                            <e-icon
                              type="skip"
                              size="14"
                              style="vertical-align: baseline"
                          /></span>
                          {{ $t('consoleComponents.modelSelect.chooseAfterEnable') }}
                        </div>
                      </div>
                    </template>
                  </e-tooltip>
                </div>
                <div
                  class="model-wrapper"
                  v-else
                >
                  <div class="model-name">{{ item.inferenceName }} | {{ item.modelName }}</div>
                  <div class="model-desc">
                    <CheckEllipsis
                      :content="item.modelDesc"
                      placement="top"
                      text-color="#7F7F9E"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div
          class="no-data"
          v-else
        >
          <img
            src="@/assets/img/evalNoData.png"
            width="140"
          />
          <div style="vertical-align: middle">
            {{ $t('consoleComponents.modelSelect.noUserModel')
            }}<span
              class="click-item"
              @click="onClickModelDeploy"
              >{{ $t('consoleComponents.modelSelect.modelInference') }}</span
            >{{ $t('consoleComponents.modelSelect.create') }}
          </div>
        </div>
      </div>
      <div
        class="model-content"
        v-if="activeTab === 'CUSTOM'"
      >
        <div
          class="content-wrapper"
          v-if="currentCustomModels.length"
        >
          <div class="model-list-content">
            <div class="title-header-model">{{ $t('consoleComponents.modelSelect.model') }}</div>
            <div :class="['model-list', 'scroll-wrapper']">
              <div
                v-for="item in currentCustomModels"
                :key="item.inferenceId"
                :class="`model-item ${item.selected ? 'selected' : ''}`"
                @click="onSelectModel(item)"
              >
                <div
                  class="radio-button"
                  :class="{ checked: item.selected }"
                >
                  <div
                    class="check-mark"
                    v-if="item.selected"
                  ></div>
                </div>
                <div class="model-wrapper">
                  <div class="model-name">{{ item.inferenceName }}</div>
                  <div class="model-desc">
                    <CheckEllipsis
                      :content="item.inferenceDesc"
                      placement="top"
                      text-color="#7F7F9E"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div
          class="no-data"
          v-else
        >
          <img
            src="@/assets/img/evalNoData.png"
            width="140"
          />
          <div style="vertical-align: middle">
            {{ $t('consoleComponents.modelSelect.noCustomModel')
            }}<span
              class="click-item"
              @click="onClickModelCustom"
              >{{ $t('consoleComponents.modelSelect.modelAccessBracket') }}</span
            >{{ $t('consoleComponents.modelSelect.create') }}
          </div>
        </div>
      </div>
    </div>
    <div class="selected-name">
      <span v-if="selectedModel?.inferenceName">{{ $t('consoleComponents.modelSelect.selectedOne') }}</span>
      <span v-else>{{ $t('consoleComponents.modelSelect.selectedNone') }}</span>
      <div
        class="selected-tag"
        v-if="selectedModel?.inferenceName"
      >
        <span v-if="currentFamily">{{ currentFamily }}</span>
        <e-divider
          type="vertical"
          style="height: 16px; background: #5c6a87"
          v-if="currentFamily"
        />
        <span>{{ selectedModel?.modelName }}</span>
        <e-icon
          type="close"
          @click="handleCancelSelect"
        >
        </e-icon>
      </div>
    </div>
    <loading-circle :is-show-loading="modalLoading" />
    <template #footer>
      <e-button @click="onCancelModal">{{ $t('common.cancel') }}</e-button>
      <e-button
        type="primary"
        @click="onModalOk"
      >
        {{ $t('common.confirm') }}
      </e-button>
    </template>
  </e-modal>
</template>

<script setup>
import { originUrl, pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import store from '@/store'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import { filterTypeModelbyFamilyPools } from '@/api/modelSquare'
import { queryInferencesUser } from '@/api/app'
import { queryAllModelService } from '@/api/modelService'
import { queryTokenRemain, queryExperienceStatus } from '@/api/experience'
import PoolPop from '@/views/console/explore/newExperienceCenter/components/poolPop.vue'

const config = useAppConfig()
const { userInfo } = store.userStore
const route = useRoute()

const props = defineProps({
  selectedInferenceId: String,
  nodeType: String,
  addedApiList: Array,
  addedMcpList: Array
})

const emit = defineEmits(['cancelModal', 'updateExpStatus', 'updateSelect', 'handleMaxTokens'])

const activeTab = ref('PLATFORM')
const queryModel = ref('')
const modelSelectModal = ref(false)
const selectedModel = ref({})
const currentPlatformModels = ref({})
const currentUserModels = ref([])
const currentCustomModels = ref([])
const currentFamily = ref('')
const modalLoading = ref(false)
const allPlatformModels = ref({})

const tokenNum = ref(0)
const hasInit = ref(false)
const isExpEnd = ref(false)

// 新增：保存原始全量
const rawUserModels = ref([])
const rawCustomModels = ref([])

const isInnerUser = computed(() => userInfo?.isInnerUser)

const getBtnText = (item) => {
  // 用computed包裹，item.items的变化
  return computed(() => {
    const items = item.items
    if (!items || items.length === 0) return ''

    // 查找当前选中的item（响应式追踪selected变化）
    const selectedItem = items.find((el) => el.selected === true)
    // 若有选中项则用其poolName，否则用第一个item的poolName

    return selectedItem ? selectedItem.poolName : items[0].poolName
  })
}

const onChangePool = (data) => {
  // 设置当前模型实例只有一个资源池为选中状态
  updateSelectedByInferenceId(allPlatformModels.value, data.inferenceId)
}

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
        if (modelGroup.selected) {
          selectedModel.value = modelGroup.items.find((item) => item.inferenceId === targetInferenceId)
        }
        // 标记已找到目标组，停止后续遍历
        targetGroupFound = true
      }
    })
  })
}

// 判断模型是否禁用
const getDisabled = (model) => {
  const isUnsub = model.subscribeRequired && !model.subscribed

  // 插件/MCP不兼容
  if (props.nodeType === 'agent' && (props.addedApiList.length || props.addedMcpList.length) && !model.mcpSupported) {
    return { isDisabled: true, reason: 6 }
  }

  if (props.nodeType === 'agent' && !model.agentSupported) {
    return { isDisabled: true, reason: 7 }
  }

  if (config.order?.subscribeRequiredPoolIds.includes(model.poolId)) {
    return { isDisabled: isUnsub, reason: 3 }
  }

  // 未初始化，4为免费模型内循环账号不让用，5为普通账号领取免费额度；3为普通账号领取额度或前往订购
  if (!hasInit.value) {
    return !model.subscribeRequired ? { isDisabled: true, reason: isInnerUser.value ? 4 : 5 } : { isDisabled: isUnsub, reason: 3 }
  }

  // 已签约，未订购，token用完，1为已到期，2为已用完
  if (isExpEnd.value || tokenNum.value === 0) {
    return { isDisabled: isUnsub, reason: isExpEnd.value ? 1 : 2 }
  }

  return { isDisabled: false, reason: 0 }
}

// 并发加载三类模型
const queryAllModels = async () => {
  modalLoading.value = true
  Promise.all([
    queryTokenRemain(),
    queryExperienceStatus(),
    filterTypeModelbyFamilyPools({
      domainType: 'TEXT',
      subType: 'TEXT',
      keyword: ''
    }),
    queryInferencesUser(),
    queryAllModelService()
  ])
    .then(([token, status, poolsPlatform, user, custom]) => {
      tokenNum.value = token.result
      hasInit.value = status?.result?.init
      isExpEnd.value = status?.result?.expEnd || false
      // 平台级模型新数据结构
      allPlatformModels.value = {}

      // 遍历模型系列（deepseek/通义千问）
      Object.entries(poolsPlatform).forEach(([familyKey, modelGroups]) => {
        allPlatformModels.value[familyKey] = {}
        let familyIcon
        // 遍历每个模型组（如DeepSeek-R1、Qwen1.5-14B-Chat）
        Object.entries(modelGroups).forEach(([modelName, modelItems]) => {
          // 1. 处理每个模型item，添加selected、disabled、disabledType
          const processedItems = modelItems.map((item) => {
            familyIcon = item.modelIcon
            const { isDisabled, reason } = getDisabled(item)
            return {
              ...item,
              value: item.inferenceId,
              name: item.inferenceName,
              selected: false, // 每个item默认未选中
              disabled: isDisabled, // item的禁用状态
              disabledType: reason // 禁用原因
            }
          })
          const poolList = [...new Set(processedItems.map((item) => item.poolId))]
          // 2. 处理模型组（modelName）的状态
          // 判断模型组是否全禁用：所有item都禁用则整个模型禁用
          const isGroupDisabled = processedItems.every((item) => item.disabled)
          // 3. 确定模型组的disabledType
          // 若组全禁用，取第一个item的disabledType；否则为0（或默认值）
          const groupDisabledType = isGroupDisabled
            ? processedItems[0]?.disabledType || 0 // 取第一个item的禁用类型
            : 0

          // 4. 若所有item都未禁用，设置默认选中项, 只在没有任何默认选中时才设置第一个可用资源池
          const hasAnySelected = processedItems.some((i) => i.inferenceId === props.selectedInferenceId && !i.disabled)

          if (!isGroupDisabled && !hasAnySelected) {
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
          allPlatformModels.value[familyKey][modelName] = {
            modelName,
            familyKey: familyKey,
            items: processedItems, // 存储处理后的item列表
            selected: false, // 模型组默认未选中
            disabled: isGroupDisabled, // 模型组的禁用状态
            disabledType: groupDisabledType,
            poolList, //前模型组包含的所有资源池ID
            familyIcon
          }
        })
      })

      // 保存全量
      rawUserModels.value = user.map((m) => ({ ...m, selected: false, disabled: m.inferenceStatus !== 'RUNNING' }))
      rawCustomModels.value = custom.map((m) => ({ ...m, selected: false }))

      // 初始化显示
      currentUserModels.value = [...rawUserModels.value]
      currentCustomModels.value = [...rawCustomModels.value]

      // 设置默认选中
      setDefaultSelection()
    })
    .finally(() => (modalLoading.value = false))
}

// 默认选中
const setDefaultSelection = () => {
  const id = props.selectedInferenceId
  if (!id) return setFirstPlatformModel()

  // 平台
  for (const [family, modelGroups] of Object.entries(allPlatformModels.value)) {
    for (const [modelName, group] of Object.entries(modelGroups)) {
      const item = group.items.find((i) => i.inferenceId === id)
      if (item && !item.disabled) {
        item.selected = true
        group.selected = true
        selectedModel.value = item
        currentFamily.value = family
        currentPlatformModels.value = modelGroups
        emit('handleMaxTokens', group.items)
        activeTab.value = 'PLATFORM'
        return
      }
    }
  }
  // 用户
  const userMatched = currentUserModels.value.find((i) => i.inferenceId === id)
  if (userMatched) {
    userMatched.selected = true
    selectedModel.value = userMatched
    activeTab.value = 'USER'
    currentFamily.value = userMatched.inferenceName
    emit('handleMaxTokens', currentUserModels.value)
    return
  }
  // 自定义
  const customMatched = currentCustomModels.value.find((i) => i.inferenceId === id)
  if (customMatched) {
    customMatched.selected = true
    selectedModel.value = customMatched
    activeTab.value = 'CUSTOM'
    currentFamily.value = customMatched.inferenceName
    emit('handleMaxTokens', currentCustomModels.value)
    return
  }
  setFirstPlatformModel()
}

// 选中平台第一个系列第一个模型
const setFirstPlatformModel = () => {
  // 1. 清空所有旧选中
  Object.values(allPlatformModels.value).forEach((fam) =>
    Object.values(fam).forEach((g) => {
      g.selected = false
    })
  )
  rawUserModels.value.forEach((m) => (m.selected = false))
  rawCustomModels.value.forEach((m) => (m.selected = false))

  // 2. 遍历系列 → 组 → 实例，直到找到第一个可用
  for (const [familyKey, groups] of Object.entries(allPlatformModels.value)) {
    for (const [modelKey, group] of Object.entries(groups)) {
      if (group.disabled) continue // 组整体被禁用，跳过

      const firstItem = group.items.find((i) => !i.disabled)
      if (!firstItem) continue // 组里没有可用实例，跳过

      // 3. 命中：设置高亮并立即结束
      group.selected = true
      firstItem.selected = true
      currentFamily.value = familyKey
      currentPlatformModels.value = groups
      selectedModel.value = firstItem
      return // 找到即退出
    }
  }
}
// 搜索处理
const handleSubmit = () => {
  const kw = queryModel.value.trim().toLowerCase()
  if (activeTab.value === 'PLATFORM') {
    modalLoading.value = true
    Object.values(allPlatformModels.value).forEach((groups) => {
      Object.values(groups).forEach((g) => (g.selected = false))
    })
    filterTypeModelbyFamilyPools({
      domainType: 'TEXT',
      subType: 'TEXT',
      keyword: kw
    })
      .then((res) => {
        allPlatformModels.value = {}
        let hit = false

        Object.entries(res).forEach(([familyKey, modelGroups]) => {
          allPlatformModels.value[familyKey] = {}
          let familyIcon
          Object.entries(modelGroups).forEach(([modelName, items]) => {
            const processed = items.map((i) => {
              familyIcon = i.modelIcon
              const { isDisabled, reason } = getDisabled(i)
              return { ...i, disabled: isDisabled, disabledType: reason, selected: false }
            })
            const match = processed.find((i) => i.inferenceId === selectedModel.value?.inferenceId)
            if (match) {
              match.selected = true
              hit = true
            }
            allPlatformModels.value[familyKey][modelName] = {
              modelName,
              familyKey,
              items: processed,
              selected: !!match,
              disabled: processed.every((i) => i.disabled),
              disabledType: processed.every((i) => i.disabled) ? processed[0]?.disabledType || 0 : 0,
              poolList: [...new Set(processed.map((i) => i.poolId))],
              familyIcon
            }
          })
        })

        if (hit) {
          const [family] = Object.entries(allPlatformModels.value).find(([, groups]) =>
            Object.values(groups).some((group) => group.items.some((i) => i.inferenceId === selectedModel.value?.inferenceId))
          )
          currentFamily.value = family
          currentPlatformModels.value = allPlatformModels.value[family]
        } else {
          setFirstPlatformModel()
        }
      })
      .finally(() => (modalLoading.value = false))
  }
  const source = activeTab.value === 'USER' ? rawUserModels : rawCustomModels
  const list = kw ? source.value.filter((m) => m.inferenceName.toLowerCase().includes(kw)) : source.value // kw 为空时返回全量

  if (activeTab.value === 'USER') {
    currentUserModels.value = list
  } else {
    currentCustomModels.value = list
  }
}

const onClickTab = (tab) => {
  if (tab === 'PLATFORM') {
    // 判断当前选中的 model 是否在当前平台模型里
    const isPlatform =
      selectedModel.value &&
      Object.values(currentPlatformModels.value).some((group) => group.items.some((i) => i.inferenceId === selectedModel.value.inferenceId))

    if (!isPlatform) {
      setFirstPlatformModel()
    }
  }
}

// 选择模型系列
const onSelectFamily = (family) => {
  Object.values(allPlatformModels.value).forEach((fam) =>
    Object.values(fam).forEach((g) => {
      g.selected = false
    })
  )
  currentFamily.value = family
  currentPlatformModels.value = allPlatformModels.value[family]
  // 默认选中第一个可用模型
  const firstGroup = Object.values(currentPlatformModels.value).find((g) => !g.disabled)
  if (firstGroup) {
    const firstItem = firstGroup.items.find((i) => !i.disabled)
    if (firstItem) {
      firstItem.selected = true
      selectedModel.value = firstItem
    }
    firstGroup.selected = true
  }
}

const onSelectModel = (item) => {
  if (item.disabled) return
  const lists = [rawUserModels.value, rawCustomModels.value]
  lists.forEach((l) => l.forEach((m) => (m.selected = m.inferenceId === item.inferenceId)))
  if (activeTab.value === 'PLATFORM') {
    Object.values(currentPlatformModels.value).forEach((group) => (group.selected = false))
    item.selected = true
    currentFamily.value = item.familyKey
    selectedModel.value = item.items.find((el) => el.selected)
  }
  if (activeTab.value === 'CUSTOM') {
    currentFamily.value = item.inferenceName
    selectedModel.value = item
  }
  if (activeTab.value === 'USER') {
    currentFamily.value = item.inferenceName
    selectedModel.value = item
  }
}

const handleCancelSelect = () => {
  selectedModel.value = {}
  Object.values(allPlatformModels.value).forEach((familyGroups) => {
    Object.values(familyGroups).forEach((group) => {
      group.selected = false
    })
  })

  rawUserModels.value.forEach((m) => (m.selected = false))
  rawCustomModels.value.forEach((m) => (m.selected = false))
}

const onCancelModal = () => {
  window.parent.postMessage({ isShowMask: false })
  emit('cancelModal')
  modelSelectModal.value = false
  queryModel.value = ''
}

const onExperience = () => emit('updateExpStatus')
const goSubscribeLink = () => window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService`, '_blank')

const onModalOk = () => {
  emit('updateSelect', selectedModel.value, activeTab.value)
  modelSelectModal.value = false
  window.parent.postMessage({ isShowMask: false })
}

const onClickModelDeploy = () => {
  window.open(
    `${originUrl('/estack/web/icp/console/modelDeploy/modelInference/modelInfList')}?poolId=${route.query.poolId}&projectId=${route.query.projectId}&from=maas`,
    '_blank'
  )
}

const onClickModelCustom = () => {
  window.open(
    `${originUrl('/estack/web/icp/console/agentCenter/modelAccess')}?poolId=${route.query.poolId}&projectId=${route.query.projectId}&from=maas`,
    '_blank'
  )
}

defineExpose({ modelSelectModal, queryAllModels })
</script>
<style lang="scss">
.agent-model-select-modal {
  .haloe-modal-header {
    padding-left: 20px;
    border: none;
    background: none;
  }
  .haloe-modal-footer {
    border: none;
  }
  .haloe-modal-body {
    padding: 60px 16px 0 16px;
  }
}
</style>
<style scoped lang="scss">
.header-bg {
  z-index: 0;
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100px;
  padding: 15px 25px;
  background-image: url('@/assets/img/experience/select-model-header.svg');
  background-repeat: no-repeat;
  background-size: cover;
  display: flex;
  .header-left {
    display: flex;
    align-items: center;
    gap: 15px;
    margin-top: -40px;
  }
  .title {
    margin-right: 20px;
    font-size: 16px;
    font-weight: 500;
    color: #1f1f21;
  }
  .title-resource {
    margin-top: 5px;
    font-size: 12px;
    font-weight: 400;
    color: #1f1f21;
  }
}
.title-resource {
  position: relative;
  align-items: center;
  width: 100%;
  border-radius: 8px;
  background-color: rgba(232, 240, 255, 0.59);
  font-size: 12px;
  color: rgb(97, 111, 140);
  padding: 8px 15px;
  margin-bottom: 10px;
}
.model-tab {
  position: relative;
}
.search-wrapper {
  position: absolute;
  right: 0;
  top: 0;
}
.model-content {
  .system-info {
    position: relative;
    display: flex;
    align-items: center;
    margin: 0 auto;
    gap: 10px;
    border-radius: 8px;
    background-color: rgb(231, 239, 255);
    border: 1px solid rgb(255, 255, 255);
    font-size: 14px;
    color: rgb(31, 31, 33);
    padding: 5px 15px;
    margin-bottom: 15px;
  }
  .content-wrapper {
    display: flex;
    height: 360px;
    border-radius: 8px;
    border: 1px solid rgb(233, 235, 239);
    .model-families {
      width: 27%;
      border-right: 1px solid rgb(233, 235, 239);
      height: 100%;
    }
    .model-filter {
      width: 73%;
      height: 100%;
    }
    .model-list-content {
      width: 100%;
    }
  }
}
.title-header-model {
  font-weight: 500;
  color: #1f1f21;
  padding: 20px 20px 12px 20px;
}
.model-list {
  height: calc(100% - 50px);
  overflow-y: auto;
  padding: 0px 20px 6px 20px;
  width: 100%;
}
.model-item {
  position: relative;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 10px;
  border: 1px solid rgb(205, 211, 227);
  border-radius: 8px;
  background-color: #fff;
  height: 54px;
  width: 100%;
  margin-bottom: 14px;
  &:hover {
    background:
      linear-gradient(rgba(220, 232, 255), rgba(220, 232, 255)) padding-box,
      linear-gradient(to right, rgb(26, 106, 255), rgb(136, 25, 255)) border-box;
    border: 1px solid transparent;
  }
  .model-wrapper {
    width: calc(100% - 165px);
  }
  .model-name {
    font-weight: 500;
    font-size: 14px;
    display: flex;
    align-items: center;
    .model-icon {
      margin-right: 16px;
      display: flex;
      align-items: center;
      img {
        object-fit: contain;
      }
    }
  }
  .model-desc {
    width: 100%;
    &.ellipsis {
      text-overflow: ellipsis;
      white-space: nowrap;
      overflow: hidden;
    }
  }
  .free-model {
    position: absolute;
    width: 40px;
    top: 5px;
    right: -8px;
    z-index: 10;
  }
  &.selected:not(.disabled) {
    .model-name {
      color: #1a6aff;
    }
    background:
      linear-gradient(rgba(220, 232, 255), rgba(220, 232, 255)) padding-box,
      linear-gradient(to right, rgb(26, 106, 255), rgb(136, 25, 255)) border-box;
    border: 1px solid transparent;
  }
  &.disabled {
    cursor: not-allowed;
    background-color: rgb(245, 245, 246);
    color: rgb(157, 158, 169);
    &:hover {
      background: none;
      background-color: rgb(245, 245, 246);
      color: rgb(157, 158, 169);
      border: 1px solid rgb(205, 211, 227);
    }
    .radio-button.checked {
      border-color: #ccc;
      background-color: #ccc;
    }
  }
  .radio-button {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 1px solid #ccc;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 14px;
  }

  .radio-button.checked {
    border-color: #1a6aff;
    background-color: #1a6aff;
  }

  .check-mark {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: white;
  }
}
.selected-name {
  margin-top: 24px;
  display: flex;
  align-items: center;
  font-size: 14px;
  color: #1f1f21;
  .selected-tag {
    font-size: 12px;
    color: #5c6a87;
    border-radius: 4px;
    background: #eff1f7;
    margin-left: 20px;
    padding: 3px 8px;
    i {
      font-size: 14px;
      vertical-align: baseline;
      margin-left: 10px;
      &:hover {
        cursor: pointer;
        color: #1a6aff;
      }
    }
  }
}
.different-disabled {
  display: flex;
  align-items: center;
  color: #1f1f21;
}
.no-data {
  height: 360px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  border: 1px solid rgb(233, 235, 239);
}
:deep(.haloe-tabs-bar) {
  border-bottom: none;
}
</style>

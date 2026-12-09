<template>
  <div
    class="model-card xa-surface"
    @click="onClickGoDetail(modelItem)"
  >
    <div
      class="top-right-img"
      v-if="modelItem.hot"
    >
      <img
        :src="hotIconSrc"
        alt="hot"
      />
    </div>
    <div
      class="top-right-img"
      v-else-if="isUnavailableModel"
    >
      <img
        :src="comingIconSrc"
        :alt="$t('explore.modelSquare.modelNotAvailableTips')"
      />
    </div>
    <div
      class="top-right-hot"
      v-else
    >
      <img
        src="@/assets/img/hotIcon.svg"
        height="14"
        width="14"
        alt="tuneDeploy"
        style="margin-right: 3px"
      />
      {{ modelItem.hotNum }}
    </div>
    <div class="card-title xa-card-title">
      <!-- icon 返回前渲染灰色占位块（替代原先 visibility:hidden 的留白），接口返回后响应式切换为真实图标 -->
      <div
        v-if="!iconUrl"
        class="model-icon-placeholder"
      ></div>
      <img
        v-else
        class="model-icon"
        :src="iconUrl"
        loading="lazy"
        @error="onIconError"
      />
      <div class="model-name">
        <CheckEllipsis
          :content="modelItem.name"
          text-color="#1f1f21"
        />
        <!-- <div class="model-id">
          <CheckEllipsis
            :content="'ID' + '：' + (modelItem?.modelIds[0] || '')"
            text-color="rgba(125, 126, 135, 1)"
          />
        </div> -->
      </div>
    </div>
    <!-- <div
      class="card-warning"
      v-if="notSupportText"
    >
      <e-icon
        type="warning-filled"
        color="#F5750C"
        size="14"
      >
      </e-icon>
      <div class="warning-text">
        <CheckEllipsisF
          :content="notSupportText"
          text-color="#3e3f43"
        />
      </div>
    </div> -->
    <div class="card-desc">
      <CheckEllipsis
        :content="modelItem.desc"
        text-color="rgba(62, 63, 67, 1)"
        multi-line="two"
      />
    </div>
    <div class="card-providers">
      <CheckEllipsis
        :content="$t('explore.modelSquare.providerLabel') + '：' + providerDisplayNames.join('、')"
        text-color="rgba(125, 126, 135, 1)"
      />
    </div>
    <div
      class="card-vendor"
      v-if="vendorTags.length"
    >
      <span class="vendor-label">{{ $t('explore.modelSquare.vendorType') }}：</span>
      <span class="vendor-value">{{ vendorTags.map((t) => t.text).join('、') }}</span>
    </div>
    <div class="model-context-wrap">
      <div class="model-context">
        <img
          v-for="item in modelItem.inputFormats"
          :key="`in-${item}`"
          :src="modelInputOutputMap[item]"
          alt=""
        />
        <img
          :src="modelArrowIcon"
          alt=""
        />
        <img
          v-for="item in modelItem.outputFormats"
          :key="`out-${item}`"
          :src="modelInputOutputMap[item]"
          alt=""
        />
      </div>
      <div v-if="modelItem.contextWindow">{{ $t('explore.modelSquare.contextWindow') }}：{{ modelItem.contextWindow }}K</div>
    </div>
    <!-- <div class="card-updateTime">
      <div v-if="modelItem.updatedTime">{{ $t('explore.modelSquare.updatedAt') }} {{ modelItem.updatedTime }}</div>
      <e-divider
        type="vertical"
        v-if="modelItem.operate"
      />
      <div>{{ modelItem.operate }}</div>
    </div> -->
    <div
      class="card-btns"
      @click.stop
    >
      <e-button
        v-if="isProjectAdminPreview"
        no-border
        :loading="projectSaving"
        @click="onToggleProjectModel($event)"
        >{{ previewEnabled ? previewText('close') : previewText('open') }}</e-button
      >
      <e-button
        v-if="showOrderButton"
        no-border
        @click="onClickOrder($event)"
        >{{ hasPreviewState ? previewText('order') : $t('explore.modelSquare.subscribeNow') }}</e-button
      >
      <e-button
        v-if="showExperienceButton"
        class="exp-btn"
        type="primary"
        @click="onGoExp($event, modelItem)"
        >{{ $t('workspace.agentApp.card.experienceNow') }}</e-button
      >
      <e-button
        v-if="showApiButton"
        no-border
        @click="onApiCall($event)"
        >{{ $t('explore.modelSquare.apiCall') }}</e-button
      >
      <e-button
        v-if="showMemberLockedButton"
        no-border
        @click="onMemberLocked($event)"
        >{{ previewText('notOpenedShort') }}</e-button
      >
      <e-button
        no-border
        @click="onGoDeploy($event, modelItem)"
        v-if="isLiteEnv && !modelItem.deployReady && modelItem.deploySupported"
        >{{ $t('explore.modelSquare.deploy') }}</e-button
      >
      <PoolPop
        no-border
        :btn-text="$t('explore.modelSquare.deploy')"
        :support-pool="modelItem.deployPoolIds"
        @onChangePool="(poolObj) => onChangePool(poolObj, 'deploy', modelItem)"
        v-if="!isLiteEnv && modelItem.deploySupported"
      />
      <e-button
        no-border
        @click="onGoTrain($event, modelItem)"
        v-if="isLiteEnv && !modelItem.tuneReady && modelItem.tuneSupported"
        >{{ $t('explore.modelSquare.tuning') }}</e-button
      >
      <PoolPop
        no-border
        :btn-text="$t('explore.modelSquare.tuning')"
        :support-pool="modelItem.tunePoolIds"
        @onChangePool="(poolObj) => onChangePool(poolObj, 'tune', modelItem)"
        v-if="!isLiteEnv && modelItem.tuneSupported"
      />
    </div>
    <!-- 按需挂载：首次打开才实例化本卡弹窗，避免 24 张卡首屏批量挂载 24 个 modal 组件 -->
    <ProjectModal
      v-if="projectModalVisible"
      ref="projectModalRef"
      :type="currentType"
      :all-projects="allProjects"
      :model-id="currentModelId"
      :pool-id="currentPoolId"
    />
  </div>
</template>
<script>
// 模型 icon 模块级缓存：modelName → objectURL。<script setup> 体每个组件实例各执行一次，
// 缓存须放本块（模块作用域，整个页面共享）才能让翻页/筛选往返不重发 icon 请求；
// objectURL 由缓存持有整个会话期，不做按卡卸载 revoke（revoke 会让缓存中的 URL 失效）
const modelIconCache = new Map()
</script>

<script setup>
import { modelExperienceHref } from '@preview/market.js'
import { computed, ref, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { EMessage } from '@cmss-bfs/haloe'
import useConfigStore from '@/store/modules/config'
import { useRoute, useRouter } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
import { getCurrentLocale } from '@/i18n'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import ProjectModal from './projectModal.vue'
import PoolPop from './poolPop.vue'
import { modelTagColorMap } from '@/utils/common'
import { getIcpPlatformStatus, queryAllProject, queryModelIds, queryDefaultPool, queryIcon } from '@/api/modelSquare'
import { isMomaMode } from '@/utils/mode'
import useUserStore from '@/store/modules/user'
import hotIcon from '@/assets/img/experience/hot.svg'
import hotIconEn from '@/assets/img/modelSquare/hotEN.svg'
import comingIcon from '@/assets/img/modelSquare/comming-icon.svg'
import comingIconEn from '@/assets/img/modelSquare/comingEN.svg'
import modelArrowIcon from '@/assets/img/experience/modelArrow.svg'
import modelTextIcon from '@/assets/img/experience/modelText.svg'
import modelAudioIcon from '@/assets/img/experience/modelAudio.svg'
import modelVideoIcon from '@/assets/img/experience/modelVideo.svg'
import modelImageIcon from '@/assets/img/experience/modelImage.svg'
import { modelToOrder } from '@/views/console/explore/modelSquare/components/goToOrder.js'
import { toggleProjectModel } from './modelEnable.js'

const { t } = useI18n()
const emit = defineEmits(['openForbiddenModal', 'openMarketModal', 'apiCall', 'model-enabled'])
const { config } = useConfigStore()
const useUser = useUserStore()
const { userInfo } = useUser
const router = useRouter()
const route = useRoute()
const proxy = useProxy()
const props = defineProps({
  modelItem: Object,
  enableApiCall: Boolean,
  tokenNum: Number,
  hasInit: Boolean,
  isExpEnd: Boolean,
  hasVoiceInit: Boolean,
  remainVoiceChart: Number,
  remainVoiceDuration: Number,
  hasVoiceEnd: Boolean,
  providerDisplayNameMap: { type: Object, default: () => ({}) }
})
const currentType = ref('')
const isUnavailableModel = computed(() => {
  const { hot, deploySupported, tuneSupported, expSupported, apiSupported } = props.modelItem || {}
  return !deploySupported && !tuneSupported && !expSupported && !apiSupported
})
const enableModelExperience = computed(() => {
  const val = config?.openModelExperience
  return val === undefined || val === null ? true : [true, 1, '1', 'true'].includes(val)
})

// 预览环境随列表行下发的项目/身份态；正式后端不返回 previewRole 时完全沿用原有订购与体验逻辑。
const previewCopy = {
  'zh-CN': {
    open: '开启',
    close: '关闭',
    notOpened: '该模型暂未开通，请联系项目管理员',
    notOpenedShort: '未开通',
    order: '前往订购',
    openSuccess: '已开通 {name}',
    closeSuccess: '已关闭 {name}',
    toggleFailed: '操作失败，请稍后重试'
  },
  'zh-HK': {
    open: '開啟',
    close: '關閉',
    notOpened: '該模型暫未開通，請聯繫項目管理員',
    notOpenedShort: '未開通',
    order: '前往訂購',
    openSuccess: '已開通 {name}',
    closeSuccess: '已關閉 {name}',
    toggleFailed: '操作失敗，請稍後重試'
  },
  'en-US': {
    open: 'Enable',
    close: 'Disable',
    notOpened: 'This model is not enabled. Please contact the project administrator.',
    notOpenedShort: 'Not enabled',
    order: 'Subscribe',
    openSuccess: '{name} enabled',
    closeSuccess: '{name} disabled',
    toggleFailed: 'Operation failed. Please try again later.'
  }
}
const previewText = (key) => (previewCopy[getCurrentLocale()] || previewCopy['zh-CN'])[key]
const previewRole = computed(() => props.modelItem?.previewRole || '')
const hasPreviewState = computed(() => !!previewRole.value)
const previewEnabled = computed(() => props.modelItem?.previewEnabled === true)
const isProjectAdminPreview = computed(() => previewRole.value === 'project-admin')
const isMemberPreview = computed(() => previewRole.value === 'member')
const isProjectScopedPreview = computed(() => isProjectAdminPreview.value || isMemberPreview.value)
const isPlatformViewerPreview = computed(() => ['tenant-admin', 'personal'].includes(previewRole.value))
const projectSaving = ref(false)

const showOrderButton = computed(() => {
  if (isUnavailableModel.value) return false
  if (!props.modelItem.subscribeRequired || props.modelItem.subscribed) return false
  return !hasPreviewState.value || isPlatformViewerPreview.value
})
const showExperienceButton = computed(() => {
  if (!enableModelExperience.value) return false
  if (isProjectScopedPreview.value) return previewEnabled.value
  return props.modelItem.expSupported && (!props.modelItem.subscribeRequired || props.modelItem.subscribed)
})
const showApiButton = computed(() => {
  if (!props.modelItem.apiSupported || !props.enableApiCall) return false
  if (isProjectScopedPreview.value) return previewEnabled.value
  return !props.modelItem.subscribeRequired || props.modelItem.subscribed
})
const showMemberLockedButton = computed(() => isMemberPreview.value && !previewEnabled.value)

const onMemberLocked = (event) => {
  event?.stopPropagation?.()
  EMessage.warning({ content: previewText('notOpened'), duration: 3 })
}

const onToggleProjectModel = async (event) => {
  event?.stopPropagation?.()
  if (!isProjectAdminPreview.value || projectSaving.value) return
  const name = props.modelItem.modelName || props.modelItem.name
  const next = !previewEnabled.value
  projectSaving.value = true
  try {
    const res = await toggleProjectModel({ modelName: name, enabled: next })
    if (!res?.result) throw new Error(res?.errorMessage || 'toggle failed')
    emit('model-enabled', { name, enabled: next })
    EMessage.success({
      content: previewText(next ? 'openSuccess' : 'closeSuccess').replace('{name}', name),
      duration: 3
    })
  } catch {
    EMessage.error({ content: previewText('toggleFailed'), duration: 3 })
  } finally {
    projectSaving.value = false
  }
}

// 厂商标签：从 modelItem.tags 中提取 vendor 类型
const vendorTags = computed(() => {
  return (props.modelItem?.tags || []).filter((s) => s.type === 'vendor' && s.text)
})
// 模型服务商列表：从 providers 数组提取并映射 displayName
const providerDisplayNames = computed(() => {
  const providers = props.modelItem?.providers || []
  const map = props.providerDisplayNameMap || {}
  return providers.map((p) => map[p.providerName] || p.providerName).filter(Boolean)
})
const currentModelId = ref('')
const currentPoolId = ref('')
const projectModalRef = ref(null)
const allProjects = ref([])
// ProjectModal 按需挂载开关：首次打开时才置 true（模板 v-if），挂载完成后再重置表单并打开
const projectModalVisible = ref(false)
const openProjectModal = () => {
  projectModalVisible.value = true
  nextTick(() => {
    if (!projectModalRef.value) return
    projectModalRef.value.projectFormRef?.resetFields()
    projectModalRef.value.projectModal = true
  })
}
const notSupportText = computed(() => {
  if (isLiteEnv.value) {
    return ''
  }
  const { deploySupported, tuneSupported, deployReady, tuneReady, expSupported, apiSupported } = props.modelItem
  if (isUnavailableModel.value) {
    return t('explore.modelSquare.modelNotAvailable')
  }
  if (deploySupported && !tuneSupported) {
    return t('explore.modelSquare.modelNotSupportTuning')
  }
  if (!deploySupported && tuneSupported) {
    return t('explore.modelSquare.modelNotSupportDeploy')
  }
  return ''
})

const modelInputOutputMap = {
  TEXT: modelTextIcon,
  AUDIO: modelAudioIcon,
  VIDEO: modelVideoIcon,
  IMAGE: modelImageIcon
}

const getDisabled = (model = props.modelItem) => {
  let disabled = false
  // 免费模型未签约，提示签约
  if (!model.subscribeRequired && !props.hasInit && !userInfo?.isInnerUser) {
    disabled = true
    emit('openMarketModal', false)
  } else if (!model.subscribeRequired && props.hasInit && !userInfo?.isInnerUser && !props.hasVoiceInit && model.domainType == 'SPEECH') {
    // 语音没有签约，在点击语音卡片时，进行签约。true表示弹窗isVoice
    disabled = true
    emit('openMarketModal', true)
  } else if (model.subscribeRequired && !model.subscribed) {
    // 付费模型未签约、未订购，提示签约
    if (!props.hasInit && !userInfo?.isInnerUser) {
      disabled = true
      emit('openMarketModal', false)
    } else if (props.hasInit && !props.hasVoiceInit && !userInfo?.isInnerUser && model.domainType == 'SPEECH') {
      // 语音没有签约，在点击语音卡片时，进行签约。true表示弹窗isVoice
      disabled = true
      emit('openMarketModal', true)
    }
    // 付费模型已签约、已过期、未订购，提示订购
    else if ((props.hasInit || userInfo?.isInnerUser) && model.domainType !== 'SPEECH' && (props.isExpEnd || props.tokenNum === 0)) {
      disabled = true
      emit('openForbiddenModal')
    }
    // 语音免费用量不足或者到期且未订购
    else if (
      props.hasVoiceInit &&
      model.domainType == 'SPEECH' &&
      (props.hasVoiceEnd || props.remainVoiceChart === 0 || props.remainVoiceDuration == 0)
    ) {
      disabled = true
    }
  }
  return disabled
}

const currentApiUrl = computed(() => {
  return props.modelItem.inferenceIds[0]?.apiUrl
})
const currentInferenceId = computed(() => {
  return props.modelItem.inferenceIds[0]?.inferenceId
})
const currentApiExp = computed(() => {
  return props.modelItem?.apiExample || ''
})
const domainType = computed(() => {
  return props.modelItem.domainType
})
const showWebSearch = computed(() => {
  return config.WEB_SEARCH && config.CAN_SEARCH.includes(props.modelItem?.name)
})

const isLiteEnv = computed(() => config.LITE_ENV)

// 如果是互联网用户跳转营销订购页默认跳呼池，政企跳普通订购，营销期间都跳营销
const onGoIcpOrder = (poolId) => {
  window.open(`${config.OP_URL}${config.ICP_ORDER_POOL}?poolId=${poolId}`, '_blank')
}

const onOpenModal = (poolId) => {
  window.parent.postMessage({ isShowMask: true })
  proxy.$Modal.confirm({
    width: 400,
    title: t('explore.modelSquare.notSubscribedIcpTitle'),
    content: t('explore.modelSquare.notSubscribedIcpContent'),
    okText: t('explore.modelSquare.subscribeNow'),
    cancelText: t('common.cancel'),
    onCancel: () => {
      window.parent.postMessage({ isShowMask: false })
    },
    onOk: () => {
      onGoIcpOrder(poolId)
      proxy.$Modal.remove()
      window.parent.postMessage({ isShowMask: false })
    }
  })
}

const toDeployPage = (poolId, modelIds) => {
  if (isLiteEnv.value) {
    queryAllProject(poolId).then((res) => {
      allProjects.value = [...res]
      let defaultProjectId
      // 如果当前的资源池和部署资源池一致，则projectid为url的projectid
      if (poolId == route.query.poolId) {
        defaultProjectId = currentProjectId.value
      } else {
        // 如果不一致，走默认的projectid
        defaultProjectId = res.find((item) => item.isDefault)?.projectId
      }
      if (defaultProjectId) {
        window.open(
          `${config.OP_URL}${config.ICP_NEWMODELINF}?poolId=${poolId}&projectId=${defaultProjectId}&modelId=${modelIds[0]}&from=maas`,
          '_blank'
        )
      } else {
        currentType.value = 'deploy'
        currentModelId.value = modelIds[0] || ''
        currentPoolId.value = poolId
        openProjectModal()
      }
    })
  } else {
    getIcpPlatformStatus(poolId).then((res) => {
      if (res.status === '2') {
        queryAllProject(poolId).then((res) => {
          allProjects.value = [...res]
          let defaultProjectId
          // 如果当前的资源池和部署资源池一致，则projectid为url的projectid
          if (poolId == route.query.poolId) {
            defaultProjectId = currentProjectId.value
          } else {
            // 如果不一致，走默认的projectid
            defaultProjectId = res.find((item) => item.isDefault)?.projectId
          }
          if (defaultProjectId) {
            window.open(
              `${config.OP_URL}${config.ICP_NEWMODELINF}?poolId=${poolId}&projectId=${defaultProjectId}&modelId=${modelIds[0]}&from=maas`,
              '_blank'
            )
          } else {
            currentType.value = 'deploy'
            currentModelId.value = modelIds[0] || ''
            currentPoolId.value = poolId
            projectModalRef.value.projectFormRef.resetFields()
            projectModalRef.value.projectModal = true
          }
        })
      } else {
        onOpenModal(poolId)
      }
    })
  }
}
const currentProjectId = computed(() => {
  return route.query.projectId
})

const onGoDeploy = (event, item) => {
  event.stopPropagation()
  toDeployPage(route.query.poolId || 'GLOBAL', item.modelIds)
}

const onGoExp = (event, item) => {
  event.stopPropagation()
  const href = modelExperienceHref(item)
  if (href) window.open(href, '_blank', 'noopener')
  else proxy.$Message.warning('当前项目没有可体验的模型服务')
}



const toTunePage = (poolId, modelIds) => {
  if (isLiteEnv.value) {
    queryAllProject(poolId).then((res) => {
      allProjects.value = [...res]
      let defaultProjectId
      // 如果当前的资源池和部署资源池一致，则projectid为url的projectid
      if (poolId == route.query.poolId) {
        defaultProjectId = currentProjectId.value
      } else {
        // 如果不一致，走默认的projectid
        defaultProjectId = res.find((item) => item.isDefault)?.projectId
      }
      if (defaultProjectId) {
        window.open(`${config.OP_URL}${config.ICP_NEWTRIM}?poolId=${poolId}&projectId=${defaultProjectId}&modelId=${modelIds[0]}&from=maas`, '_blank')
      } else {
        currentType.value = 'tune'
        currentModelId.value = modelIds[0] || ''
        currentPoolId.value = poolId
        openProjectModal()
      }
    })
  } else {
    getIcpPlatformStatus(poolId).then((res) => {
      if (res.status === '2') {
        queryAllProject(poolId).then((res) => {
          allProjects.value = [...res]
          let defaultProjectId
          // 如果当前的资源池和部署资源池一致，则projectid为url的projectid
          if (poolId == route.query.poolId) {
            defaultProjectId = currentProjectId.value
          } else {
            // 如果不一致，走默认的projectid
            defaultProjectId = res.find((item) => item.isDefault)?.projectId
          }
          if (defaultProjectId) {
            window.open(
              `${config.OP_URL}${config.ICP_NEWTRIM}?poolId=${poolId}&projectId=${defaultProjectId}&modelId=${modelIds[0]}&from=maas`,
              '_blank'
            )
          } else {
            currentType.value = 'tune'
            currentModelId.value = modelIds[0] || ''
            currentPoolId.value = poolId
            projectModalRef.value.projectFormRef.resetFields()
            projectModalRef.value.projectModal = true
          }
        })
      } else {
        onOpenModal(poolId)
      }
    })
  }
}

const onGoTrain = (event, item) => {
  event.stopPropagation()
  toTunePage(route.query.poolId || 'GLOBAL', item.modelIds)
}

const onChangePool = (poolObj, type, item) => {
  if (type === 'deploy') {
    queryModelIds(item.modelName, poolObj.poolId).then((res) => {
      toDeployPage(poolObj.poolId, res)
    })
  }
  if (type === 'tune') {
    queryModelIds(item.modelName, poolObj.poolId).then((res) => {
      toTunePage(poolObj.poolId, res)
    })
  }
}

const onClickGoDetail = (item) => {
  if (isMemberPreview.value && !previewEnabled.value) {
    EMessage.warning({ content: previewText('notOpened'), duration: 3 })
    return
  }
  if (!isUnavailableModel.value) {
    router.push({
      name: 'modelDetail',
      query: {
        modelName: item.name,
        modelId: item.modelIds[0] || '',
        poolId: route.query.poolId // ← 补上这个
      }
    })
  }
}

const iconUrl = ref(null)
const fetchIcon = (modelName) => {
  if (!modelName) return
  const cached = modelIconCache.get(modelName)
  if (cached) {
    iconUrl.value = cached
    return
  }
  queryIcon(modelName)
    .then((res) => {
      const url = URL.createObjectURL(res)
      modelIconCache.set(modelName, url)
      iconUrl.value = url
    })
    .catch(() => {})
}
fetchIcon(props.modelItem?.name)
const hotIconSrc = computed(() => {
  return getCurrentLocale() === 'en-US' ? hotIconEn : hotIcon
})
const comingIconSrc = computed(() => {
  return getCurrentLocale() === 'en-US' ? comingIconEn : comingIcon
})
const onIconError = () => {
  // 真实图标加载失败时回退占位块（缓存不清除，避免同一坏图标反复触发）
  iconUrl.value = null
}

const onApiCall = (event) => {
  event.stopPropagation()
  emit('apiCall', props.modelItem)
}

const onClickOrder = (event) => {
  event?.stopPropagation?.()
  modelToOrder({ ...props.modelItem, poolId: route.query.poolId })
}
</script>

<style scoped lang="scss">
.model-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  cursor: pointer;
  box-sizing: border-box;
  position: relative;
  transition: 0.25s;
  .top-right-img {
    position: absolute;
    top: 0;
    right: 0;
    width: auto;
    height: auto;
  }
  .top-right-hot {
    display: flex;
    align-items: center;
    position: absolute;
    top: 18px;
    right: 20px;
  }
  .card-title {
    height: 40px;
    min-height: 40px;
    color: #1f1f21;
    margin-bottom: 12px;
    display: flex;
    align-items: center;
    .model-icon {
      width: auto;
      height: 28px;
      object-fit: contain;
      margin-right: 10px;
      max-width: 100px;
      flex-shrink: 0;
    }
    // icon 加载中的灰色占位块（尺寸对齐 .model-icon 高度）
    .model-icon-placeholder {
      width: 28px;
      height: 28px;
      border-radius: 6px;
      margin-right: 10px;
      flex-shrink: 0;
      background: linear-gradient(90deg, #f0f1f5 25%, #e7e9f0 37%, #f0f1f5 63%);
      background-size: 400% 100%;
      animation: model-icon-skeleton 1.2s ease infinite;
    }
    .model-name {
      flex: 1;
      min-width: 0;
      max-width: calc(100% - 90px); // 预留右上角热推角标位置
      display: block;
      flex-direction: column;
      .model-id {
        color: rgba(125, 126, 135, 1);
        font-size: 12px;
        font-weight: 400;
        line-height: 20px;
        letter-spacing: 0px;
        text-align: left;
        margin-top: 2px;
      }
    }
  }
  .card-warning {
    display: flex;
    align-items: center;
    color: #3e3f43;
    margin-bottom: 10px;
    font-size: 12px;
    .warning-text {
      width: calc(100% - 20px);
    }
  }
  .card-vendor {
    margin-bottom: 12px;
    font-size: 13px;
    line-height: 20px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    .vendor-label,
    .vendor-value {
      color: #7d7e87;
    }
  }
  .card-tags {
    display: flex;
    align-items: center;
  }
  .card-desc {
    margin-bottom: 4px;
    line-height: 20px;
    min-height: 40px;
  }
  .card-providers {
    margin-bottom: 8px;
    color: rgba(125, 126, 135, 1);
    font-size: 12px;
    font-weight: 400;
  }
  .card-updateTime {
    margin-top: auto; // 推至卡片底部（对齐 ecloud）
    display: flex;
    align-items: center;
    color: #7d7e87;
    padding-top: 10px;
    border-top: 1px solid #ddd;
  }
  // hover 操作按钮：默认隐藏，hover 时浮于卡片底部（对齐 ecloud）
  .card-btns {
    display: none;
    position: absolute;
    left: 24px;
    right: 24px;
    bottom: 8px;
    z-index: 1;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
    // 每个按钮槽位（e-tooltip / PoolPop / e-button）等分占宽，内部按钮撑满
    > * {
      flex: 1 1 0;
      min-width: 63px;
      max-width: 100%;
      margin-left: 0 !important; // 覆盖模板里 e-button 的 margin-left:8px
    }
    .haloe-btn:nth-child(odd) {
      background-color: #1a6aff;
      color: #fff;
    }
    :deep(.haloe-tooltip-rel),
    :deep(.haloe-popconfirm-rel) {
      width: 100%;
      display: block;
      button {
        width: 100%;
      }
    }
    :deep(button),
    :deep(.haloe-btn) {
      width: 100%;
      margin-left: 0; // 清掉组件库按钮默认间距，左右对称交给 gap 控制
      margin-right: 0;
    }
    // 无边框按钮：灰底样式（对齐 ecloud）
    :deep(.haloe-btn-no-border) {
      color: #3e3f43;
      background-color: #eff1f7;
      border-color: #eff1f7;
      padding: 0;
      i {
        display: none;
      }
    }
  }
  &:hover {
    transform: translateY(-4px);
    box-shadow: 0px 0px 10px 1px rgba(0, 0, 0, 0.08);
    .card-updateTime {
      display: none;
    }
    .card-btns {
      display: flex;
      // .exp-btn {
      //   background: linear-gradient(-50.08deg, rgb(96, 102, 255), rgb(8, 48, 255), rgb(0, 60, 247));
      // }
    }
  }
}
.model-tooltip {
  display: block;
  height: 100%;
  :deep(.haloe-tooltip-rel) {
    display: block;
    height: 100%;
  }
}
.model-content {
  padding: 4px 16px;
  .modal-title {
    font-size: 14px;
    margin-bottom: 12px;
    color: #1f1f21;
  }
}
:deep(.haloe-divider-vertical) {
  height: 14px;
  top: 0;
  background: #ababab;
}
.tag-item {
  padding: 2px 8px;
  width: fit-content;
  border-radius: 4px;
  margin-right: 6px;
  margin-bottom: 12px;
  background: rgba(230, 231, 244, 0.7);
  color: rgba(76, 74, 157, 0.7);
  &.recommend {
    background: linear-gradient(131.02deg, rgb(216, 234, 255) 0.904%, rgb(255, 253, 234) 45.535%, rgb(253, 239, 255) 100%);
    font-weight: 700;
    :deep(.text-hidden-single-line) {
      background: linear-gradient(120.96deg, rgb(45, 38, 252), rgb(203, 140, 241));
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }
  }
  &.type {
    background: linear-gradient(130.36deg, rgba(0, 79, 255, 0.1) 0.834%, rgba(0, 255, 246, 0.1) 53.823%, rgba(0, 237, 255, 0.1) 100%);
    font-weight: 500;
    :deep(.text-hidden-single-line) {
      background: linear-gradient(111.49deg, rgb(0, 26, 255), rgb(39, 105, 253));
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }
  }
}
.model-context-wrap {
  display: flex;
  justify-content: space-between;
  padding-bottom: 10px;
}
.model-context {
  display: flex;
  align-items: center;
  column-gap: 10px;
}
@keyframes model-icon-skeleton {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: 0 0;
  }
}
</style>

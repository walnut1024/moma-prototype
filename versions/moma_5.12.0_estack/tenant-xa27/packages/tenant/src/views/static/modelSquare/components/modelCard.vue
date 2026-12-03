<template>
  <div
    class="model-card"
    @click="onClickGoDetail(modelItem)"
  >
    <div
      class="top-right-img"
      v-if="modelItem.hot"
    >
      <img
        src="@/assets/img/modelSquare/hot.svg"
        alt="hot"
      />
    </div>
    <div
      class="top-right-img"
      v-else-if="!modelItem.deploySupported && !modelItem.tuneSupported && !modelItem.expSupported && !modelItem.apiSupported"
    >
      <img
        src="@/assets/img/modelSquare/comming-icon.svg"
        alt="comming"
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
    <div class="card-title">
      <img
        class="model-icon"
        :src="modelItem.icon"
      />
      <div class="model-name">
        <CheckEllipsis
          :content="modelItem.name"
          text-color="#1f1f21"
        />
      </div>
    </div>
    <div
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
        <CheckEllipsis
          :content="notSupportText"
          text-color="#3e3f43"
        />
      </div>
    </div>
    <div class="card-desc">
      <CheckEllipsis
        :content="modelItem.desc"
        text-color="#7D7E87"
        multi-line="two"
      />
    </div>
    <div class="model-context-wrap">
      <div class="model-context">
        <template
          v-for="item in modelItem.inputFormats"
          :key="`in-${item}`"
        >
          <img
            :src="modelInputOutputMap[item]"
            alt=""
          />
        </template>
        <img
          :src="modelArrowIcon"
          alt=""
        />
        <template
          v-for="item in modelItem.outputFormats"
          :key="`out-${item}`"
        >
          <img
            :src="modelInputOutputMap[item]"
            alt=""
          />
        </template>
      </div>
      <div>上下文窗口：{{ modelItem.contextWindow }}K</div>
    </div>
    <div class="card-updateTime">
      <div v-if="modelItem.updatedTime">{{ $t('explore.modelSquare.updatedAt') }} {{ modelItem.updatedTime }}</div>
      <e-divider
        type="vertical"
        v-if="modelItem.operate"
      />
      <div>{{ modelItem.operate }}</div>
    </div>
    <div class="card-btns">
      <e-button
        class="detail-btn"
        type="primary"
        @click="jumpToPage($event, modelItem)"
        >{{ $t('explore.modelSquare.viewDetail') }}</e-button
      >
    </div>
  </div>
</template>

<script setup>
import { originUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import store from '@/store'
import { useRoute, useRouter } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import { getIcpPlatformStatus, queryAllProject, queryModelIds, queryDefaultPool, queryIcon } from '@/api/modelSquare'
import useUserStore from '@/store/modules/user'
import hotIcon from '@/assets/img/experience/hot.svg'
import modelArrowIcon from '@/assets/img/experience/modelArrow.svg'
import modelTextIcon from '@/assets/img/experience/modelText.svg'
import modelAudioIcon from '@/assets/img/experience/modelAudio.svg'
import modelVideoIcon from '@/assets/img/experience/modelVideo.svg'
import modelImageIcon from '@/assets/img/experience/modelImage.svg'

const { t } = useI18n()
const emit = defineEmits(['openForbiddenModal', 'openMarketModal', 'apiCall', 'jumpToPage'])
const config = useAppConfig()
const { userInfo } = store.userStore
const useUser = useUserStore()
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
  hasVoiceEnd: Boolean
})
const currentType = ref('')

const enableModelExperience = computed(() => {
  const val = config?.features?.openModelExperience
  return val === undefined || val === null ? true : [true, 1, '1', 'true'].includes(val)
})
const currentModelId = ref('')
const currentPoolId = ref('')
const projectModalRef = ref(null)
const apiCallModalRef = ref(null)
const allProjects = ref([])
const notSupportText = computed(() => {
  if (isLiteEnv.value) {
    return ''
  }
  const { deploySupported, tuneSupported, deployReady, tuneReady, expSupported, apiSupported } = props.modelItem
  if (!deploySupported && !tuneSupported && !expSupported && !apiSupported) {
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

const isLiteEnv = computed(() => config.platform?.liteEnv)

// 如果是互联网用户跳转营销订购页默认跳呼池，政企跳普通订购，营销期间都跳营销
// icpUrls.orderPool 配置已随 ICP 跨产品跳转收敛移除，未配置时不跳转
const onGoIcpOrder = (poolId) => {
  if (!config.order?.icpUrls?.orderPool) return
  window.open(`${originUrl(config.order?.icpUrls?.orderPool)}?poolId=${poolId}`, '_blank')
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
  if (!config.order?.icpUrls?.newModelInf) return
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
          `${originUrl(config.order?.icpUrls?.newModelInf)}?poolId=${poolId}&projectId=${defaultProjectId}&modelId=${modelIds[0]}&from=maas`,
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
              `${originUrl(config.order?.icpUrls?.newModelInf)}?poolId=${poolId}&projectId=${defaultProjectId}&modelId=${modelIds[0]}&from=maas`,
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

const toTunePage = (poolId, modelIds) => {
  if (!config.order?.icpUrls?.newTrim) return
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
          `${originUrl(config.order?.icpUrls?.newTrim)}?poolId=${poolId}&projectId=${defaultProjectId}&modelId=${modelIds[0]}&from=maas`,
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
              `${originUrl(config.order?.icpUrls?.newTrim)}?poolId=${poolId}&projectId=${defaultProjectId}&modelId=${modelIds[0]}&from=maas`,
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

const jumpToPage = () => {
  emit('jumpToPage')
}

const onClickGoDetail = () => {
  jumpToPage()
}

onUnmounted(() => {})
</script>

<style scoped lang="scss">
.model-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  cursor: pointer;
  padding: 24px;
  border-radius: 12px;
  border: 1px solid rgba(236, 235, 235, 1);
  box-sizing: border-box;
  background-color: #fff;
  box-shadow: 0px 0px 5px 2px rgb(236, 239, 247);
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
    font-size: 16px;
    font-weight: 700;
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
    // 名称在图标右侧，超出省略 + 悬浮提示（CheckEllipsis）
    .model-name {
      flex: 1;
      min-width: 0;
      max-width: calc(100% - 90px); // 预留右上角热推角标位置
      display: block;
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
  .card-tags {
    display: flex;
    align-items: center;
  }
  .card-desc {
    color: #3e3f43;
    margin-bottom: 4px;
    line-height: 20px;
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
    bottom: 24px;
    z-index: 2;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
    // 每个按钮槽位（e-tooltip / PoolPop / e-button）等分占宽，内部按钮撑满
    > * {
      flex: 1 1 0;
      margin-left: 0 !important; // 覆盖模板里 e-button 的 margin-left:8px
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
      .detail-btn {
        background: linear-gradient(-50.08deg, rgb(96, 102, 255), rgb(8, 48, 255), rgb(0, 60, 247));
      }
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
  padding: 20px 0;
}
.model-context {
  display: flex;
  align-items: center;
  column-gap: 10px;
}
</style>

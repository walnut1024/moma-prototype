<template>
  <div
    class="model-card xa-surface"
    :class="{ 'sample-card': modelItem.sample }"
    @click="router.push(detailLocation(modelItem))"
  >
    <slot name="summary" :icon="iconUrl" :detail="detailLocation(modelItem)" :access="access">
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
        alt=""
        loading="lazy"
        @error="onIconError"
      />
      <RouterLink class="model-name" :to="detailLocation(modelItem)" @click.stop>
        <CheckEllipsis
          :content="modelItem.name"
          text-color="#1f1f21"
        />
      </RouterLink>
      <MarketStatus :access="access" />
      <span v-if="modelItem.hotNum > 0 && !access.status" class="card-heat">
        <img src="@/assets/img/hotIcon.svg" height="14" width="14" alt="" />{{ modelItem.hotNum }}
      </span>
    </div>
    <div class="card-desc">
      <CheckEllipsis
        :content="modelItem.desc"
        text-color="rgba(62, 63, 67, 1)"
        multi-line="two"
      />
    </div>
    <div class="card-providers" v-if="providerSummary">
      <CheckEllipsis
        :content="providerSummary"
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
    </slot>
    <div class="card-btns" @click.stop>
      <span v-if="access.notice" class="access-notice">{{ t('explore.modelSquare.access.' + access.notice) }}</span>
      <e-button v-if="access.order" type="primary" @click="modelToOrder(access.order)">
        {{ t('explore.modelSquare.subscribeNow') }}
      </e-button>
      <e-button v-else-if="access.select" type="primary" @click="router.push(detailLocation(modelItem))">
        {{ t('explore.modelSquare.access.selectService') }}
      </e-button>
      <e-button v-else-if="access.projects?.length" type="primary" @click="experienceProjectPicker.configure(access.projects)">
        {{ t('explore.modelSquare.access.configure') }}
      </e-button>
      <OrganizationModelApproval v-else-if="access.request" :model="modelItem" />
      <e-button v-else-if="!access.api" no-border @click="router.push(detailLocation(modelItem))">
        {{ t('explore.modelSquare.access.details') }}
      </e-button>
      <e-button v-if="access.login && enableModelExperience" type="primary" @click="loginForModel">
        {{ t('explore.modelSquare.access.loginExperience') }}
      </e-button>
      <e-button v-if="access.experience && enableModelExperience" type="primary" @click="experienceProjectPicker.open(modelItem)">
        {{ t('workspace.agentApp.card.experienceNow') }}
      </e-button>
      <e-button v-if="access.api && enableApiCall" no-border @click="emit('apiCall', modelItem)">
        {{ t('explore.modelSquare.apiCall') }}
      </e-button>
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
    <ExperienceProjectPicker ref="experienceProjectPicker" />
  </div>
</template>
<script>
// 模型 icon 模块级缓存：modelName → objectURL。<script setup> 体每个组件实例各执行一次，
// 缓存须放本块（模块作用域，整个页面共享）才能让翻页/筛选往返不重发 icon 请求；
// objectURL 由缓存持有整个会话期，不做按卡卸载 revoke（revoke 会让缓存中的 URL 失效）
const modelIconCache = new Map()
</script>

<script setup>
import { computed, ref, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { workspaceState } from '@workspace/workspaceNavigation'
import { marketAccess } from '@preview/market-access.mjs'
import { tenantApprovals } from '@preview/approvals.js'
import { loginLocation, tenantBase } from '@preview/live.js'
import MarketStatus from './MarketStatus.vue'
import OrganizationModelApproval from '@workspace/OrganizationModelApproval.vue'
import { marketSampleLogos } from '@preview/market-sample-logos.js'
import useConfigStore from '@/store/modules/config'
import { useRoute, useRouter } from 'vue-router'
import { useProxy } from '@/utils/vueApis'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import ProjectModal from './projectModal.vue'
import ExperienceProjectPicker from './experienceProjectPicker.vue'
import PoolPop from './poolPop.vue'
import { getIcpPlatformStatus, queryAllProject, queryModelIds, queryDefaultPool, queryIcon } from '@/api/modelSquare'
import modelArrowIcon from '@/assets/img/experience/modelArrow.svg'
import modelTextIcon from '@/assets/img/experience/modelText.svg'
import modelAudioIcon from '@/assets/img/experience/modelAudio.svg'
import modelVideoIcon from '@/assets/img/experience/modelVideo.svg'
import modelImageIcon from '@/assets/img/experience/modelImage.svg'
import { modelToOrder } from '@/views/console/explore/modelSquare/components/goToOrder.js'

const { t } = useI18n()
const emit = defineEmits(['openForbiddenModal', 'openMarketModal', 'apiCall'])
const { config } = useConfigStore()
const router = useRouter()
const route = useRoute()
const proxy = useProxy()
const experienceProjectPicker = ref(null)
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
const access = computed(() => marketAccess(props.modelItem, workspaceState.value, tenantApprovals.value))
const enableModelExperience = computed(() => {
  const val = config?.openModelExperience
  return val === undefined || val === null ? true : [true, 1, '1', 'true'].includes(val)
})

const vendorTags = computed(() => {
  return (props.modelItem?.tags || []).filter((s) => s.type === 'vendor' && s.text)
})
const providerSummary = computed(() => {
  const model = props.modelItem
  if (model.sample) return `${t('explore.modelSquare.samplePublisher')}：${model.samplePublisher} · ${model.modelDate}`
  const map = props.providerDisplayNameMap || {}
  const names = (model.providers || []).map(p => map[p.providerName] || p.providerName).filter(Boolean)
  if (!names.length) return ''
  return `${t('explore.modelSquare.providerLabel')}：${[...new Set(names)].join('、')}`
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
const modelInputOutputMap = {
  TEXT: modelTextIcon,
  AUDIO: modelAudioIcon,
  VIDEO: modelVideoIcon,
  IMAGE: modelImageIcon
}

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

const detailLocation = item => ({
  name: 'modelDetail',
  query: {
    modelName: item.modelName || item.name,
    modelId: item.modelIds?.[0] || '',
    poolId: route.query.poolId
  }
})

const iconUrl = ref(marketSampleLogos[props.modelItem?.sampleLogo] || null)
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
if (!props.modelItem?.sample) fetchIcon(props.modelItem?.name)
const onIconError = () => {
  // 真实图标加载失败时回退占位块（缓存不清除，避免同一坏图标反复触发）
  iconUrl.value = null
}

function loginForModel() {
  const detail = router.resolve(detailLocation(props.modelItem))
  window.location.assign(loginLocation(tenantBase + '#' + detail.fullPath))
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
  .card-heat {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    color: #626d81;
  }
  .card-title {
    column-gap: 6px;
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
      overflow: hidden;
      display: block;
      text-decoration: none;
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
  .card-btns {
    position: absolute;
    align-items: center;
    gap: 8px;
    > * { flex: 1; min-width: 0; margin: 0; }
    .access-notice { flex: 2; font-size: 12px; line-height: 16px; color: #53647d; }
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

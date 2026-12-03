<template>
  <e-modal
    v-model="modelSelectModal"
    class-name="model-select-modal"
    width="860"
    @on-cancel="onCancelModal"
    :mask-closable="false"
    :closable="false"
  >
    <div class="header-bg">
      <div class="header-left">
        <img
          src="@/assets/img/experience/model-select.svg"
          width="45"
        />
        <div class="title">{{ $t('explore.newExperienceCenter.selectModelTitle') }}</div>
      </div>
      <div class="search-wrapper">
        <e-search
          v-model="query"
          :placeholder="$t('explore.newExperienceCenter.searchByName')"
          class="button-search-component"
          style="width: 200px"
          @on-change="handleSubmit"
        />
      </div>
    </div>
    <div class="content">
      <div :class="['model-familiy', 'scroll-wrapper']">
        <div class="title-header-family">{{ $t('explore.newExperienceCenter.modelFamily') }}</div>
        <div :class="['model-list']">
          <div
            class="model-item"
            v-for="(value, key) in modelList"
            :key="key"
            :class="{ 'selected-family': currentFamily === key }"
            @click="onSelectFamily(key)"
          >
            <div class="model-name">
              <div class="model-icon">
                <img
                  :src="Object.values(value)[0]?.familiyIcon"
                  width="28"
                />
              </div>
              <span>{{ key }}</span>
            </div>
          </div>
        </div>
      </div>
      <div :class="['model-filter', 'scroll-wrapper']">
        <div class="title-header-model">{{ $t('explore.newExperienceCenter.modelLabel') }}</div>
        <div :class="['model-list']">
          <div
            v-for="(resourceList, modelName) in currentModels"
            :key="modelName"
            :class="`model-item  ${resourceList.selected ? 'selected' : ''} ${resourceList.disabled ? 'disabled' : ''}`"
            @click="onSelectModel(modelName, resourceList)"
          >
            <img
              v-if="!resourceList.items[0].subscribeRequired"
              src="@/assets/img/experience/free-model.svg"
              class="free-model"
            />
            <div
              class="radio-button"
              :class="{ checked: resourceList.selected }"
            >
              <div
                class="check-mark"
                v-if="resourceList.selected"
              ></div>
            </div>
            <div
              :class="`model-wrapper`"
              v-if="resourceList.disabled"
            >
              <e-tooltip
                :disabled="!resourceList.disabled"
                transfer
                transfer-class-name="model-wrapper-tooltip"
                theme="light"
                placement="top"
                max-width="700"
              >
                <div class="model-name">{{ modelName }}</div>

                <div class="model-desc">
                  <span v-if="resourceList.disabled">{{ resourceList.items[0].inferenceDesc || '--' }}</span>
                </div>
                <template #content>
                  <div
                    class="different-diabled"
                    style="display: flex"
                    v-if="resourceList.disabled_type == 2"
                  >
                    <img
                      style="margin-right: 10px"
                      src="@/assets/img/experience/go-subscribe.svg"
                    />
                    <div>
                      <p style="margin-top: 10px">
                        {{ $t('explore.newExperienceCenter.youCanGoOrder') }}
                        <span
                          style="color: rgb(26, 106, 255); cursor: pointer"
                          @click="goSubscribeLink(resourceList.items[0]?.poolId, resourceList.items[0]?.plan)"
                          >{{ $t('explore.newExperienceCenter.goOrder')
                          }}<e-icon
                            type="skip"
                            size="14"
                            color="rgb(26, 106, 255)" /></span
                        >{{ $t('explore.newExperienceCenter.continueUseModel') }}
                      </p>
                    </div>
                  </div>
                  <div
                    class="different-diabled"
                    style="display: flex"
                    v-if="resourceList.disabled_type == 1"
                  >
                    <img
                      style="margin-right: 10px; display: inline"
                      src="@/assets/img/experience/go-subscribe.svg"
                    />
                    <div>
                      <p style="margin-top: 10px">
                        {{ $t('explore.newExperienceCenter.youCanGoOrder') }}
                        <span
                          style="color: rgb(26, 106, 255); cursor: pointer"
                          @click="goSubscribeLink(resourceList.items[0]?.poolId, resourceList.items[0]?.plan)"
                          >{{ $t('explore.newExperienceCenter.goOrder')
                          }}<e-icon
                            type="skip"
                            size="14"
                            color="rgb(26, 106, 255)" /></span
                        >{{ $t('explore.newExperienceCenter.continueUseModel') }}
                      </p>
                    </div>
                  </div>
                  <div
                    class="different-diabled"
                    style="display: flex"
                    v-if="resourceList.disabled_type == 3"
                  >
                    <img
                      style="display: flex; margin-right: 10px; margin-bottom: auto"
                      src="@/assets/img/experience/go-subscribe.svg"
                    />
                    <div v-if="resourceList.pool_list.some((item) => config.order?.subscribeRequiredPoolIds?.includes(item)) || isInnerUser">
                      <p style="margin-bottom: 10px; margin-top: 10px">
                        {{ $t('explore.newExperienceCenter.paidModelCanOrder') }}
                        <span
                          style="color: rgb(26, 106, 255); cursor: pointer"
                          @click="goSubscribeLink(resourceList.items[0]?.poolId, resourceList.items[0]?.plan)"
                          >{{ $t('explore.newExperienceCenter.goOrder')
                          }}<e-icon
                            type="skip"
                            size="14"
                            color="rgb(26, 106, 255)" /></span
                        >{{ $t('explore.newExperienceCenter.continueUseModel') }}
                      </p>
                    </div>
                    <div v-else>
                      <p>{{ $t('explore.newExperienceCenter.paidModelCanOrder') }}</p>
                      <p>{{ $t('explore.newExperienceCenter.paidUse') }}</p>
                      <p>
                        <span
                          style="color: rgb(26, 106, 255); cursor: pointer; margin-right: 20px"
                          @click="goSubscribeLink(resourceList.items[0]?.poolId, resourceList.items[0]?.plan)"
                          >{{ $t('explore.newExperienceCenter.goBuy') }}</span
                        >
                        <!-- <span
                          style="color: rgb(26, 106, 255); cursor: pointer"
                          @click="onExprience"
                          >{{ $t('explore.newExperienceCenter.startFreeExp') }}</span
                        > -->
                      </p>
                    </div>
                  </div>
                  <div
                    class="different-diabled"
                    style="display: flex"
                    v-if="resourceList.disabled_type == 4"
                  >
                    <img
                      style="margin-right: 10px"
                      src="@/assets/img/experience/go-subscribe.svg"
                    />
                    <div>
                      <p style="margin-top: 10px">{{ $t('explore.newExperienceCenter.innerAccountNoFree') }}</p>
                    </div>
                  </div>
                  <div
                    class="different-diabled"
                    style="display: flex"
                    v-if="resourceList.disabled_type == 5"
                  >
                    <img
                      style="display: flex; margin-right: 10px; margin-bottom: auto"
                      src="@/assets/img/experience/go-subscribe.svg"
                    />
                  </div>
                </template>
              </e-tooltip>
            </div>
            <div
              class="model-wrapper"
              v-else
            >
              <div class="model-wrapper">
                <div class="model-name">{{ modelName }}</div>
                <div class="model-desc">
                  <div>
                    <CheckEllipsis
                      :content="resourceList.items[0].inferenceDesc"
                      :max-width="310"
                      :is-light="true"
                      placement="right"
                      text-color="3e3f43"
                    />
                  </div>
                </div>
              </div>
            </div>
            <div>
              <PoolPop
                :btn-text="getBtnText(resourceList)"
                :disabled="resourceList.disabled"
                :model-list="resourceList.items"
                :support-pool="resourceList.pool_list"
                @onChangePool="(poolObj) => onChangePool(poolObj)"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="selected-name">
      <span v-if="isSelect">{{ $t('explore.newExperienceCenter.selectedModelCount') }}</span>
      <span v-else>{{ $t('explore.newExperienceCenter.unselectedModelCount') }}</span>
      <div
        class="selected-tag"
        v-if="isSelect"
      >
        <span>{{ selectedModelFamily }}</span>
        <span style="padding-left: 10px; border-left: 1px solid rgb(92, 106, 135)">{{ selectedModel }}</span>
        <e-icon
          type="close"
          @click="handleselect"
          color="rgb(151, 151, 151)"
        >
        </e-icon>
      </div>
    </div>
    <template #footer>
      <e-button @click="onCancelModal">{{ $t('explore.newExperienceCenter.cancel') }}</e-button>
      <e-button
        type="primary"
        @click="onModalOk"
      >
        {{ $t('explore.newExperienceCenter.confirm') }}
      </e-button>
    </template>
  </e-modal>
</template>

<script setup>
import { pageUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref, reactive, onMounted, watch, defineProps, defineEmits, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useProxy, useRouter, useRoute } from '@/utils/vueApis'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import PoolPop from './poolPop.vue'
import store from '@/store'
const config = useAppConfig()
const { userInfo } = store.userStore
const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const proxy = useProxy()
const modelSelectModal = ref(false)
const isInnerUser = computed(() => {
  return userInfo?.isInnerUser === true
})
const props = defineProps({
  modelList: Object,
  isInit: Boolean,
  isExpEnd: Boolean,
  tokenNum: Number,
  defaultPoolId: String
})
const query = ref('')
const disableType = ref(1)
const selectedModel = ref('')
const selectedModelFamily = ref('')
const emit = defineEmits(['cancelModal', 'selectModel', 'updatedSelect', 'updateFilter', 'updateExpstatus', 'changePool', 'updatedSelectModel'])
const isSelect = ref(false)
const currentModels = ref({})
const currentFamily = ref('')
const onSelectFamily = (item) => {
  currentFamily.value = item
  currentModels.value = props.modelList[currentFamily.value]
}

const getBtnText = (resourceList) => {
  // 用computed包裹，追踪resourceList.items的变化
  return computed(() => {
    const items = resourceList.items
    if (!items || items.length === 0) return ''

    // 查找当前选中的item（响应式追踪selected变化）
    const selectedItem = items.find((item) => item.selected === true)
    // 若有选中项则用其poolName，否则用第一个item的poolName

    return selectedItem ? selectedItem.poolName : items[0].poolName
  })
}
const getPool = computed(() => {
  const matchedPool = config.order?.poolList.find((item) => item.poolId === props.defaultPoolId)

  if (!matchedPool) {
    return null
  }

  return matchedPool.poolName
})
const handleselect = () => {
  isSelect.value = false
  emit('updatedSelectModel', '', '')
}
const onCancelModal = () => {
  window.parent.postMessage({ isShowMask: false })
  emit('cancelModal')
}
const onModalOk = () => {
  if (isSelect.value) {
    window.parent.postMessage({ isShowMask: false })
    emit('selectModel', selectedModel.value)
  } else {
    proxy.$Message.info(t('explore.newExperienceCenter.pleaseSelectModel'))
    return
  }
}
const onSelectModel = (modelName, items) => {
  // 模型组禁用不触发
  if (items.disabled) return
  emit('updatedSelectModel', modelName, items)
  isSelect.value = true
  selectedModel.value = modelName
  selectedModelFamily.value = items.familyKey
}
const handleSubmit = () => {
  emit('updateFilter', query.value, selectedModel.value)
}

const poolName = ref(t('explore.newExperienceCenter.defaultPoolName'))
const onClickParamsDropdown = (name) => {
  poolName.value = name
}
const goOrderManageLink = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.orderManage)}`, '_blank')
}

const goSubscribeLink = (poolId, chaGroupId) => {
  // 模型数据未带 poolId 时回退 sessionStorage 中保存的当前资源池
  const targetPoolId = poolId || sessionStorage.getItem('pool_id') || ''
  const poolIdQuery = targetPoolId ? `&poolId=${targetPoolId}` : ''
  const chaGroupIdQuery = chaGroupId ? `&chaGroupId=${chaGroupId}` : ''
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService${chaGroupIdQuery}${poolIdQuery}`, '_self')
}

const onChangePool = (poolObj) => {
  emit('changePool', poolObj)
}
const onExprience = () => {
  emit('updateExpstatus')
}
watch(
  selectedModel,
  (newModel) => {
    if (newModel) {
      isSelect.value = true
    } else isSelect.value = false
  },
  { immediate: true, deep: true }
)
// watch(currentFamily, (newVal, oldVal) => {
//   if (newVal !== oldVal) {
//     if (
//       Object.keys(props.modelList).length !== 0 &&
//       props.modelList[newVal] &&
//       Array.isArray(props.modelList[newVal]) &&
//       props.modelList[newVal][0]?.disabled
//     ) {
//       selectedModel.value = ''
//     }
//   }
// })
defineExpose({ modelSelectModal, currentFamily, currentModels, selectedModel, selectedModelFamily, isSelect })
</script>
<style lang="scss">
.model-select-modal {
  .haloe-modal-header {
    padding-left: 20px;
    border: none;
    background: none;
  }
  .haloe-modal-footer {
    border: none;
  }
  .haloe-modal-body {
    padding: 70px 16px 0 16px;
    padding-top: 70px;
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
  height: 200px;
  padding: 15px 25px;
  border-radius: 8px;
  background: url('@/assets/img/experience/select-model-header.svg');
  background-repeat: no-repeat;
  display: flex;
  align-items: center;
  justify-content: space-between;
  .header-left {
    display: flex;
    align-items: center;
    gap: 15px;
    margin-top: -130px;
  }
  .search-wrapper {
    margin-top: -130px;
  }
  .title {
    margin-right: 15px;
    font-size: 16px;
    font-weight: 500;
    color: rgb(15, 15, 16);
  }
}
.title-resource {
  position: relative;
  align-items: center;
  margin: 0 auto;
  width: 98%;
  border-radius: 8px;
  background-color: rgba(232, 240, 255, 0.59);
  font-size: 12px;
  color: rgb(97, 111, 140);
  padding: 8px 15px;
  margin-bottom: 10px;
}
.scroll-wrapper {
  &::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }

  /* 设置滚动条轨道的样式 */
  &::-webkit-scrollbar-track {
    background: #fff;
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
.system-info {
  position: relative;
  display: flex;
  align-items: center;
  margin: 0 auto;
  gap: 10px;
  width: 98%;
  border-radius: 8px;
  background-color: rgb(231, 239, 255);
  border: 1px solid rgb(255, 255, 255);
  font-size: 14px;
  color: rgb(31, 31, 33);
  padding: 5px 15px;
  margin-bottom: 10px;
}
.content {
  position: relative;
  display: flex;
  margin: 0 auto;
  width: 98%;
  max-height: 350px;
  border-radius: 8px;
  border: 1px solid rgb(233, 235, 239);
  .model-familiy {
    padding: 20px;
    flex: 1;
    min-width: 0;
    border-right: 1px solid rgb(233, 235, 239);
    margin-top: 12px;
    overflow: auto;
    .model-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
      margin-top: 12px;
      .model-item {
        cursor: pointer;
        display: flex;
        align-items: center;
        padding: 0 10px;
        border: 1px solid rgb(205, 211, 227);
        border-radius: 8px;
        background-color: #fff;
        height: 58px;
        &:hover {
          background:
            linear-gradient(rgba(220, 232, 255), rgba(220, 232, 255)) padding-box,
            linear-gradient(to right, rgb(26, 106, 255), rgb(136, 25, 255)) border-box;
          border: 1px solid transparent;
        }
        .model-name {
          display: flex;
          align-items: center;
          gap: 15px;
          font-weight: 500;
          font-size: 14px;
          .model-icon {
            display: flex;
            align-items: center;
          }
        }
        &.selected-family {
          .model-name {
            color: #1a6aff;
          }
          background:
            linear-gradient(rgba(220, 232, 255), rgba(220, 232, 255)) padding-box,
            linear-gradient(to right, rgb(26, 106, 255), rgb(136, 25, 255)) border-box;
          border: 1px solid transparent;
        }
      }
    }
  }
  .model-filter {
    padding: 20px;
    flex: 3.2;
    min-width: 0;
    overflow: auto;
    margin-top: 12px;
    .model-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
      margin-top: 12px;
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
        height: 58px;
        &:hover {
          background:
            linear-gradient(rgba(220, 232, 255), rgba(220, 232, 255)) padding-box,
            linear-gradient(to right, rgb(26, 106, 255), rgb(136, 25, 255)) border-box;
          border: 1px solid transparent;
        }
        .model-wrapper {
          position: relative;
          width: 100%;
          display: flex;
          flex-direction: column;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          .different-diabled {
            display: flex;
          }
          .model-name {
            gap: 15px;
            font-weight: 500;
            font-size: 14px;
          }
          .model-desc {
            font-weight: 400;
            font-size: 12px;
            width: 510px;
            color: rgb(127, 127, 158);
          }
          :deep(.haloe-tooltip-inner) {
            display: flex;
            border: none !important;
            box-shadow: none !important;
            justify-content: center;
            align-items: center;
            color: rgb(31, 31, 33);
            font-size: 14px;
            line-height: 24px;
            max-width: 856px;
            // // height: 60px;
            margin-left: 10px;
            background-color: none !important;
          }
          :deep(.haloe-tooltip-arrow) {
            left: 30px !important;
          }
        }
        .model-pool {
          display: flex;
          align-items: center;
          padding-left: 8px;
          min-width: 112px;
          height: 24px;
          background-color: rgb(246, 249, 255);
          border-radius: 16px;
          color: rgb(26, 106, 255);
          font-size: 12px;
          :deep(.haloe-dropdown-rel) {
            width: 95px;
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
        }
        .free-model {
          z-index: 3500;
          position: absolute;
          width: 40px;
          top: 5px;
          right: -8px;
        }
        &.selected {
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
        }
        .radio-button {
          min-width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 1px solid #ccc;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .radio-button.checked {
          border-color: #1a6aff;
          background-color: #1a6aff;
        }

        .check-mark {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background-color: white;
        }

        /* 选中状态样式 */
        .model-item.selected {
          background-color: #e6f7ff;
          border-color: #1a6aff;
        }
      }
    }
  }
  .title-header-family {
    position: absolute;
    display: flex;
    align-items: center;
    top: 0;
    left: 0;
    width: 200px;
    height: 40px;
    padding-top: 5px;
    padding-left: 10px;
    font-size: 14px;
    font-weight: 500;
    color: rgb(31, 31, 33);
    background-color: #fff;
    border-radius: 8px;
    z-index: 10;
  }
  .title-header-model {
    position: absolute;
    display: flex;
    align-items: center;
    top: 0px;
    left: 220px;
    width: 585px;
    height: 40px;
    padding-left: 10px;
    padding-top: 5px;
    background-color: #fff;
    font-size: 14px;
    font-weight: 500;
    color: rgb(31, 31, 33);
    border-radius: 8px;
    z-index: 3600;
  }
}
.selected-name {
  color: rgb(31, 31, 33);
  position: relative;
  display: flex;
  align-items: center;
  margin: 0 auto;
  gap: 10px;
  width: 96%;
  margin-top: 20px;
  font-size: 14px;
  font-weight: 500;
  .selected-tag {
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 5px 8px;
    border-radius: 4px;
    font-size: 12px;
    color: rgb(92, 106, 135);
    background-color: rgb(239, 241, 247);
  }
}
</style>

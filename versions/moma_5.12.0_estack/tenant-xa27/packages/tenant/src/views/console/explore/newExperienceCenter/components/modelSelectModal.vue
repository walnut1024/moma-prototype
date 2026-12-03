<template>
  <e-modal
    v-model="modelSelectModal"
    class-name="model-select-modal"
    width="982"
    @on-cancel="onCancelModal"
    :mask-closable="false"
    :closable="false"
  >
    <div class="header-bg">
      <div class="title">{{ $t('explore.newExperienceCenter.selectModelTitle') }}</div>
      <div class="title-resource">
        {{ $t('explore.newExperienceCenter.currentUsePool') }} <span style="font-weight: 700">{{ getPool || defaultPoolName }}</span>
        {{ $t('explore.newExperienceCenter.resourcePool') }}
        <span
          style="color: rgb(26, 106, 255); cursor: pointer"
          @click="goOrderManageLink"
          >{{ $t('explore.newExperienceCenter.orderModelManage')
          }}<e-icon
            type="skip"
            size="14"
          >
          </e-icon
        ></span>
        {{ $t('explore.newExperienceCenter.switchResourcePool') }}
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
                  :src="value[0]?.modelIcon"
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
            v-for="item in currentModels"
            :key="item.value"
            :class="`model-item  ${item.selected ? 'selected' : ''}  ${item.disabled ? 'disabled' : ''}`"
            @click="onSelectModel(item)"
          >
            <img
              v-if="!item.subscribeRequired"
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
              >
                <div class="model-name">{{ item.name }}</div>

                <div class="model-desc">
                  <span v-if="item.disabled">{{ item.modelDesc }}</span>
                </div>
                <template #content>
                  <div
                    class="different-diabled"
                    v-if="item.disabled_type == 2"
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
                          @click="goSubscribeLink"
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
                    v-if="item.disabled_type == 1"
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
                          @click="goSubscribeLink"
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
                    v-if="item.disabled_type == 3"
                  >
                    <img
                      style="display: flex; margin-right: 10px; margin-bottom: auto"
                      src="@/assets/img/experience/go-subscribe.svg"
                    />
                    <div v-if="config.order?.subscribeRequiredPoolIds.includes(item.poolId) || isInnerUser">
                      <p style="margin-bottom: 10px; margin-top: 10px">
                        {{ $t('explore.newExperienceCenter.paidModelCanOrder') }}
                        <span
                          style="color: rgb(26, 106, 255); cursor: pointer"
                          @click="goSubscribeLink"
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
                          @click="goSubscribeLink"
                          >{{ $t('explore.newExperienceCenter.goBuy') }}</span
                        >
                      </p>
                    </div>
                  </div>
                  <div
                    class="different-diabled"
                    v-if="item.disabled_type == 4"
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
                    v-if="item.disabled_type == 5"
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
              <div class="model-name">{{ item.name }}</div>
              <div class="model-desc">
                <div>
                  <CheckEllipsis
                    :content="item.modelDesc"
                    :width="160"
                    placement="top"
                    text-color="3e3f43"
                  />
                </div>
              </div>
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
        <span>{{ currentFamily }}</span>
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
import { useProxy, useRouter, useRoute } from '@/utils/vueApis'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'
import { initExperience, queryApiKey } from '@/api/experience'
import store from '@/store'
const config = useAppConfig()
const { userInfo } = store.userStore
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
const selectedModelId = ref('')
const emit = defineEmits(['cancelModal', 'selectModal', 'updatedSelect', 'updateFilter', 'updateExpstatus'])
const isSelect = ref(false)
const currentModels = ref([])
const currentFamily = ref('')
const onSelectFamily = (item) => {
  currentFamily.value = item
  currentModels.value = props.modelList[item]
  onSelectModel(currentModels.value[0])
}
const defaultPoolName = ref('华北-呼和浩特') // i18n: explore.newExperienceCenter.defaultPoolName
const getPool = computed(() => {
  const matchedPool = config.order?.poolList.find((item) => item.poolId === props.defaultPoolId)

  if (!matchedPool) {
    return null
  }

  return matchedPool.poolName
})
const handleselect = () => {
  isSelect.value = false
  emit('updatedSelect')
}
const onCancelModal = () => {
  window.parent.postMessage({ isShowMask: false })
  emit('cancelModal')
}
const onModalOk = () => {
  window.parent.postMessage({ isShowMask: false })
  if (isSelect.value) {
    emit('selectModal', selectedModelId.value)
  } else {
    emit('cancelModal')
  }
}
const onSelectModel = (item) => {
  if (item.disabled) return
  isSelect.value = true
  selectedModel.value = item.name
  selectedModelId.value = item.value
  emit('updatedSelect', item)
}
const handleSubmit = () => {
  emit('updateFilter', query.value)
}

const goOrderManageLink = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.orderManage)}?poolId=${route.query.poolId}`, '_blank')
}

const goSubscribeLink = () => {
  window.open(`${pageUrl(config.order?.icpUrls?.order)}?serviceType=presetModelService`, '_blank')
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
watch(currentFamily, (newVal, oldVal) => {
  if (newVal !== oldVal) {
    if (
      Object.keys(props.modelList).length !== 0 &&
      props.modelList[newVal] &&
      Array.isArray(props.modelList[newVal]) &&
      props.modelList[newVal][0]?.disabled
    ) {
      selectedModel.value = ''
    }
  }
})
defineExpose({ modelSelectModal, currentFamily, currentModels, selectedModel, selectedModelId })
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
  height: 100px;
  padding: 15px 25px;
  background: url('@/assets/img/experience/select-model-header.svg');
  display: flex;
  .title {
    margin-right: 15px;
    font-size: 16px;
    font-weight: 500;
    color: rgb(15, 15, 16);
  }
  .title-resource {
    margin-right: 230px;
    margin-top: 5px;
    font-size: 12px;
    font-weight: 400;
    color: rgb(31, 31, 33);
  }
  .search-wrapper {
  }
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
  width: 96%;
  border-radius: 8px;
  background-color: rgb(231, 239, 255);
  border: 1px solid rgb(255, 255, 255);
  font-size: 14px;
  color: rgb(31, 31, 33);
  padding: 5px 15px;
  margin-bottom: 15px;
}
.content {
  position: relative;
  display: flex;
  margin: 0 auto;
  width: 96%;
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
    flex: 2;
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
        gap: 15px;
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
            width: 100%;
            color: rgb(127, 127, 158);
          }

          :deep(.haloe-tooltip-popper) {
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
        .free-model {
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
          width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 1px solid #ccc;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-right: 5px;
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
    width: 310px;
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
    left: 320px;
    width: 575px;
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

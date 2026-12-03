<template>
  <div>
    <div class="header">
      <span>{{ $t('explore.newExperienceCenter.knowledgeQA') }}</span>
      <e-switch
        v-model="knowledgeOpen"
        size="small"
      >
        <template #open>
          <span>{{ $t('explore.newExperienceCenter.toggleOnOff').split('/')[0] }}</span>
        </template>
        <template #close>
          <span>{{ $t('explore.newExperienceCenter.toggleOnOff').split('/')[1] }}</span>
        </template>
      </e-switch>
    </div>
    <div v-if="knowledgeList.length > 0">
      <div class="content">
        <div class="content-label">{{ $t('explore.newExperienceCenter.availableKnowledge') }}</div>
        <div :class="['knowledge-list', 'scroll-wrapper']">
          <div
            v-for="item in knowledgeList"
            :key="item.id"
            :id="item.id"
            class="knowledge-item"
            @click="toggleSelection(item.id)"
          >
            <e-checkbox :model-value="isSelected(item.id)">
              <div
                class="knowledge-message"
                @click.native="$event.stopPropagation()"
              >
                {{ item.name }}
              </div>
            </e-checkbox>
          </div>
        </div>
      </div>
      <div class="footer">
        <div
          class="footer-btn"
          @click="createKnowledge"
        >
          <e-icon
            type="skip"
            color="rgb(92, 106, 135)"
            size="13"
          >
          </e-icon
          ><span>{{ $t('explore.newExperienceCenter.createMyKnowledge') }}</span>
        </div>
        <div
          class="footer-btn"
          @click="manageKnowledge"
        >
          <e-icon
            type="a-setup"
            color="rgb(92, 106, 135)"
            size="13"
          >
          </e-icon
          ><span>{{ $t('explore.newExperienceCenter.manageKnowledge') }}</span>
        </div>
      </div>
    </div>
    <div v-else>
      <div class="emptyKnowledge">
        <img
          src="@/assets/img/experience/non-knowledge.svg"
          class="empty-img"
        />
        <div class="text-wrapper">
          <div style="color: rgb(62, 63, 67); font-weight: 400; font-size: 12px">{{ $t('explore.newExperienceCenter.noAvailableKnowledge') }}</div>
          <div
            class="createKnowledge"
            @click="createKnowledge"
          >
            <e-icon
              type="skip"
              color="rgb(92, 106, 135)"
              size="14"
            >
            </e-icon
            ><span>{{ $t('explore.newExperienceCenter.createMyKnowledge') }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
<script setup>
import { originUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref, computed, defineExpose, defineProps, defineEmits } from 'vue'
import { useRoute, useRouter } from 'vue-router'
const config = useAppConfig()
const route = useRoute()
const router = useRouter()
const props = defineProps({
  knowledgeList: Object
})
const emits = defineEmits(['onManageKnowledge'])
const knowledgeOpen = ref(false)
const createKnowledge = () => {
  if (process.env.NODE_ENV === 'development') {
    let objectRoute = router.resolve({
      name: 'knowledgeList',
      query: {
        pageType: 'knowledgeCreate',
        projectId: route.query.projectId,
        poolId: route.query.poolId
      }
    })
    window.open(objectRoute.href, '_blank')
  } else {
    window.open(
      `${originUrl('/estack/web/icp/console/agentCenter/knowledgeBase')}?poolId=${route.query.poolId}&projectId=${route.query.projectId}&pageType=knowledgeCreate&from=maas`,
      '_blank'
    )
  }
}
const manageKnowledge = () => {
  if (process.env.NODE_ENV === 'development') {
    let objectRoute = router.resolve({
      name: 'knowledgeList',
      query: {
        projectId: route.query.projectId,
        poolId: route.query.poolId
      }
    })
    window.open(objectRoute.href, '_blank')
  } else {
    window.open(
      `${originUrl('/estack/web/icp/console/agentCenter/knowledgeBase')}?poolId=${route.query.poolId}&projectId=${route.query.projectId}&from=maas`,
      '_blank'
    )
  }
}
// 存储选中项的 ID
const selectedIds = ref(new Set())
const isSelected = (id) => {
  return selectedIds.value.has(id)
}
const toggleSelection = (id) => {
  if (isSelected(id)) {
    selectedIds.value.delete(id)
  } else {
    selectedIds.value.add(id)
  }
}
defineExpose({ knowledgeOpen, selectedIds })
</script>
<style scoped lang="scss">
.header {
  padding: 14px 20px;
  display: flex;
  color: rgb(15, 15, 16);
  font-size: 16px;
  font-weight: 500;
  justify-content: space-between;
  align-items: center;
  height: 52px;
  width: 420px;
  background: url('@/assets/img/experience/tooltipHeader.svg');
  background-size: cover;
}
.scroll-wrapper {
  &::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }

  /* 设置滚动条轨道的样式 */
  &::-webkit-scrollbar-track {
    background: white;
    border-radius: 5px;
  }

  /* 设置滚动条的样式 */
  &::-webkit-scrollbar-thumb {
    background: rgb(176, 187, 211);
    border-radius: 2px;
  }
}
.content {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: 200px;
  padding: 16px 20px 0 20px;
  color: rgb(31, 31, 33);
  font-size: 14px;
  font-weight: 500;
  .content-label {
    font-weight: 500;
    margin-bottom: 4px;
    color: rgb(31, 31, 33);
  }
}
.knowledge-message {
  display: inline-block;
  font-size: 14px;
  line-height: 22px;
}
.emptyKnowledge {
  position: relative;
  display: flex;
  justify-content: center;
  margin-top: 10px;
  .text-wrapper {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    justify-content: center;
    position: absolute;
    top: 110px;
    left: 50%;
    transform: translateX(-50%);
    width: 260px;
    color: rgb(62, 63, 67);
    .createKnowledge {
      cursor: pointer;
      margin-top: 8px;
      padding: 8px 20px;
      font-size: 14px;
      color: rgb(62, 63, 67);
      background-color: rgb(239, 241, 247);
      border-radius: 4px;
      height: 34px;
      display: flex;
      align-items: center;
      span {
        margin-left: 4px;
      }
    }
  }
}
.knowledge-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: scroll;
  width: 100%;
  .knowledge-item {
    cursor: pointer;
    display: flex;
    align-items: center;
    width: 100%;
    gap: 10px;
    font-size: 14px;
    font-weight: 400;
    background-color: #fff;
  }
}
.knowledge-list > *:last-child {
  margin-bottom: 5px;
}

.free {
  display: inline-block;
  vertical-align: middle;
  width: 56px;
  height: 20px;
  color: #fff;
  border-radius: 4px;
  font-size: 12px;
  padding: 1px 4px;
  margin-left: 10px;
  background: linear-gradient(to right, rgb(154, 10, 255), rgb(8, 45, 255));
}
.footer {
  position: relative;
  display: flex;
  gap: 16px;
  height: 72px;
  justify-content: center;
  align-items: center;
  padding: 0 20px;
  box-shadow: 0 -10px 15px 5px rgba(255, 255, 255);
  .footer-btn {
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 6px 16px;
    height: 32px;
    font-size: 14px;
    color: rgb(62, 63, 67);
    background-color: rgb(239, 241, 247);
    border-radius: 4px;
    white-space: nowrap;
    span {
      margin-left: 4px;
    }
    &:hover {
      background-color: rgb(230, 233, 243);
    }
  }
}
:deep(.haloe-switch-small) {
  background-color: #d6d8dc;
  width: 56px !important;
  display: inline-flex;
  align-items: center;
}
:deep(.haloe-switch-small) {
  width: 56px !important;
  &.haloe-switch-checked {
    background-color: rgb(28, 107, 255);
  }
  &.haloe-switch-checked:after {
    left: 36px !important;
  }
}
</style>

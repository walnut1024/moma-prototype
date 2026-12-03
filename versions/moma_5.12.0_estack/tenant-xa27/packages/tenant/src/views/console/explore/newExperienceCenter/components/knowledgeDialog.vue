<template>
  <e-drawer
    v-model="knowledgeVisible"
    :title="$t('explore.newExperienceCenter.manageKnowledge')"
    width="520"
    @on-close="handleClose"
    class-name="params-drawer"
  >
    <div class="knowledge-wrapper">
      <div
        class="restore"
        @click="refreshKnowledge"
      >
        <e-tooltip
          placement="top"
          :content="$t('explore.newExperienceCenter.refresh')"
          ><e-icon
            type="restore"
            size="14"
          >
          </e-icon
        ></e-tooltip>
      </div>
      <e-tabs>
        <e-tab-pane :label="$t('explore.newExperienceCenter.exampleKnowledge')">
          <div class="example-header">
            <input type="checkbox" />
            <span style="color: rgb(31, 31, 33); font-size: 14px">{{ $t('explore.newExperienceCenter.exampleKnowledge') }}</span>
            <span style="color: rgb(125, 126, 135); font-size: 14px">{{
              $t('explore.newExperienceCenter.containDocs', { count: exmpleDocumnet.length })
            }}</span>
          </div>
          <div class="example-content">
            <div
              v-for="item in exmpleDocumnet"
              :key="item.name"
              :id="item.name"
              class="exmple-item"
            >
              <img :src="getFileIcon(item.name)" /> <span>{{ item.name }}</span>
            </div>
          </div>
        </e-tab-pane>
        <e-tab-pane :label="$t('explore.newExperienceCenter.myKnowledge')">
          <div class="my-knowledge">
            <div
              v-if="!haveKnowledge"
              class="emptyKnowledge"
            >
              <img src="@/assets/img/experience/non-knowledge.svg" />
              <div class="text-wrapper">
                <div style="color: rgb(15, 15, 16); font-weight: 500; font-size: 16px">{{ $t('explore.newExperienceCenter.noKnowledgeYet') }}</div>
                <div style="color: rgb(15, 15, 16); font-weight: 400; font-size: 14px">
                  {{ $t('explore.newExperienceCenter.createFirstKnowledge') }}
                </div>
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
            <div
              v-else
              class="knowledge-list"
            >
              <div
                v-for="item in knowledgeList"
                :key="item.id"
                :id="item.id"
                class="knowledge-item"
                @click="toggleSelection(item.id)"
              >
                <div>
                  <input
                    type="checkbox"
                    :checked="isSelected(item.id)"
                  />
                </div>
                <div class="knowledge-message">
                  <div class="knowledge-name">{{ item.name }}</div>
                  <div class="knowledge-num">{{ $t('explore.newExperienceCenter.containDocs', { count: item.documentNum }) }}</div>
                </div>
              </div>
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
        </e-tab-pane>
      </e-tabs>
    </div>
  </e-drawer>
</template>

<script setup>
import { ref, reactive, defineExpose, computed, defineProps, watch, onMounted, defineEmits } from 'vue'
import { useI18n } from 'vue-i18n'
import WordIcon from '@/assets/img/experience/exp-doc.svg'
import PdfIcon from '@/assets/img/experience/exp-pdf.svg'
const { t } = useI18n()
const props = defineProps({ knowledgeList: Array })
const emits = defineEmits(['freshKnowledge'])
const knowledgeVisible = ref(false)
const haveKnowledge = ref(false)
const handleClose = () => {
  knowledgeVisible.value = false
  window.parent.postMessage({ isShowMask: false })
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
const fileExtensions = {
  '.doc': WordIcon,
  '.docx': WordIcon,
  '.pdf': PdfIcon
}

// 用于获取文件图标路径
const getFileIcon = (filename) => {
  const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase()
  return fileExtensions[ext] || ''
}
const exmpleDocumnet = ref([
  { name: t('explore.newExperienceCenter.freeInferenceQuotaFile'), fileicon: getFileIcon(name) },
  { name: t('explore.newExperienceCenter.modelAnnouncementFile') },
  { name: t('explore.newExperienceCenter.batchInferenceBestPracticeFile') },
  { name: t('explore.newExperienceCenter.inferenceTaskBestPracticeFile') }
])

const refreshKnowledge = () => {
  emits('freshKnowledge')
}
watch(
  () => props.knowledgeList,
  (val) => {
    if (val.length > 0) {
      haveKnowledge.value = true
    }
  }
)
watch(selectedIds.value, (val) => {
  console.log(val)
})
defineExpose({
  knowledgeVisible
})
</script>
<style scoped lang="scss">
.header-bar {
  position: relative;
  height: 22px;
  font-size: 14px;
  display: flex;
  margin-bottom: 20px;
  span {
    margin-left: 10px;
  }
  .copy-style {
    cursor: pointer;
    position: absolute;
    right: 15px;
    top: 50px;
    z-index: 2;
  }
  .pre-prompt {
    display: flex;
    align-items: center;
    position: absolute;
    padding-left: 10px;
    z-index: 1;
    top: -310px;
    left: 10px;
    cursor: pointer;
    width: 200px;
    height: 28px;
    text-align: center;
    color: rgb(62, 63, 67);
    background-color: rgb(245, 248, 255);
    border-radius: 42px;
    border: 1px solid rgb(205, 211, 227);
  }
  .prompt-count {
    position: absolute;
    z-index: 1;
    color: rgb(125, 126, 135);
    top: -300px;
    right: 20px;
  }
}
.knowledge-wrapper {
  position: relative;
  height: 100%;
  .restore {
    cursor: pointer;
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 1;
  }
}
.example-header {
  display: flex;
  span {
    display: block;
    margin-left: 10px;
  }
  input {
    accent-color: #007bff;
  }
}
.example-content {
  cursor: pointer;
  padding: 15px 20px;
  margin-top: 10px;
  margin-left: 12px;
  border: 1px solid rgb(235, 235, 237);
  border-radius: 8px;

  .exmple-item {
    display: flex;
    align-items: center;
    height: 30px;
    margin-bottom: 5px;
    span {
      margin-left: 5px;
    }
  }
}
.my-knowledge {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  .emptyKnowledge {
    position: relative;
    margin-top: 50px;
    .text-wrapper {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      justify-content: center;
      position: absolute;
      top: 150px;
      left: 50px;
      .createKnowledge {
        cursor: pointer;
        margin-top: 24px;
        padding: 4px 16px;
        font-size: 14px;
        color: rgb(62, 63, 67);
        background-color: rgb(239, 241, 247);
        border-radius: 4px;
        height: 34px;
        span {
          margin-left: 5px;
        }
      }
    }
  }
  .knowledge-list {
    overflow-x: hidden;
    .createKnowledge {
      display: flex;
      align-items: center;
      cursor: pointer;
      width: 440px;
      height: 32px;
      font-size: 14px;
      color: rgb(62, 63, 67);
      padding: 5px 160px;
      border: 1px dashed rgb(235, 235, 237);
      margin-bottom: 50px;
      span {
        margin-left: 5px;
      }
    }
  }
  .knowledge-item {
    cursor: pointer;
    overflow: hidden;
    display: flex;
    align-items: center;
    gap: 20px;
    background-color: #fff;
    width: 440px;
    height: 83px;
    border-radius: 4px;
    border: 1px solid rgb(235, 235, 237);
    margin-bottom: 16px;
    padding: 20px 15px;
    input {
      accent-color: #007bff;
    }
    .knowledge-message {
      display: flex;
      flex-direction: column;
      gap: 10px;
      .knowledge-name {
        font-size: 14px;
        font-weight: 500;
        color: rgb(31, 31, 33);
      }
      .knowledge-num {
        font-size: 14px;
        color: rgb(125, 126, 135);
        font-weight: 400;
      }
    }
    &:hover {
      background: linear-gradient(to bottom, rgb(240, 245, 255), rgba(246, 245, 255, 0.38), rgba(246, 245, 255, 0));
    }
  }
}
:deep(.haloe-tabs-nav-wrap) {
  background-color: #fff;
}
:deep(.haloe-tabs-nav-scroll) {
  width: 50% !important;
  border-radius: 4px;
  background-color: rgb(246, 247, 251);
}
:deep(.haloe-tabs-nav) {
  width: 100%;
  margin: 0 !important;
  display: flex;
  justify-content: space-evenly;
}
:deep(.haloe-tabs.haloe-tabs-card) {
  border-color: #000;
}
:deep(.haloe-tabs-ink-bar) {
  display: none;
}
:deep(.haloe-tabs-tab) {
  width: 178px !important;
  text-align: center;
  margin: 4px;
  padding: 3px;
}
:deep(.haloe-tabs-tab-active) {
  background-color: #fff;
  text-align: center;
  border-radius: 6px;
  font-weight: 500;
}
:deep(.haloe-tabs-tab-disabled) {
  text-align: center;
  border-radius: 6px;
}
:deep(.haloe-layout-content) {
  margin: 0;
}
:deep(.haloe-layout-sider-trigger) {
  display: none;
}
</style>

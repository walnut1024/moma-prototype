<template>
  <e-drawer
    v-model="visible"
    :title="$t('explore.newExperienceCenter.promptDrawerTitle')"
    width="820"
    @on-close="handleClose"
    class-name="prompt-drawer"
    :mask-closable="false"
  >
    <div class="prompt-body">
      <e-alert
        v-if="currentType === 'CUSTOM'"
        type="info"
      >
        <span>
          {{ $t('explore.newExperienceCenter.promptDrawerGoTo') }}
          <span
            style="cursor: pointer; color: rgb(26, 106, 255)"
            @click.stop="onToPromptTemplate"
          >
            {{ $t('explore.newExperienceCenter.promptDrawerPromptEngineering') }}
            <e-icon type="skip" />
          </span>
          {{ $t('explore.newExperienceCenter.promptDrawerPromptEngineeringTip') }}
        </span>
      </e-alert>
      <!-- <e-alert
        v-else
        type="info"
      >
        <span>
          {{ $t('explore.newExperienceCenter.promptDrawerGoTo') }}
          <span
            style="cursor: pointer; color: rgb(26, 106, 255)"
            @click.stop="onToPromptSquare"
          >
            {{ $t('explore.newExperienceCenter.promptDrawerPromptSquare') }}
            <e-icon type="skip" />
          </span>
          {{ $t('explore.newExperienceCenter.promptDrawerMoreFeatures') }}
        </span>
      </e-alert> -->
      <div class="prompt-header">
        <e-tabs
          v-model="currentType"
          @on-click="handleTabClick"
        >
          <e-tab-pane
            v-for="item in templateTypeList"
            :key="item.value"
            :name="item.value"
            :label="item.label"
          >
            <div></div>
          </e-tab-pane>
        </e-tabs>
        <div>
          <e-input
            v-model="keyword"
            :placeholder="$t('explore.newExperienceCenter.promptDrawerSearchPlaceholder')"
            :maxlength="25"
            icon="search"
            style="width: 250px; margin-right: 15px"
            @on-enter="init"
            @on-click="init"
          >
          </e-input>
          <e-icon
            type="refresh"
            size="16"
            @click="init"
          >
          </e-icon>
        </div>
      </div>
      <div
        v-if="currentType === 'OFFICIAL'"
        class="label-container"
      >
        <div
          class="label"
          :class="{ 'active-label': category === 'ALL' }"
          @click="onClickCategory('ALL')"
        >
          {{ $t('explore.newExperienceCenter.promptDrawerAll') }}
        </div>
        <template v-if="sceneSource === 'TEXT_TO_TEXT'">
          <div
            v-for="item in textCategoryList"
            :key="item.value"
            class="label"
            :class="{ 'active-label': category === item.value }"
            @click="onClickCategory(item.value)"
          >
            {{ item.label }}
          </div>
        </template>
        <template v-else-if="sceneSource === 'TEXT_TO_IMAGE'">
          <div
            v-for="item in imageCategoryList"
            :key="item.value"
            class="label"
            :class="{ 'active-label': category === item.value }"
            @click="onClickCategory(item.value)"
          >
            {{ item.label }}
          </div>
        </template>
      </div>
      <div
        v-if="promptList.length > 0"
        class="prompt-container"
      >
        <div
          ref="promptListRef"
          class="prompt-list scroll-wrapper"
          @scroll="handleTemplateListScroll('OFFICIAL')"
        >
          <div
            v-for="item in promptList"
            :key="item.templateId"
            class="template-item"
            :class="{ 'active-template': activeTemplateId === item.templateId }"
            @click="onClickTemplate(item)"
          >
            <div class="template-header">
              <div
                class="name"
                :class="{ 'active-name': activeTemplateId === item.templateId }"
              >
                <e-ellipsis
                  :text="item.templateName"
                  :height="18"
                  tooltip
                  placement="left"
                  transfer
                />
              </div>
              <div class="type-tag">{{ sceneSourceMap[item.sceneSource] }}</div>
            </div>
            <div
              class="desc"
              :class="{ 'active-desc': activeTemplateId === item.templateId }"
            >
              <e-ellipsis
                :text="item.templateDesc"
                :height="18"
                tooltip
                placement="left"
                transfer
              />
            </div>
            <div
              class="desc"
              :class="{ 'active-desc': activeTemplateId === item.templateId }"
            >
              <e-ellipsis
                :text="$t('explore.newExperienceCenter.promptDrawerViewCount', { count: item.viewCount || 0 })"
                :height="18"
                tooltip
                placement="left"
                transfer
              />
            </div>
          </div>
          <e-spin
            :show="promptListLoading"
            fix
          />
        </div>
        <div class="prompt-detail">
          <e-alert
            v-show="hasVariables"
            type="info"
            >{{ $t('explore.newExperienceCenter.promptDrawerHasVariables') }}</e-alert
          >
          <div class="prompt-content">
            <template
              v-for="(chunk, idx) in chunks"
              :key="idx"
            >
              <!-- 普通文本 -->
              <span
                v-if="chunk.type === 'text'"
                v-dompurify-html="transformText(chunk.value)"
              />
              <!-- 变量输入框 -->
              <e-input
                v-else
                v-model.trim="promptValues[chunk.name]"
                size="small"
                style="width: 200px; margin: 0 4px"
                :placeholder="chunk.name"
              />
            </template>
          </div>
          <e-spin
            :show="promptContentLoading"
            fix
          />
        </div>
      </div>
      <div
        v-else
        class="empty-template"
      >
        <img src="@/assets/img/empty_img.svg" />
        <span>{{ $t('explore.newExperienceCenter.promptDrawerNoTemplate') }}</span>
        <e-spin
          :show="promptListLoading"
          fix
        />
      </div>
    </div>
    <div class="footer">
      <e-button
        :disabled="!finalText"
        @click="handleOk"
        type="primary"
        >{{ $t('explore.newExperienceCenter.promptDrawerInsertPrompt') }}</e-button
      >
    </div>
  </e-drawer>
</template>

<script setup>
import { originUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'
import { ref, reactive, computed, watch, onMounted, defineProps, defineEmits, defineExpose } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const emit = defineEmits(['insert-prompt'])
import {
  queryPromptTemplateList,
  queryPromptStoreTemplateList,
  queryPromptTemplateDetails,
  queryPromptStoreTemplateDetails
} from '@/api/promptProject'
import { extractVariables, sceneSourceMap } from '@/views/console/constants'
import { initial } from 'lodash-es'
import { useRoute } from 'vue-router'

const route = useRoute()
const config = useAppConfig()
const visible = ref(false)
const keyword = ref('')
const currentType = ref('OFFICIAL')
const promptList = ref([])
const pageNo = ref(1)
const pageSize = ref(10)
const totalNum = ref(0)
const promptListRef = ref()
const promptListLoading = ref(false)
const promptContentLoading = ref(false)
const activeTemplateId = ref()
const activeTemplateContent = ref()
const promptValues = ref({})

const templateTypeList = computed(() => [
  { label: t('explore.newExperienceCenter.promptDrawerOfficialTemplate'), value: 'OFFICIAL' }
  // { label: t('explore.newExperienceCenter.promptDrawerCustomTemplate'), value: 'CUSTOM' }
])
const sceneSource = ref('TEXT_TO_TEXT')
const sceneSourceList = [
  { label: '文生文', value: 'TEXT_TO_TEXT' }
  // { label: '文生图', value: 'TEXT_TO_IMAGE' }
]
const onClickSceneSoutce = (value) => {
  sceneSource.value = value
  category.value = 'ALL'
  init()
}

const category = ref('ALL')
const textCategoryList = computed(() => [
  { label: t('explore.newExperienceCenter.promptDrawerProgrammingAssistant'), value: 'PROGRAMMING_ASSISTANCE' },
  { label: t('explore.newExperienceCenter.promptDrawerCreationMaster'), value: 'CREATION_MASTER' },
  { label: t('explore.newExperienceCenter.promptDrawerLifeEntertainment'), value: 'LIFE_ENTERTAINMENT' },
  { label: t('explore.newExperienceCenter.promptDrawerProductivityTools'), value: 'PRODUCTIVITY_TOOLS' },
  { label: t('explore.newExperienceCenter.promptDrawerLearningAssistant'), value: 'LEARNING_ASSISTANT' },
  { label: t('explore.newExperienceCenter.promptDrawerGovernmentServices'), value: 'GOVERNMENT_SERVICES' },
  { label: t('explore.newExperienceCenter.promptDrawerSmartOffice'), value: 'SMART_OFFICE' }
])
const imageCategoryList = [
  { label: '城市建筑场景', value: 'CITY_ARCHITECTURE_SCENE' },
  { label: '宠物萌宠', value: 'PET_CUTE_PETS' },
  { label: '美食餐饮', value: 'FOOD_CATERING' },
  { label: '人物角色', value: 'CHARACTER_ROLES' },
  { label: '商业宣传', value: 'COMMERCIAL_PROMOTION' },
  { label: '职场办公', value: 'WORKPLACE_OFFICE' },
  { label: '自然风光', value: 'NATURAL_SCENERY' }
]
const onClickCategory = (value) => {
  category.value = value
  init()
}

const hasVariables = computed(() => {
  return extractVariables(activeTemplateContent.value).variables.length > 0
})

const onToPromptSquare = () => {
  window.open(
    `${originUrl('/estack/web/icp/console/promptSquare')}?poolId=${route.query.poolId}&projectId=${route.query.projectId}&from=maas`,
    '_blank'
  )
}
const onToPromptTemplate = () => {
  window.open(
    `${originUrl('/estack/web/icp/console/promptProject/promptTemplate')}?poolId=${route.query.poolId}&projectId=${route.query.projectId}&from=maas`,
    '_blank'
  )
}

const handleClose = () => {
  visible.value = false
}
const handleOk = () => {
  // 触发插入提示词事件，传递最终的提示词文本
  emit('insert-prompt', finalText.value)
  // 关闭抽屉
  handleClose()
}
const handleTabClick = (name) => {
  category.value = 'ALL'
  init()
}

const queryPromptList = (type) => {
  promptListLoading.value = true
  const params = {
    pageNo: pageNo.value,
    pageSize: pageSize.value,
    sceneSource: sceneSource.value,
    source: currentType.value,
    keyword: keyword.value
  }
  if (category.value !== 'ALL') {
    params.category = category.value
  }
  const requestApi = currentType.value === 'OFFICIAL' ? queryPromptStoreTemplateList : queryPromptTemplateList
  requestApi(params)
    .then((res) => {
      totalNum.value = res.totalSize
      promptList.value = promptList.value.concat(res.dataRows)
      if (type === 'init' && promptList.value.length > 0) {
        activeTemplateId.value = promptList.value[0].templateId
        queryPromptDetail(activeTemplateId.value)
      }
    })
    .finally(() => {
      promptListLoading.value = false
    })
}

const queryPromptDetail = (templateId) => {
  promptContentLoading.value = true
  const requestApi = currentType.value === 'OFFICIAL' ? queryPromptStoreTemplateDetails : queryPromptTemplateDetails
  requestApi(templateId)
    .then((res) => {
      activeTemplateContent.value = res.content
    })
    .catch(() => {
      activeTemplateContent.value = ''
    })
    .finally(() => {
      promptContentLoading.value = false
    })
}

const onClickTemplate = (template) => {
  activeTemplateId.value = template.templateId
  queryPromptDetail(activeTemplateId.value)
}

const handleTemplateListScroll = (type) => {
  const el = promptListRef.value
  if (el) {
    // 计算关键属性
    const scrollTop = el.scrollTop
    const clientHeight = el.clientHeight
    const scrollHeight = el.scrollHeight
    // 设置一个容差，例如5像素，解决可能的取整或样式问题
    const threshold = 5
    // 判断是否触底
    if (scrollTop + clientHeight + threshold >= scrollHeight && totalNum.value > promptList.value.length && !promptListLoading.value) {
      // 已经滚动到底部了！在这里触发你需要的操作，例如加载更多数据
      pageNo.value += 1
      queryPromptList()
    }
  }
}

//把 promptText 拆成片段数组
const chunks = computed(() => {
  if (!activeTemplateContent.value) return []
  const res = []
  const variableRegex = /\{\{(\s*[\w\u4e00-\u9fa5]+\s*)\}\}/g
  let lastIndex = 0
  let match

  // 使用更清晰的变量命名和注释
  while ((match = variableRegex.exec(activeTemplateContent.value)) !== null) {
    const matchedStartIndex = match.index
    const matchedEndIndex = variableRegex.lastIndex
    const variableName = match[1].trim()

    // 1. 添加匹配位置之前的普通文本
    if (matchedStartIndex > lastIndex) {
      const textValue = activeTemplateContent.value.slice(lastIndex, matchedStartIndex)
      res.push({
        type: 'text',
        value: textValue
      })
    }

    // 2. 添加变量占位符
    res.push({
      type: 'var',
      name: variableName
    })

    // 更新上次匹配的位置
    lastIndex = matchedEndIndex
  }

  // 3. 添加末尾可能存在的普通文本
  if (lastIndex < activeTemplateContent.value.length) {
    const trailingText = activeTemplateContent.value.slice(lastIndex)
    res.push({
      type: 'text',
      value: trailingText
    })
  }

  return res
})

// 标题样式处理
const transformText = (text) => {
  return text?.replace(/(#.*?)\n/g, (match) => {
    // 将以#开头,以\n结尾的字符串颜色转化为绿色并加粗
    return `<span class="title">${match}</span>`
  })
}

// 最终拼接结果
const finalText = computed(() => {
  return chunks.value.reduce((acc, cur) => {
    if (cur.type === 'text') {
      // 普通文本直接拼接
      return acc + cur.value
    }
    // 变量类型处理
    const val = promptValues.value[cur.name] || ''
    // 如果变量有值则使用变量值，否则保留原始变量占位符
    return acc + (val || `{{${cur.name}}}`)
  }, '')
})

const init = () => {
  pageNo.value = 1
  totalNum.value = 0
  promptList.value = []
  activeTemplateId.value = null
  activeTemplateContent.value = null
  queryPromptList('init')
}

watch(
  () => visible.value,
  (newVal) => {
    window.parent.postMessage({ isShowMask: visible.value })
    if (newVal) {
      currentType.value = 'OFFICIAL'
      keyword.value = ''
      init()
    }
    if (!newVal) {
      promptValues.value = {} // 关闭时清空输入
    }
  }
)

defineExpose({
  visible
})
</script>
<style scoped lang="scss">
.prompt-body {
  height: calc(100% - 50px);
  display: flex;
  flex-direction: column;
  .prompt-header {
    display: flex;
    justify-content: space-between;
    :deep(.haloe-tabs) {
      width: 300px;
      .haloe-tabs-bar:not(.haloe-tabs-bar-vertical) {
        border-bottom: none;
      }
    }
  }
  .label-container {
    margin-bottom: 12px;
    display: flex;
    flex-wrap: wrap;
    column-gap: 16px;
    row-gap: 8px;
    .label {
      height: 28px;
      min-width: 52px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
      padding: 5px 8px;
      font-size: 14px;
      color: #3e3f43;
      cursor: pointer;
    }
    .active-label {
      font-weight: 500;
      background: #dce8ff;
      color: #1a6aff;
    }
  }
  .prompt-container {
    display: flex;
    gap: 8px;
    flex: 1;
    // flex: 1 1 auto;
    overflow: auto;
    .prompt-list {
      width: 230px;
      height: 100%;
      padding-right: 4px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      overflow-y: auto;
      position: relative;
      .template-item {
        height: 88px;
        width: 100%;
        border-radius: 8px;
        padding: 16px 12px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        cursor: pointer;
        .template-header {
          display: flex;
          justify-content: space-between;
        }
        .name {
          width: 126px;
          height: 18px;
          line-height: 18px;
          color: #1f1f21;
          font-size: 14px;
          font-weight: 500;
          word-break: break-all;
        }
        .desc {
          height: 18px;
          line-height: 18px;
          color: #7d7e87;
          font-size: 12px;
          word-break: break-all;
        }
        .type-tag {
          height: 18px;
          line-height: 18px;
          padding: 0 8px;
          border-radius: 4px;
          background: #e6e7f4b3;
          color: #4c4a9db3;
        }
      }
      .active-template {
        background-color: rgba(232, 240, 255, 0.85);
        border-radius: 8px;
        box-shadow: 2px 2px 5px 0 rgba(225, 232, 244, 0.5);
        .active-name {
          color: #1458d7;
        }
        .active-desc {
          color: #1a6aff;
        }
      }
    }
    .prompt-detail {
      flex: 1;
      display: flex;
      flex-direction: column;
      position: relative;
      .prompt-content {
        flex: 1;
        overflow: auto;
        border: 1px solid rgb(205, 211, 227);
        border-radius: 4px;
        padding: 7px 12px;
        color: #3e3f43;
        font-size: 14px;
        line-height: 2;
        white-space: pre-wrap;
        word-break: break-all;
        :deep(.title) {
          color: #066a1d;
          font-weight: 600;
        }
      }
    }
  }
}
.empty-template {
  height: 416px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 8px;
  position: relative;
}
.footer {
  z-index: 10;
  width: 820px;
  padding: 10px 16px;
  position: fixed;
  bottom: 0;
  right: 0;
  background-color: #fff;
  text-align: right;
}
</style>

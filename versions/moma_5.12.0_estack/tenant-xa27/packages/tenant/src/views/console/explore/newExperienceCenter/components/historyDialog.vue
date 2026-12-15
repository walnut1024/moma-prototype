<template>
  <div
    :style="visualStyle"
    class="history-dialog-container"
    v-if="visible"
  >
    <div
      class="history-dialog-mask"
      @click="handleClose"
    ></div>
    <div class="history-dialog-wrapper">
      <div class="history-dialog">
        <div class="history-dialog-header">
          <span class="title">{{ $t('explore.newExperienceCenter.historyDialogTitle') }}</span>
          <e-icon
            type="close"
            @click="handleClose"
            size="20"
          />
        </div>
        <div class="search-bar">
          <!-- <img src="@/assets/img/clear-icon.png" class="clear-icon" alt="清空" @click="clearSearch" /> -->
          <e-input
            v-model="searchText"
            :maxlength="50"
            clearable
            icon="search"
            :placeholder="$t('explore.newExperienceCenter.historyDialogSearchPlaceholder')"
            class="search-input"
          >
          </e-input>
          <div class="action-buttons">
            <e-tooltip
              :content="$t('explore.newExperienceCenter.historyDialogClearHistory')"
              placement="bottom"
            >
              <div
                class="delete-btn"
                :inert="readOnly"
                @click="confirmClearAll"
              >
                <SvgIcon
                  name="delete"
                  color="#434F67"
                  :width="17"
                  height="17"
                />
              </div>
            </e-tooltip>
          </div>
        </div>

        <div class="history-list">
          <div
            v-if="loading"
            class="loading-state"
          >
            <e-spin size="large" />
          </div>
          <template v-else>
            <div
              v-if="!hasAnySessions"
              class="empty-state"
            >
              {{ $t('explore.newExperienceCenter.historyDialogNoHistory') }}
            </div>
            <template v-else>
              <!-- 今日 -->
              <div
                v-if="groupedSessions.today.length > 0"
                class="time-group"
              >
                <TimeGroupHeader
                  :title="$t('explore.newExperienceCenter.today')"
                  :collapsed="collapsedGroups.today"
                  @toggle="toggleCollapseGroup('today')"
                />
                <div
                  v-show="!collapsedGroups.today"
                  class="time-group-content"
                >
                  <HistoryItem
                    v-for="session in groupedSessions.today"
                    :key="getSessionKey(session)"
                    :session="session"
                    :new-session-name="newSessionName"
                    @select="selectSession"
                    @toggle-dropdown="toggleDropdown"
                    @more-actions="handleMoreActions"
                    @rename="handleRename"
                    @cancel-rename="cancleRename"
                    @update:new-session-name="newSessionName = $event"
                  />
                </div>
              </div>

              <!-- 昨日 -->
              <div
                v-if="groupedSessions.yesterday.length > 0"
                class="time-group"
              >
                <TimeGroupHeader
                  :title="$t('explore.newExperienceCenter.yesterday')"
                  :collapsed="collapsedGroups.yesterday"
                  @toggle="toggleCollapseGroup('yesterday')"
                />
                <div
                  v-show="!collapsedGroups.yesterday"
                  class="time-group-content"
                >
                  <HistoryItem
                    v-for="session in groupedSessions.yesterday"
                    :key="getSessionKey(session)"
                    :session="session"
                    :new-session-name="newSessionName"
                    @select="selectSession"
                    @toggle-dropdown="toggleDropdown"
                    @more-actions="handleMoreActions"
                    @rename="handleRename"
                    @cancel-rename="cancleRename"
                    @update:new-session-name="newSessionName = $event"
                  />
                </div>
              </div>

              <!-- 7天内 -->
              <div
                v-if="groupedSessions.last7days.length > 0"
                class="time-group"
              >
                <TimeGroupHeader
                  :title="$t('explore.newExperienceCenter.last7days')"
                  :collapsed="collapsedGroups.last7days"
                  @toggle="toggleCollapseGroup('last7days')"
                />
                <div
                  v-show="!collapsedGroups.last7days"
                  class="time-group-content"
                >
                  <HistoryItem
                    v-for="session in groupedSessions.last7days"
                    :key="getSessionKey(session)"
                    :session="session"
                    :new-session-name="newSessionName"
                    @select="selectSession"
                    @toggle-dropdown="toggleDropdown"
                    @more-actions="handleMoreActions"
                    @rename="handleRename"
                    @cancel-rename="cancleRename"
                    @update:new-session-name="newSessionName = $event"
                  />
                </div>
              </div>

              <!-- 30天内 -->
              <div
                v-if="groupedSessions.last30days.length > 0"
                class="time-group"
              >
                <TimeGroupHeader
                  :title="$t('explore.newExperienceCenter.last30days')"
                  :collapsed="collapsedGroups.last30days"
                  @toggle="toggleCollapseGroup('last30days')"
                />
                <div
                  v-show="!collapsedGroups.last30days"
                  class="time-group-content"
                >
                  <HistoryItem
                    v-for="session in groupedSessions.last30days"
                    :key="getSessionKey(session)"
                    :session="session"
                    :new-session-name="newSessionName"
                    @select="selectSession"
                    @toggle-dropdown="toggleDropdown"
                    @more-actions="handleMoreActions"
                    @rename="handleRename"
                    @cancel-rename="cancleRename"
                    @update:new-session-name="newSessionName = $event"
                  />
                </div>
              </div>

              <template
                v-for="(month, index) in monthKeys"
                :key="index"
              >
                <div
                  v-if="groupedSessions.byMonths[month] && groupedSessions.byMonths[month].length > 0"
                  class="time-group"
                >
                  <TimeGroupHeader
                    :title="month"
                    :collapsed="!!collapsedGroups[month]"
                    @toggle="toggleCollapseGroup(month)"
                  />
                  <div
                    v-show="!Boolean(collapsedGroups[month])"
                    class="time-group-content"
                  >
                    <HistoryItem
                      v-for="session in groupedSessions.byMonths[month]"
                      :key="getSessionKey(session)"
                      :session="session"
                      :new-session-name="newSessionName"
                      @select="selectSession"
                      @toggle-dropdown="toggleDropdown"
                      @more-actions="handleMoreActions"
                      @rename="handleRename"
                      @cancel-rename="cancleRename"
                      @update:new-session-name="newSessionName = $event"
                    />
                  </div>
                </div>
              </template>
            </template>
          </template>
        </div>
        <e-modal
          class="edit-modal"
          v-model="showRenameModal"
          :title="$t('explore.newExperienceCenter.editName')"
          :mask-closable="false"
          :closable="false"
          footer-hide
          @on-ok="handleRename"
        >
          <div style="padding: 20px 16px 10px">
            <e-input
              v-model="newSessionName"
              :placeholder="$t('explore.newExperienceCenter.inputNewTitle')"
              :maxlength="50"
              style="width: 100%"
            />
          </div>
          <div class="edit-footer">
            <e-button
              style="margin-right: 12px"
              @click="showRenameModal = false"
              >{{ $t('common.cancel') }}</e-button
            >
            <e-button
              type="primary"
              @click="handleRename"
              >{{ $t('explore.newExperienceCenter.save') }}</e-button
            >
          </div>
        </e-modal>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, h } from 'vue'
import { useI18n } from 'vue-i18n'
import { useProxy } from '@/utils/vueApis'
import { BASE_EXP_URL } from '@/utils/common'
import { axiosInstance } from '@/api/request.js'
import { queryImageSessionList, querySessionList, deleteSession, clearHistorySessions, renameSession, queryHistoryMessages } from '@/api/experience'
import { debounce } from 'lodash'
import dayjs from 'dayjs'
import HistoryItem from './historyItem.vue'
import TimeGroupHeader from './timeGroupHeader.vue'
const { t } = useI18n()
const props = defineProps({
  readOnly: Boolean,
  modelValue: {
    type: Boolean,
    default: false
  },
  currentSessionId: {
    type: Array,
    default: () => []
  },
  currentSession: {
    type: Object,
    default: () => ({})
  },
  isText: {
    type: Boolean,
    default: true
  }
})
const visualStyle = computed(() => ({
  top: props.isText ? '0' : '-83px'
}))
const emit = defineEmits(['update:modelValue', 'select-session', 'create-new-session'])
const proxy = useProxy()
const visible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})
const loading = ref(false)
const sessions = ref([])
const searchText = ref('')
const activeDropdownId = ref(null)
const showRenameModal = ref(false)
const newSessionName = ref('')
const currentEditingSession = ref(null)
const collapsedGroups = ref({
  today: false,
  yesterday: false,
  last7days: false,
  last30days: false
})
const clickRename = ref(false)
const activeRenameId = ref(null)
const toggleCollapseGroup = (group) => {
  if (collapsedGroups.value[group] === undefined) {
    collapsedGroups.value[group] = false
  }
  collapsedGroups.value[group] = !collapsedGroups.value[group]
}
const groupedSessions = computed(() => {
  const today = dayjs().startOf('day')
  const yesterday = today.subtract(1, 'day')
  const sevenDaysAgo = today.subtract(7, 'day')
  const thirtyDaysAgo = today.subtract(30, 'day')
  const result = {
    today: [],
    yesterday: [],
    last7days: [],
    last30days: [],
    byMonths: {}
  }
  const filteredList = filteredSessions.value
  filteredList.forEach((session) => {
    const updatedTime = dayjs(session.updatedTime)

    if (updatedTime.isAfter(today)) {
      result.today.push(session)
    } else if (updatedTime.isAfter(yesterday)) {
      result.yesterday.push(session)
    } else if (updatedTime.isAfter(sevenDaysAgo)) {
      result.last7days.push(session)
    } else if (updatedTime.isAfter(thirtyDaysAgo)) {
      result.last30days.push(session)
    } else {
      const yearMonth = updatedTime.format('YYYY-MM')
      if (!result.byMonths[yearMonth]) {
        result.byMonths[yearMonth] = []
      }
      result.byMonths[yearMonth].push(session)
    }
  })
  return result
})
// 返回所有月份分组，按时间倒序排序
const monthKeys = computed(() => {
  return Object.keys(groupedSessions.value.byMonths).sort().reverse()
})

const hasAnySessions = computed(() => {
  return filteredSessions.value.length > 0
})

// 过滤后的会话列表
const filteredSessions = computed(() => {
  if (!searchText.value) {
    return sessions.value.map((session) => ({
      ...session,
      showDropdown: getSessionKey(session) === activeDropdownId.value,
      renameLabel: getSessionKey(session) === activeRenameId.value && clickRename.value
    }))
  }
  const keyword = searchText.value.toLowerCase()
  return sessions.value
    .filter(
      (session) =>
        (session.sessionLabel || t('explore.newExperienceCenter.newDialog')).toLowerCase().includes(keyword) ||
        (session.inferenceName || '').toLowerCase().includes(keyword) ||
        session.inferenceNames?.some(name => name.toLowerCase().includes(keyword))
    )
    .map((session) => ({
      ...session,
      showDropdown: getSessionKey(session) === activeDropdownId.value,
      renameLabel: getSessionKey(session) === activeRenameId.value && clickRename.value
    }))
})
const domainType = computed(() => {
  if (props.isText) {
    return 'TEXT'
  } else {
    return 'VISION'
  }
})
// 获取历史会话列表
const fetchSessions = async (domainType) => {
  loading.value = true
  let res
  try {
    if (domainType == 'VISION') {
      const data = await queryImageSessionList(searchText.value || '', domainType, 'IMAGE_COMPREHENSION')
      res = data.result
    } else {
      res = await querySessionList(searchText.value || '', domainType)
    }
    sessions.value = Array.isArray(res) ? res : []
    if (props.readOnly) sessions.value = sessions.value.map(session => ({ ...session, readOnly: true }))
  } catch (error) {
    proxy.$Message.error(t('explore.newExperienceCenter.fetchHistoryFailed'))
  } finally {
    loading.value = false
  }
}
const selectSession = (session) => {
  // 计算实际会话数量
  const actualSessionCount = session.sessionIds?.length || (session.sessionId ? 1 : 0)
  emit('select-session', {
    sessionId: session.sessionIds?.[0] || session.sessionId, // 兼容旧数据结构
    sessionIds: session.sessionIds || (session.sessionId ? [session.sessionId] : []), // 新数据结构
    inferenceId: session.inferenceIds?.[0] || session.inferenceId,
    inferenceIds: session.inferenceIds || (session.inferenceId ? [session.inferenceId] : []),
    inferenceName: session.inferenceNames?.[0] || session.inferenceName,
    inferenceNames: session.inferenceNames || (session.inferenceName ? [session.inferenceName] : []),
    sessionLabel: session.sessionLabel,
    // 添加会话数量信息
    sessionCount: actualSessionCount,
    compareId: session.compareId,
    isSmartRoute: session.isSmartRoute
  })
  handleClose()
}

const confirmDelete = (session) => {
  proxy.$Modal.confirm({
    title: t('explore.newExperienceCenter.confirmDelete'),
    content: t('explore.newExperienceCenter.confirmDeleteDialog'),
    okText: t('common.confirm'),
    cancelText: t('common.cancel'),
    async onOk() {
      try {
        // 支持删除多个sessionIds
        const sessionIds = session.sessionIds || (session.sessionId ? [session.sessionId] : [])
        if (sessionIds.length > 0) {
          // 遍历删除所有sessionId
          for (const sessionId of sessionIds) {
            await deleteSession(sessionId)
          }
        }
        proxy.$Message.success(t('explore.newExperienceCenter.deleteSuccess'))
        // 检查是否删除的是当前会话
        const currentSessionId = props.currentSessionId
        // 使用getSessionKey生成当前会话的唯一标识进行比较
        const currentSessionKey = currentSessionId.join(',')
        const deletedSessionKey = getSessionKey(session)
        const isCurrentSession = currentSessionKey === deletedSessionKey
        if (isCurrentSession) {
          emit('create-new-session', {
            inferenceId: props.currentSession[0]?.inferenceId,
            inferenceName: props.currentSession[0]?.inferenceName
          })
        }
        fetchSessions(domainType.value)
      } catch (error) {
        console.error('删除会话失败:', error)
        proxy.$Message.error(t('explore.newExperienceCenter.deleteFailedRetry'))
      }
    }
  })
}

const handleClose = () => {
  visible.value = false
  window.parent.postMessage({ isShowMask: false })
  searchText.value = ''
  activeDropdownId.value = null
}

const confirmClearAll = () => {
  if (!sessions.value.some(session => !session.readOnly)) {
    proxy.$Message.info(t('explore.newExperienceCenter.noHistoryToClear'))
    return
  }

  proxy.$Modal.confirm({
    title: t('explore.newExperienceCenter.confirmClearHistory'),
    content: t(sessions.value.some(session => session.readOnly) ? 'xaActivity.clearOwnHistory' : 'explore.newExperienceCenter.clearHistoryWarning'),
    okText: t('common.confirm'),
    cancelText: t('common.cancel'),
    async onOk() {
      try {
        loading.value = true
        await clearHistorySessions('TEXT', 'TEXT')
        proxy.$Message.success(t('explore.newExperienceCenter.clearSuccess'))
        // 重新获取列表
        await fetchSessions(domainType.value)
        // 创建新的会话，保持当前选择的模型
        emit('create-new-session', {
          inferenceId: props.currentSession[0]?.inferenceId,
          inferenceName: props.currentSession[0]?.inferenceNames
        })
      } catch (error) {
        console.error('清空历史对话失败:', error)
        proxy.$Message.error(t('explore.newExperienceCenter.clearFailedRetry'))
      } finally {
        loading.value = false
      }
    }
  })
}

watch(
  () => visible.value,
  (newVal) => {
    if (newVal) {
      fetchSessions(domainType.value).then(() => {
        // 初始化所有月份的折叠状态
        monthKeys.value.forEach((month) => {
          if (collapsedGroups.value[month] === undefined) {
            collapsedGroups.value[month] = false
          }
        })
      })
    }
  }
)

watch(
  searchText,
  debounce(async (newVal) => {
    if (visible.value) {
      await fetchSessions(domainType.value)
    }
  }, 300)
)

// 处理重命名
const handleRename = async () => {
  if (!currentEditingSession.value) return
  try {
    // 使用sessionIds的第一个元素进行重命名
    const sessionId = currentEditingSession.value.sessionIds?.[0] || currentEditingSession.value.sessionId
    await renameSession(sessionId, newSessionName.value)
    proxy.$Message.success(t('explore.newExperienceCenter.renameSuccess'))
    fetchSessions(domainType.value) // 重新获取列表
    showRenameModal.value = false
  } catch (error) {
    console.error('重命名失败:', error)
    proxy.$Message.error(t('explore.newExperienceCenter.renameFailedRetry'))
  } finally {
    activeRenameId.value = null
    clickRename.value = null
  }
}
const cancleRename = () => {
  activeRenameId.value = null
  clickRename.value = null
}
const handleMoreActions = (action, session) => {
  //选中操作后关闭下拉框
  activeDropdownId.value = null
  switch (action) {
    case 'rename':
      currentEditingSession.value = session
      newSessionName.value = session.sessionLabel || t('explore.newExperienceCenter.newDialog')
      // showRenameModal.value = true
      activeRenameId.value = getSessionKey(session)
      clickRename.value = true
      break
    case 'delete':
      confirmDelete(session)
      break
  }
}

const toggleDropdown = (session) => {
  const sessionKey = getSessionKey(session)
  if (sessionKey === activeDropdownId.value) {
    activeDropdownId.value = null
  } else {
    activeDropdownId.value = sessionKey
  }
}

// 获取会话的唯一标识符，兼容新旧数据结构
const getSessionKey = (session) => {
  if (session.sessionIds && Array.isArray(session.sessionIds)) {
    return session.sessionIds.join(',') // 用逗号连接多个sessionId作为唯一key
  }
  return session.sessionId || '' // 兼容旧的sessionId字段
}

onMounted(() => {
  document.addEventListener('click', () => {
    activeDropdownId.value = null
    activeRenameId.value = null
  })
})

onUnmounted(() => {
  document.removeEventListener('click', () => {
    activeDropdownId.value = null
    activeRenameId.value = null
  })
})
</script>

<style scoped lang="scss">
.delete-btn[inert] { opacity: .45; pointer-events: none; }
.history-dialog-container {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1000;
  display: flex;
  justify-content: flex-end;

  .history-dialog-mask {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.25);
    backdrop-filter: blur(4px);
  }

  .history-dialog-wrapper {
    position: relative;
    width: 600px;
    height: 100%;
    background: #fff;
    box-shadow: -4px 0 12px rgba(0, 0, 0, 0.1);
    animation: slideIn 0.3s ease-out;

    .history-dialog {
      height: 100%;
      display: flex;
      flex-direction: column;
      padding: 50px 0 0 0;

      .history-dialog-header {
        padding: 24px;
        height: 52px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: linear-gradient(to right, rgba(238, 245, 255, 1), rgba(255, 229, 253, 0), rgba(205, 229, 255, 0.47));

        .title {
          font-size: 16px;
          font-weight: 500;
          color: #031129;
        }

        .haloe-icon-close {
          cursor: pointer;
          &:hover {
            color: #1a6aff;
          }
        }
      }

      .search-bar {
        margin: 12px 24px 12px 24px;
        height: 36px;
        display: flex;
        align-items: center;
        gap: 12px;
        .search-input {
          flex: 1;
          :deep(.haloe-input-wrapper) {
            .haloe-icon-search {
              height: 36px;
              line-height: 36px;
              color: #434f67;
            }
          }

          :deep(.haloe-input) {
            background: transparent;
            border-radius: 0 !important;
            border: none;
            border-bottom: 1px solid #e5e6eb;
            height: 36px;

            &:hover,
            &:focus {
              background: transparent;
              border: none;
              border-bottom: 1px solid #e5e6eb;
              box-shadow: none;
            }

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

        .action-buttons {
          display: flex;
          align-items: center;
          gap: 8px;

          .delete-btn {
            width: 30px;
            height: 30px;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            border-radius: 8px;
            transition: all 0.3s;

            &:hover {
              svg {
                color: #1a6aff !important;
              }
            }
          }
        }
      }

      .history-list {
        flex: 1;
        overflow-y: auto;
        overflow-x: hidden;
        padding-left: 24px;
        .loading-state {
          display: flex;
          justify-content: center;
          align-items: center;
          height: 200px;
        }

        .empty-state {
          text-align: center;
          color: #999;
          padding: 40px 0;
        }

        .time-group {
          margin-bottom: 20px;

          .time-group-content {
            transition: all 0.3s;
          }
        }
      }
    }
  }
}

@keyframes slideIn {
  from {
    transform: translateX(100%);
  }

  to {
    transform: translateX(0);
  }
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

.edit-footer {
  display: flex;
  justify-content: flex-end;
  margin: 14px 16px 8px 16px;
}
:deep(.haloe-input) {
  border: none;
  padding-right: 20%;
  font-size: 14px;
  color: rgb(31, 31, 33);
  font-weight: 500;
}
</style>

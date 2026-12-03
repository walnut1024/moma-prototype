<template>
  <div
    class="history-item"
    @click="$emit('select', session)"
  >
    <div class="history-bg">
      <div class="session-info-warpper">
        <div class="session-info">
          <div class="one-row name-row">
            <div
              class="session-title"
              v-if="!session.renameLabel"
            >
              <CheckEllipsis :content="session.sessionLabel || $t('explore.newExperienceCenter.newDialog')" />
            </div>
            <div
              class="session-title rename-title"
              v-if="session.renameLabel"
            >
              <e-input
                v-model="renameValue"
                :maxlength="20"
                show-word-limit
                placeholder=""
                size="large"
                @focus.stop
                @click.stop
                :style="inputVisualStyle"
              >
              </e-input>
              <div
                class="input-action"
                :style="inputActionStyle"
              >
                <div>
                  <img
                    src="@/assets/img/experience/yes.svg"
                    @click.stop="$emit('rename')"
                    width="16"
                  />
                </div>
                <div>
                  <img
                    src="@/assets/img/experience/no.svg"
                    @click.stop="$emit('cancel-rename')"
                    width="12"
                  />
                </div>
              </div>
            </div>
            <div
              class="session-actions"
              v-if="!session.renameLabel && !session.readOnly"
            >
              <e-dropdown
                trigger="custom"
                :visible="session.showDropdown"
                placement="bottom-end"
                @on-click="$emit('more-actions', $event, session)"
                transfer
              >
                <div
                  class="more-icon-wrapper"
                  @click.stop="$emit('toggle-dropdown', session)"
                >
                  <SvgIcon
                    name="moreModel"
                    color="#5C6A87"
                  />
                </div>
                <template #list>
                  <e-dropdown-menu>
                    <e-dropdown-item name="rename">
                      <span>{{ $t('explore.newExperienceCenter.editName') }}</span>
                    </e-dropdown-item>
                    <e-dropdown-item name="delete">
                      <span>{{ $t('explore.newExperienceCenter.deleteSession') }}</span>
                    </e-dropdown-item>
                  </e-dropdown-menu>
                </template>
              </e-dropdown>
            </div>
            <div
              class="session-time"
              v-if="!session.renameLabel"
            >
              {{ formatTime(session.updatedTime) }}
            </div>
          </div>

          <!-- inferenceName 列表 -->
          <div class="one-row">
            <div
              class="model-compare-tag"
              v-if="session.inferenceIds?.length > 1"
            >
              <span class="text-gradient">{{ $t('explore.newExperienceCenter.historyDialogModelCompare') }}</span>
            </div>
            <div
              class="model-compare-tag"
              v-else-if="session.isSmartRoute"
            >
              <span class="text-gradient">{{ $t('explore.newExperienceCenter.historyDialogSmartRoute') }}</span>
            </div>
            <div
              v-if="!session.isSmartRoute"
              class="session-model"
            >
              <span
                v-for="(name, index) in getModelNames(session)"
                :key="index"
                class="model-name-tag"
              >
                {{ name }}</span
              >
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import dayjs from 'dayjs'
import CheckEllipsis from '@/views/console/components/CheckEllipsis.vue'

const props = defineProps({
  session: {
    type: Object,
    required: true
  },
  newSessionName: {
    type: String,
    default: ''
  }
})
const emit = defineEmits(['select', 'toggle-dropdown', 'more-actions', 'rename', 'cancel-rename', 'update:newSessionName'])
const renameValue = computed({
  get: () => props.newSessionName,
  set: (val) => emit('update:newSessionName', val)
})
const inputVisualStyle = {
  width: '400px'
}
const inputActionStyle = {
  left: '83%'
}
const formatTime = (dateString) => {
  if (!dateString) return ''
  return dayjs(dateString).format('YYYY-MM-DD HH:mm:ss')
}

// 获取模型名称列表，兼容单模型与多模型数据结构
const getModelNames = (session) => {
  if (session.inferenceNames?.length) return session.inferenceNames
  return session.inferenceName ? [session.inferenceName] : []
}
</script>

<style scoped lang="scss">
.history-item {
  margin-right: 24px;
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  .session-info-warpper {
    display: flex;
    align-items: center;
    width: 100%;
    .session-img {
      display: flex;
      align-items: center;
      justify-content: center;
      margin-right: 10px;
      width: 78px;
      height: 78px;
      border: 1px solid rgb(255, 255, 255);
      border-radius: 4px;
      background-color: #fff;
    }
  }
  .session-info {
    flex: 1;
    min-width: 0;
    .one-row {
      display: flex;
      align-items: flex-start;
      &.name-row {
        justify-content: space-between;
        align-items: center;
        margin-bottom: 4px;
        height: 32px;
      }

      .session-actions {
        display: none;
      }
    }
    .session-title {
      width: 300px;
      min-width: 0;
      font-size: 14px;
      font-weight: 600;
      color: #1f1f21;
      position: relative;
      &.rename-title {
        display: flex;
        align-items: center;
        width: 100%;
        :deep(.haloe-input-wrapper) {
          height: 28px;
        }
      }
      :deep(.haloe-input-wrapper) {
        .haloe-input {
          padding: 0 20px 0 10px;
        }
      }
      .input-action {
        display: flex;
        gap: 10px;
        position: absolute;
        right: 0;
        top: 0;
        z-index: 10;
        div {
          width: 20px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
      }
    }

    .session-time {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      color: #7d7e87;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .model-compare-tag {
      margin-right: 4px;
      display: inline-block;
      height: 20px;
      border-radius: 4px;
      padding: 1px 8px;
      white-space: nowrap;
      flex-shrink: 0;
      background: linear-gradient(to right, #e8f0ff, #f5f1ff, #fbeaff) border-box !important;
    }
    .text-gradient {
      color: #6930e8;
      font-size: 12px;
    }

    .session-model {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      min-width: 0;
      margin-bottom: 0;

      .model-name-tag {
        padding: 1px 8px;
        border-radius: 4px;
        background: #eff1f7;
        font-size: 12px;
        color: #5c6a87;
        white-space: nowrap;
        transition: all 0.2s ease-in-out;
      }
    }
  }

  .session-actions {
    position: relative;
    z-index: 10;
    .more-icon-wrapper {
      width: 24px;
      height: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      border-radius: 4px;
      transition: all 0.2s ease-in-out;

      &:hover {
        svg {
          color: #1a6aff;
        }
      }

      .more-icon {
        width: 16px;
        height: 16px;
        opacity: 0;
        transition: opacity 0.2s ease-in-out;
      }
    }
  }

  &:hover {
    border: 1px solid transparent;
    border-radius: 8px;
    background-image: linear-gradient(#ffffff, #ffffff), linear-gradient(90deg, rgb(166, 196, 253), rgb(203, 133, 241));
    background-origin: border-box;
    background-clip: content-box, border-box;
    box-shadow: 0px 2px 20px 0px rgba(180, 187, 194, 0.17);

    .history-bg {
      background: linear-gradient(180deg, rgb(240, 245, 255), rgba(246, 245, 255, 0.38) 60.865%, rgba(246, 245, 255, 0) 100%);
      border-radius: 8px;
    }

    .session-actions {
      .more-icon-wrapper {
        .more-icon {
          opacity: 1;
        }
      }
    }

    .one-row {
      .session-actions {
        display: block;
      }

      .session-time {
        display: none;
      }
    }

    .session-model {
      .model-name-tag {
        background: #e8f0ff;
        color: #1a6aff;
      }
    }
  }
  .history-bg {
    padding: 12px 16px;
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
}

:deep(.haloe-dropdown-menu) {
  min-width: 120px;

  .haloe-dropdown-item {
    padding: 8px 16px;
    font-size: 14px;
    color: #333;

    &:hover {
      background-color: #f5f7fa;
    }
  }
}
</style>

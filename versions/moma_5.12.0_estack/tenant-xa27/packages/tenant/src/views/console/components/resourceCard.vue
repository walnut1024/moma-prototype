<template>
  <div
    :class="['resource-card', `status-${status}`, { 'is-active': active, clickable }]"
    @click="handleCardClick"
  >
    <span
      v-if="statusText"
      :class="['status-tag', status]"
    >
      {{ statusText }}
    </span>

    <div class="card-header">
      <div class="header-left">
        <div class="card-icon">
          <img
            v-if="iconImg"
            :src="iconImg"
            alt=""
          />
          <e-icon
            v-else
            :type="icon"
            :size="24"
            color="#1a6aff"
          />
        </div>
        <div class="title-wrap">
          <div class="title-line">
            <span class="card-name">{{ name }}</span>
            <e-tooltip
              v-if="showSwitch && switchDisabled && switchDisabledTip"
              :content="switchDisabledTip"
              placement="top"
              transfer
            >
              <button
                type="button"
                :class="['card-switch', { checked: switchValue, disabled: switchDisabled }]"
                :disabled="switchDisabled"
                @click="handleSwitch"
              >
                <span class="switch-text">{{ switchValue ? switchOpenText : switchCloseText }}</span>
                <span class="switch-dot"></span>
              </button>
            </e-tooltip>
            <button
              v-else-if="showSwitch"
              type="button"
              :class="['card-switch', { checked: switchValue, disabled: switchDisabled }]"
              :disabled="switchDisabled"
              @click="handleSwitch"
            >
              <span class="switch-text">{{ switchValue ? switchOpenText : switchCloseText }}</span>
              <span class="switch-dot"></span>
            </button>
          </div>
          <div
            v-if="description"
            class="card-desc"
          >
            {{ description }}
          </div>
        </div>
      </div>
    </div>

    <div
      v-if="infoList.length"
      class="card-info"
    >
      <div
        class="info-row"
        v-for="(item, index) in infoList"
        :key="index"
      >
        <span class="info-label">{{ item.label }}</span>
        <span class="info-value">{{ item.value }}</span>
      </div>
    </div>

    <div
      class="card-progress"
      v-if="progressLabel"
    >
      <div class="progress-header">
        <span class="progress-label">{{ progressLabel }}</span>
        <span class="progress-value">{{ progressValue }}%</span>
      </div>
      <div class="progress-bar">
        <div
          class="progress-fill"
          :style="{ width: `${Math.min(Math.max(progressValue, 0), 100)}%` }"
          :class="progressStatus"
        ></div>
      </div>
    </div>

    <div
      class="card-actions"
      v-if="actions.length"
    >
      <e-button
        v-for="(action, index) in actions"
        :key="index"
        :type="action.type || 'default'"
        size="small"
        :disabled="action.disabled"
        @click="handleAction(action.key, $event)"
      >
        <e-icon
          v-if="action.icon"
          :type="action.icon"
          size="14"
        />
        {{ action.text }}
      </e-button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  /** 资源名称 */
  name: {
    type: String,
    default: ''
  },
  /** 描述文案 */
  description: {
    type: String,
    default: ''
  },
  /** 图标类型（Haloe icon type） */
  icon: {
    type: String,
    default: 'ios-desktop'
  },
  /** 图片图标 */
  iconImg: {
    type: String,
    default: ''
  },
  /** 状态：running / stopped / error */
  status: {
    type: String,
    default: 'running',
    validator: (val) => ['running', 'stopped', 'error'].includes(val)
  },
  /** 状态文本 */
  statusText: {
    type: String,
    default: ''
  },
  /** 是否高亮展示 */
  active: {
    type: Boolean,
    default: false
  },
  /** 是否展示开关 */
  showSwitch: {
    type: Boolean,
    default: false
  },
  /** 开关当前值 */
  switchValue: {
    type: Boolean,
    default: false
  },
  /** 开关是否禁用 */
  switchDisabled: {
    type: Boolean,
    default: false
  },
  /** 开关禁用时的提示文案 */
  switchDisabledTip: {
    type: String,
    default: ''
  },
  /** 开启文案 */
  switchOpenText: {
    type: String,
    default: '开启'
  },
  /** 关闭文案 */
  switchCloseText: {
    type: String,
    default: '关闭'
  },
  /** 信息行列表 [{ label, value }] */
  infoList: {
    type: Array,
    default: () => []
  },
  /** 进度条标签 */
  progressLabel: {
    type: String,
    default: ''
  },
  /** 进度条值 0-100 */
  progressValue: {
    type: Number,
    default: 0
  },
  /** 操作按钮列表 [{ key, text, type, disabled, icon }] */
  actions: {
    type: Array,
    default: () => []
  },
  /** 是否可点击整张卡片 */
  clickable: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['action', 'switch-change', 'card-click'])

const progressStatus = computed(() => {
  if (props.progressValue >= 90) return 'danger'
  if (props.progressValue >= 70) return 'warning'
  return 'normal'
})

const handleAction = (key, event) => {
  event.stopPropagation()
  emit('action', key)
}

const handleSwitch = (event) => {
  event.stopPropagation()
  if (props.switchDisabled) return
  emit('switch-change', !props.switchValue)
}

const handleCardClick = () => {
  if (!props.clickable) return
  emit('card-click')
}
</script>

<style scoped lang="scss">
.resource-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 278px;
  height: 100%;
  padding: 24px 20px 20px;
  border-radius: 12px;
  border: 1px solid #e7ebf4;
  background: #fff;
  box-sizing: border-box;
  box-shadow: 0 8px 18px rgba(40, 56, 92, 0.08);
  transition:
    box-shadow 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s ease;

  &:hover {
    border-color: #1a6aff;
    box-shadow: 0 10px 24px rgba(26, 106, 255, 0.14);
    transform: translateY(-1px);
  }

  &.clickable {
    cursor: pointer;
  }

  .status-tag {
    position: absolute;
    top: 0;
    right: 0;
    min-width: 60px;
    height: 24px;
    padding: 0 12px;
    border-radius: 0 12px 0 12px;
    color: #fff;
    font-size: 12px;
    font-weight: 600;
    line-height: 24px;
    text-align: center;

    &.running {
      background: #13b74f;
    }

    &.stopped {
      background: #8ca2dc;
    }

    &.error {
      background: #ed4014;
    }
  }

  .card-header {
    position: relative;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;

    .header-left {
      display: flex;
      align-items: flex-start;
      min-width: 0;
      width: 100%;

      .card-icon {
        width: 28px;
        height: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-right: 10px;
        flex-shrink: 0;

        img {
          width: 28px;
          height: 28px;
          display: block;
        }
      }

      .title-wrap {
        min-width: 0;
        flex: 1;
      }

      .title-line {
        display: flex;
        align-items: center;
        min-width: 0;
        padding-right: 56px;
      }

      .card-name {
        color: #1f1f21;
        font-size: 18px;
        font-weight: 600;
        line-height: 26px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .card-desc {
        margin-top: 8px;
        color: #8a8f9f;
        font-size: 13px;
        line-height: 20px;
      }
    }
  }

  .card-switch {
    position: relative;
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    width: 58px;
    height: 22px;
    margin-left: 12px;
    padding: 0 8px;
    border: 0;
    border-radius: 11px;
    background: #b8beca;
    color: #fff;
    cursor: pointer;
    font-size: 12px;
    line-height: 22px;
    box-sizing: border-box;
    transition: background 0.2s ease;

    .switch-text {
      flex: 1;
      text-align: left;
      transform: scale(0.92);
      transform-origin: left center;
    }

    .switch-dot {
      position: absolute;
      top: 2px;
      right: 2px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #fff;
      box-shadow: 0 1px 3px rgba(23, 35, 61, 0.18);
      transition:
        right 0.2s ease,
        left 0.2s ease;
    }

    &.checked {
      background: #1a6aff;

      .switch-dot {
        right: 2px;
      }
    }

    &:not(.checked) {
      .switch-text {
        text-align: right;
      }

      .switch-dot {
        right: auto;
        left: 2px;
      }
    }

    &.disabled {
      cursor: not-allowed;
      opacity: 0.7;
    }
  }

  .card-info {
    margin-top: 18px;
    padding: 12px 20px;
    border-radius: 6px;
    background: #f6f8fc;

    .info-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 26px;
      font-size: 14px;
      line-height: 22px;

      .info-label {
        color: #5c668c;
        flex-shrink: 0;
        margin-right: 12px;
      }

      .info-value {
        color: #1f1f21;
        font-weight: 500;
        text-align: right;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  }

  .card-progress {
    margin-top: 14px;

    .progress-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 8px;

      .progress-label {
        font-size: 12px;
        color: #7d7e87;
      }

      .progress-value {
        font-size: 12px;
        font-weight: 600;
        color: #1f1f21;
      }
    }

    .progress-bar {
      height: 6px;
      background: #eff1f7;
      border-radius: 3px;
      overflow: hidden;

      .progress-fill {
        height: 100%;
        border-radius: 3px;
        transition: width 0.3s ease;

        &.normal {
          background: linear-gradient(90deg, #1a6aff, #6c5ce7);
        }

        &.warning {
          background: linear-gradient(90deg, #f7b731, #fa8c16);
        }

        &.danger {
          background: linear-gradient(90deg, #ed4014, #f5222d);
        }
      }
    }
  }

  .card-actions {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin-top: auto;
    padding-top: 16px;

    :deep(.haloe-btn) {
      width: 100%;
      min-width: 0;
      height: 32px;
      padding: 0 8px;
      border-radius: 4px;
      font-size: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
    }
  }
}
</style>

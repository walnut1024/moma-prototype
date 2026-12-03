<template>
  <div class="wrap">
    <e-tag
      style="min-width: 44px"
      dark
      :color="statusMap[type]?.color"
      >{{ statusMap[type]?.text
      }}<e-tooltip
        :content="content"
        placement="top"
        transfer
        theme="dark"
        max-width="300"
        :disabled="!content"
      >
        <template #content>
          <div
            v-if="content?.length"
            style="position: relative"
          >
            {{ content }}
          </div>
          <!-- <div v-if="helpUrl.length && content?.length && !isError">
            具体限制请参考
            <span
              class="click-item"
              style="color: #75a5ff; font-weight: 600; cursor: pointer"
              @click="onGo"
            >
              帮助中心

              <e-icon
                type="skip"
                size="14"
                style="font-weight: 600"
              >
              </e-icon>
            </span>
          </div> -->
        </template>
        <e-icon
          style="vertical-align: baseline; margin-left: 2px; cursor: pointer"
          type="info-circle"
          :size="10"
          v-if="!disabled && content && type !== 'COMPLETED'"
        >
        </e-icon>
      </e-tooltip>
    </e-tag>
  </div>
</template>
<script setup>
import { computed, useTemplateRef } from 'vue'
import { useElementHover } from '@vueuse/core'
import RefreshBtn from '@/assets/img/refresh.svg'
import RefreshLinkBtn from '@/assets/img/refresh_link.svg'

const refreshBtn = useTemplateRef('refreshBtnRef')
const isHovered = useElementHover(refreshBtn)

const refreshBtnImg = computed(() => (isHovered.value ? RefreshLinkBtn : RefreshBtn))

const props = defineProps({
  type: {
    type: String,
    default: ''
  },
  isError: {
    type: Boolean,
    default: false
  },
  content: {
    type: String,
    default: ''
  },
  statusMap: {
    type: Object,
    default: () => {}
  },
  disabled: {
    type: Boolean,
    default: true
  },
  helpUrl: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['onReload'])

const handReload = () => {
  emit('onReload')
}

const onGo = () => {
  window.open(props.helpUrl, '_blank')
}
</script>
<style lang="scss" scoped>
.wrap {
  display: flex;
  align-items: center;
  justify-content: flex-start;

  .refresh-wrap {
    cursor: pointer;
    margin-left: 2px;
    margin-right: 6px;
    margin-top: 4px;

    display: flex;
    align-items: center;
    justify-content: center;

    img {
      width: 12px;
      height: 12px;
    }

    &:hover {
      img {
        width: 14.5px;
        height: 14.5px;
      }
    }

    .text {
      color: rgb(51, 51, 51);
      font-size: 14px;
      font-weight: 400;
      line-height: 18px;
      letter-spacing: 0px;
      text-align: justify;
    }

    .tip {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }
}
</style>

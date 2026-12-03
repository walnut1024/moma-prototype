<template>
  <div class="token-calculator-container">
    <div class="token-calculator-header xa-surface">
      <div class="header-title">
        {{ $t('tokenCalculator.welcome') }}
        <span class="title-token">{{ $t('tokenCalculator.title') }}</span>
      </div>
      <div class="header-sub-title">
        {{ $t('tokenCalculator.welcome') }}
        <span class="title-token">{{ $t('tokenCalculator.subtitle') }}</span>
      </div>
    </div>
    <div class="token-calculator-content">
      <div class="content-wrapper">
        <div class="wrapper-left">
          <div
            class="change-btn click-item"
            @click="onChangeDemo"
          >
            <e-icon type="restore"> </e-icon>
            {{ $t('tokenCalculator.changeDemo') }}
          </div>
          <div class="text-part">
            <div class="text-title">
              <span class="label">{{ $t('tokenCalculator.textInput') }}</span>
              <e-dropdown
                transfer
                placement="top-start"
                @on-click="onClickModelChange"
                v-if="selectModel"
              >
                <span class="model-name">
                  {{ selectModel }}
                  <e-icon type="chevron-down"></e-icon>
                </span>
                <template #list>
                  <e-dropdown-menu>
                    <e-dropdown-item
                      :name="item"
                      v-for="item in modelList"
                      :key="item"
                      >{{ item }}</e-dropdown-item
                    >
                  </e-dropdown-menu>
                </template>
              </e-dropdown>
            </div>
            <div class="scroll-text">
              <e-input
                v-model="text"
                :placeholder="$t('tokenCalculator.inputPlaceholder')"
                type="textarea"
                @on-change="debouncedChangeText"
              >
              </e-input>
            </div>
          </div>
        </div>
        <div class="wrapper-right">
          <div class="right-content">
            <div class="right-title">{{ $t('tokenCalculator.resultTitle') }}</div>
            <div
              class="token-part"
              v-if="text"
            >
              <div class="total-result">
                <div class="data-item">
                  <div class="data-label">{{ $t('tokenCalculator.totalTokens') }}</div>
                  <div class="data-value">{{ tokenCount }}</div>
                </div>
                <div class="data-item">
                  <div class="data-label">{{ $t('tokenCalculator.charCount') }}</div>
                  <div class="data-value">{{ charCount }}</div>
                </div>
              </div>
              <div class="result-detail">
                <div class="text-detail">
                  <div class="title-part">
                    <div class="detail-title">{{ $t('tokenCalculator.textTokens') }}</div>
                    <div class="detail-value">{{ tokenCount }}</div>
                  </div>
                  <div :class="['text-detail-content', 'scroll-wrapper']">
                    <div class="token-count-preview">
                      <div
                        class="token-item"
                        v-for="(item, index) in tokenList"
                        :key="index + item"
                      >
                        {{ item }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <loading-circle
                :is-show-loading="tokenLoading"
                v-if="tokenLoading"
              />
            </div>
            <div
              class="empty-wrapper"
              v-else
            >
              <div>{{ $t('tokenCalculator.emptyLine1') }}</div>
              <div>{{ $t('tokenCalculator.emptyLine2') }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { queryTokenizerModels, queryTokenizerResult } from '@/api/tokenizer'
import { debounce } from 'lodash-es'
import { formatNumberWithCommas } from '@/views/console/constants'

const { t } = useI18n()

const demoList = [t('tokenCalculator.demo1'), t('tokenCalculator.demo2'), t('tokenCalculator.demo3')]
const text = ref(demoList[0])
const selectModel = ref('')
const modelList = ref([])
const tokenCount = ref(0)
const charCount = ref(0)
const tokenList = ref([])
const tokenLoading = ref(false)
const lastDemoIndex = ref(-1) // 用于记录上一次显示的示例索引

onMounted(() => {
  queryTokenizerModels().then((res) => {
    modelList.value = [...res.result]
    selectModel.value = res.result[0]
    getTokenizer()
  })
})

const getTokenizer = () => {
  if (text.value) {
    tokenLoading.value = true
    queryTokenizerResult({
      modelName: selectModel.value,
      text: text.value
    })
      .then((res) => {
        tokenCount.value = formatNumberWithCommas(res?.result?.tokenCount)
        charCount.value = formatNumberWithCommas(res?.result?.charCount)
        tokenList.value = res?.result?.tokens
      })
      .finally(() => (tokenLoading.value = false))
  }
}

const onClickModelChange = (name) => {
  selectModel.value = name
  getTokenizer()
}

const onChangeText = () => {
  getTokenizer()
}

const onChangeDemo = () => {
  const availableIndices = demoList.map((_, index) => index).filter((index) => index !== lastDemoIndex.value) // 过滤掉上一次的索引

  const newIndex = availableIndices[Math.floor(Math.random() * availableIndices.length)]
  lastDemoIndex.value = newIndex
  text.value = demoList[newIndex]
  getTokenizer()
}

const debouncedChangeText = debounce(onChangeText, 500)
</script>

<style scoped lang="scss">
.token-calculator-container {
  height: 100%;
  background: #f6f7fb;
  display: flex;
  flex-direction: column;
  min-height: 500px;
  .token-calculator-header {
    margin: 24px 24px var(--xa-card-gap);
    align-items: center;
    display: flex;
    flex-direction: column;
    .header-title {
      color: #1f1f21;
      font-size: 18px;
      line-height: 26px;
      font-weight: 600;
      margin-bottom: 8px;
      .title-token {
        background: linear-gradient(to right, #3568f9ff, #8b27f1ff);
        -webkit-background-clip: text;
        color: transparent;
      }
    }
    .header-sub-title {
      color: #7d7e87;
      font-weight: 400;
      font-size: 12px;
    }
  }
  .token-calculator-content {
    flex: 1 1;
    margin: 0 24px 24px 24px;
    .content-wrapper {
      display: flex;
      height: 100%;
      border-radius: var(--xa-card-radius);
      background:
        radial-gradient(98.88% 89.27% at 65% 12%, rgba(230, 251, 255, 0.2), rgba(255, 255, 255, 0) 99.025%),
        radial-gradient(126.19% 125.02% at 98% 5%, rgba(228, 229, 251, 0.2), rgba(241, 241, 254, 0.2) 99.698%),
        linear-gradient(96.06deg, rgba(205, 205, 255, 0.4) -80.689%, rgba(255, 255, 255, 0.4) -10.413%),
        linear-gradient(234.54deg, rgba(230, 223, 255, 0.6) -11.101%, rgba(231, 254, 255, 0.6) 57.054%);
      .wrapper-left {
        align-items: flex-start;
        display: flex;
        gap: 20px;
        background: #fff;
        border-radius: var(--xa-card-radius);
        flex: 1 1;
        flex-direction: column;
        flex-shrink: 0;
        padding: 24px;
        position: relative;
        .change-btn {
          position: absolute;
          right: 24px;
          font-size: 14px;
          i {
            vertical-align: middle;
          }
        }
        .text-part {
          align-items: flex-start;
          display: flex;
          gap: 16px;
          flex: 1 1;
          flex-direction: column;
          height: 0;
          width: 100%;
          .text-title {
            color: #1f1f21;
            .label {
              font-weight: 500;
              font-size: 18px;
              margin-right: 50px;
            }
            .model-name {
              font-size: 14px;
              i {
                vertical-align: baseline;
              }
            }
          }
          .scroll-text {
            flex: 1 1;
            height: 0;
            overflow: auto;
            width: 100%;
          }
        }
      }
      .wrapper-right {
        border-radius: 0 16px 16px 0;
        margin-left: -16px;
        width: 456px;
        .right-content {
          display: flex;
          flex-direction: column;
          gap: 12px;
          height: 100%;
          padding: 20px 36px 0 36px;
          .right-title {
            color: #1f1f21;
            font-weight: 600;
            font-size: 16px;
            line-height: 24px;
          }
          .token-part {
            display: flex;
            flex-direction: column;
            flex-grow: 1;
            gap: 12px;
            position: relative;
            width: 400px;
            .total-result {
              align-items: flex-start;
              background: #fff;
              display: flex;
              flex-shrink: 0;
              gap: 110px;
              height: 100px;
              padding: 20px;
              width: 400px;
              border-radius: 12px;
              .data-item {
                display: flex;
                flex-direction: column;
                gap: 12px;
                color: #1f1f21;
                font-size: 14px;
                .data-label {
                  font-weight: 400;
                }
                .data-value {
                  font-size: 20px;
                  font-weight: 500;
                }
              }
            }
            .result-detail {
              display: flex;
              flex-direction: column;
              flex-grow: 1;
              height: 0;
              background-color: #fff;
              padding: 20px;
              width: 400px;
              border-radius: 12px;
              .text-detail {
                display: flex;
                flex-direction: column;
                flex-grow: 1;
                height: 0;
                gap: 12px;
                .title-part {
                  align-items: center;
                  display: flex;
                  gap: 18px;
                  color: #1f1f21;
                  font-size: 14px;
                  .detail-value {
                    font-weight: 500;
                  }
                }
                .text-detail-content {
                  flex-grow: 1;
                  height: 0;
                  overflow-y: auto;
                  .token-count-preview {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 10px;
                    .token-item {
                      background: #e8f0ff;
                      border-radius: 4px;
                      color: #1f1f21;
                      font-size: 14px;
                      min-height: 28px;
                      padding: 2px 8px;
                      white-space: nowrap;
                    }
                  }
                }
              }
            }
          }
          .empty-wrapper {
            padding-top: 180px;
            align-items: center;
            background-color: #fff;
            border-radius: 12px;
            display: flex;
            flex-direction: column;
            flex-grow: 1;
            font-size: 14px;
            letter-spacing: 0.042px;
            line-height: 22px;
            text-align: center;
            width: 400px;
            font-weight: 400;
            color: #6f7a89;
          }
        }
      }
    }
  }
}
:deep(.haloe-input-wrapper) {
  height: 100%;
}
:deep(.haloe-input) {
  border: none;
  color: #1f1f21;
  font-size: 14px;
  font-style: normal;
  font-weight: 400;
  height: 100% !important;
  letter-spacing: 0.042px;
  line-height: 22px;
  padding: 0;
  resize: none;
  width: 100%;
  &::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }

  /* 设置滚动条轨道的样式 */
  &::-webkit-scrollbar-track {
    background: #f1f1f1;
    border-radius: 5px;
  }

  /* 设置滚动条的样式 */
  &::-webkit-scrollbar-thumb {
    background: #d5d5d5;
    border-radius: 2px;
  }

  /* 滚动条鼠标悬停时样式 */
  &::-webkit-scrollbar-thumb:hover {
    background: #999;
  }
}
</style>

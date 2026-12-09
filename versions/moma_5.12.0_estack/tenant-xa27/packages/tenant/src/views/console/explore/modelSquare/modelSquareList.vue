<template>
  <div
    ref="modelSquareRef"
    class="model-square"
    @scroll="onScroll"
  >
    <div class="model-top">
      <div class="page-content">
        <div class="top-title">
          <h1 class="market-title">{{ $t('explore.modelSquare.title') }}</h1>
          <div class="featured-controls">
            <button
              type="button"
              class="show-guide-wrap"
              :aria-expanded="!hideStatus"
              aria-controls="market-featured-models"
              @click="handleHideOrDisplay"
            >
              <e-icon :type="hideStatus ? 'chevron-down' : 'chevron-up'" />
              {{ showHideModelTips }}
            </button>
            <div
              v-show="!hideStatus"
              class="featured-pagination"
            >
              <button
                type="button"
                class="featured-arrow"
                :aria-label="$t('explore.modelSquare.previousFeaturedModel')"
                :disabled="!canCarouselPrev"
                @click="onCarouselPrev"
              >
                <e-icon type="chevron-left" />
              </button>
              <button
                type="button"
                class="featured-arrow"
                :aria-label="$t('explore.modelSquare.nextFeaturedModel')"
                :disabled="!canCarouselNext"
                @click="onCarouselNext"
              >
                <e-icon type="chevron-right" />
              </button>
            </div>
          </div>
        </div>
        <div
          v-show="!hideStatus"
          id="market-featured-models"
          class="selected-model-section"
        >
          <div class="selected-model-wrap">
            <div
              class="selected-model-track"
              :style="carouselTrackStyle"
            >
              <div
                v-for="(item, index) in selectedModelList"
                :key="item.name"
                class="selected-model-item"
                :style="{ flex: `0 0 ${carouselItemWidth}%` }"
              >
                <button
                  type="button"
                  class="selected-model-card"
                  :tabindex="index >= carouselIndex && index < carouselIndex + visibleCount ? 0 : -1"
                  @click="onClickGoDetail(item)"
                >
                  <img
                    :src="item.img2x"
                    alt=""
                  />
                  <span class="selected-model-copy">
                    <strong class="selected-model-name">{{ item.name }}</strong>
                    <span
                      v-if="modelTypeGenerateMap[item.type]"
                      class="selected-model-type"
                    >
                      {{ modelTypeGenerateMap[item.type] }}
                    </span>
                    <span class="selected-model-link">
                      {{ $t('explore.modelSquare.viewDetail') }}
                      <span aria-hidden="true">↗</span>
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
        <!-- <div class="label-list">
          class="filter-item"
          v-for="item in leftFilterList"
          :key="item.label"
        >
          <div class="filter-title">
            <e-tooltip
              v-if="item.label === 'operate'"
              :max-width="330"
              theme="light"
              placement="top-start"
            >
              <template #content>
                Function Call：{{ $t('explore.modelSquare.functionCallTooltip1') }}<br />
                {{ $t('explore.modelSquare.webSearch') }}：{{ $t('explore.modelSquare.webSearchTooltip') }}
              </template>
              <div class="title dashed">{{ item.title }}</div>
            </e-tooltip>
            <div
              v-else
              class="title"
            >
              {{ item.title }}
            </div>
          </div>
          <div class="tag">
            <div
              :class="`tag-item ${selectedFilterList.some((tag) => tag.type === item.label) ? '' : 'selected'}`"
              @click="onClearLabelTag(item.label)"
            >
              {{ $t('explore.modelSquare.all') }}
            </div>
            <div
              :class="`tag-item ${item.label} ${tag.selected ? 'selected' : ''}`"
              v-for="(tag, index) in item.tags"
              :key="index"
              @click="onClickTag(tag)"
            >
              {{ tag.name }}
            </div>
          </div>
        </div>
      </div> -->
      </div>
    </div>
    <div class="page-content card-operate">
      <div class="market-filters">
        <button
          type="button"
          class="market-control"
          :aria-expanded="filterVisible"
          aria-controls="market-filters"
          @click="filterVisible = !filterVisible"
        >
          <img
            :src="filterIcon"
            alt=""
            width="16"
            height="16"
          />
          {{ filterVisible ? $t('explore.modelSquare.hideFilter') : $t('explore.modelSquare.expandFilter') }}
          <span v-if="selectedFilterList.length">({{ selectedFilterList.length }})</span>
        </button>
        <e-dropdown
          trigger="click"
          placement="bottom-start"
          @on-click="onClickDropdownItem($event)"
          transfer
        >
          <button
            type="button"
            class="market-control"
          >
            {{ selectedFilterText }}
            <e-icon type="chevron-down" />
          </button>
          <template #list>
            <e-dropdown-menu>
              <e-dropdown-item name="update">{{ $t('explore.modelSquare.recentlyUpdated') }}</e-dropdown-item>
              <e-dropdown-item name="release">{{ $t('explore.modelSquare.recentlyReleased') }}</e-dropdown-item>
              <e-dropdown-item name="welcome">{{ $t('explore.modelSquare.mostPopular') }}</e-dropdown-item>
            </e-dropdown-menu>
          </template>
        </e-dropdown>
      </div>
      <div class="market-search">
        <span class="market-count">{{ $t('explore.modelSquare.modelCount', { count: pageInfo.totalSize }) }}</span>
        <e-input
          class="market-search-input"
          icon="search"
          v-model="keyword"
          :placeholder="$t('explore.modelSquare.searchModelPlaceholder')"
          @on-enter="onRefresh"
          @on-click="onRefresh"
        />
        <button
          type="button"
          class="market-control market-refresh"
          :disabled="listLoading"
          @click="onRefresh"
        >
          <e-icon type="restore" />
          {{ $t('callLog.refresh') }}
        </button>
      </div>
    </div>
    <div class="model-wrapper">
      <div class="page-content page-content--wrapper">
        <!-- <div class="model-sort sticky">
        <div class="filter-tags">
          <div
            class="model-total"
            v-if="modelList.length"
          >
            {{ $t('explore.modelSquare.modelCountLabel') }}
            <span style="font-weight: 600">{{ pageInfo.totalSize }}</span>
            {{ $t('explore.modelSquare.modelCountUnit') }}
          </div>
          <e-input
            class="model-search"
            size="large"
            v-model="keyword"
            :placeholder="$t('explore.modelSquare.searchModelPlaceholder')"
            icon="search"
            @on-enter="onRefresh"
            @on-click="onRefresh"
          >
          </e-input>
          <div
            ref="filterContainer"
            class="tag-selected"
          >
            <template class="filter-tag-container">
              <div
                v-for="(tag, index) in selectedFilterList.slice(0, 3)"
                :key="index"
                class="tag-item"
              >
                {{ tag.name }}
                <e-icon
                  type="close"
                  @click="onRemoveTag(tag)"
                >
                </e-icon>
              </div>
              <e-tooltip
                theme="light"
                placement="top"
                :max-width="420"
              >
                <template #content>
                  <div style="display: flex">
                    <div
                      v-for="(tag, index) in selectedFilterList.slice(3)"
                      :key="index"
                      class="tag-item"
                    >
                      {{ tag.name }}
                      <e-icon
                        type="close"
                        @click="onRemoveTag(tag)"
                      >
                      </e-icon>
                    </div>
                  </div>
                </template>
                <div
                  v-if="selectedFilterList.length > 3"
                  class="tag-item"
                >
                  + {{ selectedFilterList.length - 3 }}
                </div>
              </e-tooltip>
              <div
                class="clear-btn"
                @click="onClearAll"
                v-if="selectedFilterList.length"
                style="margin-left: 5px"
              >
                <img
                  src="@/assets/img/modelSquare/clear-icon.svg"
                  :alt="$t('explore.modelSquare.clear')"
                  class="default-icon"
                />
                {{ $t('explore.modelSquare.clear') }}
              </div>
            </template>
            <div class="filter-pop">
              <e-popconfirm
                width="675"
                placement="bottom-start"
                :visible-arrow="false"
                trigger="hover"
                transfer
              >
                <template #content>
                  <div class="pop-container">
                    <div class="label-title">{{ $t('explore.modelSquare.modelSelection') }}</div>
                    <div class="pop-label-list">
                      <div
                        class="filter-item"
                        v-for="item in leftFilterList"
                        :key="item.label"
                      >
                        <div class="filter-title">
                          <div class="title">{{ item.title }}</div>
                        </div>
                        <div class="tag">
                          <div
                            :class="`tag-item ${selectedFilterList.some((tag) => tag.type === item.label) ? '' : 'selected'}`"
                            @click="onClearLabelTag(item.label)"
                          >
                            {{ $t('explore.modelSquare.all') }}
                          </div>
                          <div
                            :class="`tag-item ${item.label} ${tag.selected ? 'selected' : ''}`"
                            v-for="(tag, index) in item.tags"
                            :key="index"
                            @click="onClickTag(tag)"
                          >
                            {{ tag.name }}
                          </div>
                        </div>
                      </div>
                    </div>
                    <e-divider />
                    <div class="label-title">
                      {{ $t('explore.modelSquare.selectedModels') }}
                      <div
                        class="clear-btn"
                        @click="onClearAll"
                        v-if="selectedFilterList.length"
                        style="margin-left: 5px"
                      >
                        <img
                          src="@/assets/img/modelSquare/clear-icon.svg"
                          :alt="$t('explore.modelSquare.clear')"
                          class="default-icon"
                        />
                        {{ $t('explore.modelSquare.clear') }}
                      </div>
                    </div>
                    <div class="pop-tag-selected">
                      <div
                        v-for="(tag, index) in selectedFilterList"
                        :key="index"
                        class="tag-item"
                      >
                        {{ tag.name }}
                        <e-icon
                          type="close"
                          @click="onRemoveTag(tag)"
                        >
                        </e-icon>
                      </div>
                    </div>
                  </div>
                </template>
                <div class="filter-btn">
                  <span class="highlight">{{ $t('explore.modelSquare.modelFilter') }}</span>
                  <e-icon
                    type="chevron-down"
                    style="margin-left: 8px; color: #1a6aff"
                  />
                </div>
              </e-popconfirm>
            </div>
          </div>
        </div>
        <div style="display: flex; align-items: center">
          <e-dropdown
            style="margin-right: 15px"
            @on-click="onClickParamsDropdown"
            transfer
          >
            {{ modelParams === t('explore.modelSquare.all') ? $t('explore.modelSquare.paramCount') : modelParams }}
            <e-icon type="chevron-down"> </e-icon>
            <template #list>
              <e-dropdown-menu>
                <e-dropdown-item
                  v-for="name in paramsDropdownListRef"
                  :name="name"
                >
                  {{ name }}
                </e-dropdown-item>
              </e-dropdown-menu>
            </template>
          </e-dropdown>
          <e-dropdown
            style="margin-right: 15px"
            @on-click="onClickPriceDropdown"
            transfer
          >
            {{ subscribeType === t('explore.modelSquare.all') ? $t('explore.modelSquare.price') : subscribeType }}
            <e-icon type="chevron-down"> </e-icon>
            <template #list>
              <e-dropdown-menu>
                <e-dropdown-item
                  v-for="name in subscribeDropdownList"
                  :name="name"
                >
                  {{ name }}
                </e-dropdown-item>
              </e-dropdown-menu>
            </template>
          </e-dropdown>
          <e-dropdown
            style="margin-right: 15px"
            @on-click="onClickContentSizeDropdown"
            transfer
          >
            {{ contentSize === t('explore.modelSquare.all') ? $t('explore.modelSquare.contextLength') : contentSize }}
            <e-icon type="chevron-down"> </e-icon>
            <template #list>
              <e-dropdown-menu>
                <e-dropdown-item
                  v-for="name in contentSizeDropdownList"
                  :name="name"
                >
                  {{ name }}
                </e-dropdown-item>
              </e-dropdown-menu>
            </template>
          </e-dropdown>
          <e-dropdown
            style="margin-right: 15px"
            @on-click="onClickDropdown"
            transfer
          >
            {{ sortType === 'updateTime' ? $t('explore.modelSquare.sortByUpdateTime') : $t('explore.modelSquare.sortByHot') }}
            <e-icon type="chevron-down"> </e-icon>
            <template #list>
              <e-dropdown-menu>
                <e-dropdown-item name="updateTime">{{ $t('explore.modelSquare.sortByUpdateTime') }}</e-dropdown-item>
              </e-dropdown-menu>
              <e-dropdown-menu>
                <e-dropdown-item name="hot">{{ $t('explore.modelSquare.sortByHot') }}</e-dropdown-item>
              </e-dropdown-menu>
            </template>
          </e-dropdown>
          <div class="icon-btn">
            <e-icon
              type="sort-up"
              size="16"
              style="letter-spacing: -6px"
              @click="handleSort('ASC')"
              :class="modelDateSortOrder === 'ASC' || heatSortOrder === 'ASC' ? 'sort-up on' : 'sort-up'"
            >
            </e-icon>
            <e-icon
              type="sort-down"
              size="16"
              style="letter-spacing: -6px"
              @click="handleSort('DESC')"
              :class="modelDateSortOrder === 'DESC' || heatSortOrder === 'DESC' ? 'sort-down on' : 'sort-down'"
            >
            </e-icon>
          </div>
          <div
            class="icon-btn"
            @click="clearParams"
          >
            <img
              src="@/assets/img/modelSquare/right-clear-icon.svg"
              :alt="$t('explore.modelSquare.clear')"
              class="clear-params"
            />
          </div>
          <div
            class="icon-btn"
            @click="onRefresh"
          >
            <e-icon
              type="restore"
              size="18"
              class="param-refresh"
            >
            </e-icon>
          </div>
        </div>
      </div> -->
        <div
          v-show="filterVisible"
          id="market-filters"
          class="model-filter"
        >
          <div class="model-title-wrap">
            <span class="model-filter-title">{{ $t('explore.modelSquare.modelFilter') }}</span>
            <img
              class="clear-filter"
              :src="clearIcon"
              alt=""
              srcset=""
              @click="clearModelFilter"
            />
          </div>
          <BaseCollapse
            :default-expand-all="true"
            multiple
            :width="260"
          >
            <BaseCollapseItem
              v-for="group in leftFilterList"
              :key="group.label"
              :name="group.label"
              :title="group.title"
            >
              <template #icon>
                <img
                  v-if="group.icon"
                  :src="group.icon"
                  alt=""
                  class="filter-group-icon"
                />
                <e-icon
                  v-else
                  type="a-setup"
                />
              </template>
              <div class="filter-tag-list">
                <e-tooltip
                  v-for="tag in group.tags"
                  :key="tag.name"
                  :content="tag.name"
                  :disabled="!tag._overflow"
                  :max-width="200"
                  theme="light"
                  placement="top"
                  transfer
                >
                  <div
                    :class="['filter-tag', { 'is-selected': tag.selected }]"
                    @click="onClickTag(tag)"
                    @mouseenter="onTagMouseEnter($event, tag)"
                  >
                    {{ tag.name }}
                  </div>
                </e-tooltip>
              </div>
            </BaseCollapseItem>
          </BaseCollapse>
        </div>
        <div class="model-list">
          <div
            :class="['right-content', 'scroll-wrapper']"
            v-if="modelList.length"
          >
            <div
              v-for="(item, index) in modelList"
              class="model-item"
              :key="index"
            >
              <ModelCard
                :model-item="item"
                :provider-display-name-map="providerDisplayNameMap"
                :enable-api-call="enableApiCall"
                :token-num="tokenNum"
                :has-init="hasInit"
                :has-voice-init="hasVoiceInit"
                :remain-voice-chart="remainVoiceChart"
                :remain-voice-duration="remainVoiceDuration"
                :has-voice-end="hasVoiceEnd"
                :is-exp-end="isExpEnd"
                @openMarketModal="openMarketModal"
                @openForbiddenModal="openForbiddenModal"
                @apiCall="onApiCall(item)"
                @model-enabled="onModelEnabled"
              />
            </div>
          </div>
          <!-- 首次加载/筛选刷新骨架屏：列表请求在途且无数据时展示，替代原先闪现的「暂无数据」空态 -->
          <div
            class="right-content skeleton-content"
            v-else-if="listLoading"
          >
            <div
              v-for="i in 12"
              :key="i"
              class="model-item"
            >
              <div class="model-card-skeleton">
                <div class="skeleton-row">
                  <div class="skeleton-block skeleton-icon"></div>
                  <div class="skeleton-block skeleton-name"></div>
                </div>
                <div class="skeleton-block skeleton-line w-60"></div>
                <div class="skeleton-block skeleton-line w-40"></div>
                <div class="skeleton-tags">
                  <div class="skeleton-block skeleton-tag"></div>
                  <div class="skeleton-block skeleton-tag"></div>
                  <div class="skeleton-block skeleton-tag"></div>
                </div>
                <div class="skeleton-block skeleton-footer"></div>
              </div>
            </div>
          </div>
          <div
            class="model-no-data"
            v-else
          >
            <img
              src="@/assets/img/noDataModel.png"
              alt="noDataModel"
            />
            <p>{{ $t('explore.common.noData') }}</p>
          </div>
        </div>
      </div>
    </div>

    <MarketingInstructionModal
      ref="marketingModalRef"
      :is-voice="isVoice"
      :new-info-alert="true"
      @updateExperienceInfo="onStartMarkingExp"
    />
    <ForbiddenReasonModal
      ref="forbiddenModalRef"
      :reason="forbiddenReason"
      @closeReminder="onCloseReminder"
    />
    <FeedBackInfo ref="feedBackInfoRef" />
    <apiMoveModal
      ref="apiMoveModalRef"
      @updateKnown="updateKnown"
    />
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, reactive, ref, computed, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { getDomainTypeLabel } from '@moma/shared'

const { t } = useI18n()
import ModelCard from './components/modelCard.vue'
import {
  queryModelLabels,
  queryModelFamilies,
  queryModelParams,
  queryModelCardList,
  queryModelAccuracies,
  queryDomainTypes,
  setApiReminder,
  queryApiReminder,
  queryModelProvider,
  queryModelFormat,
  queryModelProviderPage
} from '@/api/modelSquare'
import {
  queryIsEnableApiCall,
  queryTokenRemain,
  queryExperienceStatus,
  closeForbiddenRemind,
  queryAudioExperienceStatus,
  queryHotModel
} from '@/api/experience'
import MarketingInstructionModal from '../newExperienceCenter/components/marketingInstruction.vue'
import ForbiddenReasonModal from '../newExperienceCenter/components/ForbiddenModal.vue'
import { getContextSizeLabel, getModelParams, getContextSizeKLabel } from '@/utils'
import FeedBackInfo from '@/views/console/components/feedBackInfo'
import apiMoveModal from './components/apiMoveModal.vue'
import BaseCollapse from '@/views/console/components/BaseCollapse.vue'
import BaseCollapseItem from '@/views/console/components/BaseCollapseItem.vue'
import useUserStore from '@/store/modules/user'
import { useRoute, useRouter } from 'vue-router'
import clearIcon from '@/assets/img/experience/clear-icon.svg'
import modelSeriesIcon from '@/assets/img/experience/modelSeries.svg'
import modelInputIcon from '@/assets/img/experience/modelInput.svg'
import modelOutputIcon from '@/assets/img/experience/modelOutput.svg'
import modelProviderIcon from '@/assets/img/experience/modelProvider.svg'
import modelFuncIcon from '@/assets/img/experience/modelFunc.svg'
import firstBgIcon from '@/assets/img/experience/firstBg.png'
import firstBg2xIcon from '@/assets/img/experience/firstBg2x.png'
import firstBg3xIcon from '@/assets/img/experience/firstBg3x.png'
import secondBgIcon from '@/assets/img/experience/secondBg.png'
import secondBg2xIcon from '@/assets/img/experience/secondBg2x.png'
import secondBg3xIcon from '@/assets/img/experience/secondBg3x.png'
import thirdBgIcon from '@/assets/img/experience/thirdBg.png'
import thirdBg2xIcon from '@/assets/img/experience/thirdBg2x.png'
import thirdBg3xIcon from '@/assets/img/experience/thirdBg3x.png'
import forthBgIcon from '@/assets/img/experience/forthBg.png'
import filterIcon from '@/assets/img/modelSquare/filter.png'

const route = useRoute()
const router = useRouter()
// 左侧筛选项：icon 传自定义图片资源（SVG import 等），为空时回退到 e-icon a-setup
const leftFilterList = ref([
  {
    title: t('explore.modelSquare.modelInput'),
    label: 'input',
    icon: modelInputIcon,
    tags: []
  },
  {
    title: t('explore.modelSquare.modelOutput'),
    label: 'output',
    icon: modelOutputIcon,
    tags: []
  },
  {
    title: t('explore.modelSquare.modelSeries'),
    label: 'model-series',
    icon: modelSeriesIcon,
    tags: []
  },
  {
    title: t('explore.modelSquare.modelProvider'),
    label: 'provider',
    icon: modelProviderIcon,
    tags: []
  },
  {
    title: t('explore.modelSquare.vendorType'),
    label: 'vendor',
    icon: modelProviderIcon,
    tags: []
  }
  // {
  //   title: '模型功能',
  //   label: 'model-func',
  //   icon: modelFuncIcon,
  //   tags: [
  //     { name: t('explore.modelSquare.onlineExperience'), selected: false, type: 'operate' },
  //     { name: t('explore.modelSquare.apiCall'), selected: false, type: 'operate' },
  //     { name: t('explore.modelSquare.oneClickDeploy'), selected: false, type: 'operate' },
  //     { name: t('explore.modelSquare.oneClickTuning'), selected: false, type: 'operate' },
  //     { name: 'Function Call', selected: false, type: 'operate' },
  //     // { name: '结构化输出', selected: false, type: 'operate' },
  //     { name: t('explore.modelSquare.webSearch'), selected: false, type: 'operate' }
  //   ]
  // }
])
// 生成类型映射（模型能力维度，与领域类型 domainType 不同源）；领域类型回显走 @moma/shared modelDomain 注册表
const modelTypeGenerateMap = {
  TEXT: t('explore.modelSquare.textGeneration'),
  IMAGE: t('explore.modelSquare.imageGeneration'),
  AUDIO: t('explore.modelSquare.audioGeneration'),
  VIDEO: t('explore.modelSquare.videoGeneration'),
  MULTIMODEL: t('explore.modelSquare.multimodalGeneration')
}

// 精选模型背景图：按返回顺序依次使用，超出预设数量则回退到最后一张
const modelBgList = [
  { imgIcon: firstBgIcon, img2x: firstBg2xIcon, img3x: firstBg3xIcon },
  { imgIcon: secondBgIcon, img2x: secondBg2xIcon, img3x: secondBg3xIcon },
  { imgIcon: thirdBgIcon, img2x: thirdBg2xIcon, img3x: thirdBg3xIcon },
  { imgIcon: forthBgIcon, img2x: forthBgIcon, img3x: forthBgIcon } // forthBg 暂无 2x/3x 变体，回退 1x
]
// 精选模型卡片：初始为空，接口返回后按实际数量动态填充
const selectedModelList = ref([])

// ===== 精选模型轮播 =====
// 宽屏显示 3 个，窄屏减少列数，保持卡片文字可读
const carouselIndex = ref(0)
const visibleCount = ref(3) // 当前可见数量
// 总数为响应式：接口返回后 selectedModelList 长度变化时自动重算
const modelTotalCount = computed(() => selectedModelList.value.length)

const computeVisibleCount = () => {
  const width = modelSquareRef.value?.clientWidth ?? 0
  visibleCount.value = width < 620 ? 1 : width < 960 ? 2 : 3
  // 重置越界的 index
  if (carouselIndex.value > carouselMaxIndex.value) {
    carouselIndex.value = carouselMaxIndex.value
  }
}
// 最大可偏移数：可见数 ≥ 总数时为 0（按钮全置灰），否则为「总数 - 可见数」向上取整
const carouselMaxIndex = computed(() => {
  if (visibleCount.value >= modelTotalCount.value) return 0
  return Math.ceil(modelTotalCount.value - visibleCount.value)
})
const canCarouselPrev = computed(() => carouselIndex.value > 0)
const canCarouselNext = computed(() => carouselIndex.value < carouselMaxIndex.value)
// 每张卡片占轨道宽度的百分比
const carouselItemWidth = computed(() => 100 / visibleCount.value)
// 轨道位移百分比
const carouselTrackStyle = computed(() => ({
  transform: `translateX(-${carouselIndex.value * carouselItemWidth.value}%)`
}))
const onCarouselPrev = () => {
  if (!canCarouselPrev.value) return
  carouselIndex.value--
}
const onCarouselNext = () => {
  if (!canCarouselNext.value) return
  carouselIndex.value++
}
let onWinResize = null
onMounted(() => {
  nextTick(() => {
    computeVisibleCount()
  })
  onWinResize = () => computeVisibleCount()
  window.addEventListener('resize', onWinResize)
})
onBeforeUnmount(() => {
  if (onWinResize) {
    window.removeEventListener('resize', onWinResize)
    onWinResize = null
  }
})

const modelSquareRef = ref(null)
const filterContainer = ref(null)
const selectedFilterList = ref([])
const modelList = ref([])
const modelParamsLabel = reactive({ Label1: [], Label2: [], Label3: [], Label4: [] })
const pageInfo = reactive({
  offset: 1,
  limit: 24,
  totalPage: 0,
  totalSize: 0
})
const hasInit = ref(false)
const hasVoiceInit = ref(false)
const hasVoiceEnd = ref(true)
const remainVoiceDuration = ref(0)
const remainVoiceChart = ref(0)
const isExpEnd = ref(false)
const modelParams = ref(t('explore.modelSquare.all'))
const paramsDropdownList = [t('explore.modelSquare.all'), '<14B', '14B-32B', '33B-72B', '>72B']
const subscribeType = ref(t('explore.modelSquare.all'))
const subscribeDropdownList = [t('explore.modelSquare.all'), t('explore.modelSquare.paid'), t('explore.modelSquare.free')]
const contentSize = ref(t('explore.modelSquare.all'))
const contentSizeDropdownList = [
  t('explore.modelSquare.all'),
  t('explore.modelSquare.below16K'),
  t('explore.modelSquare.between16K64K'),
  t('explore.modelSquare.above64K')
]
const sortType = ref('updateTime')
const keyword = ref('')
const pageLoading = ref(false)
// 列表加载专用标志（只服务骨架屏渲染，与防重入守卫 pageLoading 解耦）：
// 初始为 true 覆盖首帧，queryList 在途时置 true、结束置 false；列表为空且在途 → 骨架屏
const listLoading = ref(true)
const modelDateSortOrder = ref('')
const heatSortOrder = ref('')
const enableApiCall = ref(false)
const tokenNum = ref(0)
const showApiHelp = ref(false)
const searchKey = ref('')
const hideStatus = ref(true)
const filterVisible = ref(false)
const selectedFilterText = ref(t('explore.modelSquare.recentlyUpdated'))

const mediaTypeMap = {
  AUDIO: t('explore.modelSquare.mediaAudio'),
  TEXT: t('explore.modelSquare.mediaText'),
  IMAGE: t('explore.modelSquare.mediaImage'),
  VIDEO: t('explore.modelSquare.mediaVideo')
}

const onRefresh = () => {
  pageInfo.offset = 1
  pageInfo.limit = 24
  modelList.value = []
  queryList('query')
}
const paramsDropdownListRef = computed(() => {
  const result = [t('explore.modelSquare.all')]
  if (modelParamsLabel.Label1.length > 0) {
    result.push('<14B')
  }
  if (modelParamsLabel.Label2.length > 0) {
    result.push('14B-32B')
  }
  if (modelParamsLabel.Label3.length > 0) {
    result.push('33B-72B')
  }
  if (modelParamsLabel.Label4.length > 0) {
    result.push('>72B')
  }
  return result
})
const showHideModelTips = computed(() =>
  hideStatus.value ? t('explore.modelSquare.showFeaturedModels') : t('explore.modelSquare.hideFeaturedModels')
)

const isVoice = ref(false)
const keywordSearched = ref('')
// 判断列表是否有过滤条件，用于展示推荐模型卡片
const isFilter = computed(() => {
  const isSearch = keywordSearched.value
  const isTagFilter = selectedFilterList.value.length > 0
  const isParamsFilter =
    modelParams.value !== t('explore.modelSquare.all') ||
    subscribeType.value !== t('explore.modelSquare.all') ||
    contentSize.value !== t('explore.modelSquare.all')
  return isSearch || isTagFilter || isParamsFilter
})
const providerList = ref([])
const providerDisplayNameMap = ref({})
// 服务商类型映射: providerName -> vendorType (SELF/VENDOR/INDEPENDENT)
const providerVendorTypeMap = reactive({})
const onApiCall = (modelItem) => {
  router.push({
    name: 'modelDetail',
    query: {
      modelName: modelItem.modelName,
      modelId: modelItem.modelIds?.[0] || '',
      poolId: route.query.poolId,
      scrollToApiCall: '1'
    }
  })
}
// 项目管理员开通/关闭后仅更新对应卡片状态，保留当前筛选、搜索与滚动位置。
const onModelEnabled = ({ name, enabled }) => {
  const target = modelList.value.find((item) => item.modelName === name || item.name === name)
  if (target) target.previewEnabled = enabled
}
const onPageChange = (page) => {
  pageInfo.offset = page
  queryList()
}

const onClickTag = (tag) => {
  if (pageLoading.value) return
  leftFilterList.value.map((item) => {
    item.tags.map((t) => {
      // 同时匹配 name 和 type，避免"模型输入"与"模型输出"中同名标签被联动选中
      if (t.name === tag.name && t.type === tag.type) {
        // 如果点击的是当前标签，切换选中状态
        t.selected = !t.selected
      }
      return t
    })
    return item
  })
  // 更新 selectedFilterList
  if (tag.selected) {
    // 如果当前标签被选中，添加到 selectedFilterList
    selectedFilterList.value.push({ ...tag })
  } else {
    // 如果当前标签被取消选中，从 selectedFilterList 中移除（需同时匹配 name 和 type）
    selectedFilterList.value = selectedFilterList.value.filter((s) => !(s.name === tag.name && s.type === tag.type))
  }
  onRefresh()
}
// hover 时检测文本是否溢出，溢出才显示 tooltip
const onTagMouseEnter = (e, tag) => {
  const el = e.currentTarget
  tag._overflow = el.scrollWidth > el.clientWidth
}

// 清除左侧筛选：若已有标签被选中，则清空全部选中状态并刷新
const clearModelFilter = () => {
  if (!selectedFilterList.value.length) return
  leftFilterList.value.forEach((item) => {
    item.tags.forEach((t) => {
      t.selected = false
    })
  })
  selectedFilterList.value = []
  onRefresh()
}

const handleModelEnter = () => {}

// 最近更新
const onUpdateFilter = () => {
  sortType.value = 'updateTime'
  onRefresh()
}

// 最近发布
const onReleaseFilter = () => {
  sortType.value = 'release'
  onRefresh()
}

// 最受欢迎
const onWelcomeFilter = () => {
  sortType.value = 'hot'
  onRefresh()
}

// show or hide model tips
const handleHideOrDisplay = () => {
  hideStatus.value = !hideStatus.value
}

const onClickDropdownItem = (action) => {
  switch (action) {
    case 'update':
      selectedFilterText.value = t('explore.modelSquare.recentlyUpdated')
      onUpdateFilter()
      break
    case 'release':
      selectedFilterText.value = t('explore.modelSquare.recentlyReleased')
      onReleaseFilter()
      break
    case 'welcome':
      selectedFilterText.value = t('explore.modelSquare.mostPopular')
      onWelcomeFilter()
      break
  }
}

const onRemoveTag = (tag) => {
  if (pageLoading.value) return
  // 需同时匹配 name 和 type，避免移除输入/输出组中的同名标签
  selectedFilterList.value = selectedFilterList.value.filter((s) => !(s.name === tag.name && s.type === tag.type))
  leftFilterList.value.map((item) => {
    item.tags.map((t) => {
      if (t.name === tag.name && t.type === tag.type) {
        t.selected = false
      }
      return t
    })
    return item
  })
  onRefresh()
}

const onClearLabelTag = (label) => {
  if (pageLoading.value) return
  selectedFilterList.value = selectedFilterList.value.filter((s) => s.type !== label)
  leftFilterList.value.map((item) => {
    item.tags.map((t) => {
      if (t.type === label) {
        t.selected = false
      }
      return t
    })
    return item
  })
  onRefresh()
}

const onClearAll = () => {
  leftFilterList.value.map((item) => {
    item.tags.map((t) => {
      t.selected = false
      return t
    })
    return item
  })
  selectedFilterList.value = []
  onRefresh()
}

const onClickParamsDropdown = (name) => {
  if (pageLoading.value) return
  modelParams.value = name
  onRefresh()
}

const onClickPriceDropdown = (name) => {
  if (pageLoading.value) return
  subscribeType.value = name
  onRefresh()
}

const onClickContentSizeDropdown = (name) => {
  if (pageLoading.value) return
  contentSize.value = name
  onRefresh()
}

const onClickDropdown = (name) => {
  if (pageLoading.value) return
  sortType.value = name
  modelDateSortOrder.value = ''
  heatSortOrder.value = ''
  onRefresh()
}

const clearParams = () => {
  modelParams.value = t('explore.modelSquare.all')
  subscribeType.value = t('explore.modelSquare.all')
  contentSize.value = t('explore.modelSquare.all')
  sortType.value = 'updateTime'
  modelDateSortOrder.value = ''
  heatSortOrder.value = ''
  onRefresh()
}
const getContextParams = () => {
  let contextSizeMin = null
  let contextSizeMax = null

  // 根据选中的标签名称设置 contextSizeMin 和 contextSizeMax
  switch (contentSize.value) {
    case t('explore.modelSquare.below16K'):
      contextSizeMin = null
      contextSizeMax = 16 * 1024
      break
    case t('explore.modelSquare.between16K64K'):
      contextSizeMin = 16 * 1024
      contextSizeMax = 64 * 1024
      break
    case t('explore.modelSquare.above64K'):
      contextSizeMin = 64 * 1024
      contextSizeMax = null
      break
    default:
      contextSizeMin = null
      contextSizeMax = null
  }

  return {
    contextSizeMin,
    contextSizeMax
  }
}

const getModelParamsList = () => {
  let modelParamList = []
  // 根据选中的标签名称设置模型范围
  switch (modelParams.value) {
    case '<14B':
      modelParamList = modelParamsLabel.Label1
      break
    case '14B-32B':
      modelParamList = modelParamsLabel.Label2
      break
    case '33B-72B':
      modelParamList = modelParamsLabel.Label3
      break
    case '>72B':
      modelParamList = modelParamsLabel.Label4
      break
    default:
      modelParamList = []
  }
  return modelParamList
}

const queryList = (type) => {
  if (pageLoading.value) return
  pageLoading.value = true
  listLoading.value = true
  const getFilterNames = (value) => {
    return selectedFilterList.value.filter((item) => item.type === value).map((s) => s.name.replace(t('explore.modelSquare.paramCount'), ''))
  }
  const getDomainNames = (value) => {
    return selectedFilterList.value.filter((item) => item.type === value).map((s) => s.value)
  }
  const getSupport = (value) => {
    return selectedFilterList.value.filter((item) => item.name === value).length ? true : undefined
  }

  let subscribeRequired = null
  if (subscribeType.value === t('explore.modelSquare.paid')) {
    subscribeRequired = true
  } else if (subscribeType.value === t('explore.modelSquare.free')) {
    subscribeRequired = false
  }

  const body = {
    pageNo: pageInfo.offset,
    pageSize: pageInfo.limit,
    keyword: keyword.value,
    labels: getFilterNames('label'),
    domainTypes: getDomainNames('type'),
    modelFamilies: getFilterNames('model-series'),
    modelParams: getModelParamsList(),
    tuneSupported: getSupport(t('explore.modelSquare.oneClickTuning')),
    deploySupported: getSupport(t('explore.modelSquare.oneClickDeploy')),
    apiSupported: getSupport(t('explore.modelSquare.apiCall')),
    expSupported: getSupport(t('explore.modelSquare.onlineExperience')),
    functionCallSupported: getSupport('Function Call'),
    // structuredOutputSupported: getSupport('结构化输出'),
    webSearchSupported: getSupport(t('explore.modelSquare.webSearch')),
    subscribeRequired: subscribeRequired,
    heatSortOrder: sortType.value === 'hot' ? heatSortOrder.value || 'DESC' : null,
    modelDateSortOrder: sortType.value === 'updateTime' ? modelDateSortOrder.value || 'DESC' : null,
    // modelAccuracies: getFilterNames('accuracy'),
    contextSizeMin: getContextParams().contextSizeMin,
    contextSizeMax: getContextParams().contextSizeMax,
    // 模型输入/输出/服务商：tag.name 为展示名，需取 tag.value（接口实际值）
    inputFormats: getDomainNames('input'),
    outputFormats: getDomainNames('output'),
    providerNames: getDomainNames('provider'),
    providerVendorTypes: getDomainNames('vendor')
  }
  keywordSearched.value = keyword.value
  Promise.all([queryModelCardList('GLOBAL', body), queryTokenRemain()])
    .then((res) => {
      const newList = res[0]?.dataRows.map((item) => {
        const vendorTagMap = {
          SELF: t('llmProvider.providerForm.label.selfModel'),
          VENDOR: t('llmProvider.providerForm.label.largeModelVendor'),
          INDEPENDENT: t('llmProvider.providerForm.label.independentProvider')
        }
        const vendorTags = (item.vendorTypes || []).map((vt) => ({ text: vendorTagMap[vt] || vt, type: 'vendor' }))
        return {
          name: item.modelName,
          tags: [
            { text: item.expSupported ? t('explore.modelSquare.onlineExperience') : '', type: 'recommend' },
            { text: getDomainTypeLabel(t, item.domainType, ''), type: 'type' },
            ...item.modelLabels.map((label) => ({ text: label, type: 'label' })),
            ...vendorTags,
            { text: item.modelFamily || '', type: 'model-series' },
            { text: item.modelParams?.toUpperCase() || '', type: 'params' },
            { text: item.subscribeRequired ? t('explore.modelSquare.paid') : t('explore.modelSquare.free'), type: 'price' },
            // { text: item.modelAccuracy || '', type: 'accuracy' },
            { text: getContextSizeKLabel(item.contextSize) || '', type: 'contentSize' }
          ],
          desc: item.modelDesc,
          updatedTime: item.modelDate,
          operate:
            (item.tuneReady ? t('explore.modelSquare.train') : '') +
            (item.tuneReady && item.deployReady ? '/' : '') +
            (item.deployReady ? t('explore.modelSquare.deploy') : ''),
          hotNum: item.heat,
          providers: item.providers || [],
          ...item
        }
      })
      if (type === 'init') {
        modelList.value = newList
      } else {
        modelList.value = [...modelList.value, ...newList]
      }
      pageInfo.totalSize = res[0].totalSize
      pageInfo.totalPage = Math.ceil(pageInfo.totalSize / pageInfo.limit)
      tokenNum.value = res[1]?.result
    })
    .finally(() => {
      pageInfo.offset++
      pageLoading.value = false
      listLoading.value = false
    })
}

const handleSort = (sort) => {
  if (sortType.value === 'updateTime') {
    modelDateSortOrder.value = modelDateSortOrder.value === sort ? '' : sort
  }
  if (sortType.value === 'hot') {
    heatSortOrder.value = heatSortOrder.value === sort ? '' : sort
  }
  onRefresh()
}

const getEnableApiCall = () => {
  queryIsEnableApiCall().then((res) => {
    enableApiCall.value = res?.result
  })
}

const marketingModalRef = ref(null)
const forbiddenModalRef = ref(null)
const forbiddenReason = ref(1)
const feedBackInfoRef = ref(null)
const apiMoveModalRef = ref(null)
const queryToken = () => {
  queryTokenRemain().then((res) => {
    tokenNum.value = res.result
  })
}
const updateKnown = () => {
  setApiReminder('API_CHANGE')
  apiMoveModalRef.value.isModalVisible = false
}
// userInfo.isCustomer
const userInfo = useUserStore().userInfo
const setUserAlertInfo = (result) => {
  // init为 false
  if (!result?.init) {
    if (result?.isCustomer) {
      marketingModalRef.value.isModalVisible = true
      if (result.isNew) {
        marketingModalRef.value.newInfoAlert = true
      } else {
        marketingModalRef.value.regularAlert = true
      }
    } else {
      // isCustomer 为 false  知道了
      feedBackInfoRef.value.isModalVisible = true
    }
  }
}
const openMarketModal = (value) => {
  if (userInfo.isCustomer) {
    isVoice.value = value
    marketingModalRef.value.isModalVisible = true
  } else {
    feedBackInfoRef.value.isModalVisible = true
  }
}
const openForbiddenModal = () => {
  forbiddenModalRef.value.isModalVisible = true
}
const getMarketingInfo = () => {
  pageLoading.value = true
  queryExperienceStatus()
    .then(async (res) => {
      if (res?.result) {
        isExpEnd.value = res.result.expEnd || false
        hasInit.value = res?.result?.init
        const voiceRes = await queryAudioExperienceStatus()
        hasVoiceInit.value = voiceRes.result?.[0].init
        hasVoiceEnd.value = voiceRes.result?.[0].expEnd || false
        remainVoiceChart.value = voiceRes.result?.find((item) => {
          return item.expType == 'TTS'
        })?.remainCharacters
        remainVoiceDuration.value = voiceRes.result?.find((item) => {
          return item.expType == 'ASR'
        })?.remainDuration

        marketingModalRef.value.newInfoAlert = true
        // 没有体验，弹窗提醒
        if (res?.result?.init) {
          // 禁止体验
          if (res.result.expEnd && !res.result.reminded && res.result.isCustomer) {
            forbiddenReason.value = res.result.forbiddenReason
            if (forbiddenReason.value === 1 || forbiddenReason.value === 2) {
              forbiddenModalRef.value.isModalVisible = true
            }
          }
        }
      }
    })
    .finally(async () => {
      pageLoading.value = false
      const isRemind = await queryApiReminder()
      if (!isRemind.apiChange) {
        apiMoveModalRef.value.isModalVisible = true
      }
    })
}

const onStartMarkingExp = () => {
  marketingModalRef.value.isModalVisible = false
  getMarketingInfo()
  onRefresh()
}

const onCloseReminder = () => {
  closeForbiddenRemind()
    .then((res) => {
      forbiddenModalRef.value.isModalVisible = false
    })
    .finally(() => {
      forbiddenModalRef.value.isModalVisible = false
    })
}

const onScroll = (event) => {
  const target = event.target
  if (filterContainer.value) {
    if (target.scrollTop > 350) {
      filterContainer.value.classList.add('hide-filter')
    } else {
      filterContainer.value.classList.remove('hide-filter')
    }
  }
  const scrollDistance = target.scrollHeight - target.scrollTop - target.clientHeight

  // 当滚动条距离底部小于某个值时，加载数据
  if (scrollDistance < 10 && pageInfo.totalPage >= pageInfo.offset) {
    queryList('query')
  }
}

const onClickGoDetail = (item) => {
  router.push({
    name: 'modelDetail',
    query: {
      modelName: item.name,
      modelId: item.modelIds?.[0] || '',
      poolId: route.query.poolId // ← 补上这个
    }
  })
}

onMounted(() => {
  const body = {
    pageNo: 1,
    pageSize: 4,
    keyword: '',
    labels: [],
    domainTypes: [],
    modelFamilies: [],
    modelParams: [],
    heatSortOrder: 'DESC',
    modelDateSortOrder: null,
    // modelAccuracies: getFilterNames('accuracy'),
    contextSizeMin: null,
    contextSizeMax: null,
    // 模型输入/输出/服务商：tag.name 为展示名，需取 tag.value（接口实际值）
    inputFormats: [],
    outputFormats: [],
    providerNames: [],
    subscribeRequired: null
  }
  queryHotModel('GLOBAL', body).then((res) => {
    // 按接口返回的实际数量动态填充卡片，返回几个展示几个
    const rows = res?.dataRows || []
    selectedModelList.value = rows.map((row, index) => {
      const bg = modelBgList[index] || modelBgList[modelBgList.length - 1]
      return {
        ...bg,
        name: row.modelName || '',
        type: row.domainType || ''
      }
    })
    // 数据更新后总数可能变小，重置 index 避免越界
    carouselIndex.value = 0
  })
  queryModelFamilies().then((res) => {
    const priorityLabels = ['DeepSeek', '豆包', 'Kimi', 'MiniMax', 'GLM', '腾讯混元']
    const priorityItems = []
    const middleItems = []
    const otherItems = []
    res.forEach((item) => {
      if (!item.label) {
        otherItems.push(item)
      } else if (item.label === '其他') {
        otherItems.push(item)
      } else if (priorityLabels.some((label) => label.toLowerCase() === item.label.toLowerCase())) {
        priorityItems.push(item)
      } else {
        middleItems.push(item)
      }
    })
    // 优先项按 occurrences 降序，中间项保持原序（接口已按 occurrences 降序），其他放最后
    priorityItems.sort((a, b) => b.occurrences - a.occurrences)
    const sortedRes = [...priorityItems, ...middleItems, ...otherItems]
    leftFilterList.value[2].tags = sortedRes.map((item) => ({
      name: item.label,
      selected: false,
      type: 'model-series'
    }))
  })
  queryModelProvider().then((res) => {
    const nameMap = {}
    res.forEach((item) => {
      if (item.providerName) nameMap[item.providerName] = item.displayName
    })
    providerDisplayNameMap.value = nameMap
    console.log(providerDisplayNameMap.value)

    leftFilterList.value[3].tags = res.map((item) => {
      // 同步存储服务商类型映射
      if (item.providerVendorType) {
        providerVendorTypeMap[item.providerName] = item.providerVendorType
      }
      return {
        name: item.displayName,
        value: item.providerName,
        selected: false,
        type: 'provider'
      }
    })
    // 收集厂商类型去重，填充「厂商类型」筛选组
    const vendorTagMap = {
      SELF: t('llmProvider.providerForm.label.selfModel'),
      VENDOR: t('llmProvider.providerForm.label.largeModelVendor'),
      INDEPENDENT: t('llmProvider.providerForm.label.independentProvider')
    }
    const vendorSet = new Set()
    res.forEach((item) => {
      if (item.providerVendorType) vendorSet.add(item.providerVendorType)
    })
    leftFilterList.value[4].tags = [...vendorSet].map((vt) => ({
      name: vendorTagMap[vt] || vt,
      value: vt,
      selected: false,
      type: 'vendor'
    }))
  })
  queryModelFormat().then((res) => {
    leftFilterList.value[0].tags = res.inputFormats.map((item) => ({
      name: mediaTypeMap[item],
      value: item,
      selected: false,
      type: 'input'
    }))
    leftFilterList.value[1].tags = res.outputFormats.map((item) => ({
      name: mediaTypeMap[item],
      value: item,
      selected: false,
      type: 'output'
    }))
  })
  queryModelParams().then((res) => {
    for (const element of res) {
      let number
      if (!element.label) continue
      if (element.label.toUpperCase().includes('M')) {
        modelParamsLabel.Label1.push(element.label)
      } else if (element.label.includes('*')) {
        const parts = element.label.split('*')
        number = parseFloat(parts[0]) * parseFloat(parts[1].replace('B', ''))
      } else {
        number = parseFloat(element.label.toUpperCase().replace('B', ''))
      }
      if (number !== undefined) {
        if (number < 14) {
          modelParamsLabel.Label1.push(element.label)
        } else if (number <= 32) {
          modelParamsLabel.Label2.push(element.label)
        } else if (number <= 72) {
          modelParamsLabel.Label3.push(element.label)
        } else if (number > 72) {
          modelParamsLabel.Label4.push(element.label)
        } else {
          continue
        }
      }
    }
  })
  queryList('init')
  getEnableApiCall()

  getMarketingInfo()
})
</script>

<style scoped lang="scss">
.model-square {
  height: calc(100vh - 50px);
  overflow-y: auto;
  position: relative;
  isolation: isolate;
  background: var(--xa-card-background);

  &::before,
  &::after {
    position: absolute;
    z-index: -1;
    inset: 0 0 auto;
    pointer-events: none;
    content: '';
  }

  &::before {
    height: 280px;
    background: radial-gradient(ellipse at 30% 0%, #e4edff 0%, transparent 66%), radial-gradient(ellipse at 76% 0%, #ebe3fc 0%, transparent 67%);
    mask-image: linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.86) 34%, transparent 100%);
  }

  &::after {
    height: 112px;
    background: radial-gradient(circle, rgba(68, 80, 148, 0.16) 0.4px, transparent 0.85px) 0 0 / 5px 5px;
    mask-image: linear-gradient(to bottom, #000, rgba(0, 0, 0, 0.46) 34%, transparent);
  }
  // 内容限宽居中，两侧留白
  .page-content {
    margin: 0 auto;
    padding: 0 24px;
    box-sizing: border-box;
    width: 100%;
  }
  .model-top {
    padding-top: 24px;
    .top-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      min-height: 36px;
      margin-bottom: 20px;
    }
    .market-title {
      margin: 0;
      color: #1f1f21;
      font-size: 24px;
      font-weight: 600;
      line-height: 32px;
    }
    .top-tip {
      font-size: 14px;
      color: #3e3f43;
      margin-bottom: 24px;
    }
    .label-list {
      .filter-item {
        display: flex;
        margin-bottom: 10px;
        margin-top: 16px;
      }
      .filter-title {
        min-width: 82px;
        text-align: left;
        font-size: 14px;
        .title {
          color: #7d7e87;
        }
      }
      .dashed {
        border-bottom: 1px dashed #7d7e87;
      }
      .tag {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        width: fit-content;
        word-break: break-all;

        .tag-item {
          padding: 4px 8px;
          width: fit-content;
          border-radius: 4px;
          cursor: pointer;
          color: #3e3f43;
          &:hover {
            color: #4787ff;
          }
          &.selected {
            font-weight: 500;
            color: #1a6aff;
            background: #dce8ff;
          }
        }
      }
    }
  }
  .model-sort {
    &.sticky {
      position: sticky;
      top: 0px;
      z-index: 10;
      background: #f6f7fb;
      backdrop-filter: blur(8px);
      transition: box-shadow 0.3s ease;
    }
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 14px;
    color: #1f1f21;
    padding: 0 30px;
    height: 76px;
    .filter-tags {
      display: flex;
      align-items: center;
      .model-total {
        margin-right: 10px;
      }
      .model-search {
        width: 240px;
        margin-right: 10px;
      }
      .tag-selected {
        display: flex;
        align-items: center;
        &.hide-filter {
          .filter-tag-container {
            display: none;
          }
          .filter-pop {
            display: flex;
          }
        }
        .filter-tag-container {
          display: contents;
        }
        .tag-item {
          margin-right: 5px;
          padding: 3px 8px;
          border-radius: 4px;
          line-height: 18px;
          background: #fff;
          font-size: 12px;
          font-weight: 500;
          color: #2f2f2f;
        }
        .clear-btn {
          display: flex;
          gap: 5px;
          cursor: pointer;
          line-height: 21px;
          font-size: 12px;
          color: #5c6a87;
        }
        .filter-pop {
          display: none;
          .filter-btn {
            width: 135px;
            height: 36px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 9px 13px;
            border-radius: 4px;
            border: 1px solid transparent;
            background-image: linear-gradient(#fff, #fff), linear-gradient(to right, rgba(26, 106, 255, 0.5), rgba(152, 9, 227, 0.5));
            background-origin: border-box;
            background-clip: padding-box, border-box;
            .highlight {
              font-weight: 500;
              font-size: 14px;
              background: linear-gradient(to right, rgb(26, 106, 255), rgb(152, 28, 248));
              -webkit-background-clip: text;
              background-clip: text;
              color: transparent;
              font-weight: bold;
              padding: 0 2px;
            }
          }
          .label-list {
            .filter-item {
              display: flex;
              margin-bottom: 10px;
              margin-top: 16px;
            }
            .filter-title {
              min-width: 82px;
              text-align: left;
              font-size: 14px;
              .title {
                color: #7d7e87;
              }
            }
            .tag {
              display: flex;
              flex-wrap: wrap;
              gap: 8px;
              width: fit-content;
              word-break: break-all;

              .tag-item {
                padding: 4px 8px;
                width: fit-content;
                border-radius: 4px;
                cursor: pointer;
                color: #3e3f43;
                &:hover {
                  color: #4787ff;
                }
                &.selected {
                  font-weight: 500;
                  color: #1a6aff;
                  background: #dce8ff;
                }
              }
            }
          }
        }
      }
    }
    i {
      cursor: pointer;
      vertical-align: baseline;
      &:hover {
        color: #1a6aff;
      }
    }
    .sort-up,
    .sort-down {
      color: rgb(151, 151, 151);
      &.on {
        color: #1a6aff;
      }
    }
    .clear-params {
      width: 16px;
      display: inline-block;
    }
    .param-refresh {
      color: rgb(151, 151, 151);
    }
    .icon-btn {
      width: 32px;
      height: 32px;
      display: flex;
      justify-content: center;
      align-items: center;
      border-radius: 4px;
      cursor: pointer;
      &:hover {
        background: #eff1f7;
        .clear-params {
          content: url('@/assets/img/modelSquare/right-clear-icon-hover.svg');
        }
        .param-refresh {
          color: #1a6aff;
        }
      }
      .sort-down {
        margin-right: 5px;
      }
    }
  }
  .model-list {
    flex: 1;
    min-width: 0;
    padding-bottom: 24px;
    container-type: inline-size;

    .right-content {
      display: grid;
      gap: 20px;
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    :deep(.model-card) {
      padding: 16px 20px;
      border: 1px solid #e6e8ed;
      border-radius: 16px;
      min-height: 170px;

      &:hover {
        transform: none;
        box-shadow: 0 8px 28px rgba(33, 72, 145, 0.09);
      }

      .card-title {
        margin-bottom: 8px;
      }

      .model-icon,
      .model-icon-placeholder {
        width: 36px;
        height: 36px;
      }

      .card-desc {
        font-size: 13px;
      }

      .card-providers,
      .card-vendor {
        margin-bottom: 6px;
      }

      .model-context-wrap {
        align-items: center;
        justify-content: flex-start;
        flex-wrap: wrap;
        gap: 6px 12px;
        margin-top: auto;
        min-height: 30px;
        padding-bottom: 0;
        color: #626d81;
        font-size: 12px;
      }

      .model-context {
        column-gap: 6px;
      }

      .top-right-hot {
        color: #626d81;
        font-size: 12px;
      }

      .card-btns {
        display: flex;
        left: 20px;
        right: 20px;
        bottom: 12px;
        opacity: 0;
        pointer-events: none;
      }

      &:is(:hover, :focus-within):has(.card-btns > *) {
        .card-btns {
          opacity: 1;
          pointer-events: auto;
        }

        .model-context-wrap {
          visibility: hidden;
        }
      }
    }

    // 骨架屏：复用卡片网格布局，块元素统一走 shimmer 动画
    .skeleton-content {
      .model-card-skeleton {
        min-height: 170px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 16px 20px;
        border: 1px solid #e6e8ed;
        border-radius: 16px;
        .skeleton-row {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .skeleton-icon {
          width: 28px;
          height: 28px;
          border-radius: 6px;
        }
        .skeleton-name {
          width: 130px;
          height: 16px;
          border-radius: 4px;
        }
        .skeleton-line {
          height: 12px;
          border-radius: 4px;
        }
        .w-60 {
          width: 60%;
        }
        .w-40 {
          width: 40%;
        }
        .skeleton-tags {
          display: flex;
          gap: 8px;
        }
        .skeleton-tag {
          width: 56px;
          height: 20px;
          border-radius: 10px;
        }
        .skeleton-footer {
          margin-top: auto;
          width: 100%;
          height: 28px;
          border-radius: 6px;
        }
        .skeleton-block {
          background: linear-gradient(90deg, #f0f1f5 25%, #e7e9f0 37%, #f0f1f5 63%);
          background-size: 400% 100%;
          animation: model-square-skeleton 1.2s ease infinite;
        }
      }
    }
    .model-no-data {
      display: flex;
      flex-direction: column;
      align-items: center;
      img {
        margin-top: 100px;
        width: 300px;
      }
      p {
        font-size: 14px;
        color: #1f1f21;
        margin-top: 10px;
      }
    }
    @keyframes model-square-skeleton {
      0% {
        background-position: 100% 0;
      }
      100% {
        background-position: 0 0;
      }
    }
  }
}

@container (width < 960px) {
  .model-square .model-list .right-content {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@container (width < 620px) {
  .model-square .model-list .right-content {
    grid-template-columns: minmax(0, 1fr);
  }
}

:deep(.haloe-search .haloe-input) {
  height: 36px;
  font-size: 14px;
  border-radius: 16px;
}
:deep(.haloe-search .haloe-input-prefix i) {
  line-height: 36px;
}
.pop-container {
  padding: 12px 4px;
  .label-title {
    display: flex;
    font-weight: 500;
    font-size: 16px;
    color: #2f2f2f;
    font-family: 思源黑体;
    line-height: 23px;
    .clear-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
      line-height: 21px;
      font-size: 12px;
      font-weight: 400;
      color: #5c6a87;
    }
  }
  .pop-label-list {
    .filter-item {
      display: flex;
      margin-bottom: 10px;
      margin-top: 16px;
    }
    .filter-title {
      min-width: 82px;
      text-align: left;
      font-size: 14px;
      .title {
        color: #7d7e87;
      }
    }
    .tag {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      width: fit-content;
      word-break: break-all;

      .tag-item {
        padding: 4px 8px;
        width: fit-content;
        border-radius: 4px;
        cursor: pointer;
        color: #3e3f43;
        &:hover {
          color: #4787ff;
        }
        &.selected {
          font-weight: 500;
          color: #1a6aff;
          background: #dce8ff;
        }
      }
    }
  }
  .pop-tag-selected {
    display: flex;
    flex-wrap: wrap;
    gap: 9px;
    margin-top: 16px;
    .tag-item {
      padding: 3px 8px;
      border-radius: 4px;
      line-height: 18px;
      background: #dce8ff;
      font-size: 12px;
      font-weight: 500;
      color: #1a6aff;
    }
  }
}
@media (min-width: 1660px) {
  .model-square {
    .model-top {
      .label-list {
        max-width: 1440px;
      }
    }
    .model-sort {
      max-width: 1440px;
      padding: 0;
    }
  }
}
.model-wrapper .page-content--wrapper {
  display: flex;
  align-items: flex-start;
  gap: 20px;
}

.model-filter {
  flex: 0 0 260px;
  max-width: 100%;
}

@media (max-width: 900px) {
  .model-wrapper .page-content--wrapper {
    display: block;
  }

  .model-filter {
    margin-bottom: 16px;
  }
}

// 折叠面板内标签：一行排多个，排不满自动换行，滚动交给左侧整体
.filter-tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  // e-tooltip 包裹层需有盒模型尺寸，tooltip 才能正确定位锚点
  :deep(.haloe-tooltip-rel) {
    display: inline-block;
    width: 100px;
    max-width: 100%;
    vertical-align: top;
  }
  .filter-tag {
    width: 100%;
    padding: 4px 12px;
    border: 1px solid #d6d8df;
    border-radius: 12px;
    font-size: 12px;
    line-height: 18px;
    color: #3e3f43;
    background: #fff;
    cursor: pointer;
    box-sizing: border-box;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-align: center;
    transition:
      color 0.2s ease,
      border-color 0.2s ease,
      background-color 0.2s ease;
    &:hover {
      color: #337dff;
      border-color: #337dff;
      background: #ecf3ff;
    }
    &.is-selected {
      color: #337dff;
      border-color: #337dff;
      background: #ecf3ff;
      font-weight: 500;
    }
  }
}
// 自定义图标（图片形式）：与 BaseCollapseItem 内置图标尺寸保持一致
.filter-group-icon {
  width: 16px;
  height: 16px;
  object-fit: contain;
  display: block;
}
.model-filter-title {
  color: rgba(51, 51, 51, 1);
  font-family: PingFang SC;
  font-style: Medium;
  font-size: 16px;
  font-weight: 500;
  line-height: 18px;
  margin-right: 12px;
  letter-spacing: 0px;
  text-align: justify;
}
.model-title-wrap {
  margin-bottom: 8px;
}

.clear-filter {
  cursor: pointer;
}

.model-square .card-operate {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.market-filters,
.market-search,
.featured-controls,
.featured-pagination {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.market-search {
  flex: 0 1 460px;
}

.market-search-input {
  flex: 1;
  min-width: 130px;

  :deep(.haloe-input) {
    height: 36px;
    border-radius: 4px;
  }
}

.market-count {
  color: #626d81;
  font-size: 12px;
  white-space: nowrap;
}

.market-control,
.show-guide-wrap,
.featured-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid #d6d8e0;
  border-radius: 4px;
  background: #fff;
  color: #333946;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}

.market-control:hover,
.show-guide-wrap:hover,
.featured-arrow:not(:disabled):hover {
  background: #f3f5f9;
}

.market-refresh {
  border-color: transparent;
  background: #eff1f7;
}

.show-guide-wrap {
  border-color: transparent;
}

.featured-arrow {
  width: 32px;
  min-height: 32px;
  padding: 0;

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
}

.selected-model-section {
  margin-bottom: 20px;
}

.selected-model-wrap {
  overflow: hidden;
  margin-inline: -10px;
}

.selected-model-track {
  display: flex;
  transition: transform 0.3s ease;
}

.selected-model-item {
  box-sizing: border-box;
  min-width: 0;
  padding-inline: 10px;
}

.selected-model-card {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  height: 160px;
  padding: 16px;
  overflow: hidden;
  border: 0;
  border-radius: 16px;
  background: #26324f;
  color: #fff;
  text-align: start;
  cursor: pointer;

  &::before {
    position: absolute;
    inset: 0;
    z-index: 1;
    background: linear-gradient(90deg, rgba(16, 22, 52, 0.66), rgba(16, 22, 52, 0.18));
    content: '';
  }

  &:hover {
    box-shadow: 0 8px 28px rgba(33, 72, 145, 0.12);
  }

  &:focus-visible {
    outline-offset: -3px;
  }

  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.selected-model-copy {
  position: relative;
  z-index: 1;
  display: grid;
  justify-items: start;
  gap: 6px;
  width: 100%;
}

.selected-model-name {
  max-width: 100%;
  overflow: hidden;
  font-size: 20px;
  font-weight: 600;
  line-height: 26px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selected-model-type {
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 12px;
  background: rgba(16, 22, 52, 0.22);
  font-size: 12px;
  line-height: 19px;
}

.selected-model-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
</style>

<style lang="scss">
// 全局：filter-tag tooltip 浮层 transfer 到 body，长串内容需换行避免撑破背景
.haloe-tooltip-light .haloe-tooltip-inner {
  max-width: 200px;
  word-break: break-all;
  white-space: normal;
}
</style>

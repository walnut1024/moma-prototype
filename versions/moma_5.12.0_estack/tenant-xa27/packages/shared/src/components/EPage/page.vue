<template>
  <!-- 简洁模式 -->
  <div
    :class="simpleWrapperClasses"
    v-if="simple"
  >
    <div :class="simplePrevClasses">
      <a @click.stop="prev">
        <e-icon
          :size="14"
          type="chevron-left"
        >
        </e-icon>
      </a>
    </div>
    <e-select
      v-model="currentPageStr"
      :size="isSmall ? 'small' : 'middle'"
      :options="pageNumOptions"
      :transfer="transfer"
      :transfer-class-name="transferClassName"
      @on-change="onPage"
    >
      <e-option
        v-for="item in pageNumOptions"
        :key="item"
        :label="item + '/' + allPages"
        :value="item"
      >
        {{ item }}
      </e-option>
    </e-select>
    <div :class="simpleNextClasses">
      <a @click.stop="next">
        <e-icon
          :size="14"
          type="chevron-right"
        >
        </e-icon>
      </a>
    </div>
  </div>

  <div
    :class="wrapperClasses"
    v-else
  >
    <options
      v-if="!isSmall"
      :page-size="currentPageSize"
      :page-size-opts="pageSizeOpts"
      :total="total"
      :show-total="showTotal"
      :show-sizer="showSizer"
      @on-size="onSize"
      :transfer="transfer"
      :transfer-class-name="transferClassName"
    ></options>
    <ul class="haloe-page__list">
      <li
        :class="prevClasses"
        @click.stop="prev"
      >
        <a
          ><e-icon
            :size="14"
            type="chevron-left"
          >
          </e-icon
        ></a>
      </li>
      <!--第一个页-->
      <li
        title="1"
        :class="[prefixCls + '-item', { [`${prefixCls}-item-active`]: currentPage === 1 }]"
        @click.stop="changePage(1)"
      >
        <a>1</a>
      </li>
      <!--快速前进5页-->
      <li
        v-if="currentPage > 5"
        :class="[prefixCls + '-item', prefixCls + '-item-jump-prev']"
        @click.stop="fastPrev"
      >
        <i class="haloe-icon haloe-icon-chevron-left"></i>
        <i class="haloe-icon haloe-icon-more"></i>
      </li>
      <!--如果当前页是第5页，这里显示第二页-->
      <li
        :title="currentPage - 3"
        v-if="currentPage === 5"
        :class="[prefixCls + '-item']"
        @click.stop="changePage(currentPage - 3)"
      >
        <a>{{ currentPage - 3 }}</a>
      </li>
      <li
        :title="currentPage - 2"
        v-if="currentPage - 2 > 1"
        :class="[prefixCls + '-item']"
        @click.stop="changePage(currentPage - 2)"
      >
        <a>{{ currentPage - 2 }}</a>
      </li>
      <li
        :title="currentPage - 1"
        v-if="currentPage - 1 > 1"
        :class="[prefixCls + '-item']"
        @click.stop="changePage(currentPage - 1)"
      >
        <a>{{ currentPage - 1 }}</a>
      </li>
      <li
        :title="currentPage"
        v-if="currentPage != 1 && currentPage != allPages"
        :class="[prefixCls + '-item', prefixCls + '-item-active']"
      >
        <a>{{ currentPage }}</a>
      </li>
      <li
        :title="currentPage + 1"
        v-if="currentPage + 1 < allPages"
        :class="[prefixCls + '-item']"
        @click.stop="changePage(currentPage + 1)"
      >
        <a>{{ currentPage + 1 }}</a>
      </li>
      <li
        :title="currentPage + 2"
        v-if="currentPage + 2 < allPages"
        :class="[prefixCls + '-item']"
        @click.stop="changePage(currentPage + 2)"
      >
        <a>{{ currentPage + 2 }}</a>
      </li>
      <li
        :title="currentPage + 3"
        v-if="allPages - currentPage === 4"
        :class="[prefixCls + '-item']"
        @click.stop="changePage(currentPage + 3)"
      >
        <a>{{ currentPage + 3 }}</a>
      </li>
      <li
        v-if="allPages - currentPage >= 5"
        :class="[prefixCls + '-item', prefixCls + '-item-jump-next']"
        @click.stop="fastNext"
      >
        <i class="haloe-icon haloe-icon-chevron-right"></i>
        <i class="haloe-icon haloe-icon-more"></i>
      </li>
      <li
        :title="allPages"
        v-if="allPages > 1"
        :class="lastPageClasses"
        @click.stop="changePage(allPages)"
      >
        <a>{{ allPages }}</a>
      </li>
      <li
        :class="nextClasses"
        @click.stop="next"
      >
        <a
          ><e-icon
            :size="14"
            type="chevron-right"
          >
          </e-icon
        ></a>
      </li>
    </ul>
    <jump-page
      v-show="allPages > 5 && showElevator"
      :current="currentPage"
      :all-pages="allPages"
      :size="isSmall ? 'small' : ''"
      @onPage="onPage"
    ></jump-page>
  </div>
</template>

<script setup>
import { ref, defineProps, computed, defineEmits, toRefs, watch } from 'vue'
import Options from './options.vue'
import JumpPage from './jumpPage.vue'

const props = defineProps({
  current: {
    type: Number,
    default: 1
  },
  total: {
    type: Number,
    default: 0,
    validate: (value) => {
      return value >= 0
    }
  },
  pageSize: {
    type: Number,
    default: 10
  },
  pageSizeOpts: {
    type: Array,
    default: () => [10, 20, 30, 40]
  },
  size: {
    validator(value) {
      return ['small'].includes(value)
    }
  },
  showElevator: {
    type: Boolean,
    default: true
  },
  showSizer: {
    type: Boolean,
    default: true
  },
  showTotal: {
    type: Boolean,
    default: true
  },
  simple: {
    type: Boolean,
    default: false
  },
  transfer: {
    type: Boolean,
    default: false
  },
  transferClassName: String
})

const { current, total, pageSize, pageSizeOpts, size } = toRefs(props)

const emits = defineEmits(['update:current', 'on-change', 'on-page-size-change', 'update:pageSize', 'on-prev', 'on-next'])

const prefixCls = ref('haloe-page')

let currentPage = ref(current.value)
let currentPageStr = ref(current.value + '')

watch(current, (value) => {
  currentPage.value = value
})

watch(currentPage, (value) => {
  currentPageStr.value = value + ''
})

watch(pageSize, (value) => {
  currentPageSize.value = value
})

watch(total, (val) => {
  let maxPage = Math.ceil(val / currentPageSize.value)
  if (maxPage < currentPage.value) {
    currentPage.value = maxPage === 0 ? 1 : maxPage
  }
})

let currentPageSize = ref(pageSize.value)

let allPages = computed(() => {
  const allPage = Math.ceil(total.value / currentPageSize.value)
  return allPage === 0 ? 1 : allPage
})

const pageNumOptions = computed(() => {
  return [...Array(allPages.value).keys()].map((i) => i + 1 + '')
})

const isSmall = computed(() => {
  return !!size.value
})

function changePage(page) {
  if (currentPage.value !== page) {
    currentPage.value = page
    emits('update:current', page)
    emits('on-change', page)
  }
}

function prev() {
  if (currentPage.value > 1) {
    const current = currentPage.value
    changePage(current - 1)
    emits('on-prev', current - 1)
  }
}

function next() {
  if (currentPage.value < allPages.value) {
    const current = currentPage.value
    changePage(current + 1)
    emits('on-next', current + 1)
  }
}

let wrapperClasses = computed(() => {
  return [`${prefixCls.value}`, { mini: !!size.value }]
})

let simpleWrapperClasses = computed(() => {
  return [`${prefixCls.value}`, `${prefixCls.value}-simple`, { mini: !!size.value }]
})

let prevClasses = computed(() => {
  return [
    `${prefixCls.value}-prev`,
    {
      [`${prefixCls.value}-disabled`]: currentPage.value === 1
    }
  ]
})

let nextClasses = computed(() => {
  return [
    `${prefixCls.value}-next`,
    {
      [`${prefixCls.value}-disabled`]: currentPage.value === allPages.value
    }
  ]
})

let simplePrevClasses = computed(() => {
  return [
    `${prefixCls.value}-simple-prev`,
    {
      [`${prefixCls.value}-simple-disabled`]: currentPage.value === 1
    }
  ]
})

let simpleNextClasses = computed(() => {
  return [
    `${prefixCls.value}-simple-next`,
    {
      [`${prefixCls.value}-simple-disabled`]: currentPage.value === allPages.value
    }
  ]
})

let lastPageClasses = computed(() => {
  return [
    `${prefixCls.value}-item`,
    {
      [`${prefixCls.value}-item-active`]: currentPage.value === allPages.value
    }
  ]
})

function onPage(page) {
  if (currentPage.value != parseInt(page)) {
    currentPage.value = parseInt(page)
    emits('update:current', parseInt(page))
    emits('on-change', parseInt(page))
  }
}

function onSize(pageSize) {
  currentPageSize.value = pageSize
  emits('update:pageSize', pageSize)
  emits('on-page-size-change', pageSize)
  changePage(1)
}

const fastPrev = () => {
  const page = currentPage.value - 5
  if (page > 0) {
    changePage(page)
  } else {
    changePage(1)
  }
}

const fastNext = () => {
  const page = currentPage.value + 5
  if (page > allPages.value) {
    changePage(allPages.value)
  } else {
    changePage(page)
  }
}
</script>

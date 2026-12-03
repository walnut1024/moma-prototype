<template>
  <e-popconfirm
    placement="bottom-start"
    trigger="hover"
    transfer
    events-enabled
    :visible-arrow="false"
    ref="popconfirmRef"
    @on-popper-show="onPopperShow"
    @on-popper-hide="onPopperHide"
  >
    <e-icon
      type="filter"
      class="filter-icon"
      :color="!!confirmedValue.length ? '#1a6aff' : '#333'"
    >
    </e-icon>
    <template #content>
      <div class="filter-wrap">
        <e-checkbox
          v-model="checkAll"
          :indeterminate="indeterminate"
          @click.prevent="handleCheckAll"
          label="全部"
        />
        <e-checkbox-group
          class="checkbox-group"
          v-model="checkAllGroup"
          @on-change="checkAllGroupChange"
        >
          <e-checkbox
            v-for="item in filters"
            :key="item.value"
            :label="item.value"
            >{{ item.label }}</e-checkbox
          >
        </e-checkbox-group>
        <e-divider style="margin: 8px 0" />
        <div class="btn-group">
          <e-button
            type="secondary"
            no-border
            size="small"
            @click="onReset"
            :disabled="!checkAllGroup.length"
            >重置</e-button
          >
          <e-button
            type="primary"
            size="small"
            @click="onConfirm"
            >确定</e-button
          >
        </div>
      </div>
    </template>
  </e-popconfirm>
</template>
<script setup>
import { computed, onMounted, reactive, ref, resolveComponent } from 'vue'

const emit = defineEmits(['confirm'])
const props = defineProps({
  filters: Array
})

const popconfirmRef = ref()
const checkAll = ref(false)
const checkAllGroup = ref([])
const confirmedValue = ref([])

const indeterminate = computed(() => {
  if (checkAllGroup.value.length === props.filters.length) {
    return false
  } else {
    return !!checkAllGroup.value.length
  }
})

const syncCheckAllState = () => {
  if (checkAllGroup.value.length === props.filters.length) {
    checkAll.value = true
  } else {
    checkAll.value = false
  }
}

const handleCheckAll = () => {
  if (indeterminate.value) {
    checkAll.value = false
  } else {
    checkAll.value = !checkAll.value
  }
  if (checkAll.value) {
    checkAllGroup.value = props.filters.map((item) => item.value)
  } else {
    checkAllGroup.value = []
  }
}

const checkAllGroupChange = (data) => {
  syncCheckAllState()
}

const onPopperShow = () => {
  checkAllGroup.value = [...confirmedValue.value]
  syncCheckAllState()
}

const onPopperHide = () => {
  checkAllGroup.value = [...confirmedValue.value]
  syncCheckAllState()
}

const onReset = () => {
  checkAllGroup.value = []
  checkAll.value = false
  onConfirm()
}
const onConfirm = () => {
  confirmedValue.value = [...checkAllGroup.value]
  popconfirmRef.value.cancel()
  emit('confirm', checkAllGroup.value)
}
</script>

<style lang="scss">
.filter-icon {
  margin-left: 4px;
  vertical-align: middle;
  cursor: pointer;
}
.checkbox-group {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.btn-group {
  display: flex;
  justify-content: space-around;
}
</style>

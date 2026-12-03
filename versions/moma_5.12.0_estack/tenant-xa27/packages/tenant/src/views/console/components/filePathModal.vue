<template>
  <e-modal
    :model-value="props.isModalVisible"
    :title="props.title"
    width="600"
    transfer
    @on-visible-change="onVisibleChange"
    :mask-closable="false"
  >
    <e-form
      :model="modalFormData"
      :label-width="90"
      ref="modalForm"
      :rules="modalRuleValidate"
    >
      <e-formItem
        :label="$t('consoleComponents.filePath.selectedPath')"
        prop="searchText"
      >
        <e-input
          v-model="modalFormData.path"
          style="width: 400px"
          suffix-icon="icon-copy"
          disabled
        >
          <template #suffix>
            <e-icon
              type="copy"
              size="19"
              color="#999999"
              @click="handleCopy"
            ></e-icon>
          </template>
        </e-input>
      </e-formItem>
      <div class="tree-panel">
        <e-formItem
          label
          prop="path"
          class="path-form-item"
        >
          <e-treeV2
            v-if="props.isModalVisible && !isTreeEmpty"
            ref="tree-search"
            :data="directoryTreeData"
            icon="folder"
            @node-click="onDirectoryItemClick"
            is-show-line
            highlight-current
            :expand-on-click-node="false"
            lazy
            :props="propsCustom"
            :load="debounce(queryChildrenNodes, 0, true)"
          ></e-treeV2>
        </e-formItem>
      </div>
    </e-form>
    <template #footer>
      <e-button @click="onModalCancel">{{ $t('common.cancel') }}</e-button>
      <e-button
        type="primary"
        @click="onModalOk"
        :id="type === 'evalData' ? 'maas-console-eval-create-data-file-ensure-button' : 'maas-console-train-create-data-file-ensure-button'"
        >{{ $t('common.confirm') }}</e-button
      >
    </template>
  </e-modal>
</template>
<script setup>
import { reactive, ref, watch } from 'vue'
import { getFullPath, debounce } from '@/utils/index.js'
import { useProxy } from '@/utils/vueApis'
import useClipboard from 'vue-clipboard3'
import { useRoute } from 'vue-router'
const proxy = useProxy()
const route = useRoute()
const { toClipboard } = useClipboard()
const { t } = useI18n()

const props = defineProps({
  isModalVisible: Boolean,
  title: String,
  type: String, // 此类型用于区分请求目录或文件数据的接口
  rootPath: String,
  queryFilesByCurrentDirPath: Function
})

const emit = defineEmits(['onModalOk', 'onModalCancel'])

const modalForm = ref(null)

const isTreeEmpty = ref(false)

const modalFormData = reactive({
  searchText: '',
  path: ''
})

const validateSearchText = (rule, value, callback) => {
  callback() // 校验一直通过，由于要显示必填图标，所以此处需要校验函数
}

const modalRuleValidate = {
  searchText: [{ required: true, validator: validateSearchText, trigger: 'blur' }],
  path: [{ required: true, message: t('consoleComponents.filePath.selectFile'), trigger: 'change' }]
}

const directoryTreeData = ref([])
const searchTree = (value, refName) => {
  const self = proxy
  proxy.$refs[refName] &&
    proxy.$refs[refName].handleRecursionNodeChilds(proxy.$refs[refName], function (node) {
      if (value !== '' && node.model !== undefined) {
        const str = node.model.label
        if (str === value) {
          if (node.$el.querySelector('.tree-anchor').children[1]) {
            node.$el.querySelector('.tree-anchor').children[1].style.color = '#ff0000'
          }
          self.$TreeHelper.traverseParentNode(
            node,
            (node) => {
              if (node.model) {
                node.model.opened = true
              }
              return !!node.$parent.$data._isTreeNode
            },
            '$parent'
          )
          if (node.$parent.$data._isTreeNode) {
          }
        } else {
          if (node.$el.querySelector('.tree-anchor').children[1]) {
            node.$el.querySelector('.tree-anchor').children[1].style.color = ''
          }
        }
      } else {
        if (node.$el.querySelector('.tree-anchor').children[1]) {
          node.$el.querySelector('.tree-anchor').children[1].style.color = ''
        }
      }
    })
}
const propsCustom = {
  label: 'name',
  isLeaf: 'leaf',
  disabled: 'disabled'
}

const queryChildrenNodes = (oriNode, resolve) => {
  const id = oriNode.id ? oriNode.id : 0
  // 根据不同的props.type请求不同的接口
  let data = []
  props
    .queryFilesByCurrentDirPath(props.rootPath + getFullPath(oriNode, ''), route.query.poolId) // 当前文件夹的路径getFullPath(oriNode, '')作为请求参数调用接口请求其子目录
    .then((res) => {
      if (Array.isArray(res) && res.length > 0) {
        let filterArr = []
        if (props.type === 'trainData') {
          filterArr = res.filter((s) => s.fileName.endsWith('.jsonl') || s.fileName.endsWith('.xlsx') || s.isDirectory)
        }
        if (props.type === 'evalData') {
          filterArr = res.filter((s) => s.fileName.endsWith('.xlsx') || s.isDirectory)
        }
        if (filterArr.length) {
          data = filterArr.map((item) => {
            return {
              name: item.fileName,
              leaf: !item.isDirectory,
              disabled: item.isDirectory
            }
          })
        } else {
          data = [
            {
              name: t('consoleComponents.filePath.noData'),
              disabled: true,
              leaf: true
            }
          ]
        }
      } else {
        // 文件夹为空
        data = [
          {
            name: t('consoleComponents.filePath.noData'),
            disabled: true,
            leaf: true
          }
        ]
        // 如果根目录为空，提示前往创建智算文件
        if (id === 0) {
          isTreeEmpty.value = true
          return
        }
      }
      resolve(data)
    })
    .catch((error) => {
      proxy.$Message.error(error?.errorMessage)
    })
}

const onDirectoryItemClick = (data, node) => {
  if (!data.disabled) {
    const path = getFullPath(node, '') // 获取完整目录文件路径
    modalFormData.path = props.rootPath + path
    modalForm.value.validate()
  }
}

const handleCopy = () => {
  if (modalFormData.path) {
    toClipboard(`${modalFormData.path}`)
    proxy.$Message.success(t('common.copySuccess'))
  }
}

const onModalOk = () => {
  modalForm.value.validate((valid) => {
    if (valid) {
      emit('onModalOk', modalFormData.path)
    }
  })
}

const onModalCancel = () => {
  emit('onModalCancel')
}

const onVisibleChange = (val) => {
  if (!val) {
    emit('onModalCancel')
  }
}

watch(
  () => modalFormData.searchText,
  (newValue) => {
    if (!isTreeEmpty.value) {
      searchTree(newValue, 'tree-search')
    }
  }
)

watch(
  () => props.isModalVisible,
  (newValue) => {
    if (newValue) {
      isTreeEmpty.value = false
      modalForm.value.resetFields()
    }
  }
)
</script>
<style lang="scss" scoped>
.default-tip {
  color: #bbbbbb;
  .link {
    color: #357dff;
    cursor: pointer;
  }
}
.tree-panel {
  max-height: 350px;
  overflow-y: auto;
}
:deep(.haloe-input[disabled]) {
  color: #ccc !important;
}
:deep(.haloe-input-suffix .haloe-icon) {
  color: #808695 !important;
}
:deep(.path-form-item .haloe-form-item-content) {
  line-height: 24px;
}
</style>

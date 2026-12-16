<template>
  <div v-if="isEnterprise" class="workspace-ui" :class="panel ? ['workspace-embedded', { 'workspace-project-detail': page === 'settings' }] : ['right-container', 'workspace-content', { 'workspace-home-view': page === 'overview', 'workspace-project-detail': managementInline && page === 'settings' }]" ref="content">
    <component :is="panel ? 'div' : ConsoleComp" v-bind="panel ? {} : { newHeader: true }">
      <template v-if="!panel && (page === 'keys' || managementInline)" #header>
        <NewHeader v-if="page === 'keys'" title="API Key 管理" :desc="pageDescription" :img="keyIllustration" />
        <NewHeader v-else :title="managementTitle" :desc="managementDescription" />
      </template>

      <Overview v-if="page === 'overview'" :records="records" :state="state" :project="project" :embedded="!!panel" @navigate="go" />

      <WorkspaceManagement v-else-if="managementViews.includes(page)" :key="page + (project?.id || '')"
        :state="state" :project="project" :mode="page" :tab="managementTab" :can-edit-logs="canEditLogs" @navigate="go">
        <template v-if="managementInline" #tabs>
          <div class="project-space-toolbar">
            <div class="xa-page-tabset xa-page-tabset--nav-only settings-tabs">
              <e-tabs :model-value="managementTab" type="line" :animated="false" @on-click="openManagementTab">
                <e-tab-pane v-for="item in managementTabs" :key="item.id" :name="item.id" :label="item.label" :icon="item.icon"><span /></e-tab-pane>
              </e-tabs>
            </div>
            <e-button type="text" class="project-space-back" icon="chevron-left" @click="go('projects', {}, project.id)">返回</e-button>
          </div>
        </template>
        <template #models>
          <section class="xa-list">
            <div class="list-toolbar model-permission-toolbar">
              <div class="model-permission-toolbar-left">
                <span class="list-note">已分配（{{ assignedModels.length }}<template v-if="!administrable">，只读</template>）</span>
              </div>
              <e-input v-model="modelSearch" class="list-search" clearable suffix="search" placeholder="搜索模型展示名称" />
            </div>
            <e-table :columns="modelColumns" :data="visibleModels" size="default">
              <template #model="{ row }"><div class="model-cell"><img v-if="row.icon" :src="row.icon" alt="" />{{ row.name }}</div></template>
              <template #pool="{ row }">{{ row.poolName || '—' }}</template>
              <template #status="{ row }">
                <e-tag v-if="isEnabled(row.id)" color="success" dark>已启用</e-tag>
                <e-tag v-else>已停用</e-tag>
              </template>
              <template #limit="{ row }"><span class="model-rate">{{ isEnabled(row.id) ? formatModelLimit(row) : '—' }}</span></template>
              <template #actions="{ row }">
                <div class="model-row-actions">
                  <e-button v-if="administrable" type="text" @click="changeModel(row, !isEnabled(row.id))">{{ isEnabled(row.id) ? '停用' : '启用' }}</e-button>
                  <e-button v-if="isEnabled(row.id)" type="text" @click="openLimit(row)">限流设置</e-button>
                </div>
              </template>
              <template #empty>
                <div class="table-empty">
                  <p>{{ modelSearch ? '未找到匹配模型' : '暂无已分配模型' }}</p>
                </div>
              </template>
            </e-table>
          </section>
        </template>
      </WorkspaceManagement>

      <section v-else-if="page === 'keys'" class="xa-list xa-tab-surface">
        <div class="xa-page-tabset xa-page-tabset--nav-only">
          <e-tabs v-model="keyTab" type="line" :animated="false">
            <e-tab-pane name="business" label="业务密钥" icon="xa-tab-key"><span /></e-tab-pane>
            <e-tab-pane name="managed" label="体验托管密钥" icon="xa-tab-shield"><span /></e-tab-pane>
          </e-tabs>
        </div>
        <section v-if="keyTab === 'business'">
          <div class="list-toolbar">
            <e-button v-if="keysCreatable" type="primary" icon="add" @click="openKeyForm()">新建 API 密钥</e-button>
            <span v-else-if="!state.sampleKeys" class="list-note">请在项目空间内创建 API Key</span>
            <e-input v-model="keySearch" class="list-search" clearable suffix="search" placeholder="搜索 API Key名称" />
          </div>
          <e-table class="workspace-keys-table" :columns="keyColumns" :data="visibleKeys" size="default">
            <template #keyId="{ row }">
              <span class="key-id-cell">
                <span class="key-id-text" :title="row.id">{{ row.id }}</span>
                <e-tooltip content="复制 API Key ID" placement="top" transfer>
                  <button type="button" class="key-id-copy" aria-label="复制 API Key ID" @click="copyKeyId(row.id)">
                    <e-icon type="copy" color="#1a6aff" size="15" />
                  </button>
                </e-tooltip>
              </span>
            </template>
            <template #secret="{ row }">{{ row.sample ? row.masked : '仅创建时可见' }}</template>
            <template #project="{ row }"><span :title="projectName(row.projectId)">{{ projectName(row.projectId) }}</span></template>
            <template #status="{ row }">
              <e-tag v-if="keyStatus(row, keyClock) === '生效中'" color="success" dark>生效中</e-tag>
              <e-tag v-else>{{ keyStatus(row, keyClock) }}</e-tag>
            </template>
            <template #created="{ row }">{{ time(row.at) }}</template>
            <template #rpm="{ row }">{{ row.rpm == null ? '不限' : number(row.rpm) }}</template>
            <template #tpm="{ row }">{{ row.tpm == null ? '不限' : number(row.tpm) }}</template>
            <template #expiry="{ row }">{{ row.expiresAt == null ? '长期有效' : keyExpirationInput(row.expiresAt).replace('T', ' ') }}</template>
            <template #count="{ row }">{{ keyCallCount(row) }}</template>
            <template #actions="{ row }">
              <div class="key-row-actions">
                <e-button v-if="canEditKey(row)" type="text" @click="openKeyForm(row)">编辑</e-button>
                <e-dropdown v-if="canEditKey(row)" trigger="click" transfer @on-click="handleKeyAction(row.id, $event)">
                  <e-button type="text">更多 <e-icon type="arrow-down" /></e-button>
                  <template #list>
                    <e-dropdown-menu>
                      <e-dropdown-item name="toggle">{{ row.active ? '停用' : '启用' }}</e-dropdown-item>
                      <e-dropdown-item name="delete">删除</e-dropdown-item>
                    </e-dropdown-menu>
                  </template>
                </e-dropdown>
              </div>
            </template>
            <template #empty>
              <div class="table-empty">
                <p>{{ keySearch ? '未找到匹配的 API Key' : (keysGlobalScope ? '暂无业务 API Key，请在项目空间内创建 API Key' : '暂无业务 API Key') }}</p>
                <e-button v-if="keysCreatable && !keySearch" type="text" @click="openKeyForm()">新建 API 密钥</e-button>
              </div>
            </template>
          </e-table>
        </section>

        <section v-else>
          <e-alert show-icon>{{ keysGlobalScope ? '按项目汇总筛选范围内的系统托管 API Key，不展示完整密钥。' : '在线体验由系统自动使用当前项目的托管 API Key，完整 API Key 不展示。' }}</e-alert>
          <e-table :columns="managedKeyColumns" :data="managedKeys" size="default">
            <template #project="{ row }"><span :title="row.project">{{ row.project }}</span></template>
            <template #keyId="{ row }">
              <span class="key-id-cell">
                <span class="key-id-text" :title="row.id">{{ row.id }}</span>
                <e-tooltip content="复制 API Key ID" placement="top" transfer>
                  <button type="button" class="key-id-copy" aria-label="复制 API Key ID" @click="copyKeyId(row.id)">
                    <e-icon type="copy" color="#1a6aff" size="15" />
                  </button>
                </e-tooltip>
              </span>
            </template>
            <template #secret="{ row }"><span class="managed-secret" title="完整 API Key 仅创建时可见">{{ row.masked }}</span></template>
            <template #status="{ row }">
              <e-tag v-if="row.active" color="success" dark>生效中</e-tag>
              <e-tag v-else>已停用</e-tag>
            </template>
            <template #actions="{ row }"><e-button type="text" @click="go('call', {}, row.projectId)">进入体验</e-button></template>
            <template #empty>
              <div class="table-empty">
                <p>{{ keysGlobalScope ? '筛选范围内暂无体验托管 API Key' : '暂无体验托管 API Key' }}</p>
              </div>
            </template>
          </e-table>
        </section>
      </section>

    </component>

    <e-modal :class-name="modalClass(confirmOpen)" v-model="confirmOpen" :transfer="!panel" :title="confirmation.title" :mask-closable="false" :width="440">
      <div class="modal-copy">
        <p>{{ confirmation.body }}</p>
        <e-alert :key="projectName(confirmation.projectId || project?.id)" show-icon>归属项目：{{ projectName(confirmation.projectId || project?.id) }}</e-alert>
        <p v-if="confirmationError" class="form-error" role="alert">{{ confirmationError }}</p>
      </div>
      <template #footer>
        <e-button :disabled="modelOrKeyBusy" @click="confirmOpen = false">取消</e-button><e-button type="primary" :disabled="modelOrKeyBusy" @click="applyConfirmation">{{ confirmation.label }}</e-button>
      </template>
    </e-modal>

    <e-modal :class-name="modalClass(keyModal)" v-model="keyModal" :transfer="!panel" :title="revealed ? 'API Key 创建成功' : editingKeyId ? '编辑 API Key' : '新建 API Key'" :mask-closable="false" :closable="!keyBusy" :width="480" @on-visible-change="onKeyVisibility">
      <div class="modal-copy">
        <e-alert :key="keyFormProjectName" show-icon>归属项目：{{ keyFormProjectName || '未选择' }}</e-alert>
        <template v-if="revealed">
          <p>完整的 API Key 仅在此处显示。请先复制或保存。</p>
          <label class="field-label" for="new-secret">API Key</label>
          <div class="secret-row"><input id="new-secret" ref="secretField" class="native-field mono" :value="revealed.secret" readonly @focus="$event.target.select()" /><e-button @click="copySecret">{{ copied ? '已复制' : '复制 API Key' }}</e-button></div>
        </template>
        <form v-else class="key-form" @submit.prevent="submitKey">
          <label class="field-label" for="key-name">API Key名称 <span class="required">*</span></label>
          <e-input v-model="keyName" element-id="key-name" :maxlength="40" placeholder="例如 cs-prod-service" @on-change="keyError = ''" />
          <template v-if="editingKeyId">
            <label class="field-label" for="key-description">描述</label>
            <e-input v-model="keyDescription" element-id="key-description" type="textarea" :rows="3" :maxlength="120" placeholder="填写 API Key 的业务用途" />
            <div class="key-rate-fields">
              <div>
                <label class="field-label" for="key-rpm">每分钟请求数（RPM）</label>
                <e-input v-model="keyRpm" element-id="key-rpm" placeholder="不限" inputmode="numeric" />
              </div>
              <div>
                <label class="field-label" for="key-tpm">每分钟 Token 数（TPM）</label>
                <e-input v-model="keyTpm" element-id="key-tpm" placeholder="不限" inputmode="numeric" />
              </div>
            </div>
            <p class="list-note">同一把 API Key 跨模型共用此限额，留空表示不限。</p>
          </template>
          <label class="field-label" for="key-expiration">有效期至 <small>北京时间</small></label>
          <input id="key-expiration" ref="keyExpirationField" v-model="keyExpiration" type="datetime-local" step="1" class="workspace-date-field" />
          <p class="list-note">留空为长期有效。</p>
          <template v-if="!editingSubscription">
            <label class="field-label" for="key-budget">预算（元）</label>
            <e-input v-model="keyBudget" element-id="key-budget" placeholder="不限" inputmode="decimal" />
          </template>
          <p v-if="keyError" class="form-error" role="alert">{{ keyError }}</p>
        </form>
      </div>
      <template #footer>
        <template v-if="revealed">
          <e-button type="primary" @click="keyModal = false">完成</e-button>
        </template>
        <template v-else>
          <e-button :disabled="keyBusy" @click="keyModal = false">取消</e-button>
          <e-button type="primary" :loading="keyBusy" @click="submitKey">{{ editingKeyId ? keyNeedsApproval ? '提交审批' : '保存' : '创建 API Key' }}</e-button>
        </template>
      </template>
    </e-modal>
    <e-modal :class-name="modalClass(limitOpen)" v-model="limitOpen" :transfer="!panel" title="项目模型限流" :mask-closable="false" :width="460">
      <div class="modal-copy key-form">
        <e-alert :key="limitLabel" show-icon>{{ limitLabel }}</e-alert>
        <p>同一项目内的在线体验和 API 调用共享模型限额，按最近 60 秒计算。</p>
        <label class="field-label" for="model-rpm">每分钟请求数（RPM）</label>
        <e-input v-model="limitRpm" element-id="model-rpm" placeholder="请输入正整数" />
        <label class="field-label" for="model-tpm">每分钟 Token 数（TPM）</label>
        <e-input v-model="limitTpm" element-id="model-tpm" placeholder="请输入正整数" />
        <p v-if="limitError" class="form-error" role="alert">{{ limitError }}</p>
      </div>
      <template #footer>
        <e-button :disabled="modelOrKeyBusy" @click="limitOpen = false">取消</e-button><e-button type="primary" :disabled="modelOrKeyBusy" @click="saveLimit">保存限流设置</e-button>
      </template>
    </e-modal>
  </div>
</template>

<script setup>
import '@/styles/xa-page-tabs.scss'
import { computed, getCurrentInstance, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { currentWorkspaceVersion, enterWorkspace, filteredProjects, isEnterprise, managementViews, openWorkspaceManagement, updateWorkspaceProject,
  useWorkspaceDraft, workspaceCommand, workspaceLocation, workspacePanel, workspaceState } from './workspaceNavigation'
import { limitIncreased, tenantApprovalApplies } from '../tenant-preview/approvals.js'
import { projectKeyInput } from './live-data.mjs'
import { displayLabel } from '@prototype/display-label.mjs'
import { maskApiKey } from '../../src/api-key-utils.mjs'
import ConsoleComp from '@/views/console/components/global/consoleComp.vue'
import NewHeader from '@/views/console/components/global/newHeader.vue'
import keyIllustration from './assets/keys.webp'
import Overview from './Overview.vue'
import WorkspaceManagement from './WorkspaceManagement.vue'
import {
  accessibleProjects, canManage, keyExpirationInput, keyStatus, number,
  ownsBusinessKey, projectRecords, time
} from './demo'

const slotColumn = (title, slot, minWidth) => ({ title, slot, minWidth })
const fieldColumn = (title, key, minWidth) => ({ title, key, minWidth })
const modelColumns = computed(() => [
  slotColumn('模型展示名称', 'model', 130), fieldColumn('服务商', 'provider', 105), fieldColumn('模型说明', 'description', 170),
  slotColumn('资源池', 'pool', 136), slotColumn('状态', 'status', 80),
  slotColumn('RPM / TPM', 'limit', 124),
  ...(administrable.value ? [slotColumn('操作', 'actions', 210)] : [])
])
const keyColumns = computed(() => [
  { ...fieldColumn('API Key名称', 'name', 124), tooltip: true },
  { ...slotColumn('API Key ID', 'keyId', 168), ellipsis: true },
  { ...slotColumn('API Key', 'secret', 138), ellipsis: true },
  { ...slotColumn('归属项目', 'project', 136), ellipsis: true },
  { ...fieldColumn('描述', 'description', 90), tooltip: true },
  slotColumn('状态', 'status', 76),
  slotColumn('创建时间', 'created', 124),
  slotColumn('调用量', 'count', 72),
  slotColumn('RPM', 'rpm', 64),
  slotColumn('TPM', 'tpm', 66),
  slotColumn('有效期（北京时间）', 'expiry', 146),
  ...(state.value.sampleKeys ? [] : [{ ...slotColumn('操作', 'actions', 132), fixed: 'right' }])
])
const managedKeyColumns = computed(() => keysGlobalScope.value
  ? [
      fieldColumn('项目名称', 'project', 160), slotColumn('API Key ID', 'keyId', 210),
      slotColumn('API Key', 'secret', 150), slotColumn('状态', 'status', 90),
      slotColumn('操作', 'actions', 110)
    ]
  : [
      fieldColumn('API Key名称', 'name', 150), slotColumn('API Key ID', 'keyId', 220),
      slotColumn('API Key', 'secret', 150), slotColumn('状态', 'status', 90),
      slotColumn('操作', 'actions', 110)
    ])
const state = workspaceState
const props = defineProps({ panel: Object, tab: String })
const emit = defineEmits(['navigate'])
const route = useRoute()
const router = useRouter()
const query = computed(() => props.panel?.query ?? route.query)
const globalScope = computed(() => !props.panel && ['global', 'space'].includes(query.value.scope))
const managementInline = computed(() => route.name === 'workspace' && managementViews.includes(route.params.view))
const project = computed(() => {
  const available = accessibleProjects(state.value)
  const id = props.panel?.projectId ?? route.params.workspaceId
  return available.find(item => item.id === id) || available[0] || state.value.projects[0] || null
})
const administrable = computed(() => !state.value.sampleModels && canManage(state.value, project.value))
const tenantAdmin = computed(() => state.value.isTenantAdmin === true)
// 日志设置：租户管理员与项目管理员可改，普通成员只读。
const canEditLogs = computed(() => !project.value?.sample && (tenantAdmin.value || canManage(state.value, project.value)))
const page = computed(() => props.panel?.view ?? route.params.view)
const managementTabs = [
  { id: 'general', icon: 'xa-tab-overview', label: '基本信息' },
  { id: 'models', icon: 'xa-tab-box', label: '模型权限' },
  { id: 'members', icon: 'xa-tab-shield', label: '成员与权限' },
  { id: 'budget', icon: 'xa-tab-receipt', label: '预算' },
  { id: 'logs', icon: 'xa-tab-text', label: '日志设置' }
]
const managementTab = computed(() => props.panel
  ? (managementTabs.some(item => item.id === props.tab) ? props.tab : 'general')
  : (managementTabs.some(item => item.id === route.query.tab) ? route.query.tab : 'general'))
const managementTitle = computed(() => page.value === 'projects' ? '项目空间' : (project.value?.name || '项目空间'))
const managementDescription = computed(() => page.value === 'projects'
  ? '管理租户内的项目空间：新建或删除项目，进入项目设置成员与权限、模型权限、预算及日志。'
  : '管理该项目的成员与权限、模型权限、预算及日志设置。')
const keysGlobalScope = computed(() => globalScope.value && page.value === 'keys')
const pageDescription = computed(() => keysGlobalScope.value
  ? '查看和管理筛选范围内自己创建的业务 API Key。'
  : '查看和管理自己在「' + (project.value?.name || '—') + '」中创建的业务 API Key。')
const locationQuery = computed(() => JSON.stringify(query.value))
const models = computed(() => state.value.projectModels || [])
// 已分配模型：state.assigned 为租户侧分配结果；旧数据以已启用集合兜底。
const assignedModelIds = computed(() => {
  const projectId = project.value?.id
  if (!projectId) return []
  const assigned = state.value.assigned?.[projectId]
  return Array.isArray(assigned) ? assigned : (state.value.enabled[projectId] || [])
})
const assignedModels = computed(() => models.value.filter(model => isAssigned(model.id)))
const scopedProjects = computed(() => {
  if (!keysGlobalScope.value) return project.value ? [project.value] : []
  const selected = filteredProjects.value.filter(item => item && item.id)
  return selected.length ? selected : accessibleProjects(state.value).filter(item => item?.id)
})
const scopedProjectIds = computed(() => new Set(scopedProjects.value.map(item => item.id)))
const keysCreatable = computed(() => !keysGlobalScope.value && project.value?.canEdit)
const keys = computed(() => state.value.keys.filter(key => scopedProjectIds.value.has(key.projectId)))
const records = computed(() => project.value ? projectRecords(state.value, project.value, state.value.records) : [])
// 从所选项目的调用密钥中筛选系统托管项，仅展示脱敏值。
const managedKeys = computed(() => {
  const source = keysGlobalScope.value
    ? scopedProjects.value
    : (project.value ? [project.value] : [])
  return (state.value.logKeys || []).filter(item => item.kind === 'experience' && source.some(row => row.id === item.projectId))
    .map(item => ({ ...item, project: projectName(item.projectId), masked: item.secretPreview || '—', active: true }))
})

const content = ref(null)
const keyTab = ref('business')
const modelSearch = ref('')
const keySearch = ref('')
// 模型权限页只展示租户已分配的模型；启用/停用只改 enabled，不在本页分配或取消分配。
const visibleModels = computed(() => models.value.filter(model => isAssigned(model.id) && model.name.toLowerCase().includes(modelSearch.value.trim().toLowerCase())))
const visibleKeys = computed(() => keys.value.filter(key => key.name.toLowerCase().includes(keySearch.value.trim().toLowerCase())))

const confirmOpen = ref(false)
const confirmation = ref({})
const keyModal = ref(false)
const keyName = ref('')
const keyProjectId = ref('')
const editingKeyId = ref('')
const editingSubscription = computed(() => keys.value.find(item => item.id === editingKeyId.value)?.subscriptionId)
const keyFormProjectName = computed(() => projectOf(keyProjectId.value)?.name)
const keyRpm = ref('')
const keyTpm = ref('')
const keyNeedsApproval = computed(() => {
  const key = keys.value.find(item => item.id === editingKeyId.value)
  if (!key || !tenantApprovalApplies('project-key', key.projectId, key.id)) return false
  const rpm = keyRpm.value.trim() ? Number(keyRpm.value) : null
  const tpm = keyTpm.value.trim() ? Number(keyTpm.value) : null
  return limitIncreased(key.rpm, rpm) || limitIncreased(key.tpm, tpm)
})
const keyExpiration = ref('')
const keyExpirationField = ref(null)
const keyBudget = ref('')
const keyClock = ref(Date.now())
const limitOpen = ref(false)
const selectedModel = ref(null)
const limitLabel = computed(() => displayLabel(project.value?.name || '—', selectedModel.value?.name))
const limitRpm = ref('')
const limitTpm = ref('')
const limitError = ref('')
const keyDescription = ref('')
const keyError = ref('')
const keyBusy = ref(false)
const modelOrKeyBusy = ref(false)
const confirmationError = ref('')
let keyVersion, limitVersion, newKeyDraft
let initialKey, initialLimit
const revealed = ref(null)
const copied = ref(false)
const secretField = ref(null)
const { proxy } = getCurrentInstance()
const modalClass = open => open ? 'workspace-overlay' : 'workspace-overlay workspace-overlay-closing'
const keyDraft = () => [keyName.value, keyDescription.value, keyRpm.value, keyTpm.value, keyExpiration.value, keyBudget.value].join('\n')
const limitDraft = () => [limitRpm.value, limitTpm.value].join(':')
useWorkspaceDraft(() => (keyModal.value && !revealed.value && keyDraft() !== initialKey) ||
  (limitOpen.value && limitDraft() !== initialLimit))

function go(target, params = {}, projectId = project.value?.id) {
  if (target === 'models' || (target === 'overview' && projectId)) {
    workspacePanel.value = null
    return enterWorkspace(router, projectId, target, params)
  }
  if (props.panel) {
    emit('navigate', target, params, projectId)
    return
  }
  if (globalScope.value && managementViews.includes(target)) {
    const location = workspaceLocation(target, projectId, params)
    return router.push({ ...location, query: { ...(location.query || {}), scope: 'global' } })
  }
  if (managementViews.includes(target)) {
    openWorkspaceManagement(target, projectId, params)
    return
  }
  if (target === 'accountRoutes') {
    if (tenantAdmin.value) router.push({ name: 'smartRoute' })
    return
  }
  router.push(workspaceLocation(target, projectId, params))
}

watch(() => [page.value, project.value?.id, locationQuery.value], ([view, id], previous = []) => {
  if (!props.panel) content.value?.closest('.console-right')?.scrollTo(0, 0)
  const switchingKeyProject = view === 'keys' && previous[0] === view && previous[1] !== id && !query.value.editKey
  if (!switchingKeyProject) {
    keyTab.value = 'business'
    keySearch.value = ''
  }
  modelSearch.value = ''
}, { immediate: true })

watch(page, (view, _previous, onCleanup) => {
  if (view !== 'keys') return
  keyClock.value = Date.now()
  const timer = setInterval(() => { keyClock.value = Date.now() }, 1000)
  onCleanup(() => clearInterval(timer))
}, { immediate: true })

watch(() => [page.value, project.value?.id, query.value.editKey, state.value.actorId], ([view, _id, editKey]) => {
  keyModal.value = false
  revealed.value = null
  limitOpen.value = false
  confirmOpen.value = false
  if (view === 'keys' && editKey) {
    const key = keys.value.find(item => item.id === editKey)
    if (key) openKeyForm(key)
  }
}, { immediate: true })

watch(() => query.value.createKey, create => {
  if (props.panel || page.value !== 'keys' || create !== '1') return
  const { createKey, ...rest } = route.query
  router.replace({ path: route.path, query: rest }).then(failure => {
    if (!failure && page.value === 'keys' && keysCreatable.value) openKeyForm()
  })
}, { immediate: true })

function openManagementTab(id) {
  if (!props.panel && managementInline.value) {
    return router.replace({ path: route.path, query: { ...route.query, tab: id } })
  }
  go('settings', { tab: id }, project.value?.id)
}

function projectOf(projectId) {
  return state.value.projects.find(item => item.id === projectId)
}

function projectName(projectId) {
  return projectOf(projectId)?.name || (keysGlobalScope.value ? '—' : (project.value?.name || '—'))
}

function canEditKey(key) {
  return !key.sample && !key.deletedAt && ownsBusinessKey(state.value, key) &&
    scopedProjectIds.value.has(key.projectId) && projectOf(key.projectId)?.canEdit === true
}

function keyCallCount(key) {
  const source = keysGlobalScope.value ? state.value.records : records.value
  return source.filter(item => item.keyId === key.id && item.status === 'success').length
}

function isEnabled(id) {
  return (state.value.enabled[project.value?.id] || []).includes(id)
}

function isAssigned(id) {
  return assignedModelIds.value.includes(id)
}

async function applyConfirmation() {
  if (modelOrKeyBusy.value) return
  modelOrKeyBusy.value = true
  confirmationError.value = ''
  try {
    const result = await confirmation.value.apply()
    if (result !== false) confirmOpen.value = false
  } catch (error) {
    confirmationError.value = error.message
  } finally {
    modelOrKeyBusy.value = false
  }
}

function modelLimit(project, model) {
  return project.limits[model.id] || { rpm: null, tpm: null }
}

function modelPermissions(project) {
  if (Array.isArray(project.modelPermissions)) return project.modelPermissions.map(({ modelId, rpm, tpm }) => ({
    modelId, rpm: rpm ?? null, tpm: tpm ?? null
  }))
  return (state.value.enabled[project.id] || []).map(modelId => ({ modelId, rpm: null, tpm: null }))
}

async function persistKey(projectId, row, version, remove = false) {
  const billing = row.billingType || '按量付费'
  const subscriptionId = row.subscriptionId
  const scoped = state.value.keys.filter(item => !item.sample && item.projectId === projectId &&
    (item.billingType || '按量付费') === billing && (item.subscriptionId || '') === (subscriptionId || '') && item.id !== row.id)
  const rows = remove ? scoped : [...scoped, row]
  return workspaceCommand('keys', { projectId, billing, ...(subscriptionId && { subscriptionId }),
    rows: rows.map(projectKeyInput) }, version)
}

function formatModelLimit(model) {
  if (!project.value) return '—'
  const limit = modelLimit(project.value, model)
  return (limit.rpm == null ? '不限' : number(limit.rpm)) + ' / ' + (limit.tpm == null ? '不限' : number(limit.tpm))
}

function openLimit(model) {
  if (!administrable.value || !project.value) return
  const limit = modelLimit(project.value, model)
  selectedModel.value = model
  limitRpm.value = limit.rpm == null ? '' : String(limit.rpm)
  limitTpm.value = limit.tpm == null ? '' : String(limit.tpm)
  limitVersion = currentWorkspaceVersion()
  initialLimit = limitDraft()
  limitError.value = ''
  limitOpen.value = true
}

async function saveLimit() {
  if (!administrable.value || !selectedModel.value || !project.value || modelOrKeyBusy.value) return
  const rpm = limitRpm.value.trim() ? Number(limitRpm.value) : null
  const tpm = limitTpm.value.trim() ? Number(limitTpm.value) : null
  if ([rpm, tpm].some(value => value != null && (!Number.isSafeInteger(value) || value < 1))) {
    limitError.value = 'RPM 和 TPM 请输入正整数，留空表示不限。'
    return
  }
  const model = selectedModel.value
  const permissions = modelPermissions(project.value).map(entry => entry.modelId === model.id ? { ...entry, rpm, tpm } : entry)
  modelOrKeyBusy.value = true
  try {
    await updateWorkspaceProject(project.value.id, 'models', permissions, limitVersion)
    limitOpen.value = false
    proxy.$Message.success('模型限流已保存')
  } catch (error) {
    limitError.value = error.message
  } finally {
    modelOrKeyBusy.value = false
  }
}

function changeModel(model, open) {
  if (!administrable.value || !project.value) return
  // 启停只在租户已分配的范围内生效；未分配模型项目内不可启用。
  if (open && !isAssigned(model.id)) return
  const projectId = project.value.id
  const version = currentWorkspaceVersion()
  const requiresApproval = open && tenantApprovalApplies('project-models', projectId)
  confirmationError.value = ''
  confirmation.value = {
    title: (open ? '启用' : '停用') + '模型',
    body: requiresApproval ? '提交 ' + model.name + ' 的项目开通申请。' :
      open ? '启用 ' + model.name + ' 后，可在该项目中体验并通过 API 调用。' : '停用 ' + model.name + ' 后，该项目发起的新调用将被拒绝。',
    label: requiresApproval ? '提交审批' : open ? '确认启用' : '确认停用',
    async apply() {
      if (!administrable.value || !project.value || project.value.id !== projectId) return
      if (open && !isAssigned(model.id)) return
      const list = modelPermissions(project.value).filter(entry => entry.modelId !== model.id)
      if (open) list.push({ modelId: model.id, ...modelLimit(project.value, model) })
      const result = await updateWorkspaceProject(projectId, 'models', list, version)
      if (result.cancelled) return false
      proxy.$Message.success(result.approval ? '项目模型开通已提交审批' : model.name + (open ? ' 已启用' : ' 已停用'))
    }
  }
  confirmOpen.value = true
}

function changeKey(key) {
  const version = currentWorkspaceVersion()
  confirmationError.value = ''
  confirmation.value = {
    title: key.active ? '停用 API Key' : '启用 API Key',
    body: key.active ? '停用 ' + key.name + ' 后，使用它发起的新请求将被拒绝。' : '启用 ' + key.name + ' 后可继续使用该 API Key。',
    label: key.active ? '确认停用' : '确认启用',
    projectId: key.projectId,
    async apply() {
      if (!canEditKey(key)) return
      await persistKey(key.projectId, { ...key, active: !key.active }, version)
      proxy.$Message.success(key.active ? 'API Key 已停用' : 'API Key 已启用')
    }
  }
  confirmOpen.value = true
}

function handleKeyAction(id, action) {
  const key = keys.value.find(item => item.id === id)
  if (!key || !canEditKey(key)) return
  if (action === 'toggle') {
    changeKey(key)
    return
  }
  if (action !== 'delete') return
  const version = currentWorkspaceVersion()
  confirmationError.value = ''
  confirmation.value = {
    title: '删除 API Key',
    body: '删除 ' + key.name + ' 后将无法继续使用该 API Key，历史调用记录可继续查询。',
    label: '确认删除',
    projectId: key.projectId,
    async apply() {
      if (!canEditKey(key)) return
      await persistKey(key.projectId, key, version, true)
      proxy.$Message.success('API Key 已删除')
    }
  }
  confirmOpen.value = true
}

function openKeyForm(key) {
  if (key ? !canEditKey(key) : !keysCreatable.value) return
  revealed.value = null
  copied.value = false
  editingKeyId.value = key?.id || ''
  keyVersion = currentWorkspaceVersion()
  newKeyDraft = undefined
  keyProjectId.value = key?.projectId || project.value?.id || ''
  keyName.value = key?.name || ''
  keyDescription.value = key?.description || ''
  keyRpm.value = key?.rpm == null ? '' : String(key.rpm)
  keyTpm.value = key?.tpm == null ? '' : String(key.tpm)
  keyExpiration.value = keyExpirationInput(key?.expiresAt)
  keyBudget.value = key?.budgetYuan == null ? '' : String(key.budgetYuan)
  initialKey = keyDraft()
  keyError.value = ''
  keyModal.value = true
}

function onKeyVisibility(visible) {
  if (!visible) {
    revealed.value = null
    copied.value = false
    newKeyDraft = undefined
  }
}

function readKeyQuota(existing) {
  const expiresAt = keyExpiration.value ? Date.parse(keyExpiration.value + '+08:00') : null
  if (keyExpirationField.value?.validity.badInput ||
    (expiresAt != null && (!Number.isFinite(expiresAt) || (expiresAt <= Date.now() && expiresAt !== existing?.expiresAt)))) {
    keyError.value = '请选择晚于当前时间的有效期。'
    return null
  }
  const budgetText = editingSubscription.value ? '' : keyBudget.value.trim()
  const budgetYuan = budgetText ? Number(budgetText) : null
  if (budgetText && (!/^(?:\d+(?:\.\d{1,6})?|\.\d{1,6})$/.test(budgetText) ||
    budgetYuan <= 0 || !Number.isSafeInteger(Math.round(budgetYuan * 1_000_000)))) {
    keyError.value = '请输入大于 0 的预算金额，最多保留六位小数，留空表示不限。'
    return null
  }
  return { expiresAt, budgetYuan }
}

async function submitKey() {
  if (keyBusy.value || revealed.value) return
  const name = keyName.value.trim()
  if (name.length < 2) { keyError.value = 'API Key 名称需要至少 2 个字符。'; return }
  const id = editingKeyId.value
  const existing = id ? keys.value.find(item => item.id === id) : undefined
  if (id && !existing) return
  const selected = existing ? projectOf(existing.projectId) : project.value
  if (!selected) { keyError.value = '请先选择归属项目。'; return }
  if (!existing && !keysCreatable.value) { keyError.value = '请在项目空间内创建 API Key。'; return }
  const projectId = selected.id
  if (keys.value.some(item => !item.sample && item.id !== id && item.projectId === projectId && item.name.toLowerCase() === name.toLowerCase())) {
    keyError.value = '你在当前项目已有同名 API Key。'
    return
  }
  const quota = readKeyQuota(existing)
  if (!quota) return
  let settings
  if (existing) {
    const rateValues = [keyRpm.value.trim(), keyTpm.value.trim()]
    if (rateValues.some(value => value && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1))) {
      keyError.value = 'RPM 和 TPM 请输入正整数，留空为不限。'
      return
    }
    const [rpm, tpm] = rateValues.map(value => value ? Number(value) : null)
    settings = { description: keyDescription.value.trim(), rpm, tpm, ...quota }
  }
  const actorId = state.value.actorId
  const panel = props.panel
  keyBusy.value = true
  try {
    if (existing) {
      if (!canEditKey(existing)) return
      const result = await persistKey(projectId, { ...existing, name, ...settings }, keyVersion)
      if (result.cancelled) return
      keyModal.value = false
      proxy.$Message.success(result.approval ? 'API Key 变更已提交审批' : 'API Key 已保存')
    } else {
      if (!newKeyDraft) {
        const secret = 'sk-' + crypto.randomUUID().replaceAll('-', '')
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
        newKeyDraft = {
          secret, id: crypto.randomUUID(), masked: maskApiKey(secret),
          credentialDigest: Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
        }
      }
      const { secret, id: newId, masked, credentialDigest } = newKeyDraft
      const row = { id: newId, name, projectId, masked, credentialDigest, active: true,
        modelIds: state.value.sampleModels ? [] : state.value.enabled[projectId] || [], ...quota }
      await persistKey(projectId, row, keyVersion)
      if (panel && workspacePanel.value !== panel) return
      if (state.value.actorId !== actorId || !keyModal.value || page.value !== 'keys' ||
        project.value?.id !== projectId || !keysCreatable.value) return
      revealed.value = { secret }
    }
  } catch (error) {
    keyError.value = error.message
  } finally {
    keyBusy.value = false
  }
}

async function copySecret() {
  try {
    await navigator.clipboard.writeText(revealed.value.secret)
    copied.value = true
  } catch {
    const input = secretField.value
    input.focus()
    input.select()
  }
}

async function copyKeyId(id) {
  if (!(keyTab.value === 'business' ? keys.value : managedKeys.value).some(key => key.id === id)) return
  try {
    await navigator.clipboard.writeText(String(id))
    proxy.$Message.success('复制成功')
  } catch {
    const field = document.createElement('textarea')
    field.value = String(id)
    field.setAttribute('readonly', '')
    field.style.position = 'fixed'
    field.style.opacity = '0'
    document.body.appendChild(field)
    field.select()
    try {
      document.execCommand('copy')
      proxy.$Message.success('复制成功')
    } catch {
      proxy.$Message.error('复制失败')
    }
    document.body.removeChild(field)
  }
}

</script>

<style scoped>
.project-space-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  margin-bottom: 20px;
  padding: 0;
  background: var(--workspace-panel);
  border-radius: var(--xa-card-radius);
}

.settings-tabs { flex: 1; min-width: 0; }
.settings-tabs :deep(.haloe-tabs-line > .haloe-tabs-bar) { margin-bottom: 0; }
.xa-tab-surface .list-toolbar { margin-bottom: 20px; }
.project-space-back { flex: 0 0 auto; color: var(--workspace-muted); }
.project-space-back:hover { color: var(--workspace-blue); }

.model-permission-toolbar-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  min-width: 0;
}

.key-id-cell { display: flex; align-items: center; gap: 6px; min-width: 0; }
.key-id-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.key-id-copy {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}
.key-id-copy:hover { background: rgba(26, 106, 255, 0.08); }
.managed-secret { color: var(--workspace-muted); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
</style>

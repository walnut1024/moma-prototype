<template>
  <main class="tenant-approval workspace-ui" :class="{ 'tenant-approval-settings': settings }">
    <header v-if="settings" class="approval-settings-heading">
      <h1>审批设置</h1>
      <p>{{ workspaceState.identity?.tenantName || workspaceState.identity?.name }}</p>
    </header>
    <ModuleHeader v-else page="callLog" title="审批管理" />
    <e-alert v-if="error" type="error" show-icon>{{ error }}</e-alert>
    <template v-if="!loading && !error && dashboard">
      <template v-if="settings && dashboard.canManage">
        <div class="approval-tabs" role="tablist" aria-label="审批设置">
          <button type="button" role="tab" :aria-selected="settingsTab === 'rules'" @click="settingsTab = 'rules'">审批规则</button>
          <button type="button" role="tab" :aria-selected="settingsTab === 'all'" @click="settingsTab = 'all'">全部记录</button>
        </div>
        <section v-if="settingsTab === 'rules'" class="approval-rules">
          <e-table :data="dashboard.rules" :columns="ruleColumns" size="default">
            <template #matter="{ row }">
              <button type="button" class="approval-link" @click="editRule(row)">{{ row.title }}</button>
              <small>{{ row.description }}</small>
            </template>
            <template #range="{ row }">{{ rangeText(row) }}</template>
            <template #people="{ row }">{{ namesFor(row.approverIds) || '—' }}</template>
            <template #enabled="{ row }"><e-tag :color="row.enabled ? 'success' : 'default'">{{ row.enabled ? '已开启' : '已关闭' }}</e-tag></template>
            <template #ruleAction="{ row }"><e-button type="text" @click="editRule(row)">编辑</e-button></template>
          </e-table>
        </section>
      </template>
      <e-alert v-else-if="settings" show-icon>只有租户管理员可以配置本企业的审批规则。</e-alert>
      <template v-if="!settings || (dashboard.canManage && settingsTab === 'all')">
        <template v-if="!settings">
          <div class="approval-tabs" role="tablist" aria-label="个人审批">
            <button type="button" role="tab" :aria-selected="tab === 'review'" @click="openTab('review')">我的审批</button>
            <button type="button" role="tab" :aria-selected="tab === 'mine'" @click="openTab('mine')">我的申请</button>
          </div>
          <div v-if="tab === 'review'" class="approval-subtabs" aria-label="待办状态">
            <e-button v-for="[value, label] in views" :key="value" :type="reviewView === value ? 'primary' : 'default'"
              :aria-pressed="reviewView === value" size="small" @click="reviewView = value">{{ label }}</e-button>
          </div>
        </template>
        <div class="approval-filters">
          <e-button v-if="!settings && tab === 'mine' && dashboard.available?.length" type="primary" icon="add" aria-label="发起申请" @click="chooseMatter">发起申请</e-button>
          <div class="approval-filter-controls">
            <e-select v-model="ruleFilter" aria-label="筛选事项" placeholder="全部事项" transfer>
              <e-option value="" label="全部事项" />
              <e-option v-for="rule in availableFilters" :key="rule.id" :value="rule.id" :label="rule.title" />
            </e-select>
            <e-select v-model="statusFilter" aria-label="筛选审批状态" placeholder="全部审批状态" transfer>
              <e-option value="" label="全部审批状态" />
              <e-option v-for="([label], key) in approvalStatuses" :key="key" :value="key" :label="label" />
            </e-select>
            <e-select v-model="projectFilter" aria-label="筛选项目" placeholder="全部项目" transfer>
              <e-option value="" label="全部项目" />
              <e-option v-for="project in recordProjects" :key="project.id" :value="project.id" :label="project.name" />
            </e-select>
            <e-select v-if="settings || tab === 'mine'" v-model="executionFilter" aria-label="筛选生效状态" placeholder="全部生效状态" transfer>
              <e-option value="" label="全部生效状态" />
              <e-option v-for="([label], key) in executionStatuses" :key="key" :value="key" :label="label" />
            </e-select>
            <e-input v-model="search" icon="search" aria-label="搜索申请" placeholder="搜索标题、单号或对象" />
          </div>
        </div>
        <div class="approval-table">
          <e-table :data="visibleRows" :columns="requestColumns" size="default">
            <template #request="{ row }">
              <button type="button" class="approval-link" @click="openRecord(row.id)">{{ row.title }}</button>
              <small>{{ row.number }}</small>
            </template>
            <template #scope="{ row }">{{ row.projectId ? projectName(row.projectId) : row.tenantName || '当前企业' }}</template>
            <template #status="{ row }"><e-tag :color="statusLabel(row.approvalStatus)[1]">{{ statusLabel(row.approvalStatus)[0] }}</e-tag></template>
            <template #execution="{ row }"><e-tag :color="execLabel(row.executionStatus)[1]">{{ execLabel(row.executionStatus)[0] }}</e-tag></template>
            <template #time="{ row }">{{ approvalTime(row.updatedAt || row.createdAt) }}</template>
            <template #operation="{ row }"><e-button type="text" @click="openRecord(row.id)">{{ row.canApprove || row.canApply ? '处理' : '查看' }}</e-button></template>
            <template #empty><p class="approval-empty">{{ tab === 'review' && !settings ? '暂无相关待办' : '暂无相关申请' }}</p></template>
          </e-table>
        </div>
        <e-page v-if="filteredRows.length" class="approval-pagination" show-total show-sizer transfer
          :total="filteredRows.length" :current="page" :page-size="pageSize" :page-size-opts="[10, 20, 50]"
          @on-change="page = $event" @on-page-size-change="resizePage" />
      </template>
    </template>
    <p v-else-if="loading" class="approval-empty" role="status">正在读取审批记录…</p>

    <e-drawer v-model="matterOpen" transfer title="发起申请" :width="480" :mask-closable="false">
      <e-form label-position="top" class="approval-form">
        <e-form-item label="申请事项">
          <e-select v-model="matterId" aria-label="申请事项" transfer transfer-class-name="workspace-modal-select">
            <e-option v-for="rule in dashboard?.available || []" :key="rule.id" :value="rule.id" :label="rule.title" />
          </e-select>
        </e-form-item>
        <template v-if="matterId === 'cross-model'">
          <e-form-item label="模型服务" required>
            <e-select v-model="matterService" aria-label="模型服务" transfer transfer-class-name="workspace-modal-select" filterable>
              <e-option v-for="model in dashboard?.requestableModels || []" :key="model.id" :value="model.id" :label="model.name" />
            </e-select>
          </e-form-item>
          <e-form-item label="申请用途" label-for="tenant-approval-model-use" required>
            <e-input v-model="matterReason" element-id="tenant-approval-model-use" type="textarea" :rows="3" :maxlength="500" />
          </e-form-item>
          <p v-if="actionError" class="form-error" role="alert">{{ actionError }}</p>
        </template>
        <e-form-item v-else-if="matterId" label="目标项目">
          <e-select v-model="matterProject" aria-label="目标项目" transfer transfer-class-name="workspace-modal-select">
            <e-option v-for="project in matterProjects" :key="project.id" :value="project.id" :label="project.name" />
          </e-select>
        </e-form-item>
      </e-form>
      <div class="approval-drawer-actions">
        <e-button :disabled="busy" @click="matterOpen = false">取消</e-button>
        <e-button v-if="matterId === 'cross-model'" type="primary" :loading="busy" :disabled="!matterService || !matterReason.trim()" @click="submitModel">提交申请</e-button>
        <e-button v-else type="primary" :disabled="!matterId || !matterProject" @click="goToMatter">进入办理页面</e-button>
      </div>
    </e-drawer>

    <e-modal v-model="editOpen" transfer title="编辑审批规则" :width="560" :mask-closable="false">
      <e-form v-if="edit" label-position="top" class="approval-form">
        <h2>{{ edit.title }}</h2>
        <e-form-item label="启用规则"><e-switch v-model="edit.enabled" aria-label="启用规则" /></e-form-item>
        <e-form-item v-if="edit.id !== 'cross-model'" label="适用项目">
          <e-select v-model="edit.projectId" aria-label="适用项目" placeholder="全部项目" transfer transfer-class-name="workspace-modal-select">
            <e-option value="" label="全部项目" />
            <e-option v-for="project in projects" :key="project.id" :value="project.id" :label="project.name" />
          </e-select>
        </e-form-item>
        <e-form-item v-if="edit.id === 'project-key'" label="适用 API Key">
          <e-select v-model="edit.keyId" aria-label="适用 API Key" :disabled="!edit.projectId" :placeholder="edit.projectId ? '该项目全部业务 API Key' : '全部业务 API Key'" transfer transfer-class-name="workspace-modal-select">
            <e-option value="" :label="edit.projectId ? '该项目全部业务 API Key' : '全部业务 API Key'" />
            <e-option v-for="key in ruleKeys" :key="key.id" :value="key.id" :label="displayLabel(key.name, key.masked)" />
          </e-select>
        </e-form-item>
        <e-form-item label="审批人员">
          <e-select v-model="edit.approverIds" multiple filterable aria-label="审批人员" transfer transfer-class-name="workspace-modal-select" placeholder="按姓名搜索审批人">
            <e-option v-for="person in eligiblePeople" :key="person.id" :value="person.id" :label="person.name" />
          </e-select>
          <small>任一审批人可以处理，申请人须回避。</small>
        </e-form-item>
        <e-alert v-if="edit.wasEnabled && !edit.enabled" show-icon>关闭后仅影响新的变更。已提交申请仍按原规则办理。</e-alert>
        <p v-if="actionError" class="form-error" role="alert">{{ actionError }}</p>
      </e-form>
      <template #footer>
        <e-button @click="editOpen = false">取消</e-button>
        <e-button type="primary" :loading="busy" :disabled="edit?.enabled && !edit.approverIds.length" @click="saveRule">保存设置</e-button>
      </template>
    </e-modal>

    <e-modal :model-value="Boolean(detail)" transfer :title="detail?.title" :width="800" :mask-closable="false" @update:model-value="closeRecord">
      <div v-if="detail" class="approval-detail">
        <div class="approval-detail-heading">
          <span>{{ detail.number }}</span>
          <e-tag :color="statusLabel(detail.approvalStatus)[1]">{{ statusLabel(detail.approvalStatus)[0] }}</e-tag>
          <e-tag :color="execLabel(detail.executionStatus)[1]">{{ execLabel(detail.executionStatus)[0] }}</e-tag>
        </div>
        <dl class="approval-facts">
          <div><dt>申请人</dt><dd>{{ detail.applicantName }}</dd></div>
          <div><dt>提交时间（北京时间）</dt><dd>{{ approvalTime(detail.createdAt) }}</dd></div>
          <div><dt>变更对象</dt><dd>{{ typeof detail.target === 'string' ? detail.target : projectName(detail.projectId) }}</dd></div>
          <div><dt>当前环节</dt><dd>{{ detail.approvalStatus === 'pending' ? stageLabels[detail.stage] : statusLabel(detail.approvalStatus)[0] }}</dd></div>
        </dl>
        <h3>申请原因</h3><p>{{ detail.reason }}</p>
        <h3>变更内容</h3><ApprovalDiff :before="detail.before" :after="detail.after" />
        <e-alert v-if="detail.executionMessage" show-icon>{{ detail.executionMessage }}</e-alert>
        <h3>办理进度</h3>
        <dl v-if="detail.nodes?.length" class="approval-facts">
          <div v-for="node in detail.nodes" :key="node.side + '-' + node.ruleId">
            <dt>{{ node.title }}<template v-if="node.side === 'admin'">（平台）</template></dt>
            <dd>{{ statusLabel(node.status)[0] }}<template v-if="node.approverNames?.length">（{{ node.approverNames.join('、') }}）</template></dd>
          </div>
        </dl>
        <ol class="approval-history">
          <li v-for="(entry, index) in detail.history" :key="index">
            <strong>{{ historyLabels[entry.action] || entry.action }}</strong>
            <span>{{ entry.actorName }} · {{ approvalTime(entry.at) }}</span>
            <p v-if="entry.comment">{{ entry.comment }}</p>
            <p v-if="entry.internalComment">内部备注　{{ entry.internalComment }}</p>
          </li>
        </ol>
        <e-form v-if="detail.canApprove || detail.canTerminate" label-position="top" class="approval-form">
          <e-form-item label="处理意见（驳回或终止时必填）" label-for="tenant-approval-comment">
            <e-input v-model="comment" element-id="tenant-approval-comment" type="textarea" :rows="3" :maxlength="500" />
          </e-form-item>
        </e-form>
        <p v-if="actionError" class="form-error" role="alert">{{ actionError }}</p>
      </div>
      <template #footer>
        <e-button @click="closeRecord(false)">关闭</e-button>
        <template v-if="detail && !detail.readOnly">
          <e-button v-if="detail.canWithdraw" :disabled="busy" @click="decide('withdraw')">撤回申请</e-button>
          <e-button v-if="detail.canTerminate" :disabled="busy || !comment.trim()" @click="decide('terminate')">终止申请</e-button>
          <e-button v-if="detail.canApprove" :disabled="busy || !comment.trim()" @click="decide('reject')">驳回</e-button>
          <e-button v-if="detail.canApprove" type="primary" :loading="busy" @click="decide('approve')">通过</e-button>
          <e-button v-if="detail.canApply" type="primary" :loading="busy" @click="decide('apply')">{{ detail.executionStatus === 'failed' ? '重试生效' : '确认生效' }}</e-button>
          <e-button v-if="crossApplied(detail) && projects.length" type="primary" @click="goToProjectModels">去开通项目模型</e-button>
          <e-button v-if="canResubmit(detail)" type="primary" @click="jump(recordMatter(detail))">返回业务页重提</e-button>
        </template>
      </template>
    </e-modal>
    <e-modal v-model="targetOpen" transfer title="选择开通模型的项目" :width="440" :mask-closable="false">
      <e-select v-model="targetProject" aria-label="选择开通模型的项目" transfer transfer-class-name="workspace-modal-select">
        <e-option v-for="project in projects" :key="project.id" :value="project.id" :label="project.name" />
      </e-select>
      <template #footer>
        <e-button @click="targetOpen = false">取消</e-button>
        <e-button type="primary" :disabled="!targetProject" @click="openProjectModels(targetProject)">前往模型权限</e-button>
      </template>
    </e-modal>
  </main>
</template>

<script setup>
import { computed, getCurrentInstance, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { displayLabel } from '@prototype/display-label.mjs'
import ModuleHeader from './ModuleHeader.vue'
import ApprovalDiff from './ApprovalDiff.vue'
import { availableWorkspaces, currentWorkspace, reloadWorkspace, workspaceLocation, workspaceState } from './workspaceNavigation'
import { announceMarketChange } from '../tenant-preview/live.js'
import {
  approvalRequest, approvalsChanged, approvalStatuses, approvalTime, executionStatuses,
  notifyApprovalChange, tenantApprovals
} from '../tenant-preview/approvals.js'

const route = useRoute()
const router = useRouter()
const { proxy } = getCurrentInstance()
const settings = computed(() => route.name === 'tenantApprovalSettings')
const tab = computed(() => route.query.tab === 'mine' ? 'mine' : 'review')
const settingsTab = ref('rules')
const reviewView = ref('pending')
const search = ref('')
const statusFilter = ref('')
const ruleFilter = ref('')
const projectFilter = ref('')
const executionFilter = ref('')
const page = ref(1)
const pageSize = ref(10)
const selected = computed(() => route.query.id)
const busy = ref(false)
const loading = ref(true)
const error = ref('')
const actionError = ref('')
const comment = ref('')
const matterOpen = ref(false)
const matterId = ref('')
const matterProject = ref('')
const matterService = ref('')
const matterReason = ref('')
const targetOpen = ref(false)
const targetProject = ref('')
const editOpen = ref(false)
const edit = ref(null)
const dashboard = computed(() => tenantApprovals.value)
const records = computed(() => dashboard.value?.records || [])
const detail = computed(() => records.value.find(row => row.id === selected.value))
const projects = computed(() => dashboard.value?.projects || availableWorkspaces.value)
const recordProjects = computed(() => records.value[0]?.readOnly && workspaceState.value.sampleProjects
  ? availableWorkspaces.value : projects.value)
const views = [['pending', '待我审批'], ['execute', '待我生效'], ['processed', '我已处理']]
const stageLabels = { admin: '平台审核', tenant: '企业内部审核', platform: '平台审核' }
const historyLabels = {
  submit: '提交申请', submitted: '提交申请', approve: '审批通过', approved: '审批通过',
  reject: '驳回申请', rejected: '驳回申请', withdraw: '撤回申请', withdrawn: '撤回申请',
  terminate: '终止申请', terminated: '终止申请', apply: '确认生效', applied: '已生效',
  failed: '生效失败', conflict: '版本冲突'
}
const ruleColumns = [
  { title: '规则名称 / 触发动作', slot: 'matter', minWidth: 220 },
  { title: '适用范围', slot: 'range', minWidth: 130 },
  { title: '审批人员', slot: 'people', minWidth: 145 },
  { title: '规则状态', slot: 'enabled', width: 110 },
  { title: '操作', slot: 'ruleAction', width: 85 }
]
const requestColumns = [
  { title: '申请标题 / 单号', slot: 'request', minWidth: 185 },
  { title: '项目 / 对象', slot: 'scope', minWidth: 110 },
  { title: '申请人', key: 'applicantName', minWidth: 90 },
  { title: '审批状态', slot: 'status', minWidth: 100 },
  { title: '生效状态', slot: 'execution', minWidth: 100 },
  { title: '更新时间（北京时间）', slot: 'time', minWidth: 165 },
  { title: '操作', slot: 'operation', width: 82 }
]
const statusLabel = value => approvalStatuses[value] || ['—', 'default']
const execLabel = value => executionStatuses[value] || ['—', 'default']
const projectName = id => projects.value.find(project => project.id === id)?.name ||
  recordProjects.value.find(project => project.id === id)?.name || id || '当前企业'
const eligiblePeople = computed(() => {
  const rule = edit.value
  const allowed = rule?.projectId === rule?.originalProjectId ? rule?.eligibleApproverIds : undefined
  return (dashboard.value?.people || []).filter(person => !allowed || allowed.includes(person.id) || rule?.approverIds.includes(person.id))
})
const matterProjects = computed(() => {
  const rule = dashboard.value?.rules?.find(row => row.id === matterId.value) ||
    dashboard.value?.available?.find(row => row.id === matterId.value)
  return rule?.projectId ? projects.value.filter(project => project.id === rule.projectId) : projects.value
})
const ruleKeys = computed(() => (dashboard.value?.keys || []).filter(key => !edit.value?.projectId || key.projectId === edit.value.projectId))
const namesFor = ids => (ids || []).map(id => dashboard.value?.people?.find(person => person.id === id)?.name).filter(Boolean).join('、')
const rangeText = rule => {
  const key = dashboard.value?.keys?.find(candidate => candidate.id === rule.keyId)
  return [rule.projectId ? projectName(rule.projectId) : rule.id === 'cross-model' ? '当前企业' : '全部项目', key?.name].filter(Boolean).join(' / ')
}
const availableFilters = computed(() => [...new Map([
  ...records.value.map(row => ({ id: row.ruleId, title: row.ruleTitle || row.title })),
  ...(dashboard.value?.rules || [])
].filter(rule => rule.id).map(rule => [rule.id, rule])).values()])
const filteredRows = computed(() => records.value.filter(row => {
  if (!settings.value) {
    if (tab.value === 'mine' && !(row.mine ?? row.applicantId === dashboard.value?.actor?.id)) return false
    if (tab.value === 'review') {
      const view = reviewView.value
      const matches = view === 'processed' ? row.handled : view === 'pending' ? row.canApprove : row.canApply
      if (!matches && !(row.readOnly && row.sampleReview === view)) return false
    }
  }
  if (statusFilter.value && row.approvalStatus !== statusFilter.value) return false
  if (ruleFilter.value && row.ruleId !== ruleFilter.value) return false
  if (projectFilter.value && row.projectId !== projectFilter.value) return false
  if (executionFilter.value && row.executionStatus !== executionFilter.value) return false
  const needle = search.value.trim().toLowerCase()
  return !needle || [row.number, row.title, row.target, row.applicantName, projectName(row.projectId)].some(value => String(value ?? '').toLowerCase().includes(needle))
}))

const visibleRows = computed(() => filteredRows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
watch([tab, settingsTab, reviewView, search, statusFilter, ruleFilter, projectFilter, executionFilter], () => { page.value = 1 })
watch(filteredRows, rows => { page.value = Math.min(page.value, Math.max(1, Math.ceil(rows.length / pageSize.value))) })
watch(matterProjects, next => {
  if (!next.some(project => project.id === matterProject.value)) matterProject.value = next[0]?.id || ''
})
function resizePage(size) {
  pageSize.value = size
  page.value = 1
}

let loadController
async function load() {
  loadController?.abort()
  const controller = loadController = new AbortController()
  error.value = ''
  try {
    const data = await approvalRequest(undefined, { signal: controller.signal })
    if (!controller.signal.aborted) tenantApprovals.value = data
  } catch (failure) {
    if (!controller.signal.aborted) error.value = failure.message
  } finally {
    if (!controller.signal.aborted) loading.value = false
  }
}
watch(() => workspaceState.value.identity?.key, load, { immediate: true })
window.addEventListener(approvalsChanged, load)
onBeforeUnmount(() => {
  loadController?.abort()
  window.removeEventListener(approvalsChanged, load)
})
watch(selected, () => { comment.value = ''; actionError.value = '' })
watch(() => edit.value?.projectId, (id, previous) => {
  if (previous !== undefined && edit.value?.keyId && !ruleKeys.value.some(key => key.id === edit.value.keyId)) edit.value.keyId = ''
})
function openTab(next) {
  router.replace({ query: { ...route.query, tab: next, id: undefined } })
}
function openRecord(id) {
  router.push({ query: { ...route.query, id } })
}
function closeRecord(shown) {
  if (!shown && !busy.value) router.replace({ query: { ...route.query, id: undefined } })
}
function editRule(rule) {
  actionError.value = ''
  edit.value = { ...rule, projectId: rule.projectId || '', originalProjectId: rule.projectId || '', keyId: rule.keyId || '', approverIds: [...(rule.approverIds || [])], wasEnabled: rule.enabled }
  editOpen.value = true
}
async function saveRule() {
  const value = edit.value
  await act({ action: 'saveRule', ruleId: value.id, expectedRevision: value.revision, enabled: value.enabled,
    projectId: value.projectId, keyId: value.keyId, approverIds: value.approverIds }, '审批设置已保存', () => { editOpen.value = false })
}
async function act(body, success, done) {
  if (busy.value) return
  actionError.value = ''
  busy.value = true
  try {
    const result = await approvalRequest(body)
    if (body.action === 'apply') {
      await reloadWorkspace().catch(() => {})
      announceMarketChange('approval')
    }
    await load()
    notifyApprovalChange()
    if (success) proxy.$Message.success(success)
    done?.(result)
  } catch (failure) {
    actionError.value = failure.message
    if (failure.status === 409) await load()
  } finally {
    busy.value = false
  }
}
function decide(action) {
  const messages = { approve: '已通过', reject: '已驳回', withdraw: '已撤回', terminate: '已终止' }
  return act({ action, id: detail.value.id, comment: comment.value.trim() }, messages[action], () => { comment.value = '' })
}
function chooseMatter() {
  actionError.value = ''
  matterService.value = dashboard.value.requestableModels?.[0]?.id || ''
  matterReason.value = ''
  matterId.value = dashboard.value.available[0]?.id || ''
  matterProject.value = matterProjects.value.find(project => project.id === currentWorkspace.value?.id)?.id || matterProjects.value[0]?.id || ''
  matterOpen.value = true
}
const crossApplied = row => row.scope === 'cross' && row.executionStatus === 'applied'
const canResubmit = row => (row.mine ?? row.applicantId === dashboard.value?.actor?.id) &&
  (['rejected', 'withdrawn', 'terminated'].includes(row.approvalStatus) || ['conflict', 'cancelled'].includes(row.executionStatus))
const recordMatter = row => ({
  id: crossApplied(row) ? 'project-models' : row.ruleId,
  projectId: row.projectId || currentWorkspace.value?.id
})
function submitModel() {
  const serviceId = matterService.value
  return act({ action: 'requestModel', serviceId, reason: matterReason.value.trim() }, '组织模型授权申请已提交', ({ approval }) => {
    matterOpen.value = false
    openRecord(approval.id)
  })
}
function goToProjectModels() {
  if (projects.value.length === 1) return openProjectModels(projects.value[0].id)
  targetProject.value = projects.value.find(project => project.id === currentWorkspace.value?.id)?.id || projects.value[0]?.id || ''
  targetOpen.value = true
}
function openProjectModels(projectId) {
  targetOpen.value = false
  return jump({ id: 'project-models', projectId })
}
function goToMatter() {
  matterOpen.value = false
  jump({ id: matterId.value, projectId: matterProject.value })
}
function jump({ id, projectId }) {
  if (id === 'cross-model') return router.push({ name: 'modelSquareList', query: { scope: 'space' } })
  if (!projectId) return router.push({ name: 'welcome' })
  if (id === 'project-routing') return router.push(workspaceLocation('routes', projectId, { tab: 'smart' }))
  if (id === 'project-key') return router.push(workspaceLocation('keys', projectId))
  return router.push(workspaceLocation('settings', projectId, { tab: id === 'project-budget' ? 'budget' : 'models' }))
}
</script>

<style scoped>
.tenant-approval { padding: 20px; min-width: 0; }
.tenant-approval :deep(.xa-module-header) { margin-bottom: 20px; }
.approval-settings-heading { margin-bottom: 24px; }
.approval-settings-heading h1 { margin: 0; color: #1f1f21; font-size: 24px; line-height: 32px; }
.approval-settings-heading p { margin: 2px 0 0; }
.approval-tabs { display: flex; gap: 24px; border-bottom: 1px solid #dfe4ee; margin-bottom: 20px; }
.approval-tabs button { border: 0; border-bottom: 2px solid transparent; padding: 10px 4px; color: #515666; background: transparent; font: inherit; cursor: pointer; }
.approval-tabs button[aria-selected="true"] { border-bottom-color: #246bff; color: #1a64ee; font-weight: 600; }
.tenant-approval-settings .approval-tabs button[aria-selected="true"] { color: #1f1f21; }
.approval-subtabs { display: flex; gap: 6px; margin-bottom: 12px; }
.approval-filters, .approval-filter-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.approval-filters { justify-content: space-between; margin-bottom: 16px; }
.approval-filter-controls { margin-left: auto; }
.approval-filter-controls :deep(.haloe-select) { width: 140px; }
.approval-filter-controls :deep(.haloe-input-wrapper) { width: 250px; }
.approval-drawer-actions { display: flex; justify-content: flex-end; gap: 8px; padding-top: 16px; }
.approval-pagination { margin-top: 14px; }
.approval-table, .approval-rules { overflow: auto; }
.approval-rules { background: white; border: 1px solid #dae1ed; border-radius: 6px; }
.approval-link { color: #1a64ee; border: 0; padding: 0; cursor: pointer; font: inherit; background: transparent; text-align: left; }
.approval-table small, .approval-rules small, .approval-detail-heading small { display: block; color: #747987; }
.approval-empty { margin: 32px 0; text-align: center; color: #666e7c; }
.approval-form :deep(.haloe-form-item) { margin-block: 16px; }
.approval-detail { display: grid; gap: 12px; }
.approval-detail h3 { margin: 8px 0 0; }
.approval-detail p, .approval-detail dl { margin: 0; overflow-wrap: anywhere; }
.approval-detail-heading { display: flex; gap: 8px; align-items: center; }
.approval-facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; padding: 12px; background: #f5f7fb; }
.approval-facts dt { color: #657084; font-size: 12px; }
.approval-facts dd { margin: 3px 0 0; }
.approval-history { padding-left: 20px; margin: 0; }
.approval-history li { padding: 5px 0; }
.approval-history span { color: #657084; margin-left: 10px; }
</style>

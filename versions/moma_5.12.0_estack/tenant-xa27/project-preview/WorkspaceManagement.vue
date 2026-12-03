<template>
  <section v-if="mode === 'projects'" class="xa-list project-management">
    <div class="list-toolbar">
      <div class="management-controls">
        <e-button v-if="accountAdmin" type="primary" icon="add" @click="openProjectForm()">新建项目</e-button>
      </div>
      <div class="management-controls">
        <e-input v-model="search" class="list-search" clearable suffix="search" placeholder="搜索项目空间名称" />
      </div>
    </div>
    <e-table :columns="projectColumns" :data="visibleProjects" size="default">
      <template #name="{ row }">
        <div class="project-space-name">
          <e-button type="text" class="space-detail-link" @click="navigate('settings', {}, row.id)">{{ row.name }}</e-button>
          <span v-if="row.isDefault" class="workspace-default-badge">默认</span>
        </div>
      </template>
      <template #status="{ row }"><e-tag :color="row.status === '正常' ? 'success' : 'warning'" dark>{{ row.status }}</e-tag></template>
      <template #owner="{ row }">{{ personName(row.ownerMemberId) }}</template>
      <template #role="{ row }">{{ roleLabels[projectRole(state, row)] }}</template>
      <template #memberCount="{ row }">{{ row.members.length }}</template>
      <template #date="{ row }">{{ row.createdAt ? time(row.createdAt) : '—' }}</template>
      <template #actions="{ row }">
        <div class="project-row-actions">
          <e-button v-if="canManage(props.state, row)" type="text" @click="navigate('settings', {}, row.id)">编辑</e-button>
          <e-button type="text" class="space-enter-link" :disabled="row.status !== '正常'" @click="navigate('overview', {}, row.id)">进入</e-button>
          <e-button v-if="canDeleteProject(row)" type="text" class="project-delete" @click="askDelete(row.id)">删除项目</e-button>
        </div>
      </template>
      <template #empty>
        <div class="table-empty">
          <p v-if="search.trim()">暂无符合条件的项目。</p>
          <p v-else>暂无可访问项目。请联系租户管理员。</p>
        </div>
      </template>
    </e-table>
  </section>

  <div v-else-if="project" :class="{ 'xa-list xa-tab-surface settings-surface': $slots.tabs }">
    <slot name="tabs" />
    <section v-if="tab === 'general'" class="xa-list project-details">
      <div class="list-toolbar">
        <h2 class="section-title">项目信息</h2>
        <e-button v-if="manager" @click="openProjectForm(project)">编辑项目</e-button>
      </div>
      <dl class="project-facts">
        <div><dt>项目名称</dt><dd>{{ project.name }} <e-tag v-if="project.isDefault">默认</e-tag></dd></div>
        <div><dt>项目 ID</dt><dd><code>{{ project.id }}</code></dd></div>
        <div><dt>项目描述</dt><dd>{{ project.description || '—' }}</dd></div>
        <div><dt>项目负责人</dt><dd>{{ personName(project.ownerMemberId) }}</dd></div>
        <div><dt>当前角色</dt><dd>{{ roleLabels[projectRole(state, project)] }}</dd></div>
        <div><dt>所属部门</dt><dd>{{ departmentName(project.organizationId) }}</dd></div>
      </dl>
      <div v-if="accountAdmin" class="project-actions">
        <e-button v-if="!project.isDefault" type="error" ghost @click="askDelete(project.id)">删除项目</e-button>
        <p v-else class="list-note">默认项目不可删除。</p>
      </div>
    </section>

    <slot v-else-if="tab === 'models'" name="models" />

    <section v-else-if="tab === 'members'" class="xa-list">
      <div class="list-toolbar">
        <h2 class="section-title">项目成员</h2>
        <div v-if="manager" class="management-controls">
          <e-button type="primary" icon="add" :disabled="!availableNewMembers.length" @click="openMemberForm('add')">添加成员</e-button>
        </div>
      </div>
      <e-table :columns="memberColumns" :data="projectMembers" size="default">
        <template #person="{ row }">{{ personName(row.id) }} <e-tag v-if="row.owner">负责人</e-tag></template>
        <template #role="{ row }">{{ roleLabels[row.role] }}</template>
        <template #description="{ row }">{{ roleDescriptions[row.role] }}</template>
        <template #actions="{ row }">
          <template v-if="canEditMember(row)">
            <e-button v-if="accountAdmin" type="text" @click="openMemberForm('edit', row)">调整角色</e-button>
            <e-button type="text" @click="askRemove(row)">移除</e-button>
          </template>
        </template>
      </e-table>
    </section>

    <ProjectBudget v-else-if="tab === 'budget'" class="xa-list" :project="project" :state="state" />

    <section v-else-if="tab === 'logs'" class="xa-list">
      <h2 class="section-title">调用Prompt等全文采集</h2>
      <e-form v-if="logsEditable" class="settings-form" label-position="top" @submit.prevent="saveCapture">
        <e-form-item>
          <e-switch v-model="captureDraft" aria-label="调用Prompt等全文采集" />
        </e-form-item>
        <p class="list-note">默认仅记录元数据。开启后，具备项目管理权限的用户可以查看保留的调用正文。</p>
        <p v-if="captureError" class="form-error" role="alert">{{ captureError }}</p>
        <e-button type="primary" :disabled="saving" @click="saveCapture">保存日志设置</e-button>
      </e-form>
      <p v-else class="list-note">{{ project.captureContent ? '当前已启用正文采集。普通成员可查看自己的调用元数据。' : '当前仅采集调用元数据。' }}</p>
    </section>
  </div>

  <e-modal v-model="projectFormOpen" :transfer="mode === 'card-actions'" :class-name="modalClass(projectFormOpen)" :title="editingId ? '编辑项目' : '新建项目'" :mask-closable="false" :width="510">
    <e-form :model="projectForm" class="dialog-form" label-position="top" @submit.prevent="saveProject">
      <e-form-item label="项目名称" prop="projectName" required :rules="{ required: true, whitespace: true, message: '请输入项目名称。' }">
        <e-input v-model="projectName" element-id="workspace-project-name" :maxlength="32" placeholder="请输入项目名称" />
      </e-form-item>
      <e-form-item label="项目描述">
        <e-input v-model="projectDescription" element-id="workspace-project-description" type="textarea" :rows="3" :maxlength="120" placeholder="可填写项目用途" />
      </e-form-item>
      <e-form-item v-if="!editingId && state.systemAdministrator" label="项目负责人" prop="projectOwner" required :rules="{ required: true, message: '请选择项目负责人。' }">
        <e-select v-model="projectOwner" element-id="workspace-project-owner" transfer transfer-class-name="workspace-modal-select">
          <e-option v-for="person in accountUsers" :key="person.id" :value="person.id" :label="person.name" />
        </e-select>
      </e-form-item>
      <p v-if="projectError" class="form-error" role="alert">{{ projectError }}</p>
    </e-form>
    <template #footer><e-button :disabled="saving" @click="projectFormOpen = false">取消</e-button><e-button type="primary" :disabled="saving" @click="saveProject">{{ editingId ? '保存' : '创建项目' }}</e-button></template>
  </e-modal>

  <e-modal v-model="memberFormOpen" :transfer="mode === 'card-actions'" :class-name="modalClass(memberFormOpen)" :title="memberActionLabels[memberAction]" :mask-closable="false" :width="510">
    <e-form :model="memberForm" class="dialog-form" label-position="top" @submit.prevent="saveMember">
      <e-form-item label="成员" prop="selectedMember" required :rules="{ required: true, message: '请选择符合条件的成员。' }">
        <e-select v-model="selectedMember" element-id="workspace-member" :disabled="memberAction === 'edit'" transfer transfer-class-name="workspace-modal-select">
          <e-option v-for="person in eligibleMembers" :key="person.id" :value="person.id" :label="person.name" />
        </e-select>
      </e-form-item>
      <e-form-item label="项目角色">
        <e-select v-model="selectedRole" element-id="workspace-member-role" transfer transfer-class-name="workspace-modal-select">
          <e-option v-for="value in memberRoles" :key="value" :value="value" :label="roleLabels[value]" />
        </e-select>
      </e-form-item>
      <p class="list-note">{{ roleDescriptions[selectedRole] }}</p>
      <p v-if="memberError" class="form-error" role="alert">{{ memberError }}</p>
    </e-form>
    <template #footer><e-button :disabled="saving" @click="memberFormOpen = false">取消</e-button><e-button type="primary" :disabled="saving" @click="saveMember">{{ memberActionLabels[memberAction] }}</e-button></template>
  </e-modal>

  <e-modal v-model="confirmOpen" :transfer="mode === 'card-actions'" :class-name="modalClass(confirmOpen)" :title="confirmation.title" :mask-closable="false" :width="460">
    <p class="confirm-copy">{{ confirmation.body }}</p>
    <p v-if="confirmError" class="form-error" role="alert">{{ confirmError }}</p>
    <template #footer><e-button :disabled="saving" @click="confirmOpen = false">取消</e-button><e-button :disabled="saving" :type="confirmation.destructive ? 'error' : 'primary'" @click="confirmAction">{{ confirmation.button }}</e-button></template>
  </e-modal>
</template>

<script setup>
import { computed, getCurrentInstance, reactive, ref, watch } from 'vue'
import ProjectBudget from './ProjectBudget.vue'
import { accessibleProjects, canManage, keyStatus, projectRole, time } from './demo'
import { projectDetailsInput } from './live-data.mjs'
import { currentWorkspaceVersion, useWorkspaceDraft, workspaceCommand, updateWorkspaceProject } from './workspaceNavigation'

const props = defineProps({
  state: { type: Object, required: true },
  project: Object,
  mode: String,
  tab: String,
  canEditLogs: { type: Boolean, default: null }
})
const emit = defineEmits(['navigate'])
defineExpose({ openProjectForm, askDelete })
const { proxy } = getCurrentInstance()
const roleLabels = { account: '租户管理员', admin: '项目管理员', member: '普通成员' }
const roleDescriptions = {
  account: '管理租户下的全部项目空间。',
  admin: '管理本项目的普通成员、模型及日志设置，可编辑本项目预算，创建和管理自己的 API Key。',
  member: '查看本项目配置、用量和调用元数据，创建和管理自己的 API Key。'
}
const memberRoles = computed(() => accountAdmin.value ? ['admin', 'member'] : ['member'])
const memberActionLabels = { add: '添加成员', edit: '保存角色' }
const slot = (title, name, minWidth) => ({ title, slot: name, minWidth })
const projectBaseColumns = [
  slot('项目空间名称', 'name', 164), slot('状态', 'status', 95), slot('负责人', 'owner', 152),
  slot('当前角色', 'role', 115), slot('成员数', 'memberCount', 75), slot('创建时间', 'date', 120)
]
const memberColumns = [
  slot('成员', 'person', 140), slot('角色', 'role', 115), slot('权限', 'description', 240), slot('操作', 'actions', 150)
]

const accountAdmin = computed(() => props.state.isTenantAdmin === true)
const manager = computed(() => !!props.project && canManage(props.state, props.project))
const logsEditable = computed(() => (props.canEditLogs ?? true) && manager.value)
const accountUsers = computed(() => (props.state.organization?.members || []).filter(person => person.status === '已加入'))
const search = ref('')
const visibleProjects = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  return accessibleProjects(props.state).filter(project => project.name.toLowerCase().includes(keyword))
})
const projectColumns = computed(() => visibleProjects.value.length
  ? [...projectBaseColumns, slot('操作', 'actions', 220)]
  : projectBaseColumns)
const projectMembers = computed(() => {
  if (!props.project) return []
  const { ownerMemberId, members } = props.project
  return members.map(member => ({ ...member, owner: member.id === ownerMemberId }))
})
const availableNewMembers = computed(() => (props.project?.candidateMembers || []).filter(person => !person.role))

const projectFormOpen = ref(false)
const editingId = ref('')
const projectName = ref('')
const projectDescription = ref('')
const projectOwner = ref('')
const projectForm = reactive({ projectName, projectOwner })
const projectError = ref('')
const memberFormOpen = ref(false)
const memberAction = ref('add')
const selectedMember = ref('')
const selectedRole = ref('member')
const memberForm = reactive({ selectedMember })
const memberError = ref('')
const eligibleMembers = computed(() => {
  if (memberAction.value === 'edit') return projectMembers.value.filter(person => person.id === selectedMember.value)
  return availableNewMembers.value
})
const saving = ref(false)
const confirmError = ref('')
const captureError = ref('')
let projectVersion, memberVersion, captureVersion
let initialProject, initialMember
const confirmOpen = ref(false)
const confirmation = ref({})
const captureDraft = ref(false)
const projectDraft = () => JSON.stringify([projectName.value, projectDescription.value, projectOwner.value])
const memberDraft = () => JSON.stringify([selectedMember.value, selectedRole.value])
useWorkspaceDraft(() => (projectFormOpen.value && projectDraft() !== initialProject) ||
  (memberFormOpen.value && memberDraft() !== initialMember) ||
  (props.tab === 'logs' && logsEditable.value && captureDraft.value !== Boolean(props.project?.captureContent)))
watch(() => [props.project?.id, props.project?.captureContent], () => {
  captureDraft.value = Boolean(props.project?.captureContent)
  captureVersion = currentWorkspaceVersion()
  captureError.value = ''
}, { immediate: true })

const modalClass = open => open ? 'workspace-overlay' : 'workspace-overlay workspace-overlay-closing'
function personName(id) {
  return projectMembers.value.find(person => person.id === id)?.name ||
    accountUsers.value.find(person => person.id === id)?.name ||
    props.state.projects.flatMap(person => person.members).find(person => person.id === id)?.name || '—'
}
function departmentName(id) {
  const organization = props.state.organization
  return organization?.departments?.find(item => item.id === id || item.id === 'root' && id === organization.rootId)?.name || '—'
}
function navigate(view, query = {}, projectId) {
  emit('navigate', view, query, projectId)
}
async function commit(operation, errorField, success) {
  if (saving.value) return false
  saving.value = true
  errorField.value = ''
  try {
    const result = await operation()
    if (success) proxy.$Message.success(success)
    return result || true
  } catch (error) {
    errorField.value = error.message
    return false
  } finally {
    saving.value = false
  }
}
function openProjectForm(project) {
  if (project ? !canManage(props.state, project) : !accountAdmin.value) return
  editingId.value = project?.id || ''
  projectName.value = project?.name || ''
  projectDescription.value = project?.description || ''
  projectOwner.value = project?.ownerMemberId || props.state.actorId
  projectVersion = currentWorkspaceVersion()
  initialProject = projectDraft()
  projectError.value = ''
  projectFormOpen.value = true
}
async function saveProject() {
  const name = projectName.value.trim()
  if (!name) { projectError.value = '请输入项目名称。'; return }
  if (props.state.projects.some(project => !project.deletedAt && project.id !== editingId.value &&
    project.name.toLowerCase() === name.toLowerCase())) {
    projectError.value = '当前账户已有同名项目。'
    return
  }
  const description = projectDescription.value.trim()
  if (editingId.value) {
    const existing = props.state.projects.find(project => project.id === editingId.value)
    if (!existing || !canManage(props.state, existing)) return
    const input = projectDetailsInput(existing, { name, description })
    if (!await commit(() => updateWorkspaceProject(existing.id, 'settings', input, projectVersion), projectError, '项目已保存')) return
  } else {
    if (!props.state.canCreateProject) return
    const result = await commit(() => workspaceCommand('projectCreate', {
      name, description, ...(props.state.systemAdministrator && { administratorId: projectOwner.value })
    }, projectVersion), projectError, '项目已创建')
    if (!result) return
    projectFormOpen.value = false
    navigate('settings', { tab: 'general' }, 'project-' + result.operationId)
  }
  projectFormOpen.value = false
}
function requestConfirmation({ title, body, button, destructive = false, apply }) {
  confirmation.value = { title, body, button, destructive, apply }
  confirmError.value = ''
  confirmOpen.value = true
}
async function confirmAction() {
  if (await commit(confirmation.value.apply, confirmError)) confirmOpen.value = false
}
function blockingKeys(project) {
  return props.state.keys.filter(key => key.projectId === project.id && keyStatus(key) === '生效中')
}
function canDeleteProject(project) {
  return accountAdmin.value && !!project && !project.isDefault && !project.deletedAt
}
function askDelete(projectId) {
  const project = props.state.projects.find(item => item.id === projectId)
  if (!canDeleteProject(project)) return
  const keys = blockingKeys(project)
  if (keys.length) {
    requestConfirmation({
      title: '暂时无法删除项目',
      body: '该项目还有生效中的业务 API Key。请由 API Key 创建者停用后再删除项目。',
      button: '管理项目 API Key',
      apply: () => navigate('keys', {}, project.id)
    })
    return
  }
  const version = currentWorkspaceVersion()
  requestConfirmation({
    title: '删除项目', body: '删除「' + project.name + '」后，项目将停止新调用。',
    button: '确认删除', destructive: true,
    async apply() {
      if (!canDeleteProject(project) || blockingKeys(project).length) return
      await updateWorkspaceProject(project.id, 'status', { status: '已删除' }, version)
      proxy.$Message.success('项目已删除')
      navigate('projects', {}, props.state.lastProject)
    }
  })
}
function canEditMember(member) {
  return manager.value && !member.owner && (accountAdmin.value || member.role === 'member')
}
function openMemberForm(action, member) {
  if (!manager.value || (action !== 'add' && !accountAdmin.value)) return
  memberAction.value = action
  selectedMember.value = member?.id || eligibleMembers.value[0]?.id || ''
  selectedRole.value = member?.role || 'member'
  memberError.value = ''
  memberVersion = currentWorkspaceVersion()
  initialMember = memberDraft()
  memberFormOpen.value = true
}
async function saveMember() {
  const project = props.project
  const id = selectedMember.value
  if (!project || !manager.value) return
  if (!eligibleMembers.value.some(person => person.id === id)) { memberError.value = '请选择符合条件的成员。'; return }
  if (!memberRoles.value.includes(selectedRole.value) || id === project.ownerMemberId) return
  const existing = project.members.find(member => member.id === id)
  if (memberAction.value === 'edit' && (!accountAdmin.value || !existing)) return
  if (existing && !canEditMember(existing)) return
  const input = { memberId: id, role: selectedRole.value === 'admin' ? '项目管理员' : '项目成员' }
  if (await commit(() => updateWorkspaceProject(project.id, 'members', input, memberVersion), memberError, '成员已保存')) {
    memberFormOpen.value = false
  }
}
function askRemove(member) {
  const project = props.project
  if (!manager.value || member.id === project.ownerMemberId || member.id === props.state.actorId) return
  const version = currentWorkspaceVersion()
  requestConfirmation({
    title: '移除成员', body: '移除「' + personName(member.id) + '」后，其项目访问和在线体验权限将被撤销。',
    button: '确认移除', destructive: true,
    async apply() {
      const existing = project.members.find(item => item.id === member.id)
      if (!existing || !canEditMember(existing) || member.id === project.ownerMemberId) return
      await updateWorkspaceProject(project.id, 'members', { memberId: member.id, role: null }, version)
      proxy.$Message.success('成员已移除')
    }
  })
}
async function saveCapture() {
  if (!logsEditable.value) return
  if (props.project.captureContent === captureDraft.value) return
  const input = projectDetailsInput(props.project, { retainContent: captureDraft.value })
  await commit(() => updateWorkspaceProject(props.project.id, 'settings', input, captureVersion), captureError, '日志设置已保存')
}
</script>

<style scoped>
.workspace-ui .settings-surface > :deep(.xa-list) { margin: 0; padding: 0; }
.project-management > .list-toolbar { margin-bottom: 20px; }
.management-controls { display: flex; align-items: center; flex-wrap: wrap; gap: 12px }
.management-controls .list-note { white-space: nowrap }
.project-management .space-detail-link { padding-inline: 0 }
.project-facts { display: grid; grid-template-columns: minmax(180px, 1fr) minmax(180px, 1fr); gap: 20px 28px; max-width: 880px; margin: 20px 0 }
.project-facts dt { color: var(--workspace-muted); margin-bottom: 5px }
.project-facts dd { margin-left: 0; word-break: break-word }
.project-row-actions { display: flex; align-items: center; gap: 12px }
.project-row-actions .haloe-btn-text { padding-inline: 0 }
.project-management .project-delete { color: var(--workspace-error) }
.project-actions { display: flex; gap: 8px; border-top: 1px solid var(--workspace-divider); padding-top: 16px }
.project-actions p { margin: 0 }
.settings-form { max-width: 440px; margin-top: 18px }
.settings-form p { margin-bottom: 12px }
.dialog-form :deep(.haloe-form-item) { margin-bottom: 14px }
.dialog-form h3, .dialog-form p { margin: 0 0 12px }
.confirm-copy { margin: 0; white-space: pre-line }
</style>

<template>
  <section class="budget-settings">
    <div v-if="showHeading" class="panel-heading">
      <h2 class="section-title">项目预算</h2>
      <span class="list-note">{{ tokenBudget ? '按额度周期统计' : '北京时间自然月' }}</span>
    </div>
    <dl v-if="tokenBudget" class="budget-summary">
      <div><dt>周期内已用</dt><dd>{{ usedTokens == null ? '—' : usedTokens.toLocaleString('zh-CN') + ' Token' }}</dd></div>
      <div><dt>Token 额度</dt><dd>{{ project.tokenBudget?.limit == null ? '不限额' : project.tokenBudget.limit.toLocaleString('zh-CN') + ' Token' }}</dd></div>
      <div><dt>重置周期</dt><dd>{{ periods[project.tokenBudget?.period || 'total'] }}</dd></div>
    </dl>
    <dl v-else class="budget-summary">
      <div><dt>本月已用</dt><dd>{{ money(budget.spent) }}</dd></div>
      <div><dt>月预算</dt><dd>{{ budget.enabled ? money(budget.amount) : '不限额' }}</dd></div>
      <div><dt>当前状态</dt><dd><ProjectBudgetStatus :budget="budget" /></dd></div>
    </dl>
    <e-alert v-if="!tokenBudget && budget.stopped" type="error" show-icon>
      项目已达到月预算的超限阈值。提高预算、调整阈值或关闭超限停服可恢复调用。
    </e-alert>
    <e-form v-if="canEditBudget && tokenBudget" class="budget-form" label-position="top" @submit.prevent="saveBudget">
      <section class="budget-group">
        <e-form-item class="budget-field" label="Token 额度（百万 Token）" label-for="workspace-token-limit">
          <e-input v-model="tokenFields.limit" element-id="workspace-token-limit" placeholder="不限额" inputmode="decimal" />
        </e-form-item>
        <e-form-item class="budget-field" label="额度重置周期" label-for="workspace-token-period">
          <e-select v-model="tokenFields.period" element-id="workspace-token-period" transfer>
            <e-option v-for="(label, value) in periods" :key="value" :value="value" :label="label" />
          </e-select>
        </e-form-item>
      </section>
      <section class="budget-group">
        <e-form-item class="budget-field" label="TPM" label-for="workspace-budget-tpm">
          <e-input v-model="tokenFields.tpm" element-id="workspace-budget-tpm" placeholder="不限额" inputmode="numeric" />
        </e-form-item>
        <e-form-item class="budget-field" label="RPM" label-for="workspace-budget-rpm">
          <e-input v-model="tokenFields.rpm" element-id="workspace-budget-rpm" placeholder="不限额" inputmode="numeric" />
        </e-form-item>
        <e-form-item class="budget-field" label="每日批处理 Token 限额（百万 Token）" label-for="workspace-budget-batch">
          <e-input v-model="tokenFields.dailyBatchLimit" element-id="workspace-budget-batch" placeholder="不限额" inputmode="decimal" />
        </e-form-item>
      </section>
      <div class="budget-footer">
        <p v-if="budgetError" class="form-error" role="alert">{{ budgetError }}</p>
        <e-button type="primary" :disabled="saving" @click="saveBudget">{{ budgetNeedsApproval ? '提交审批' : '保存预算' }}</e-button>
      </div>
    </e-form>
    <e-form v-else-if="canEditBudget" class="budget-form" label-position="top" @submit.prevent="saveBudget">
      <section class="budget-group">
        <div class="budget-policy">
          <div><h3>启用月预算</h3><p class="list-note">关闭后不限额。</p></div>
          <e-switch v-model="budgetEnabled" aria-label="月预算" />
        </div>
        <e-form-item v-if="budgetEnabled" class="budget-field" label="预算金额（元）" label-for="workspace-budget-amount">
          <e-input v-model="budgetAmount" element-id="workspace-budget-amount" placeholder="请输入月预算" inputmode="decimal" />
          <p class="list-note">输入正数，最多 6 位小数。</p>
        </e-form-item>
      </section>
      <section v-if="budgetEnabled" class="budget-group">
        <div class="budget-policy">
          <div><h3>超限停服</h3><p class="list-note">预计超出阈值的新请求将被拒绝。</p></div>
          <e-switch v-model="hardStop" aria-label="超限停服" />
        </div>
        <e-form-item v-if="hardStop" class="budget-field" label="停服阈值（%）" label-for="workspace-budget-threshold">
          <e-input v-model="stopAt" element-id="workspace-budget-threshold" placeholder="请输入超限阈值" inputmode="numeric" />
          <p class="list-note">填写 1–100 的整数。</p>
        </e-form-item>
      </section>
      <div class="budget-footer">
        <p v-if="budgetError" class="form-error" role="alert">{{ budgetError }}</p>
        <e-button type="primary" :disabled="saving" @click="saveBudget">保存预算</e-button>
      </div>
    </e-form>
    <p v-else class="list-note">只读视图 · 租户管理员和本项目管理员可编辑预算。</p>
  </section>
</template>

<script setup>
import { computed, getCurrentInstance, reactive, ref, watch } from 'vue'
import { limitIncreased, tenantApprovalApplies } from '../tenant-preview/approvals.js'
import ProjectBudgetStatus from './ProjectBudgetStatus.vue'
import { budgetSummary, canManage, DEFAULT_BUDGET_THRESHOLD, money } from './demo'
import { PROJECT_BUDGET_PERIODS as periods, millionTokens, projectTokenBudget } from '../../src/project-token-budget.mjs'
import { projectDetailsInput } from './live-data.mjs'
import { currentWorkspaceVersion, updateWorkspaceProject, useWorkspaceDraft } from './workspaceNavigation'

const props = defineProps({
  state: { type: Object, required: true },
  project: { type: Object, required: true },
  showHeading: { type: Boolean, default: true }
})
const emit = defineEmits(['saved'])
const { proxy } = getCurrentInstance()
const canEditBudget = computed(() => canManage(props.state, props.project))
const budgetEnabled = ref(false)
const budgetAmount = ref('0')
const stopAt = ref(String(DEFAULT_BUDGET_THRESHOLD))
const hardStop = ref(false)
const budgetError = ref('')
const budget = computed(() => props.project ? budgetSummary(props.state, props.project) : { spent: 0, amount: 0 })
const tokenBudget = computed(() => Object.hasOwn(props.project || {}, 'tokenBudget') || !props.project?.spendBudget)
const usedTokens = computed(() => props.state.projectBudgets?.[props.project.id]?.tokens)
const tokenFields = reactive({ limit: '', period: 'total', tpm: '', rpm: '', dailyBatchLimit: '' })
const budgetNeedsApproval = computed(() => {
  if (!canEditBudget.value || !tokenBudget.value || !tenantApprovalApplies('project-budget', props.project?.id)) return false
  const current = props.project.tokenBudget
  try {
    const next = projectTokenBudget(tokenFields)
    return (current?.period || 'total') !== (next?.period || 'total') ||
      ['limit', 'tpm', 'rpm', 'dailyBatchLimit'].some(field => limitIncreased(current?.[field], next?.[field]))
  } catch {
    return false
  }
})
const saving = ref(false)
let version, initial
const budgetDraft = () => JSON.stringify(tokenBudget.value ? tokenFields : [budgetEnabled.value, budgetAmount.value, stopAt.value, hardStop.value])
useWorkspaceDraft(() => canEditBudget.value && budgetDraft() !== initial)

watch(() => props.project?.id, () => {
  version = currentWorkspaceVersion()
  loadDraft()
}, { immediate: true })

function loadDraft() {
  const current = props.project?.tokenBudget
  Object.assign(tokenFields, { limit: millionTokens(current?.limit), period: current?.period || 'total',
    tpm: current?.tpm == null ? '' : String(current.tpm), rpm: current?.rpm == null ? '' : String(current.rpm),
    dailyBatchLimit: millionTokens(current?.dailyBatchLimit) })
  budgetEnabled.value = Boolean(props.project?.budget.enabled)
  budgetAmount.value = String(props.project?.budget.amount ?? 0)
  stopAt.value = String(props.project?.budget.stopAt ?? DEFAULT_BUDGET_THRESHOLD)
  hardStop.value = Boolean(props.project?.budget.hardStop)
  budgetError.value = ''
  initial = budgetDraft()
}

function saveBudget() {
  if (!canEditBudget.value || !props.project || saving.value) return
  if (tokenBudget.value) {
    try { projectTokenBudget(tokenFields) } catch (error) {
      budgetError.value = error.message
      return
    }
    return applyBudget(props.project, 'tokenBudget', { ...tokenFields })
  }
  const enabled = budgetEnabled.value
  const amountText = enabled ? budgetAmount.value.trim() : '0'
  if (enabled && (!/^\d{1,9}(\.\d{1,6})?$/.test(amountText) || Number(amountText) <= 0)) {
    budgetError.value = '请输入大于 0 的金额，最多 6 位小数。'
    return
  }
  const amount = Number(amountText)
  const stop = enabled && hardStop.value
  const threshold = stop ? Number(stopAt.value.trim()) : props.project.budget.stopAt
  if (stop && (!Number.isInteger(threshold) || threshold < 1 || threshold > 100)) {
    budgetError.value = '超限阈值请输入 1 至 100 的整数。'
    return
  }
  budgetError.value = ''
  const project = props.project
  const next = projectDetailsInput(project, { amount: enabled ? amountText : '', stop, warnAt: threshold })
  if (enabled && amount < budget.value.spent) {
    proxy.$Modal.confirm({
      title: '预算低于本月已消耗',
      content: '新预算 ' + money(amount) + ' 低于本月已消耗 ' + money(budget.value.spent) + '，保存后项目会立即超预算。是否继续？',
      okText: '继续保存',
      cancelText: '取消',
      onOk: () => applyBudget(project, 'settings', next)
    })
    return
  }
  return applyBudget(project, 'settings', next)
}

async function applyBudget(project, type, next) {
  if (!canEditBudget.value || props.project?.id !== project.id || saving.value) return
  saving.value = true
  budgetError.value = ''
  try {
    const result = await updateWorkspaceProject(project.id, type, next, version)
    if (result.cancelled) return
    if (result.approval) {
      loadDraft()
      proxy.$Message.success('预算变更已提交审批')
      return
    }
    version = currentWorkspaceVersion()
    initial = budgetDraft()
    proxy.$Message.success('预算已保存')
    emit('saved')
  } catch (error) {
    budgetError.value = error.message
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.budget-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 12px 16px;
  background: var(--workspace-page);
  border-radius: 8px;
}
.panel-heading + .budget-summary { margin-top: 12px }
.budget-summary > div { min-width: 0 }
.budget-summary dt { margin-bottom: 4px; color: var(--workspace-muted); font-size: 12px; line-height: 18px }
.budget-summary dd {
  min-height: 26px;
  margin: 0;
  color: var(--workspace-text);
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.budget-form { display: grid; gap: 20px; margin: 20px 0 0 }
.budget-group { display: grid; gap: 10px; min-width: 0 }
.budget-form .budget-field { margin: 0 }
.budget-field :deep(.haloe-input-wrapper) { max-width: 280px }
.budget-field :deep(.haloe-form-item-label) { padding-bottom: 4px }
.budget-field p, .budget-policy p { margin: 4px 0 0 }
.budget-policy {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
}
.budget-policy h3 { margin: 0; color: var(--workspace-text); font-size: 14px; font-weight: 600; line-height: 20px }
.budget-policy :deep(.haloe-switch) { flex-shrink: 0 }
.budget-footer { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px 12px }
.budget-footer p { margin: 0 auto 0 0 }
</style>

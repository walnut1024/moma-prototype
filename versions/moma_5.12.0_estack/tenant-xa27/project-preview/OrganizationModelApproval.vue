<template>
  <e-button v-if="models.length" @click="openRequest">申请组织模型授权</e-button>
  <e-drawer v-model="opened" transfer title="申请组织模型授权" :mask-closable="false" :width="540"
    :closable="!saving">
    <e-form label-position="top" @submit.prevent="submit">
      <e-form-item label="申请组织">{{ workspaceState.identity?.tenantName || '当前企业' }}</e-form-item>
      <e-form-item label="模型服务" required>
        <e-select v-model="serviceId" aria-label="模型服务" transfer transfer-class-name="workspace-modal-select">
          <e-option v-for="model in models" :key="model.id" :value="model.id" :label="model.name" />
        </e-select>
      </e-form-item>
      <e-form-item label="申请用途" label-for="tenant-org-model-reason" required>
        <e-input v-model="reason" element-id="tenant-org-model-reason" type="textarea" :maxlength="500" :rows="4" />
      </e-form-item>
      <e-alert show-icon>组织获得授权后，可按项目需要开通此模型服务。</e-alert>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    </e-form>
    <div class="approval-drawer-actions">
      <e-button :disabled="saving" @click="opened = false">取消</e-button>
      <e-button type="primary" :loading="saving" :disabled="!serviceId || !reason.trim()" @click="submit">提交申请</e-button>
    </div>
  </e-drawer>
</template>

<script setup>
import { computed, getCurrentInstance, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { approvalRequest, notifyApprovalChange, tenantApprovals } from '../tenant-preview/approvals.js'
import { workspaceState } from './workspaceNavigation'
const props = defineProps({ model: { type: Object, required: true } })
const router = useRouter()
const { proxy } = getCurrentInstance()
const opened = ref(false)
const saving = ref(false)
const serviceId = ref('')
const reason = ref('')
const error = ref('')
const models = computed(() => {
  if (!tenantApprovals.value?.canRequestModel || props.model.sample || !props.model.approvalCardId) return []
  return (tenantApprovals.value.requestableModels || []).filter(model => model.cardId === props.model.approvalCardId)
})
watch(() => props.model.approvalCardId, () => { if (!saving.value) opened.value = false })
function openRequest() {
  serviceId.value = models.value[0]?.id || ''
  reason.value = ''
  error.value = ''
  if (serviceId.value) opened.value = true
}
async function submit() {
  if (saving.value || !reason.value.trim()) return
  const model = models.value.find(item => item.id === serviceId.value)
  if (!model) return
  saving.value = true
  error.value = ''
  try {
    const { approval } = await approvalRequest({ action: 'requestModel', serviceId: model.id, reason: reason.value.trim(), expectedRevision: model.revision })
    notifyApprovalChange()
    opened.value = false
    proxy.$Message.success('组织模型授权申请已提交')
    await router.push({ name: 'tenantApprovals', query: { scope: 'space', tab: 'mine', id: approval.id } })
  } catch (failure) {
    error.value = failure.message
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.approval-drawer-actions { display: flex; justify-content: flex-end; gap: 8px; padding-top: 16px; }
</style>

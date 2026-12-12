<template>
  <e-modal :model-value="!!approvalPrompt" transfer :title="approvalPrompt?.title || '提交审批'" :mask-closable="false"
    :width="540" @update:model-value="closeWhenHidden">
    <template v-if="approvalPrompt">
      <e-alert v-if="approvalPrompt.ruleLabel" show-icon>审批事项　{{ approvalPrompt.ruleLabel }}</e-alert>
      <div v-if="approvalPrompt.before || approvalPrompt.after" class="approval-diff">
        <ApprovalDiff :before="approvalPrompt.before" :after="approvalPrompt.after" />
      </div>
      <p v-if="approvalPrompt.approverNames?.length" class="approval-prompt-people">
        审批人　{{ approvalPrompt.approverNames.join('、') }}
      </p>
      <e-form label-position="top" @submit.prevent="confirm">
        <e-form-item label="申请原因" label-for="workspace-approval-reason" required>
          <e-input v-model="reason" element-id="workspace-approval-reason" type="textarea" :rows="3" :maxlength="500" />
        </e-form-item>
      </e-form>
    </template>
    <template #footer>
      <e-button @click="closeApprovalPrompt()">取消</e-button>
      <e-button type="primary" :disabled="!reason.trim()" @click="confirm">提交审批</e-button>
    </template>
  </e-modal>
</template>

<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import ApprovalDiff from './ApprovalDiff.vue'
import { approvalPrompt, closeApprovalPrompt } from '../tenant-preview/approvals.js'

const reason = ref('')
watch(approvalPrompt, () => { reason.value = '' })
onBeforeUnmount(() => closeApprovalPrompt())
const closeWhenHidden = visible => { if (!visible) closeApprovalPrompt() }
const confirm = () => { if (reason.value.trim()) closeApprovalPrompt(reason.value.trim()) }
</script>

<style scoped>
.approval-diff { overflow: auto; margin-block: 16px; }
.approval-prompt-people { margin-block: 16px; color: #53617a; }
</style>

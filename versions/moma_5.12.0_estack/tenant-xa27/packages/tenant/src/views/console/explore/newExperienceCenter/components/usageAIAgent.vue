<template>
  <e-modal
    :model-value="isModalVisible"
    :title="$t('explore.newExperienceCenter.readAgreement')"
    :closable="false"
    :mask-closable="false"
    @on-ok="onOk"
    @on-cancel="onCancel"
  >
    <div
      class="tips-modal"
      @click="onTo('massServ')"
    >
      {{ $t('explore.newExperienceCenter.agentServiceAgreement') }}
    </div>
  </e-modal>
</template>
<script setup>
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const config = useAppConfig()
const props = defineProps({
  isModalVisible: Boolean
})
const onCancel = () => {
  emit('cancelApprovalInfo')
}
const emit = defineEmits(['updateApprovalInfo'])
const onOk = () => {
  emit('updateApprovalInfo')
}
const onTo = (address) => {
  window.open(`${opLink(address)}`, '_blank')
}
</script>
<style scoped lang="scss">
.tips-modal {
  color: #1a6aff;
  cursor: pointer;
  text-align: center;
}
</style>

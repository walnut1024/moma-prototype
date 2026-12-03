<template>
  <div>
    <eModal
      v-model="agreementModal"
      :title="$t('orderManage.order.studioAgreement.readAgreementTitle')"
      :ok-text="$t('orderManage.order.studioAgreement.agreedOkText')"
      @on-ok="onConfirm"
    >
      <e-button
        id="maas-serviceorder-ecloudagreement-button"
        type="text"
        @click="onAgreementClick('ecloud', openAgreement)"
      >
        {{ $t('orderManage.common.ecloudAgreement') }}
      </e-button>
      <!-- <e-button
        id="maas-serviceorder-llmplatformusagestatement-button"
        type="text"
        @click="onTo('jiutianServ')"
        >{{ $t('orderManage.order.studioAgreement.jiutianInstruction') }}</e-button
      > -->
      <e-button
        id="maas-serviceorder-llmplatformusagestatement-button"
        type="text"
        @click="onAgreementClick('moma', openAgreement)"
        >{{ momaDeclarationText }}</e-button
      >
    </eModal>
    <AgreementModal
      v-model="docVisible"
      :title="docTitle"
      :src="docSrc"
    />
  </div>
</template>
<script setup>
import { ref, computed, defineAsyncComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { onAgreementClick, getMomaDeclarationText, getAgreementSrc } from '@/utils/common'
// 协议弹窗按需加载，避免其 chunk 阻塞订购页首屏
const AgreementModal = defineAsyncComponent(() => import('@/views/console/components/AgreementModal.vue'))

const { t } = useI18n()
const emit = defineEmits(['confirmAgree'])
const agreementModal = ref(false)
// 服务使用声明文案（江苏通过顶层 momaDeclaration 覆盖）
const momaDeclarationText = computed(() => getMomaDeclarationText(t('orderManage.order.studioAgreement.momaServiceDeclaration')))

const docVisible = ref(false)
const docTitle = ref('')
const docSrc = ref('')
const openAgreement = (type) => {
  docTitle.value = type === 'ecloud' ? t('orderManage.common.ecloudAgreement') : momaDeclarationText.value
  docSrc.value = getAgreementSrc(type)
  docVisible.value = true
}

const onConfirm = () => {
  agreementModal.value = false
  emit('confirmAgree')
}

defineExpose({ agreementModal })
</script>

<style scoped></style>

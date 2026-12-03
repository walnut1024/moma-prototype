<template>
  <div class="price-card xa-surface">
    <div class="xa-card-title card-title">
      <div>
        <div class="border" />
        {{ $t('explore.modelSquare.modelPrice') }}
      </div>
      <e-button
        type="text"
        @click="onClickPriceHelp"
        >{{ $t('explore.modelSquare.billingDescription') }}</e-button
      >
    </div>
    <div class="price-desc">
      <div class="price-label">{{ $t('explore.modelSquare.modelCallInput') }}</div>
      <div class="price-value">
        ￥{{ inputPrice || '--' }}<span class="price-unit">{{ $t('explore.modelSquare.perMillionTokens') }}</span>
      </div>
      <div class="price-label">{{ $t('explore.modelSquare.modelCallOutput') }}</div>
      <div class="price-value">
        ￥{{ outputPrice || '--' }}<span class="price-unit">{{ $t('explore.modelSquare.perMillionTokens') }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { getMaasGroup } from '@/api/modelSquare'

const { t } = useI18n()
const config = useAppConfig()
const props = defineProps({
  chaGroupId: String,
  inputPrice: Number,
  outputPrice: Number
})

const modelInput = ref(0)
const modelOutput = ref(0)

onMounted(() => {
  getMaasGroup('CIDC-RP-48').then((res) => {
    if (res.bill.length) {
      const chaGroup = res.bill.find((group) => group.chaGroupId === props.chaGroupId)
      for (const scene of chaGroup.scenes) {
        if (scene.sceneName === t('explore.modelSquare.inputTokens')) {
          modelInput.value = parseFloat(scene.fee)
        } else if (scene.sceneName === t('explore.modelSquare.outputTokens')) {
          modelOutput.value = parseFloat(scene.fee)
        } else if (scene.sceneName === t('explore.modelSquare.tokensPricing')) {
          modelInput.value = modelOutput.value = parseFloat(scene.fee)
        }
      }
    }
  })
})
const onClickPriceHelp = () => {
  window.parent.postMessage({ helpCenterUrl: `${opLink('tokensPriceUrl')}?accessType=helpWindow` })
  // window.open(`${opLink('tokensPriceUrl')}`, '_blank')
}
</script>

<style scoped lang="scss">
.price-card {
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 20px;
  background: #fff;
  .card-title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
    color: #1f1f21;
    font-size: 16px;
    font-weight: 500;
    > div {
      display: flex;
      align-items: center;
    }
    .border {
      height: 18px;
      width: 4px;
      background: rgb(26, 106, 255);
      margin-right: 10px;
    }
  }
  .price-desc {
    display: flex;
    font-size: 14px;
    .price-label {
      color: #1f1f21;
      margin-right: 36px;
    }
    .price-value {
      color: #e63a2e;
      margin-right: 100px;
      .price-unit {
        color: #7d7e87;
      }
    }
  }
}
</style>

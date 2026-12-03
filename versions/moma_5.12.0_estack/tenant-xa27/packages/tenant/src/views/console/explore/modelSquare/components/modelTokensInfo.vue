<template>
  <div class="token-card xa-surface">
    <div class="xa-card-title card-title">
      <div>
        <div class="border" />
        {{ $t('explore.modelSquare.tokensLimit') }}
      </div>
    </div>
    <e-row justify="start">
      <e-col
        span="6"
        class="token-desc"
      >
        <div class="token-label">{{ $t('explore.modelSquare.contextWindow') }}</div>
        <div class="token-value">{{ modelInfo.contextWindow || 0 }} k</div>
      </e-col>
      <e-col
        span="6"
        class="token-desc"
      >
        <div class="token-label">{{ $t('explore.modelSquare.maxInputTokenLength') }}</div>
        <div class="token-value">{{ modelInfo.maxInputTokens || 0 }} k</div>
      </e-col>
      <e-col
        span="6"
        class="token-desc"
      >
        <div class="token-label">{{ $t('explore.modelSquare.maxOutputTokenLength') }}</div>
        <div class="token-value">{{ modelInfo.maxOutputTokens || 0 }} k</div>
      </e-col>
    </e-row>
    <e-row
      justify="start"
      style="margin-top: 16px"
    >
      <e-col
        span="6"
        class="token-desc"
      >
        <div class="token-label">
          TPM
          <e-tooltip placement="top">
            <e-icon
              type="help-circle"
              size="14"
              style="margin-left: 2px"
            ></e-icon>
            <template #content>
              <div class="tip-content">{{ $t('explore.modelSquare.tpmTooltip') }}</div>
            </template>
          </e-tooltip>
        </div>
        <div class="token-value">{{ modelInfo.tpmLimit || 0 }} k</div>
      </e-col>
      <e-col
        span="6"
        class="token-desc"
      >
        <div class="token-label">
          RPM
          <e-tooltip placement="top">
            <e-icon
              type="help-circle"
              size="14"
              style="margin-left: 2px"
            ></e-icon>
            <template #content>
              <div class="tip-content">{{ $t('explore.modelSquare.rpmTooltip') }}</div>
            </template>
          </e-tooltip>
        </div>
        <div class="token-value">{{ modelInfo.rpmLimit || 0 }} k</div>
      </e-col>
    </e-row>
  </div>
</template>

<script setup>
const props = defineProps({
  modelInfo: Object
})
</script>

<style scoped lang="scss">
.token-card {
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
  .token-desc {
    display: flex;
    font-size: 14px;
    .token-label {
      width: 152px;
      color: #1f1f21;
      margin-right: 40px;
    }
    .token-value {
      color: #5e5e65;
    }
  }
}
</style>

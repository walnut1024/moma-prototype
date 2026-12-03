<template>
  <div class="detail">
    <img
      src="@/assets/img/noOrder.png"
      alt=""
    />
    <div class="abnormal-information">
      <div class="top">
        {{
          $t('orderManage.order.npPermission.noPermissionTitle', {
            type:
              serviceType === 'icpResource'
                ? $t('orderManage.order.npPermission.icpResource')
                : $t('orderManage.order.npPermission.presetModelService')
          })
        }}
      </div>
      <div class="tip">
        {{
          $t('orderManage.order.npPermission.noPermissionTip', {
            type:
              serviceType === 'icpResource'
                ? $t('orderManage.order.npPermission.icpResource')
                : $t('orderManage.order.npPermission.presetModelService')
          })
        }}
      </div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  serviceType: String
})
</script>

<style lang="scss" scoped>
.detail {
  height: calc(100vh - 400px);
  min-height: 450px;
  background-color: #fff;
  padding: 55px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin-bottom: -80px;
  margin-left: -30px;
  margin-right: -30px;
  img {
    width: 390px;
    height: 192px;
  }
  .abnormal-information {
    text-align: center;
    color: #333333;
    .top {
      margin: 10px;
      font-size: 18px;
      font-weight: 400;
      line-height: normal;
    }
    .tip {
      font-size: 12px;
      font-weight: 400;
      margin-bottom: 25px;
    }
  }
}
</style>

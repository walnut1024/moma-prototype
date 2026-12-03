<template>
  <div class="new-header">
    <div class="img">
      <img
        :src="img"
        alt="headerImg"
        height="80"
        width="80"
        v-if="img"
      />
    </div>
    <div class="header-title">
      <div class="title-name">
        {{ title }}
        <span v-if="isAgent"
          >「<span class="agent-title">{{ $t('menu.agentApp') }}</span
          >」</span
        >
        <!-- <span
          class="title-help"
          @click="onGoHelpCenter"
          v-if="isShowHelp && !isAgent"
        >
          帮助中心
          <e-icon
            type="skip"
            size="14"
          ></e-icon
        ></span> -->
      </div>
      <div
        class="title-desc"
        style="display: flex"
      >
        {{ desc }}
      </div>
    </div>
    <div class="title-right">
      <slot name="right"></slot>
    </div>
  </div>

  <div
    class="guide-wrap"
    v-if="guideDefaultOpen && guides"
  >
    <div
      v-for="(item, i) in guides"
      :key="i"
      class="card"
    >
      <div class="title">{{ item.title }}</div>
      <div class="desc">{{ item.desc }}</div>
    </div>
  </div>
</template>

<script setup>
import { originUrl } from '@moma/shared'
import { opLink } from '@/utils/opLink'
import { useAppConfig } from '@/utils/appConfig'
import useConfigStore from '@/store/modules/config'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CHAT_AGENT, GUIDES } from '../../constants'
const config = useAppConfig()

const props = defineProps({
  img: String,
  guideType: String,
  guideDefaultOpen: {
    type: Boolean,
    default: true
  },
  title: String,
  desc: String,
  helpUrl: {
    type: String,
    default: 'help'
  },
  isAgent: {
    type: Boolean,
    default: false
  }
})
const isShowHelp = computed(() => !config.platform?.eisEnv && !config.platform?.liteEnv)

const guides = computed(() => GUIDES[props.guideType])

const onGoHelpCenter = () => {
  window.parent.postMessage({ helpCenterUrl: `${opLink(props.helpUrl)}?accessType=helpWindow` })
  // window.open(`${opLink('help')}`, '_blank')
}

const router = useRouter()
const route = useRoute()

const onGoCreate = (e) => {
  e?.preventDefault()
  if (process.env.NODE_ENV === 'development') {
    let objectRoute = router.resolve({
      name: 'agentAppCreate',
      query: {
        projectId: route.query.projectId,
        pageType: 'create',
        poolId: route.query.poolId,
        agentType: CHAT_AGENT
      }
    })
    window.open(objectRoute.href, '_blank')
  } else {
    window.open(
      `${originUrl('/estack/web/icp/console/agentCenter/myAgent')}?projectId=${route.query.projectId}&poolId=${route.query.poolId}&agentType=${CHAT_AGENT}&pageType=create&from=maas`,
      '_blank'
    )
  }
}
</script>

<style scoped lang="scss">
.new-header {
  display: flex;
  position: relative;
  align-items: center;
  width: 100%;
  .agent-title {
    background: linear-gradient(to right, #002cff, #4f00ff);
    -webkit-background-clip: text;
    color: transparent;
  }
  .img {
    margin-right: 20px;
    height: 80px;
  }
  .header-title {
    width: calc(100% - 250px);
  }
  .title-name {
    font-size: 24px;
    color: #1f1f21;
    font-weight: 600;
    margin-bottom: 8px;
  }
  .title-help {
    color: #1a6aff;
    font-size: 14px;
    cursor: pointer;
    font-weight: 400;
    margin-left: 5px;
    &:hover {
      color: #4787ff;
    }
    &:active {
      color: #1458d7;
    }
  }
  .title-desc {
    font-size: 14px;
    color: #3e3f43;
  }
  .title-right {
    margin-left: auto;
    padding-right: 10px;
  }

}

.guide-wrap {
  margin-top: 20px;
  width: 100%;

  display: flex;
  gap: 20px;

  .card {
    flex: 1;
    padding: 20px;
    border-radius: 8px;
    max-height: 110px;
    background-image: url('@/assets/img/card_bg.svg');
    background-size: cover;
    background-position: center;
    background-repeat: no-repeat;

    .title {
      color: rgb(31, 31, 33);
      font-family: 苹方-简;
      font-size: 16px;
      font-weight: 600;
      line-height: 22px;
      letter-spacing: 0px;
      text-align: left;
    }

    .desc {
      margin-top: 8px;
      color: rgb(125, 126, 135);
      font-family: 苹方-简;
      font-size: 12px;
      font-weight: 400;
      line-height: 18px;
      letter-spacing: 0px;
      text-align: justify;
    }
  }
}

.glass-container {
  border-radius: 8px;
  backdrop-filter: blur(5.44px);
  -webkit-backdrop-filter: blur(5.44px); /* Safari兼容性 */
  background:
    radial-gradient(158.52% 105.48% at 29% 155%, rgba(129, 39, 255, 0.2) 0.763%, rgba(190, 44, 255, 0) 100%),
    radial-gradient(250.93% 79.12% at 84% 0%, rgba(188, 216, 255, 0.3) 0%, rgba(122, 158, 255, 0) 100%),
    linear-gradient(0deg, rgb(239, 252, 255), rgb(255, 255, 255));
  opacity: 0.9;
}

.glass-container-fallback {
  border-radius: 8px;
  background: rgba(239, 252, 255, 0.8);
  opacity: 0.9;
}

@supports (backdrop-filter: blur(5.44px)) or (-webkit-backdrop-filter: blur(5.44px)) {
  .glass-container-fallback {
    backdrop-filter: blur(5.44px);
    -webkit-backdrop-filter: blur(5.44px);
    background:
      radial-gradient(158.52% 105.48% at 29% 155%, rgba(129, 39, 255, 0.2) 0.763%, rgba(190, 44, 255, 0) 100%),
      radial-gradient(250.93% 79.12% at 84% 0%, rgba(188, 216, 255, 0.3) 0%, rgba(122, 158, 255, 0) 100%),
      linear-gradient(0deg, rgb(239, 252, 255), rgb(255, 255, 255));
  }
}
</style>

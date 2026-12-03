<template>
  <div class="xa-landing">
    <header
      class="site-nav"
      :class="{ 'is-scrolled': isScrolled }"
    >
      <a
        class="brand"
        :aria-label="t.brandName"
      >
        <span
          class="brand-mark"
          aria-hidden="true"
        >
          <img
            :src="xionganLogo"
            alt=""
          />
        </span>
        <span class="brand-copy">
          <span class="brand-name">{{ t.brandName }}</span>
          <span class="brand-en">{{ t.brandEn }}</span>
        </span>
      </a>
      <nav
        class="nav-actions"
        :aria-label="t.brandName"
      >
        <button
          v-if="false"
          class="nav-link"
          type="button"
          @click="toggleLocale"
        >
          {{ langTooltip }}
        </button>
        <button
          class="console-btn"
          type="button"
          @click="goToConsole"
        >
          {{ t.navConsole }}
          <span aria-hidden="true">→</span>
        </button>
      </nav>
    </header>

    <main id="top">
      <section
        class="hero-section"
        aria-labelledby="landing-title"
      >
        <div
          class="aurora-field"
          aria-hidden="true"
        >
          <span class="light-beam beam-one"></span>
          <span class="light-beam beam-two"></span>
          <span class="light-grid"></span>
        </div>

        <div class="hero-inner">
          <h1
            id="landing-title"
            class="hero-title"
          >
            {{ t.heroTitle }}
          </h1>
          <p class="hero-subtitle">{{ t.heroTitleEn }}</p>
          <p class="hero-desc">{{ t.heroDesc }}</p>
          <div class="hero-actions">
            <button
              class="primary-btn"
              type="button"
              @click="goToConsole"
            >
              {{ t.btnConsole }}
              <span aria-hidden="true">→</span>
            </button>
          </div>
          <dl
            class="hero-stats"
            :aria-label="t.heroStatsLabel"
          >
            <div
              v-for="item in t.heroStats"
              :key="item.label"
              class="hero-stat"
            >
              <dt>{{ item.value }}</dt>
              <dd>{{ item.label }}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section
        class="portal-section opc-section"
        aria-labelledby="opc-title"
      >
        <div class="section-heading">
          <h2 id="opc-title">{{ t.sectionOpc }}</h2>
          <p>{{ t.opcSubtitle }}</p>
        </div>

        <div
          class="opc-tabs"
          role="tablist"
          :aria-label="t.sectionOpc"
        >
          <button
            v-for="(tab, index) in t.opcTabs"
            :id="`opc-tab-${tab.key}`"
            :key="tab.key"
            class="opc-tab"
            :class="{ active: opcTab === tab.key }"
            type="button"
            role="tab"
            :aria-selected="opcTab === tab.key"
            :aria-controls="`opc-panel-${tab.key}`"
            :tabindex="opcTab === tab.key ? 0 : -1"
            @click="selectOpcTab(tab.key)"
            @keydown="onOpcTabKeydown($event, index)"
          >
            <img
              class="opc-tab-icon"
              :src="opcTab === tab.key ? planeCyanImg : planePinkImg"
              alt=""
              aria-hidden="true"
            />
            {{ tab.label }}
          </button>
        </div>

        <Transition
          name="panel-fade"
          mode="out-in"
        >
          <div
            :id="`opc-panel-${opcTab}`"
            :key="opcTab"
            class="opc-grid"
            role="tabpanel"
            :aria-labelledby="`opc-tab-${opcTab}`"
          >
            <article
              v-for="item in opcPlans"
              :key="item.title"
              class="opc-card"
            >
              <span
                class="opc-badge"
                :class="`opc-badge-${item.badgeColor}`"
                >{{ item.badge }}</span
              >
              <h3 class="opc-card-title">{{ item.title }}</h3>
              <p class="opc-card-desc">{{ item.desc }}</p>
              <p class="opc-card-price">{{ item.price }}</p>
            </article>
          </div>
        </Transition>
      </section>

      <section
        class="portal-section compare-section"
        aria-labelledby="compare-title"
      >
        <div class="section-heading">
          <h2 id="compare-title">{{ t.sectionCompare }}</h2>
          <p>{{ t.compareSubtitle }}</p>
        </div>

        <div class="compare-table-wrapper">
          <table class="compare-table">
            <thead>
              <tr>
                <th class="compare-col-label">{{ t.compareMetricLabel }}</th>
                <th
                  v-for="plan in t.comparePlans"
                  :key="plan.key"
                >
                  <div class="compare-plan-name">{{ plan.name }}</div>
                  <div class="compare-plan-price">{{ plan.price }}</div>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in t.compareRows"
                :key="row.label"
              >
                <th class="compare-col-label">{{ row.label }}</th>
                <td
                  v-for="plan in t.comparePlans"
                  :key="plan.key"
                >
                  {{ row[plan.key] }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="compare-note">{{ t.compareNote }}</p>
      </section>

      <section
        class="portal-section features-section"
        aria-labelledby="features-title"
      >
        <div class="section-heading">
          <h2 id="features-title">{{ t.sectionFeatures }}</h2>
          <!-- <p>{{ t.featureSubtitle }}</p> -->
        </div>
        <div class="feature-grid">
          <article
            v-for="item in featureItems"
            :key="item.title"
            class="feature-card"
          >
            <div class="card-image">
              <img
                :src="item.image"
                :alt="item.title"
              />
            </div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.desc }}</p>
          </article>
        </div>
      </section>

      <section
        class="portal-section advantages-section"
        aria-labelledby="advantages-title"
      >
        <div class="section-heading">
          <h2 id="advantages-title">{{ t.sectionAdvantages }}</h2>
          <!-- <p>{{ t.advantageSubtitle }}</p> -->
        </div>
        <div class="advantage-grid">
          <article
            v-for="item in advantageItems"
            :key="item.title"
            class="advantage-card"
          >
            <div class="advantage-visual">
              <img
                :src="item.image"
                :alt="item.subtitle"
              />
            </div>
            <div class="advantage-content">
              <span>{{ item.subtitle }}</span>
              <h3>{{ item.title }}</h3>
              <p>{{ item.desc }}</p>
            </div>
          </article>
        </div>
      </section>

      <section
        class="portal-section scenarios-section"
        aria-labelledby="scenarios-title"
      >
        <div class="section-heading">
          <h2 id="scenarios-title">{{ t.sectionScenarios }}</h2>
          <!-- <p>{{ t.scenarioSubtitle }}</p> -->
        </div>

        <div
          class="scenario-tabs"
          role="tablist"
          :aria-label="t.sectionScenarios"
        >
          <button
            v-for="(tab, index) in t.scenarios"
            :id="`scenario-tab-${tab.key}`"
            :key="tab.key"
            class="scenario-tab"
            :class="{ active: currentTab === tab.key }"
            type="button"
            role="tab"
            :aria-selected="currentTab === tab.key"
            :aria-controls="`scenario-panel-${tab.key}`"
            :tabindex="currentTab === tab.key ? 0 : -1"
            @click="selectScenario(tab.key)"
            @keydown="onTabKeydown($event, index)"
          >
            {{ tab.label }}
          </button>
        </div>

        <Transition
          name="panel-fade"
          mode="out-in"
        >
          <article
            :id="`scenario-panel-${currentScenario.key}`"
            :key="currentScenario.key"
            class="scenario-panel"
            role="tabpanel"
            :aria-labelledby="`scenario-tab-${currentScenario.key}`"
          >
            <div class="scenario-visual">
              <img
                :src="currentScenarioImg"
                :alt="currentScenario.title"
              />
            </div>
            <div class="scenario-copy">
              <h3>{{ currentScenario.title }}</h3>
              <p class="scenario-intro">{{ currentScenario.intro }}</p>

              <div class="scenario-detail">
                <h4>{{ t.detailTitle }}</h4>
                <ul>
                  <li
                    v-for="item in currentScenario.scenarios"
                    :key="item.label"
                  >
                    <span>{{ item.label }}</span>
                    {{ item.text }}
                  </li>
                </ul>
              </div>

              <div class="scenario-value">
                <h4>{{ t.valueTitle }}</h4>
                <p>{{ currentScenario.value }}</p>
              </div>
            </div>
          </article>
        </Transition>
      </section>

      <section
        class="final-cta"
        aria-labelledby="final-title"
      >
        <div class="final-inner">
          <h2 id="final-title">{{ t.finalTitle }}</h2>
          <p>{{ t.finalSubtitle }}</p>
          <!-- <button class="primary-btn light" type="button" @click="goToConsole">
            {{ t.finalCta }}
            <span aria-hidden="true">→</span>
          </button> -->
        </div>
      </section>
    </main>

    <footer class="site-footer">
      {{ t.copyright }}
    </footer>

    <a
      class="order-float"
      :href="`${BASE}order/serviceOrder`"
      :aria-label="t.btnOrder"
    >
      <img
        :src="orderFloatImg"
        alt=""
      />
    </a>
  </div>
</template>

<script setup>
import { useAppConfig } from '@/utils/appConfig'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import LOCALES from './locales'
import useConfigStore from '@/store/modules/config'
import xionganLogo from '@/assets/img/login/xiongan-logo.png'
import featureAggregationImg from '@/assets/img/landing/features/多模型聚合.png'
import featureRoutingImg from '@/assets/img/landing/features/智能路由调度.png'
import featureObserveImg from '@/assets/img/landing/features/全链路可观测.png'
import featureSecurityImg from '@/assets/img/landing/features/安全管控.png'
import advantageOpenImg from '@/assets/img/landing/advantages/更开放@3x.png'
import advantageEfficientImg from '@/assets/img/landing/advantages/更高效@3x.png'
import advantageFullImg from '@/assets/img/landing/advantages/更全面@3x.png'
import advantageReliableImg from '@/assets/img/landing/advantages/更可靠@3x.png'
import scenarioCustomerImg from '@/assets/img/landing/scenarios/智能客服.png'
import scenarioContentImg from '@/assets/img/landing/scenarios/内容创作.png'
import scenarioCodeImg from '@/assets/img/landing/scenarios/代码研发.png'
import scenarioDataImg from '@/assets/img/landing/scenarios/数据分析.png'
import orderFloatImg from '@/assets/img/landing/order-float.svg'
import planePinkImg from '@/assets/img/landing/opc/icon-plane-pink.svg'
import planeCyanImg from '@/assets/img/landing/opc/icon-plane-cyan.svg'

const featureImages = [featureAggregationImg, featureRoutingImg, featureObserveImg, featureSecurityImg]
const advantageImages = [advantageOpenImg, advantageEfficientImg, advantageFullImg, advantageReliableImg]
const scenarioImages = {
  'customer-service': scenarioCustomerImg,
  'content-creation': scenarioContentImg,
  'code-development': scenarioCodeImg,
  'data-analysis': scenarioDataImg
}

const locale = ref(localStorage.getItem('moma-locale') || 'zh')
const currentTab = ref(LOCALES.landing[locale.value].scenarios[0].key)
const opcTab = ref(LOCALES.landing[locale.value].opcTabs[0].key)
const isScrolled = ref(false)

const BASE = import.meta.env.BASE_URL
const goToConsole = () => {
  window.location.href = `${BASE}console/explore/modelSquare/modelSquareList`
}

function toggleLocale() {
  const next = locale.value === 'zh' ? 'en' : 'zh'
  locale.value = next
  localStorage.setItem('moma-locale', next)
  currentTab.value = LOCALES.landing[next].scenarios[0].key
}

function selectScenario(key) {
  currentTab.value = key
}

function selectOpcTab(key) {
  opcTab.value = key
}

function onOpcTabKeydown(event, index) {
  const tabs = t.value.opcTabs
  const lastIndex = tabs.length - 1
  let nextIndex = index

  if (event.key === 'ArrowRight') nextIndex = index === lastIndex ? 0 : index + 1
  if (event.key === 'ArrowLeft') nextIndex = index === 0 ? lastIndex : index - 1
  if (event.key === 'Home') nextIndex = 0
  if (event.key === 'End') nextIndex = lastIndex

  if (nextIndex !== index) {
    event.preventDefault()
    opcTab.value = tabs[nextIndex].key
    requestAnimationFrame(() => {
      document.getElementById(`opc-tab-${tabs[nextIndex].key}`)?.focus()
    })
  }
}

function onTabKeydown(event, index) {
  const tabs = t.value.scenarios
  const lastIndex = tabs.length - 1
  let nextIndex = index

  if (event.key === 'ArrowRight') nextIndex = index === lastIndex ? 0 : index + 1
  if (event.key === 'ArrowLeft') nextIndex = index === 0 ? lastIndex : index - 1
  if (event.key === 'Home') nextIndex = 0
  if (event.key === 'End') nextIndex = lastIndex

  if (nextIndex !== index) {
    event.preventDefault()
    currentTab.value = tabs[nextIndex].key
    requestAnimationFrame(() => {
      document.getElementById(`scenario-tab-${tabs[nextIndex].key}`)?.focus()
    })
  }
}

function handleScroll() {
  isScrolled.value = window.scrollY > 12
}

onMounted(() => {
  document.documentElement.classList.add('landing-page-active')
  document.body.classList.add('landing-page-active')
  handleScroll()
  window.addEventListener('scroll', handleScroll, { passive: true })
})

onBeforeUnmount(() => {
  document.documentElement.classList.remove('landing-page-active')
  document.body.classList.remove('landing-page-active')
  window.removeEventListener('scroll', handleScroll)
})

const t = computed(() => {
  const base = LOCALES.landing[locale.value]
  const branding = useAppConfig()?.branding || {}
  // 品牌配置覆盖（config.json 的 BRANDING.productName / productNameEn）
  return {
    ...base,
    brandName: branding.productName || base.brandName,
    brandEn: branding.productNameEn || base.brandEn,
    heroTitle: branding.productName || base.heroTitle,
    heroTitleEn: branding.productNameEn || base.heroTitleEn
  }
})
const langTooltip = computed(() => (locale.value === 'zh' ? 'EN' : '中文'))
const featureItems = computed(() => t.value.features.map((item, index) => ({ ...item, image: featureImages[index] })))
const advantageItems = computed(() => t.value.advantages.map((item, index) => ({ ...item, image: advantageImages[index] })))
const currentScenario = computed(() => t.value.scenarios.find((item) => item.key === currentTab.value) || t.value.scenarios[0])
const currentScenarioImg = computed(() => scenarioImages[currentScenario.value.key] || scenarioCustomerImg)
const opcPlans = computed(() => t.value.opcPlans[opcTab.value] || [])
</script>

<style scoped lang="scss">
:global(html.landing-page-active),
:global(body.landing-page-active) {
  min-width: 0 !important;
  overflow-x: hidden !important;
  overflow-y: auto !important;
}

:global(body.landing-page-active #app),
:global(body.landing-page-active .app-eis),
:global(body.landing-page-active .app-ecloud) {
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
  overflow-x: hidden !important;
}

.xa-landing {
  min-height: 100vh;
  color: #102035;
  background: linear-gradient(180deg, #fbfdff 0%, #f6f9fd 46%, #ffffff 100%);
  font-family:
    Inter,
    ui-sans-serif,
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    'PingFang SC',
    'Microsoft YaHei',
    Arial,
    sans-serif;
  line-height: 1.65;
}

button {
  font: inherit;
}

.site-nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 72px;
  padding: 0 clamp(20px, 4vw, 56px);
  background: rgba(251, 253, 255, 0.78);
  border-bottom: 1px solid rgba(210, 223, 238, 0);
  transition:
    background 0.24s ease,
    border-color 0.24s ease,
    box-shadow 0.24s ease;

  &.is-scrolled {
    background: rgba(255, 255, 255, 0.9);
    border-color: rgba(210, 223, 238, 0.9);
    box-shadow: 0 18px 42px rgba(30, 70, 112, 0.08);
    backdrop-filter: blur(16px);
  }
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  color: inherit;
  text-decoration: none;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  overflow: hidden;

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
}

.brand-copy {
  display: flex;
  flex-direction: column;
  line-height: 1.12;
}

.brand-name {
  font-size: 16px;
  font-weight: 700;
  color: #102035;
}

.brand-en {
  margin-top: 4px;
  font-size: 11px;
  color: #64748b;
  text-transform: uppercase;
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.nav-link,
.console-btn,
.primary-btn {
  border: 0;
  cursor: pointer;
}

.nav-link {
  min-width: 52px;
  height: 36px;
  padding: 0 14px;
  color: #35506e;
  background: transparent;
  border-radius: 999px;

  &:hover {
    color: #1477ff;
    background: rgba(20, 119, 255, 0.08);
  }
}

.console-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 18px;
  color: #ffffff;
  background: #1477ff;
  border-radius: 6px;
  box-shadow: 0 12px 28px rgba(20, 119, 255, 0.22);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;

  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 18px 34px rgba(20, 119, 255, 0.28);
  }
}

.hero-section {
  position: relative;
  min-height: min(720px, 100vh);
  padding: 96px 24px 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #fbfdff;
}

.aurora-field {
  position: absolute;
  inset: 0;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    inset: -20% -10%;
    background:
      linear-gradient(105deg, rgba(20, 119, 255, 0) 18%, rgba(20, 119, 255, 0.13) 34%, rgba(50, 197, 255, 0.18) 47%, rgba(20, 119, 255, 0) 64%),
      linear-gradient(78deg, rgba(21, 176, 151, 0) 18%, rgba(21, 176, 151, 0.12) 44%, rgba(255, 255, 255, 0) 70%);
    filter: blur(2px);
    animation: curtain-flow 12s ease-in-out infinite alternate;
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: radial-gradient(ellipse at center, rgba(255, 255, 255, 0.2) 0%, #fbfdff 72%);
  }
}

.light-beam {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 34%;
  background: linear-gradient(90deg, transparent, rgba(126, 193, 255, 0.2), transparent);
  transform: skewX(-18deg);
  opacity: 0.7;
}

.beam-one {
  left: 4%;
}

.beam-two {
  right: 5%;
  opacity: 0.45;
}

.light-grid {
  position: absolute;
  left: 8%;
  right: 8%;
  bottom: 0;
  height: 42%;
  background: linear-gradient(rgba(20, 119, 255, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(20, 119, 255, 0.08) 1px, transparent 1px);
  background-size: 56px 56px;
  mask-image: linear-gradient(to top, rgba(0, 0, 0, 0.56), transparent);
}

.hero-inner {
  position: relative;
  z-index: 2;
  width: min(960px, 100%);
  text-align: center;
}

.hero-title {
  margin: 0;
  font-size: clamp(34px, 4.6vw, 50px);
  font-weight: 800;
  line-height: 1.14;
  color: #0f1f34;
  letter-spacing: 0;
  white-space: nowrap;
}

.hero-subtitle {
  margin: 18px 0 0;
  font-size: clamp(17px, 2vw, 26px);
  font-weight: 700;
  color: #1477ff;
  letter-spacing: 0.24em;
  text-transform: uppercase;
}

.hero-desc {
  width: min(776px, 100%);
  margin: 30px auto 0;
  color: #4b6078;
  font-size: 15px;
  line-height: 1.9;
}

.hero-actions {
  margin-top: 50px;
}

.hero-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(16px, 4vw, 48px);
  width: min(880px, 100%);
  margin: 52px auto 0;
  padding: 0;
}

.hero-stat {
  min-width: 0;
  text-align: center;

  dt {
    margin: 0;
    color: #343842;
    font-size: clamp(28px, 3.6vw, 40px);
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.08em;
  }

  dd {
    margin: 18px 0 0;
    color: #2f3540;
    font-size: 14px;
    line-height: 1.4;
    white-space: nowrap;
  }
}

.primary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 50px;
  padding: 0 40px;
  color: #ffffff;
  background: linear-gradient(135deg, #1477ff 0%, #075bd8 100%);
  border-radius: 6px;
  font-size: 16px;
  font-weight: 700;
  box-shadow: 0 18px 40px rgba(20, 119, 255, 0.28);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 24px 48px rgba(20, 119, 255, 0.34);
  }

  &.light {
    color: #0f1f34;
    background: #ffffff;
    box-shadow: 0 20px 44px rgba(3, 18, 34, 0.18);
  }
}

.portal-section {
  width: min(1200px, calc(100% - 48px));
  margin: 0 auto;
  padding: 32px 0;
}

.section-heading {
  margin-bottom: 20px;
  text-align: center;

  h2 {
    margin: 0;
    font-size: clamp(22px, 2.5vw, 30px);
    line-height: 1.22;
    color: #102035;
    letter-spacing: 0;
  }

  p {
    width: min(620px, 100%);
    margin: 8px auto 0;
    color: #718197;
    font-size: 14px;
  }
}

.compare-table-wrapper {
  overflow-x: auto;
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(35, 83, 132, 0.1);
}

.compare-table {
  width: 100%;
  min-width: 640px;
  border-collapse: collapse;
  background: #ffffff;
  font-size: 14px;

  th,
  td {
    padding: 16px 20px;
    text-align: center;
    font-weight: 400;
    color: #33445c;
  }

  thead th {
    background: linear-gradient(90deg, #2f86ff 0%, #1d6ff2 100%);
    color: #ffffff;
    font-weight: 600;
    font-size: 15px;
    padding: 18px 20px;
  }

  thead th:first-child {
    text-align: left;
  }

  tbody tr {
    border-bottom: 1px solid #eef2f8;

    .compare-col-label {
      color: #102035;
      background: #f0f6ff;
    }

    &:nth-child(even) {
      background: #f7faff;

      .compare-col-label {
        background: #e9f1fe;
      }
    }

    &:last-child {
      border-bottom: none;
    }
  }

  .compare-col-label {
    text-align: left;
    font-weight: 600;
    white-space: nowrap;
  }

  .compare-plan-name {
    font-size: 15px;
    font-weight: 600;
  }

  .compare-plan-price {
    margin-top: 4px;
    font-size: 12px;
    font-weight: 400;
    opacity: 0.85;
  }
}

.compare-note {
  margin: 12px 0 0;
  text-align: center;
  font-size: 12px;
  color: #718197;
}

.feature-grid,
.advantage-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.feature-card,
.advantage-card {
  min-width: 0;
  padding: 16px 16px 18px;
  background: rgba(255, 255, 255, 0.86);
  border: 1px solid #e7edf5;
  border-radius: 8px;
  transition:
    transform 0.22s ease,
    box-shadow 0.22s ease,
    border-color 0.22s ease;

  &:hover {
    transform: translateY(-4px);
    border-color: rgba(20, 119, 255, 0.3);
    box-shadow: 0 20px 48px rgba(35, 83, 132, 0.1);
  }
}

.feature-card {
  text-align: center;

  h3 {
    margin: 14px 0 8px;
    font-size: 16px;
    color: #102035;
  }

  p {
    margin: 0;
    color: #5f7085;
    font-size: 13px;
    line-height: 1.7;
  }
}

.card-image {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 96px;
  background: linear-gradient(180deg, #f7fbff 0%, #ffffff 100%);
  border-radius: 6px;

  img {
    max-width: 92%;
    max-height: 78px;
    object-fit: contain;
  }
}

.advantages-section {
  width: min(1200px, calc(100% - 48px));
  max-width: 1200px;
  padding: 32px 0;
  background: transparent;
}

.advantage-card {
  min-height: 0;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid #e7edf5;
  border-radius: 8px;
  box-shadow: none;
}

.advantage-visual {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 96px;
  background: linear-gradient(180deg, #f7fbff 0%, #ffffff 100%);
  border-radius: 6px;

  img {
    max-width: 92%;
    max-height: 78px;
    object-fit: contain;
  }
}

.advantage-content {
  padding: 0;
  text-align: center;

  span {
    display: inline-flex;
    margin-top: 12px;
    background: linear-gradient(to right, rgb(6, 52, 253), rgb(136, 25, 255));
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.3;
  }

  h3 {
    margin: 4px 0 8px;
    color: #102035;
    font-size: 16px;
    font-weight: 800;
    line-height: 1.25;
  }

  p {
    margin: 0;
    color: #5f7085;
    font-size: 13px;
    line-height: 1.7;
  }
}

.scenarios-section {
  padding-bottom: 32px;
}

/* ---- OPC 专区 ---- */
.opc-section {
  padding: 32px 0;
}

.opc-tabs {
  display: flex;
  justify-content: center;
  gap: 6px;
  margin-bottom: 36px;
  flex-wrap: nowrap;
}

.opc-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 597px;
  height: 60px;
  padding: 0;
  color: #40546c;
  font-size: 16px;
  font-weight: 600;
  background: #ffffff;
  border: 1px solid #e7edf5;
  border-radius: 999px;
  cursor: pointer;
  transition:
    color 0.2s ease,
    background 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;

  &:hover,
  &:focus-visible {
    border-color: rgba(20, 119, 255, 0.42);
    outline: none;
  }

  &.active {
    color: #ffffff;
    background: linear-gradient(90deg, #1477ff 0%, #32c5ff 100%);
    border-color: transparent;
    box-shadow: 0 14px 30px rgba(20, 119, 255, 0.28);
  }
}

.opc-tab-icon {
  width: 18px;
  height: 18px;
  object-fit: contain;
}

.opc-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
}

.opc-card {
  position: relative;
  min-height: 200px;
  padding: 38px 26px 30px;
  background: #ffffff;
  border: 1px solid #e7edf5;
  border-radius: 25px;
  box-shadow: 0 12px 32px rgba(30, 69, 110, 0.06);
  transition:
    transform 0.22s ease,
    box-shadow 0.22s ease,
    border-color 0.22s ease;
  text-align: center;

  &:hover {
    transform: translateY(-4px);
    border-color: rgba(20, 119, 255, 0.3);
    box-shadow: 0 20px 48px rgba(35, 83, 132, 0.12);
  }
}

.opc-badge {
  position: absolute;
  top: 0px;
  right: 0px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 84px;
  height: 25px;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
}

.opc-badge-orange {
  background-image: url('@/assets/img/landing/opc/badge-orange.svg');
}

.opc-badge-green {
  background-image: url('@/assets/img/landing/opc/badge-green.svg');
}

.opc-badge-purple {
  background-image: url('@/assets/img/landing/opc/badge-purple.svg');
}

.opc-card-title {
  margin: 0 0 12px;
  font-size: 19px;
  font-weight: 700;
  color: #1477ff;
  line-height: 1.35;
}

.opc-card-price,
.opc-card-desc {
  color: rgba(85, 85, 85, 1);
  font-family: PingFang SC;
  font-style: Regular;
  font-size: 16px;
  font-weight: 400;
  line-height: 24px;
  letter-spacing: 0px;
  text-align: center;
}

.opc-card-price {
  color: #000;
  font-weight: 600;
}

.scenarios-section {
  padding-bottom: 32px;
}

.scenario-tabs {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-bottom: 32px;
  flex-wrap: wrap;
}

.scenario-tab {
  min-height: 42px;
  padding: 0 28px;
  color: #40546c;
  background: #ffffff;
  border: 1px solid #e7edf5;
  border-radius: 999px;
  cursor: pointer;
  transition:
    color 0.2s ease,
    background 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;

  &:hover,
  &:focus-visible {
    border-color: rgba(20, 119, 255, 0.42);
    outline: none;
  }

  &.active {
    color: #ffffff;
    background: #1477ff;
    border-color: #1477ff;
    box-shadow: 0 14px 30px rgba(20, 119, 255, 0.22);
  }
}

.scenario-panel {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(360px, 1fr);
  gap: 48px;
  align-items: center;
  min-height: 430px;
  padding: 38px;
  background: #ffffff;
  border: 1px solid #e7edf5;
  border-radius: 8px;
  box-shadow: 0 22px 56px rgba(30, 69, 110, 0.09);
}

.scenario-visual {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 380px;
  background: linear-gradient(180deg, #f6faff 0%, #ffffff 100%);
  border-radius: 8px;

  img {
    width: min(100%, 460px);
    max-height: 370px;
    object-fit: contain;
  }
}

.scenario-copy {
  min-width: 0;

  h3 {
    margin: 8px 0 12px;
    font-size: 28px;
    line-height: 1.25;
    color: #102035;
  }
}

.scenario-intro {
  margin: 0;
  color: #5c6d82;
  line-height: 1.85;
}

.scenario-detail {
  margin-top: 24px;

  h4 {
    margin: 0 0 12px;
    font-size: 16px;
    color: #102035;
  }

  ul {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    position: relative;
    padding-left: 18px;
    color: #657589;
    font-size: 14px;
    line-height: 1.7;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0.72em;
      width: 6px;
      height: 6px;
      background: #18b89f;
      border-radius: 50%;
    }

    span {
      margin-right: 8px;
      color: #23364d;
      font-weight: 700;
    }
  }
}

.scenario-value {
  margin-top: 22px;
  padding: 16px 18px;
  background: #f3f8ff;
  border-left: 3px solid #1477ff;
  border-radius: 6px;

  h4 {
    margin: 0 0 6px;
    font-size: 15px;
    color: #102035;
  }

  p {
    margin: 0;
    color: #4f6176;
    font-size: 14px;
    line-height: 1.72;
  }
}

.final-cta {
  padding: 20px;
  height: 112px;
  color: #ffffff;
  background: linear-gradient(120deg, rgba(20, 119, 255, 0.9), rgba(7, 91, 216, 0.96)), #0f55c8;
}

.final-inner {
  width: min(900px, 100%);
  margin: 0 auto;
  text-align: center;

  h2 {
    margin: 0;
    font-size: clamp(28px, 4vw, 42px);
    line-height: 1.22;
  }

  p {
    margin: 14px 0 28px;
    color: rgba(255, 255, 255, 0.82);
    font-size: 17px;
  }
}

.site-footer {
  padding: 22px 24px;
  color: #8ba0b8;
  background: #0f1f34;
  text-align: center;
  font-size: 13px;
}

.panel-fade-enter-active,
.panel-fade-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.panel-fade-enter-from,
.panel-fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@keyframes curtain-flow {
  from {
    transform: translateX(-4%) scale(1);
  }

  to {
    transform: translateX(4%) scale(1.03);
  }
}

@media (max-width: 1100px) {
  .feature-grid,
  .advantage-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .opc-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .scenario-panel {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .site-nav {
    height: 64px;
    padding: 0 16px;
  }

  .brand-mark {
    width: 34px;
    height: 34px;
  }

  .brand-name {
    max-width: 158px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
  }

  .brand-en {
    display: none;
  }

  .nav-actions {
    gap: 6px;
  }

  .console-btn {
    height: 34px;
    padding: 0 12px;
  }

  .hero-section {
    min-height: 680px;
    padding: 96px 20px 56px;
  }

  .hero-subtitle {
    letter-spacing: 0.08em;
  }

  .hero-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 28px 24px;
    margin-top: 42px;
  }

  .hero-stat {
    dt {
      font-size: 32px;
    }

    dd {
      margin-top: 12px;
      font-size: 14px;
      white-space: normal;
    }
  }

  .portal-section,
  .advantages-section {
    width: 100%;
    padding: 24px 20px;
  }

  .feature-grid,
  .advantage-grid {
    grid-template-columns: 1fr;
  }

  .opc-grid {
    grid-template-columns: 1fr;
  }

  .opc-tab {
    flex: 1 1 calc(50% - 8px);
    padding: 0 14px;
  }

  .advantage-card {
    border-radius: 8px;
  }

  .advantage-visual {
    height: 138px;
  }

  .advantage-content {
    padding: 0;

    span {
      margin-top: 18px;
      font-size: 13px;
    }

    h3 {
      margin: 4px 0 10px;
      font-size: 19px;
    }

    p {
      font-size: 14px;
      line-height: 1.75;
    }
  }

  .scenario-tab {
    flex: 1 1 calc(50% - 8px);
    padding: 0 14px;
  }

  .scenario-panel {
    gap: 26px;
    padding: 22px;
  }

  .scenario-visual {
    min-height: 270px;
  }

  .scenario-copy h3 {
    font-size: 24px;
  }
}

/* 右侧固定订购浮图 */
.order-float {
  position: fixed;
  right: 24px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 15;
  display: block;
  cursor: pointer;
  transition: transform 0.2s ease;

  &:hover {
    transform: translateY(-50%) scale(1.04);
  }

  img {
    display: block;
    width: 104px;
    height: auto;
    object-fit: contain;
  }
}

@media (max-width: 760px) {
  .order-float {
    right: 12px;

    img {
      width: 72px;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
  }
}
</style>

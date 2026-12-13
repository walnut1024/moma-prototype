<template>
  <main ref="container" class="market-model-detail">
    <div class="detail-body">
      <nav>
        <RouterLink :to="{ name:'modelSquareList', query:{ scope:'space' } }">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>{{ tr('title') }}
        </RouterLink>
        <span>/</span>{{ model?.modelName || route.query.modelName }}
      </nav>
      <div v-if="failed" role="alert">{{ label('error') }} <button @click="load">{{ label('retry') }}</button></div>
      <template v-else-if="model">
        <header class="summary">
          <div class="identity">
            <img v-if="icon" :src="icon" alt=""/>
            <div>
              <div class="name">
                <h1>{{ model.modelName }}</h1>
                <span v-if="model.sample" class="sample">{{ tr('sampleModel') }}</span>
                <MarketStatus :access="access"/>
              </div>
              <div class="meta">
                <span v-if="model.publisher">{{ model.publisher }}</span>
                <span v-if="model.modelDate">{{ tr('sampleReleaseDate') }} {{ model.modelDate }}</span>
                <a v-if="model.sampleSource || model.documentation" :href="model.sampleSource || model.documentation"
                  target="_blank" rel="noopener noreferrer">{{ copy.docs }} ↗</a>
              </div>
            </div>
          </div>
          <div class="actions">
            <span v-if="access.notice">{{ tr('access.'+access.notice) }}</span>
            <OrganizationModelApproval v-if="access.request" :model="model"/>
            <button v-if="access.projects?.length" class="primary" @click="picker.configure(access.projects)">{{ tr('access.configure') }}</button>
            <a v-if="access.login && experience" class="primary" :href="loginLocation()">{{ tr('access.loginExperience') }}</a>
            <button v-if="access.order" class="primary" @click="modelToOrder(access.order)">{{ tr('subscribeNow') }}</button>
            <button v-if="access.select" @click="services.scrollIntoView()">{{ tr('access.selectService') }}</button>
            <button v-if="access.experience && experience" class="primary" @click="picker.open(model)">{{ t('workspace.agentApp.card.experienceNow') }}</button>
            <button v-if="access.api && apiEnabled" @click="api.scrollIntoView()">{{ tr('apiCall') }}</button>
          </div>
        </header>
        <slot/>
        <div class="detail-layout">
          <div class="main-column">
            <section v-if="model.modelDesc || model.detailDescription || badges.length" class="overview">
              <div v-if="model.modelDesc || model.detailDescription">
                <h2>{{ label('intro') }}</h2>
                <p v-if="model.modelDesc">{{ model.modelDesc }}</p>
                <p v-if="model.detailDescription && model.detailDescription !== model.modelDesc">{{ model.detailDescription }}</p>
              </div>
              <div v-if="badges.length">
                <h2>{{ copy.capabilities }}</h2>
                <div class="badges"><span v-for="badge in badges" :key="badge">{{ badge }}</span></div>
              </div>
            </section>
            <section v-if="!model.preview && !model.sample && serviceRows.length" ref="services" class="services">
              <h2>{{ serviceRows.some(row => row.prices.length) ? copy.prices : label('services') }} <small>{{ serviceRows.length }}</small></h2>
              <article v-for="item in serviceRows" :key="item.id">
                <div class="service-name">
                  <strong>{{ item.inferenceName || item.providerName }}</strong>
                  <small v-if="item.providerName && item.inferenceName !== item.providerName">{{ item.providerName }}</small>
                  <button v-if="item.inferenceId" class="copy-link" :title="copy.copyId" :aria-label="copy.copyId + ' ' + item.inferenceId"
                    @click="copyValue(item.inferenceId)">
                    <code>{{ item.inferenceId }}</code>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/></svg>
                  </button>
                </div>
                <div v-if="item.prices.length" class="prices">
                  <div v-for="(price,index) in item.prices" :key="index">
                    <span>{{ price.name }}</span><b>{{ price.currency==='CNY' ? '¥' : price.currency }} {{ price.amount }} / {{ price.unit }}</b>
                  </div>
                </div>
                <div class="actions">
                  <MarketStatus :access="item.access"/>
                  <a v-if="!workspaceState.identity && item.publicSale && !item.paused" :href="loginLocation()">{{ tr('order') }}</a>
                  <button v-if="serviceRows.length>1 && item.access.order" @click="modelToOrder(item)">{{ tr('order') }}</button>
                  <button v-if="serviceRows.length>1 && item.access.experience && experience" @click="picker.open({...model,inferenceIds:[item]})">
                    {{ t('workspace.agentApp.card.experienceNow') }}
                  </button>
                </div>
              </article>
            </section>
            <section v-if="example" class="examples">
              <h2>{{ copy.examples }}</h2>
              <div v-if="exampleList.length > 1" class="case-options">
                <button v-for="key in exampleList" :key="key" :aria-pressed="exampleKey === key" @click="selected = key">
                  {{ copy[key].title }}
                </button>
              </div>
              <h3 v-else>{{ example.title }}</h3>
              <p>{{ example.guide }}</p>
              <div class="exchange" aria-live="polite">
                <div>
                  <div class="exchange-label">
                    <strong>{{ copy.prompt }}</strong>
                    <button class="copy-link" @click="copyValue(example.prompt)">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/></svg>
                      {{ copy.copy }}
                    </button>
                  </div>
                  <p>{{ example.prompt }}</p>
                </div>
                <div class="expected">
                  <div class="exchange-label"><strong>{{ copy.expected }}</strong></div>
                  <p :class="{code:exampleKey === 'code'}">{{ example.expected }}</p>
                </div>
              </div>
            </section>
          </div>
          <aside v-if="specs.length || extraSpecs.length">
            <section class="specs">
              <h2>{{ copy.specs }}</h2>
              <dl>
                <div v-for="[name,value] in specs" :key="name"><dt>{{ name }}</dt><dd>{{ value }}</dd></div>
              </dl>
              <details v-if="extraSpecs.length">
                <summary>{{ copy.more }}</summary>
                <dl>
                  <div v-for="fact in extraSpecs" :key="fact.label"><dt>{{ fact.label }}</dt><dd>{{ fact.value }}</dd></div>
                </dl>
              </details>
            </section>
          </aside>
        </div>
        <section v-if="access.api && apiEnabled" id="api_call" ref="api">
          <h2>{{ tr('apiCall') }}</h2>
          <ApiCallDrawer :session-obj="session" />
        </section>
        <section v-if="model.relatedModels?.length" class="related">
          <h2>{{ copy.related }}</h2>
          <div class="recommendations">
            <RouterLink v-for="item in model.relatedModels" :key="item.modelId"
              :to="{name:'modelDetail',query:{modelId:item.modelId,modelName:item.modelName,poolId:route.query.poolId}}">
              <div class="identity">
                <img v-if="marketSampleLogos[item.sampleLogo]" :src="marketSampleLogos[item.sampleLogo]" alt=""/>
                <div>
                  <strong>{{ item.modelName }}</strong>
                  <div class="meta">
                    <span v-if="item.publisher">{{ item.publisher }}</span>
                    <span v-if="item.kind">{{ format(item.kind) }}</span>
                  </div>
                </div>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
              </div>
              <p v-if="item.modelDesc">{{ item.modelDesc }}</p>
            </RouterLink>
          </div>
        </section>
        <ExperienceProjectPicker ref="picker"/>
      </template>
      <div v-else aria-busy="true">…</div>
    </div>
  </main>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import useClipboard from 'vue-clipboard3'
import { EMessage } from '@cmss-bfs/haloe'
import useConfigStore from '@/store/modules/config'
import { queryModelInfo, queryIcon } from '@/api/modelSquare'
import { queryIsEnableApiCall } from '@/api/experience'
import { getProviderDisplayName } from '@/utils/common'
import { workspaceState } from '@workspace/workspaceNavigation'
import OrganizationModelApproval from '@workspace/OrganizationModelApproval.vue'
import { marketSampleLogos } from '@preview/market-sample-logos.js'
import { tenantApprovals } from '@preview/approvals.js'
import { marketAccess } from '@preview/market-access.mjs'
import { loginLocation } from '@preview/live.js'
import { modelToOrder } from './components/goToOrder'
import MarketStatus from './components/MarketStatus.vue'
import ExperienceProjectPicker from './components/experienceProjectPicker.vue'
import ApiCallDrawer from './components/apiCallDrawer.vue'
import { abilityLabel, facets, parameterLabel } from './discovery'
import { detailContent, exampleKeys } from './detailContent'

const route = useRoute()
const { t, te, locale } = useI18n()
const tr = key => t('explore.modelSquare.'+key)
const label = key => tr('discovery.'+key)
const format = key => key && te('explore.modelSquare.discovery.'+key) ? label(key) : key
const copy = computed(()=>detailContent[locale.value] || detailContent['zh-CN'])
const { toClipboard } = useClipboard()
async function copyValue(value) {
  try {
    await toClipboard(value)
    EMessage.success(t('explore.common.copySuccess'))
  } catch {
    EMessage.error(t('common.copyFailed'))
  }
}
const { config } = useConfigStore()
const experience = computed(()=>config.openModelExperience == null || [true,1,'1','true'].includes(config.openModelExperience))
const picker = ref(null)
const container = ref(null)
const services = ref(null)
const api = ref(null)
const model = ref(null)
const icon = ref('')
const failed = ref(false)
const apiEnabled = ref(false)
const selected = ref('')
const exampleList = computed(()=>exampleKeys(model.value))
const exampleKey = computed(()=>selected.value || exampleList.value[0])
const example = computed(()=>copy.value[exampleKey.value])
const access = computed(()=>marketAccess(model.value,workspaceState.value,tenantApprovals.value))
const serviceRows = computed(()=>model.value.providers.map(item=>({
  ...item, access: marketAccess({providers:[item]},workspaceState.value)
})))
const badges = computed(()=>[...new Set([
  ...facets(model.value).ability, ...model.value.scenarios
].filter(Boolean).map(tag=>abilityLabel(tag,label)))])
const specs = computed(()=>{
  const m = model.value
  const tokens = value => value > 0 ? Number(value).toLocaleString(locale.value)+' Tokens' : ''
  return [
    [label('kind'),format(m.kind)],
    [label('series'),m.modelFamily],
    [label('input'),m.inputFormats.map(format).join(' / ')],
    [label('output'),[...new Set([...m.outputFormats.map(format), ...m.resultTypes])].join(' / ')],
    [tr('contextLength'),tokens(m.contextSize)],
    [copy.value.maxOutput,tokens(m.outputTokens)],
    [tr('paramCount'),parameterLabel(m)],
    [tr('accuracy'),m.modelAccuracy],
    [copy.value.languages,m.languages.join(' / ')]
  ].filter(([,value])=>value)
})
const extraSpecs = computed(()=>{
  const shown = new Set(['模型系列','原厂发布日期','适用场景','支持语言','最大输出','模型精度','量化精度','参数量','总参数'])
  return model.value.detailSections.flatMap(section=>section.facts).filter(fact=>!shown.has(fact.label))
})
const session = computed(()=>{
  const available = model.value.providers.filter(p=>p.apiEnable)
  return {...model.value, inferenceName:model.value.modelName, inferenceId:available[0]?.inferenceId,
    providerList:available.map(p=>({serviceId:p.id,providerName:p.providerName,
      displayName:getProviderDisplayName(p.providerName,p.displayName)}))}
})
const modelId = computed(()=>route.query.modelId || route.query.modelName)
async function load() {
  failed.value=false
  model.value=null
  selected.value=''
  apiEnabled.value=false
  if (container.value) container.value.scrollTop=0
  const id = modelId.value
  try {
    const data = await queryModelInfo(id,'GLOBAL')
    if (id !== modelId.value) return
    model.value=data
    if (access.value.api) {
      const enabled = await queryIsEnableApiCall().then(res=>res.result).catch(()=>false)
      if (id !== modelId.value) return
      apiEnabled.value=enabled
      await nextTick()
      if (route.query.scrollToApiCall) api.value?.scrollIntoView()
    }
  } catch { if (id === modelId.value) failed.value=true }
}
watch(modelId,load,{immediate:true})
watch(model,async (row,old,cleanup)=>{
  icon.value=marketSampleLogos[row?.sampleLogo]
  if (!row || row.sample) return
  const blob=await queryIcon(row.modelName).catch(()=>null)
  if (!blob || row!==model.value) return
  const url=URL.createObjectURL(blob)
  icon.value=url
  cleanup(()=>URL.revokeObjectURL(url))
})
</script>

<style scoped src="./modelDetail.css"></style>

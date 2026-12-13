<template>
  <main ref="container" class="model-square" :aria-label="title">
    <div class="catalogue">
      <header>
        <h1>{{ title }}</h1>
        <label class="search">
          <svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input v-model="state.keyword" type="search" :placeholder="label('search')" :aria-label="label('search')" />
        </label>
      </header>
      <div class="scenes">
        <button v-for="(key,i) in scenes" :key="key" :aria-pressed="state.scene===key"
          @click="state.scene = state.scene===key ? '' : key">
          {{ label(key) }}<i :style="{backgroundPosition: (i*25)+'% center'}"></i>
        </button>
      </div>
      <div ref="toolbar" class="toolbar" :class="{ divided: docked }">
        <div class="toggle-area">
          <button ref="filterToggle" class="filter-toggle" aria-controls="market-filters" :aria-expanded="docked || mobileOpen"
            :aria-haspopup="narrow ? 'dialog' : undefined" @click="togglePanel">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>
            {{ label(narrow ? 'filters' : docked ? 'collapseFilters' : 'expandFilters') }}
            <span v-if="active.length">{{ active.length }}</span>
          </button>
        </div>
        <div class="tabs">
          <button v-for="key in tabs" :key="key" :aria-pressed="state.tab===key" @click="state.tab=key">
            {{ label(key) }}
          </button>
          <span aria-live="polite">{{ label('count',{n:results.length}) }}</span>
        </div>
        <div class="tools">
          <select v-model="state.sort" :aria-label="label('standard')">
            <option value="latest">{{ label('latest') }}</option>
            <option value="standard">{{ label('standard') }}</option>
            <option v-if="models.some(m=>m.heat>0)" value="heat">{{ label('heat') }}</option>
          </select>
          <div class="views">
            <button v-for="key in ['grid','list']" :key="key" :aria-pressed="state.view===key"
              :aria-label="label(key)" :title="label(key)" @click="state.view=key">
              <svg viewBox="0 0 24 24">
                <path v-if="key==='grid'" d="M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"/>
                <path v-else d="M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
      <div ref="browse" class="browse" :class="{ divided: docked }">
        <component :is="narrow ? 'dialog' : 'aside'" v-show="docked || narrow" id="market-filters"
          ref="filterPanel" class="filter-panel" :aria-label="label('filters')"
          @close="mobileOpen=false" @click.self="narrow && filterPanel.close()">
          <div v-if="narrow" class="drawer-heading">
            <strong>{{ label('filters') }}</strong>
            <button :aria-label="label('collapseFilters')" @click="filterPanel.close()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>
            </button>
          </div>
          <div class="filter-groups">
            <details v-for="{key,values} in groups" :key="key" open>
              <summary>
                {{ label(key==='context' ? 'windowSize' : key) }}
                <span v-if="state.selected[key].length">{{ state.selected[key].length }}</span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
              </summary>
              <div v-if="key==='publisher' || key==='provider'" class="publishers">
                <label v-for="value in shown(key, values)" :key="value">
                  <input type="checkbox" v-model="state.selected[key]" :value="value"/>
                  {{ value }}
                </label>
              </div>
              <div v-else class="options">
                <button v-for="value in shown(key, values)" :key="value" :aria-pressed="state.selected[key].includes(value)"
                  @click="toggleValue(key,value)">{{ format(key,value) }}</button>
              </div>
              <button v-if="values.length>6 && key!=='context'" class="expand-options" @click="showAll[key]=!showAll[key]" :aria-expanded="!!showAll[key]">
                {{ label(showAll[key] ? 'less' : 'showMore') }}
              </button>
            </details>
          </div>
          <div v-if="narrow" class="drawer-actions">
            <button @click="clearFilters">{{ label('clearFilters') }}</button>
            <button @click="filterPanel.close()">{{ label('viewResults',{n:results.length}) }}</button>
          </div>
        </component>
        <div class="matches">
          <div class="active" v-if="active.length">
            <button v-for="{key,value,text} in active" :key="key+'-'+value" :aria-label="label('removeFilter',{value:text})"
              @click="toggleValue(key,value)">{{ text }} <span aria-hidden="true">×</span></button>
            <button @click="clearFilters">{{ label('clearFilters') }}</button>
          </div>
          <div v-if="loading" class="empty" aria-busy="true">…</div>
          <div v-else-if="failed" class="empty">{{ label('error') }} <button @click="load">{{ label('retry') }}</button></div>
          <div v-else-if="!results.length" class="empty">{{ label('empty') }} <button @click="reset">{{ label('reset') }}</button></div>
          <div v-else class="results" :class="state.view">
            <div v-if="state.view==='list'" class="columns">
              <span v-for="key in ['model','io','context','services','state','action']" :key="key">{{ label(key) }}</span>
            </div>
            <ModelCard v-for="item in results.slice(0,limit)" :key="item.modelId" :model-item="item"
              :enable-api-call="enableApiCall" @api-call="api(item)">
              <template #summary="{icon,detail,access}">
                <RouterLink class="identity" :to="detail" @click.stop>
                  <img v-if="icon" :src="icon" alt=""/>
                  <span><strong>{{ item.name }}</strong><small v-if="item.publisher">{{ item.publisher }}</small>
                    <small v-if="state.view==='list' && item.modelDate">{{ item.modelDate }}</small></span>
                </RouterLink>
                <div class="status">
                  <small v-if="item.fields.release.includes(7)" class="fresh">{{ label('newRelease') }}</small>
                  <small v-if="item.sample">{{ t('explore.modelSquare.sampleModel') }}</small>
                  <MarketStatus v-else :access="access"/>
                </div>
                <p>{{ item.modelDesc }}</p>
                <div class="tags"><span v-for="tag in item.badges" :key="tag">{{ tag }}</span></div>
                <div class="io">{{ item.io }}</div>
                <div class="context">{{ item.contextSize ? (state.view==='grid' ? label('context')+' ' : '')+contextLabel(item.contextSize) : (state.view==='list' ? '—' : '') }}</div>
                <div class="services">
                  <RouterLink v-if="item.providers.length && !item.preview" :to="detail" @click.stop>{{ label('amount',{n:item.providers.length}) }} ›</RouterLink>
                  <span v-else>{{ state.view==='grid' ? item.modelDate : '—' }}</span>
                  <template v-if="state.view==='list' && !item.preview && item.providers.length===1">
                    <small v-for="(price,i) in item.providers[0].prices" :key="i">
                      {{ price.name }} {{ price.currency==='CNY'?'¥':price.currency }}{{ price.amount }} / {{ price.unit }}
                    </small>
                  </template>
                </div>
              </template>
            </ModelCard>
          </div>
          <button class="more" v-if="limit<results.length" @click="limit+=24">{{ label('showMore') }}</button>
        </div>
      </div>
    </div>
  </main>
</template>

<script>
let lastVisit
</script>
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { workspaceState, canPlaceOrder } from '@workspace/workspaceNavigation'
import { queryModelCardList } from '@/api/modelSquare'
import { queryIsEnableApiCall } from '@/api/experience'
import { marketAccess } from '@preview/market-access.mjs'
import ModelCard from './components/modelCard.vue'
import MarketStatus from './components/MarketStatus.vue'
import { abilityLabel, contextLabel, facets, filters, matchesFilters, parameterLabel, scenarios, scenes } from './discovery'

const { t, te } = useI18n()
const router = useRouter()
const title = computed(()=>t('explore.modelSquare.title'))
const prefix = 'explore.modelSquare.discovery.'
const label = (key,args) => t(prefix+key,args || {})
function format(key,value) {
  if (key==='context') return '≥ ' + (value===1024 ? '1M' : value+'K')
  if (key==='parameters') return ({1:'< 10B',10:'10B – < 100B',100:'100B – < 1T',1000:'≥ 1T'})[value]
  if (key==='release' && typeof value==='number') return label('recent',{n:value})
  if (key==='ability') return abilityLabel(value,label)
  return ['kind','input','output'].includes(key) && te(prefix+value) ? label(value) : value
}
const tabs = computed(()=>{
  const space = workspaceState.value
  if (!space.identity) return ['all']
  const keys = ['all','usable']
  if (space.isTenantAdmin || canPlaceOrder.value) keys.push(space.internal ? 'granted' : 'purchased')
  return keys
})
const emptyFilters = () => Object.fromEntries(filters.map(key => [key, []]))
const defaults = () => ({keyword:'', scene:'', tab:'all', selected:emptyFilters()})
const state = reactive({...defaults(), view:'grid', sort:'latest'})
const reset = () => Object.assign(state,defaults())
const clearFilters = () => { state.selected = emptyFilters() }
const storageKey = 'moma.market.filtersOpen'
const expanded = ref(false)
try { expanded.value = localStorage.getItem(storageKey) === 'true' } catch { /* Storage may be disabled. */ }
const breakpoint = window.matchMedia('(max-width: 1040px)')
const narrow = ref(breakpoint.matches)
const mobileOpen = ref(false)
const docked = computed(() => !narrow.value && expanded.value)
const filterPanel = ref(null)
const filterToggle = ref(null)
const showAll = reactive({})

function updateLayout() {
  if (mobileOpen.value) {
    filterPanel.value.close()
    mobileOpen.value = false
    filterToggle.value.focus()
  }
  narrow.value = breakpoint.matches
}
function togglePanel() {
  if (narrow.value) {
    filterPanel.value.showModal()
    mobileOpen.value = true
    return
  }
  expanded.value = !expanded.value
  try { localStorage.setItem(storageKey,String(expanded.value)) } catch { /* Retain the selection on this page. */ }
}

function toggleValue(key,value) {
  const choices = state.selected[key]
  if (choices.includes(value)) state.selected[key] = choices.filter(item => item !== value)
  else if (key === 'context' || key === 'release') state.selected[key] = [value]
  else choices.push(value)
}
function shown(key,values) {
  return key==='context' || showAll[key] ? values : values.filter((value,index) => index < 6 || state.selected[key].includes(value))
}
const loading = ref(true)
const failed = ref(false)
const models = ref([])
const limit = ref(24)
const enableApiCall = ref(false)
const container = ref(null)
const toolbar = ref(null)
const browse = ref(null)
const identity = workspaceState.value.identity?.key
const previous = lastVisit?.identity === identity ? lastVisit : null
lastVisit = null
if (previous) {
  Object.assign(state,previous.state)
  if (!tabs.value.includes(state.tab)) state.tab='all'
  Object.assign(showAll,previous.showAll)
}
onBeforeRouteLeave(to=>{
  if (to.name==='modelDetail' || to.name==='modelSquareDetails') lastVisit={identity,state,showAll,limit:limit.value,scroll:container.value.scrollTop}
})
const active = computed(() => filters.flatMap(key => state.selected[key].map(value =>
  ({key,value,text:label(key)+' · '+format(key,value)}))))
const rows = computed(()=>models.value.map(model=>{
  const fields = facets(model)
  const sceneKeys = scenarios(model)
  const abilities = fields.ability.map(k=>abilityLabel(k,label))
  const badges = [...new Set([format('kind', model.kind), ...abilities, parameterLabel(model)].filter(Boolean))].slice(0,4)
  const io = ['input','output'].map(key => [...new Set(fields[key].map(k=>format(key,k)))].join(' / ')).filter(Boolean).join(' → ')
  const search = [model.modelName,model.modelDesc,io,contextLabel(model.contextSize),model.modelParams,parameterLabel(model), ...Object.values(fields).flat(), ...badges, ...abilities,
    ...model.providers.map(p=>p.inferenceId)].filter(Boolean).join(' ').toLowerCase()
  return {...model, name:model.modelName,fields,sceneKeys,badges,io,search}
}))
const kindOrder = ['text','multimodal','image','video','audio','visual','embedding','rerank','other']
const groups = computed(() => filters.map(key => {
  const values = [...new Set(rows.value.flatMap(row => row.fields[key]).filter(Boolean))]
  if (key === 'kind') values.sort((a,b) => kindOrder.indexOf(a)-kindOrder.indexOf(b))
  if (key === 'context' || key === 'parameters') values.sort((a,b) => a-b)
  if (key === 'release') values.sort((a,b) => {
    if (typeof a !== typeof b) return typeof a === 'number' ? -1 : 1
    return typeof a === 'number' ? a-b : b.localeCompare(a)
  })
  return {key,values}
}).filter(group => group.values.length))
const results = computed(()=>{
  const term = state.keyword.trim().toLowerCase()
  const matches = rows.value.filter(row=>{
    if (!row.search.includes(term) || (state.scene && !row.sceneKeys.includes(state.scene))) return false
    if (!matchesFilters(row.fields,state.selected)) return false
    if (state.tab==='all') return true
    const access = marketAccess(row,workspaceState.value)
    if (state.tab==='usable') return access.api
    return state.tab==='granted' ? access.status==='authorized' : ['ordered','partial'].includes(access.status)
  })
  if (state.sort==='latest') matches.sort((a,b)=>(b.modelDate || '').localeCompare(a.modelDate || ''))
  if (state.sort==='heat') matches.sort((a,b)=>(b.heat || 0)-(a.heat || 0))
  return matches
})
watch(results,()=>{
  limit.value=24
  if (!loading.value && container.value) {
    const top = browse.value.getBoundingClientRect().top - toolbar.value.getBoundingClientRect().bottom
    if (top < 0) container.value.scrollTop += top
  }
})
function api(item) {
  router.push({name:'modelDetail',query:{modelName:item.name,modelId:item.modelId,scrollToApiCall:'1'}})
}
async function load() {
  loading.value=true
  failed.value=false
  try {
    const res = await queryModelCardList('GLOBAL',{pageNo:1,pageSize:Number.MAX_SAFE_INTEGER})
    models.value = res.dataRows
    if (previous) {
      await nextTick()
      limit.value=previous.limit
    }
  } catch { failed.value=true }
  finally { loading.value=false }
  if (previous && !failed.value) {
    await nextTick()
    if (container.value) container.value.scrollTop=previous.scroll
  }
}
onBeforeUnmount(() => breakpoint.removeEventListener('change',updateLayout))
onMounted(()=>{
  breakpoint.addEventListener('change',updateLayout)
  load()
  if (workspaceState.value.identity) queryIsEnableApiCall().then(res=>{enableApiCall.value=res.result}).catch(()=>{enableApiCall.value=false})
})
</script>
<style scoped src="./discovery.css"></style>

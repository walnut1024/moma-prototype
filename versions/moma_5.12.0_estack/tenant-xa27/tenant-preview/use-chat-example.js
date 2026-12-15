import { computed, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { renderChatCompletionSnippets } from '../../src/admin-v2/call-example-snippets.mjs'
import { workbenchProtocolLabel } from '../../src/admin-v2/workbench-protocol.js'
import { marketRequest } from './live.js'

const messages = 'explore.newExperienceCenter.'

export function useChatExample(enabled, modelId, { cardId, projectId, serviceId } = {}) {
  const library = shallowRef()
  const scenarios = computed(() => (library.value?.scenarios || []).map(item => ({
    ...item, protocolLabel: workbenchProtocolLabel(item.protocol), key: JSON.stringify([item.protocol, item.mode])
  })))
  const scenarioKey = shallowRef('')
  const scenario = computed(() => scenarios.value.find(item => item.key === scenarioKey.value))
  let request

  const path = computed(() => {
    if (!cardId?.value) return 'call-example-templates'
    const query = new URLSearchParams({ card: cardId.value })
    if (serviceId?.value) query.set('service', serviceId.value)
    if (projectId?.value) query.set('project', projectId.value)
    return 'call-example-templates?' + query
  })

  async function refresh() {
    if (!enabled.value) return

    request?.abort()
    const controller = new AbortController()
    request = controller
    if (library.value === null) library.value = undefined
    try {
      const payload = await marketRequest(path.value, undefined, {
        signal: controller.signal,
        cache: 'no-store'
      })
      if (!controller.signal.aborted) {
        library.value = Array.isArray(payload.scenarios) ? payload : null
        if (!scenario.value) scenarioKey.value = scenarios.value[0]?.key || ''
      }
    } catch {
      if (!controller.signal.aborted) library.value = null
    }
  }

  watch([enabled, path], ([active]) => {
    library.value = undefined
    scenarioKey.value = ''
    if (active) {
      void refresh()
    } else {
      request?.abort()
    }
  }, { immediate: true })

  onMounted(() => window.addEventListener('focus', refresh))
  onUnmounted(() => {
    request?.abort()
    window.removeEventListener('focus', refresh)
  })

  const snippets = computed(() => enabled.value && scenario.value?.templates?.length ? renderChatCompletionSnippets(
    { baseUrl: library.value.baseUrl, modelId: modelId.value, protocol: scenario.value.protocol }, scenario.value.templates
  ) : [])
  const tipKey = computed(() => {
    if (library.value === undefined) return 'common.loading'
    if (library.value === null) return messages + 'chatExampleLoadFailed'
    if (!scenario.value?.templates?.length) return messages + 'chatExampleEmpty'
    if (!library.value.baseUrl) return messages + 'chatExampleMissingBase'
    if (!snippets.value.length) return messages + 'chatExampleInvalidModel'
    return messages + 'chatExampleSetKey'
  })

  return { snippets, tipKey, scenarios, scenarioKey }
}

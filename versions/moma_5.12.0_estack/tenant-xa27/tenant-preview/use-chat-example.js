import { computed, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { renderChatCompletionSnippets } from '@prototype/admin-v2/call-example-snippets.mjs'
import { marketRequest } from './live.js'

const messages = 'explore.newExperienceCenter.'

export function useChatExample(enabled, modelId, { cardId, projectId } = {}) {
  const library = shallowRef()
  let request

  const path = computed(() => {
    if (!cardId?.value) return 'call-example-templates'
    const query = new URLSearchParams({ card: cardId.value })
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
        library.value = Array.isArray(payload.templates) ? payload : null
      }
    } catch {
      if (!controller.signal.aborted) library.value = null
    }
  }

  watch([enabled, path], ([active]) => {
    library.value = undefined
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

  const snippets = computed(() => enabled.value && library.value ? renderChatCompletionSnippets(
    { baseUrl: library.value.baseUrl, modelId: modelId.value }, library.value.templates
  ) : [])
  const tipKey = computed(() => {
    if (library.value === undefined) return 'common.loading'
    if (library.value === null) return messages + 'chatExampleLoadFailed'
    if (!library.value.templates.length) return messages + 'chatExampleEmpty'
    if (!library.value.baseUrl) return messages + 'chatExampleMissingBase'
    if (!snippets.value.length) return messages + 'chatExampleInvalidModel'
    return messages + 'chatExampleSetKey'
  })

  return { snippets, tipKey, scenario: computed(() => library.value?.scenario) }
}

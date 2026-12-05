import { computed, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { renderChatCompletionSnippets } from '@prototype/admin-v2/call-example-snippets.mjs'
import { marketRequest } from './live.js'

const messages = 'explore.newExperienceCenter.'

export function useChatExample(enabled, modelId) {
  const library = shallowRef()
  let request

  async function refresh() {
    if (!enabled.value) return

    request?.abort()
    const controller = new AbortController()
    request = controller
    if (library.value === null) library.value = undefined
    try {
      const payload = await marketRequest('call-example-templates', undefined, {
        signal: controller.signal,
        cache: 'no-store'
      })
      if (!controller.signal.aborted) {
        library.value = Array.isArray(payload.templates) && payload.templates.length ? payload : null
      }
    } catch {
      if (!controller.signal.aborted) library.value = null
    }
  }

  watch(enabled, active => {
    if (active) {
      void refresh()
    } else {
      request?.abort()
      library.value = undefined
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
    if (!library.value.baseUrl) return messages + 'chatExampleMissingBase'
    if (!snippets.value.length) return messages + 'chatExampleInvalidModel'
    return messages + 'chatExampleSetKey'
  })

  return { snippets, tipKey }
}

import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { createRenderer, nextTick, ref } from 'vue'
import { useChatExample } from '../tenant-preview/use-chat-example.js'

test('model details render only the chosen scenario for the active service and reset on card changes', async t => {
  const cardId = ref('card-a')
  const serviceId = ref()
  const modelId = ref('service-a')
  const chat = { protocol: 'OpenAI Chat', mode: '普通对话', custom: false,
    templates: [{ language: 'Python', code: 'chat {{BASE_URL}} {{MODEL_ID}}' }] }
  const stream = { protocol: 'OpenAI Chat', mode: '流式对话', custom: false,
    templates: [{ language: 'Java', code: 'stream {{MODEL_ID}}' }] }
  const custom = { protocol: 'Custom', mode: '普通对话', custom: true,
    templates: [{ language: 'Python', code: 'custom {{MODEL_ID}}' }] }
  let scenarios = [chat, stream, custom]
  const requests = []
  let releaseSlowRequest
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(url)
    const rows = scenarios
    if (url.endsWith('service=slow')) await new Promise(resolve => { releaseSlowRequest = resolve })
    return Response.json({ baseUrl: 'https://api.example.com/v1', scenarios: rows })
  })
  globalThis.window = new EventTarget()
  const renderer = createRenderer({ createComment: () => ({}), insert() {}, remove() {} })
  let example
  const app = renderer.createApp({
    setup() {
      example = useChatExample(ref(true), modelId, { cardId, serviceId })
      return () => null
    }
  })
  t.after(() => {
    app.unmount()
    delete globalThis.window
  })
  app.mount({})
  await setImmediate()
  const { snippets, scenarioKey, scenarios: choices, tipKey } = example
  assert.deepEqual(choices.value.map(item => item.protocolLabel), ['OpenAI Chat Completions', 'OpenAI Chat Completions', 'Custom'])
  assert.equal(choices.value[0].key, JSON.stringify([chat.protocol, chat.mode]))
  assert.deepEqual(snippets.value, [{ language: 'Python', code: 'chat https://api.example.com/v1 service-a' }])
  scenarioKey.value = choices.value[1].key
  assert.deepEqual(snippets.value, [{ language: 'Java', code: 'stream "service-a"' }])
  modelId.value = 'service-b'
  assert.deepEqual(snippets.value, [{ language: 'Java', code: 'stream "service-b"' }])
  assert.deepEqual(requests, ['/api/v1/market/call-example-templates?card=card-a'])

  scenarios = [custom, chat, stream]
  window.dispatchEvent(new Event('focus'))
  await setImmediate()
  assert.deepEqual(snippets.value, [{ language: 'Java', code: 'stream "service-b"' }])
  scenarioKey.value = choices.value[0].key
  assert.deepEqual(snippets.value, [{ language: 'Python', code: 'custom service-b' }])

  scenarios = [chat, custom]
  cardId.value = 'card-b'
  await nextTick()
  assert.deepEqual(snippets.value, [])
  await setImmediate()
  assert.deepEqual(snippets.value, [{ language: 'Python', code: 'chat https://api.example.com/v1 service-b' }])
  serviceId.value = 'slow'
  await nextTick()
  assert.deepEqual(snippets.value, [])
  scenarios = [{ protocol: 'Cohere Rerank v2', mode: '重排序',
    templates: [{ language: 'Python', code: '{{BASE_URL}}/rerank {{MODEL_ID}}' }] }]
  serviceId.value = 'rerank'
  modelId.value = 'rank-b'
  await setImmediate()
  assert.equal(requests.at(-1), '/api/v1/market/call-example-templates?card=card-b&service=rerank')
  releaseSlowRequest()
  await setImmediate()
  assert.deepEqual(snippets.value, [{ language: 'Python', code: 'https://api.example.com/v2/rerank rank-b' }])

  scenarios = []
  window.dispatchEvent(new Event('focus'))
  await setImmediate()
  assert.deepEqual(snippets.value, [])
  assert.match(tipKey.value, /chatExampleEmpty$/)

  scenarios = [chat]
  modelId.value = 'service-b'
  cardId.value = undefined
  await setImmediate()
  assert.equal(requests.at(-1), '/api/v1/market/call-example-templates')
  assert.deepEqual(snippets.value, [{ language: 'Python', code: 'chat https://api.example.com/v1 service-b' }])
})

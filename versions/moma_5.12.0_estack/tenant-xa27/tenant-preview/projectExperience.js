import { activityScopeKey } from '@workspace/workspaceNavigation'
import { announceMarketChange, marketRequest, tenantSnapshot } from './live.js'
import { selectedProject, textModels } from './market.js'

export function experienceModelOptions(params) {
  const {workspace,catalogue} = tenantSnapshot()
  return catalogue && workspace ? textModels(catalogue, workspace, params) : {}
}

export async function projectSessionResponse(method, path, params) {
  const route = path.split('/experience-center')[1]
  if (route === '' && method === 'post') {
    const sessionId = crypto.randomUUID()
    return { result: { sessionId, compareId: params.compareId || sessionId } }
  }
  if (route === '/session/list/all' || route === '/history-messages') {
    const { conversations } = await marketRequest('conversations')
    if (route.endsWith('history-messages')) {
      const session = conversations.find(item => item.id === params.sessionId)
      return session?.messages.map(item => ({
        messageId: item.id, prompt: item.question, sentence: item.answer || item.message,
        createdTime: item.createdAt, thinking: '', attachments: item.images
      })) || []
    }
    const term = params.keywords?.trim().toLowerCase()
    return conversations.filter(row => !term || [row.title,row.modelName].some(value=>value?.toLowerCase().includes(term)))
      .map(row => ({
        compareId: row.id, sessionLabel: row.title, sessionIds: [row.id],
        inferenceIds: [row.messages.at(-1)?.callId], inferenceNames: [row.modelName],
        updatedTime: Date.parse(row.updatedAt)
      }))
  }
  if (route === '/exp-status') return { result: { init: true, isCustomer: true, expEnd: false } }
  if (route === '/audio/exp-status') return { result: [{ init: false, expEnd: false }] }
  if (route === '/base-model/remain') return { result: null }
  if (route === '/init' || route === '/exp-remind') return { result: { init: true, isCustomer: true, expEnd: false } }
  if (route?.includes('delete-') || route?.includes('clear-sessions') || route?.endsWith('/rename')) {
    throw Error('当前会话记录仅支持查看')
  }
}

export async function streamExperience(model, request, callbacks) {
  const { workspace } = tenantSnapshot()
  const project = selectedProject(workspace)
  const scope = activityScopeKey.value
  if (!project || project.status !== '正常') throw Error('请先选择可用项目')
  const question = request.prompt?.trim()
  if (!question || question.length > 2000) throw Error('请输入 1–2000 字的消息')
  const messageId = request.messageId || crypto.randomUUID()
  const result = await marketRequest('completions', {
    requestId: crypto.randomUUID(),
    model,
    projectId: project.id,
    tenantId: workspace.identity.tenantId,
    task: 'text',
    messages: [{ role: 'user', content: question }],
    textTurn: {
      conversationId: request.sessionId,
      messageId, question,
      images: [],
      temperature: Number.isFinite(request.temperature) ? request.temperature : 0.7,
      topP: Number.isFinite(request.topP) ? request.topP : 0.9,
      deepThinking: request.enableThinking === true
    }
  }, { signal: callbacks.signal })
  announceMarketChange('completions')
  if (callbacks.signal.aborted || scope !== activityScopeKey.value) return
  const failure = result.invocationError
  const usage = result.usage && { promptTokens: result.usage.prompt_tokens ?? result.usage.input_tokens,
    completionTokens: result.usage.completion_tokens ?? result.usage.output_tokens,
    totalTokens: result.usage.total_tokens }
  callbacks.onopen({ ok: true })
  await callbacks.onmessage({ event: failure ? 'error' : '', data: JSON.stringify({
    messageId, content: failure?.message || result.experience?.answer || result.choices?.[0]?.message?.content,
    finishReason: 'STOP', usage
  }) })
}

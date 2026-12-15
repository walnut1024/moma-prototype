import { activityScopeKey } from '@workspace/workspaceNavigation'
import { appBase } from '../../src/prototype-ui.mjs'
import { announceMarketChange, marketRequest, tenantSnapshot } from './live.js'
import { selectedProject, textModels } from './market.js'
import { isReadOnlyHistory } from './sample-events.mjs'
import { isLocalSession, newLocalSession, streamLocalReply } from './sample-experience.mjs'

export function experienceModelOptions(params) {
  const {workspace,catalogue} = tenantSnapshot()
  return catalogue && workspace ? textModels(catalogue, workspace, params) : {}
}

function historyScope(workspace) {
  const identity = workspace?.identity
  const project = workspace && selectedProject(workspace)
  if (!identity?.userId || !identity.tenantId || !project?.id || project.status !== '正常') return null
  const key = JSON.stringify([appBase, identity.tenantId, identity.userId, project.id])
  return { key: 'moma-xa27-experience-history:' + key, projectId: project.id }
}

function readHistory(key) {
  let saved
  try {
    saved = JSON.parse(sessionStorage.getItem(key))
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
  return { clearedAt: saved?.clearedAt || 0, sessions: new Map(Object.entries(saved?.sessions || {})) }
}

function saveHistory(key, { clearedAt, sessions }) {
  sessionStorage.setItem(key, JSON.stringify({ clearedAt, sessions: Object.fromEntries(sessions) }))
}

async function scopedConversations(scope) {
  const [{ conversations }, workspace] = await Promise.all([
    marketRequest('conversations'),
    marketRequest('workspace')
  ])
  const current = tenantSnapshot().workspace
  if (historyScope(current)?.key !== scope.key || workspace.identity?.tenantId !== current.identity.tenantId ||
      workspace.identity?.userId !== current.identity.userId ||
      (!current.sampleProjects && historyScope(workspace)?.key !== scope.key)) {
    throw Error('项目或账号已切换，请重新打开历史对话')
  }
  if (conversations[0]?.readOnly) {
    return conversations.filter(row => row.readOnly && row.projectId === scope.projectId && isReadOnlyHistory(row.id))
  }
  if (current.sampleProjects) return []
  const requestIds = new Set((workspace.requests || []).flatMap(row =>
    row.projectId === scope.projectId && row.requestId ? [row.requestId] : []))
  return conversations.map(row => ({
    ...row,
    messages: row.messages.filter(message => requestIds.has(message.requestId))
  })).filter(row => row.messages.length)
}

function visibleConversations(conversations, history) {
  return conversations.flatMap(row => {
    if (row.readOnly) return [{ ...row, compareId: row.id, sessionLabel: row.title }]
    const preferences = history.sessions.get(row.id)
    if (preferences?.hidden) return []
    const clearedAt = Math.max(history.clearedAt, preferences?.clearedAt || 0)
    const messages = row.messages.filter(message => Date.parse(message.createdAt) > clearedAt)
    if (!messages.length) return []
    return [{
      id: row.id, compareId: preferences?.compareId || row.id, messages,
      sessionLabel: preferences?.sessionLabel || row.title, modelName: row.modelName
    }]
  })
}

function historyGroups(conversations, keywords) {
  const groups = new Map()
  const term = keywords?.trim().toLowerCase()
  for (const row of conversations) {
    const group = groups.get(row.compareId) || {
      compareId: row.compareId, sessionLabel: row.sessionLabel, sessionIds: [], inferenceIds: [], inferenceNames: [], updatedTime: 0,
      readOnly: row.readOnly === true
    }
    const last = row.messages.at(-1)
    group.sessionIds.push(row.id)
    group.inferenceIds.push(last.callId)
    group.inferenceNames.push(row.modelName)
    group.updatedTime = Math.max(group.updatedTime, Date.parse(last.createdAt))
    groups.set(row.compareId, group)
  }
  return [...groups.values()].filter(group => !term || [group.sessionLabel, ...group.inferenceNames]
    .some(value => value?.toLowerCase().includes(term))).sort((left, right) => right.updatedTime - left.updatedTime)
}

async function experienceHistory(method, route, params = {}) {
  const list = route === '/session/list/all' && method === 'post'
  const messages = route === '/history-messages' && method === 'get'
  const clearAll = ['/clear-sessions', '/clear-sessions-by-domain/TEXT/TEXT'].includes(route) && method === 'delete'
  const clearMessages = route === '/delete-messages' && method === 'delete'
  const action = /^\/([^/]+)\/(delete-session|rename)$/.exec(route)
  const rename = action?.[2] === 'rename' && method === 'put'
  const hide = action?.[2] === 'delete-session' && method === 'delete'
  const create = route === '' && method === 'post'
  if (!(list || messages || clearAll || clearMessages || rename || hide || create)) return

  const { workspace } = tenantSnapshot()
  const sessionId = params.sessionId || action?.[1]
  if (!(list || messages) && (isReadOnlyHistory(sessionId) ||
      isReadOnlyHistory(params.compareId))) throw Error('此对话仅供查看')
  const scope = historyScope(workspace)
  if (!scope) {
    if (list || messages) return []
    throw Error('请先选择可用项目')
  }

  if (create && workspace.sampleExperience) return { result: newLocalSession(params.compareId) }
  if (isLocalSession(sessionId) && (clearMessages || hide)) return { result: true }
  if (create) {
    const history = readHistory(scope.key)
    const sessionId = crypto.randomUUID()
    const parent = history.sessions.get(params.compareId)
    const compareId = parent && !parent.hidden ? parent.compareId : sessionId
    history.sessions.set(sessionId, { compareId, sessionLabel: parent?.sessionLabel || params.sessionLabel })
    saveHistory(scope.key, history)
    return { result: { sessionId, compareId } }
  }

  const scoped = await scopedConversations(scope)
  const history = scoped[0]?.readOnly ? null : readHistory(scope.key)
  const visible = visibleConversations(scoped, history)
  if (list) return historyGroups(visible, params.keywords)

  const session = visible.find(row => row.id === sessionId)
  if (messages) return session?.messages.map(item => ({
    messageId: item.id, prompt: item.question, sentence: item.answer || item.message,
    createdTime: item.createdAt, thinking: '', attachments: item.images
  })) || []

  if (!history) throw Error('此对话仅供查看')
  if (clearAll) {
    if (!visible.length) return { result: true }
    history.clearedAt = Math.max(history.clearedAt, ...visible.map(row => Date.parse(row.messages.at(-1).createdAt)))
  } else {
    const preferences = history.sessions.get(sessionId)
    if (!session && !(clearMessages && preferences && !preferences.hidden)) throw Error('当前项目中没有此历史对话')
    if (rename) {
      const sessionLabel = params.sessionLabel?.trim()
      if (!sessionLabel || sessionLabel.length > 50) throw Error('请输入 1–50 字的会话名称')
      for (const row of visible.filter(item => item.compareId === session.compareId)) {
        history.sessions.set(row.id, { ...history.sessions.get(row.id), compareId: row.compareId, sessionLabel })
      }
    } else if (clearMessages) {
      const clearedAt = session ? Date.parse(session.messages.at(-1).createdAt) : preferences.clearedAt
      history.sessions.set(sessionId, { ...preferences, clearedAt })
    } else {
      history.sessions.set(sessionId, { ...preferences, hidden: true })
    }
  }
  saveHistory(scope.key, history)
  return { result: true }
}

export async function projectSessionResponse(method, path, params) {
  const route = path.split('/experience-center')[1]
  if (route === '/exp-status') return { result: { init: true, isCustomer: true, expEnd: false } }
  if (route === '/audio/exp-status') return { result: [{ init: false, expEnd: false }] }
  if (route === '/base-model/remain') return { result: null }
  if (route === '/init' || route === '/exp-remind') return { result: { init: true, isCustomer: true, expEnd: false } }
  return experienceHistory(method, route, params)
}

export async function streamExperience(model, request, callbacks) {
  if (callbacks.signal.aborted) return
  const { workspace } = tenantSnapshot()
  if (isReadOnlyHistory(request.sessionId)) throw Error('此对话仅供查看')
  const project = selectedProject(workspace)
  const scope = activityScopeKey.value
  const historyKey = historyScope(workspace)?.key
  if (!project || project.status !== '正常') throw Error('请先选择可用项目')
  const question = request.prompt?.trim()
  if (!question || question.length > 2000) throw Error('请输入 1–2000 字的消息')
  const messageId = request.messageId || crypto.randomUUID()
  if (workspace.sampleExperience || isLocalSession(request.sessionId)) {
    const models = Object.values(experienceModelOptions()).flatMap(group => Object.values(group).flat())
    const index = models.findIndex(row => row.inferenceId === model)
    if (!workspace.sampleExperience || !isLocalSession(request.sessionId) || index < 0) {
      throw Error('请在当前项目中重新选择模型并新建对话')
    }
    return streamLocalReply(index, request, messageId, callbacks)
  }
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
      ...(request.systemPrompt && { systemPrompt: request.systemPrompt }),
      ...(request.maxTokens > 0 && { maxTokens: request.maxTokens }),
      temperature: Number.isFinite(request.temperature) ? request.temperature : 0.7,
      topP: Number.isFinite(request.topP) ? request.topP : 0.9,
      deepThinking: request.enableThinking === true
    }
  }, { signal: callbacks.signal })
  announceMarketChange('completions')
  if (callbacks.signal.aborted || scope !== activityScopeKey.value || historyScope(tenantSnapshot().workspace)?.key !== historyKey) return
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

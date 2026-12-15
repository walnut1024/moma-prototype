import test from 'node:test';
import assert from 'node:assert/strict';
import { channelConversationRequest, channelConversationText, channelProtocolSupportsTask, modelListRequestUrl, prepareChannelInterface, suggestChannelRoot, modelTaskUrl } from '../src/admin-v2/channel-interface.js';
import { customForwarding, normalizeCustomAdapter, parseCustomManagement } from '../src/admin-v2/channel-custom-adapter.js';
import { normalizeChannelRequestRules, previewChannelRequestRules } from '../src/admin-v2/channel-request-rules.js';

const openai = { interfaceType: 'openai', baseUrl: 'https://api.example.com/v1' };

test('complete standard task URLs require explicit confirmation instead of silent truncation', () => {
  for (const [interfaceType, suffix] of [['openai', '/chat/completions'], ['openai', '/embeddings'], ['openai', '/rerank'], ['anthropic', '/messages']]) {
    const input = { interfaceType, baseUrl: `https://api.example.com/gateway/v1${suffix}/` };
    assert.equal(suggestChannelRoot(input), 'https://api.example.com/gateway/v1');
    assert.throws(() => prepareChannelInterface(input), error => error.code === 'full_task_url' && error.suggestedBaseUrl === 'https://api.example.com/gateway/v1');
  }
  assert.equal(suggestChannelRoot(openai), null);
  assert.throws(() => prepareChannelInterface({ ...openai, taskUrls: { text: 'https://api.example.com/a' } }), /不能覆盖/);
});

test('embedding and rerank connections isolate tasks and discover models below the provider prefix', () => {
  const baseUrl = 'https://example.invalid/gateway/v1/';
  for (const [modelProtocol, task, endpointPath] of [
    ['openai-embeddings', 'embedding', '/embeddings'],
    ['rerank', 'rerank', '/rerank'],
  ]) {
    const target = { interfaceType: 'custom', modelProtocol, baseUrl, endpointPath };
    assert.equal(modelListRequestUrl(target), baseUrl + 'models');
    assert.equal(modelTaskUrl(target, task), baseUrl.slice(0, -1) + endpointPath);
    assert.equal(channelProtocolSupportsTask(modelProtocol, task), true);
    for (const other of ['text', 'multimodal', 'embedding', 'rerank', 'video'].filter(type => type !== task)) {
      assert.equal(channelProtocolSupportsTask(modelProtocol, other), false);
      assert.throws(() => modelTaskUrl(target, other), /不适用于/);
    }
    assert.throws(() => prepareChannelInterface({ ...target, interfaceType: 'openai' }), /配置不一致/);
    assert.throws(() => prepareChannelInterface({ ...target, endpointPath: null }), /配置不一致/);
  }
});

test('custom and video tasks still require an explicit model discovery adapter', () => {
  const custom = { interfaceType: 'custom', baseUrl: 'https://example.invalid/provider/v1/embeddings' };
  assert.equal(modelListRequestUrl(custom), null);
  assert.equal(modelListRequestUrl({ ...custom, modelProtocol: 'ark-video' }), null);
  assert.equal(modelListRequestUrl({ ...custom, customAdapter: { models: { path: '/partner/models' } } }),
    'https://example.invalid/partner/models');
});

test('custom task endpoints retain complete paths and isolate host boundaries', () => {
  const custom = { interfaceType: 'custom', baseUrl: 'https://api.example.com/tasks/chat', taskUrls: { rerank: 'https://api.example.com/tasks/rerank' } };
  assert.equal(prepareChannelInterface(custom).protocol, '其他');
  assert.equal(prepareChannelInterface(custom).addressMode, 'task');
  assert.equal(modelTaskUrl(custom, 'text'), custom.baseUrl);
  assert.equal(modelTaskUrl(custom, 'rerank'), custom.taskUrls.rerank);
  assert.throws(() => prepareChannelInterface({ ...custom, baseUrl: 'https://api.example.com/v1' }), /完整任务/);
  assert.throws(() => prepareChannelInterface({ ...custom, taskUrls: { text: 'https://other.example.com/task' } }), /不同连接/);
  assert.throws(() => prepareChannelInterface({ ...custom, taskUrls: { text: 'https://api.example.com:8443/task' } }), /不同连接/);
  assert.throws(() => prepareChannelInterface({ ...custom, taskUrls: { unknown: custom.baseUrl } }), /未支持/);
});

test('address validation rejects credentials, query data, fragments and control characters', () => {
  for (const baseUrl of ['https://user:secret@api.example.com/v1', 'https://api.example.com/v1?key=secret', 'https://api.example.com/v1?', 'https://api.example.com/v1#', 'https://api.example.com/v1\n', 'https://api.example.com/v1/%0A', 'ftp://api.example.com/v1', '//api.example.com/v1', 'https://api.example.com/a b']) assert.throws(() => prepareChannelInterface({ ...openai, baseUrl }));
  assert.throws(() => prepareChannelInterface({ ...openai, interfaceType: 'unknown' }), /接口格式/);
  assert.throws(() => prepareChannelInterface({ ...openai, baseUrl: 'http://localhost:8000/v1' }), /HTTPS/);
  assert.equal(modelTaskUrl({ ...openai, baseUrl: 'http://localhost:8000/v1', allowHttp: true }, 'text'), 'http://localhost:8000/v1/chat/completions');
  assert.throws(() => prepareChannelInterface({ ...openai, baseUrl: `https://api.example.com/${'a'.repeat(2048)}` }), /2048/);
});

test('Responses has independent paths, request fields and response parsing', () => {
  const endpoint={interfaceType:'openai-responses',baseUrl:'https://example.invalid/v1'};
  const model={upstreamModelId:'vendor/model',type:'text',check:'streaming'};
  assert.equal(modelTaskUrl(endpoint,'multimodal'),'https://example.invalid/v1/responses');
  assert.throws(()=>modelTaskUrl(endpoint,'embedding'),/尚不支持/);
  assert.equal(suggestChannelRoot({...endpoint,baseUrl:endpoint.baseUrl+'/responses'}),endpoint.baseUrl);
  const request=channelConversationRequest(endpoint,model);
  assert.equal(request.url,endpoint.baseUrl+'/responses');assert.equal(request.body.model,model.upstreamModelId);assert.equal(request.body.stream,true);assert.equal(typeof request.body.input,'string');assert.equal(request.body.max_output_tokens,32);assert.equal('messages' in request.body,false);
  const response={output:[{type:'reasoning',summary:[]},{type:'message',content:[{type:'output_text',text:'你好'}]}]};
  assert.equal(channelConversationText(endpoint.interfaceType,response),'你好');
  assert.throws(()=>channelConversationText(endpoint.interfaceType,{choices:[{message:{content:'错误格式'}}]}),/格式不匹配/);
  assert.equal(channelConversationText('openai',{choices:[{message:{content:'Chat'}}]}),'Chat');
  assert.equal(channelConversationText('anthropic',{content:[{type:'text',text:'Messages'}]}),'Messages');
  assert.equal('messages' in channelConversationRequest({...endpoint,interfaceType:'openai'},model).body,true);
  assert.equal(channelConversationRequest({...endpoint,interfaceType:'anthropic'},model).body.max_tokens,32);
});

test('configured endpoints preserve provider prefixes in simulated discovery and inference requests', () => {
  const baseUrl = 'https://example.invalid/api/v3/';
  const options = { interfaceType: 'openai', endpointPath: '/chat/completions', baseUrl };
  const endpoint = prepareChannelInterface(options);
  assert.equal(modelListRequestUrl(endpoint), 'https://example.invalid/api/v3/models');
  const request = channelConversationRequest(endpoint, { type: 'text', upstreamModelId: 'example' });
  assert.equal(request.url, 'https://example.invalid/api/v3/chat/completions');
  assert.throws(() => prepareChannelInterface({ ...options, baseUrl: request.url }), /已包含接口端点/);
});

const base = { task: 'video', method: 'POST', path: '/jobs', match: 'video-*', conversion: 'task', idPath: '$.id', statusPath: '/jobs/{id}', auth: 'header', header: 'x-api-key' };
const endpoint = { baseUrl: 'https://example.invalid/entry' };
const config = { routes: [base, { ...base, match: '', path: '/fallback' }],
  models: { method: 'GET', path: '/partner/models', listPath: '$.data', idPath: '$.id', completePath: '$.complete' },
  balance: { method: 'GET', path: '/partner/balance', amountPath: '$.remaining', unitPath: '$.currency' } };

test('custom routing matches in order on the configured origin and checks a final fallback', () => {
  const adapter = normalizeCustomAdapter(config);
  assert.equal(customForwarding(adapter, endpoint, 'video', 'video-v2').url, 'https://example.invalid/jobs');
  assert.equal(customForwarding(adapter, endpoint, 'video', 'demo').url, 'https://example.invalid/fallback');
  assert.equal(customForwarding(adapter, endpoint, 'audio', 'demo'), null);
  assert.throws(() => normalizeCustomAdapter({ ...adapter, routes: [...adapter.routes].reverse() }), /放在最后/);
  assert.throws(() => normalizeCustomAdapter({ ...adapter, routes: [{ ...base, path: '//external.invalid/job' }] }), /路径/);
  assert.throws(() => normalizeCustomAdapter({ ...adapter, routes: [{ ...base, statusPath: '/jobs' }] }), /查询路径/);
});

test('management parsers preserve completeness, zero balances and reported units', () => {
  const adapter = normalizeCustomAdapter(config);
  assert.deepEqual(parseCustomManagement(adapter, 'models', { data: [{ id: 'example' }], complete: false }), { models: ['example'], complete: false });
  assert.deepEqual(parseCustomManagement(adapter, 'balance', { remaining: 0, currency: '试用点数' }), { amount: 0, unit: '试用点数', used: null });
  assert.throws(() => parseCustomManagement(adapter, 'balance', { currency: 'CNY' }), /解析失败/);
  assert.throws(() => normalizeCustomAdapter({ ...adapter, balance: { ...adapter.balance, unitPath: '$.authorization' } }), /响应字段路径/);
});

test('each forwarding rule can bind an independent credential by ID only', () => {
  const route = { ...base, auth: 'credential', credentialId: 'provider-reference-1' };
  const adapter = normalizeCustomAdapter({ ...config, routes: [route] });
  assert.equal(customForwarding(adapter, endpoint, 'video', 'video-v2').credentialId, 'provider-reference-1');
  assert.equal(Object.hasOwn(adapter.routes[0], 'header'), false);
  assert.throws(() => normalizeCustomAdapter({ ...config, routes: [{ ...route, credentialId: 'sk-opaque-value' }] }), /独立凭证引用/);
});

const match = (path, mode, value) => ({ path, mode, value });

test('rules run in order, match AND/OR and preserve the original upstream status', () => {
  const rules = { parameters: { operations: [
    { mode: 'set', path: 'temperature', value: 0.2, logic: 'AND', conditions: [match('model', 'prefix', 'kimi/'), match('stream', 'full', true)] },
    { mode: 'delete', path: 'metadata.debug', logic: 'OR', conditions: [match('temperature', 'full', 0.2), match('model', 'full', 'other')] },
    { mode: 'return_error', value: { message: '当前模型不可用', statusCode: 422 }, conditions: [match('metadata.disabled', 'exists')] },
  ] }, headers: { 'X-Workspace': 'ops-demo' }, statusCodes: { 429: 503 } };
  const sample = { model: 'kimi/k3', stream: true, metadata: { debug: true } };
  const result = previewChannelRequestRules(rules, sample, 429);
  assert.deepEqual(result.request, { body: { model: 'kimi/k3', stream: true, metadata: {}, temperature: 0.2 }, headers: { 'x-workspace': 'ops-demo' } });
  assert.deepEqual(result.response, { upstreamStatus: 429, status: 503 });
  assert.deepEqual(result.steps.map(step => step.matched), [true, true, false]);
  assert.equal(sample.metadata.debug, true);
  const error = previewChannelRequestRules(rules, { ...sample, metadata: { disabled: false } });
  assert.equal(error.error.statusCode, 422);
  assert.equal(error.request, null);
});

test('simple JSON and visual rules normalize together and reject protected fields', () => {
  const configured = normalizeChannelRequestRules({ parameters: { temperature: 0.2 } });
  assert.deepEqual(configured.parameters.operations, [{ mode: 'set', path: 'temperature', value: 0.2, logic: 'OR', conditions: [] }]);
  assert.deepEqual(normalizeChannelRequestRules(configured), configured);
  for (const path of ['stream', 'model', 'a.constructor.prototype', 'metadata.api_key']) {
    assert.throws(() => normalizeChannelRequestRules({ parameters: { [path]: 'unsafe' } }), /受保护/);
  }
  assert.throws(() => normalizeChannelRequestRules({ headers: { Authorization: 'example' } }), /非敏感/);
  assert.throws(() => normalizeChannelRequestRules({ headers: { 'X-Workspace': 'Bearer demo-value' } }), /非敏感/);
  assert.throws(() => normalizeChannelRequestRules({ statusCodes: { 429: 200 } }), /400–599/);
  assert.throws(() => previewChannelRequestRules(configured, { authorization: 'sample' }), /占位/);
});

test('request processing filters fields, respects client prompts and rejects incompatible passthrough', () => {
  const rules = { processing: { systemPrompt: '连接提示', promptMode: 'prepend', passHeaders: ['X-Request-ID'],
    removeFields: ['store'], forceOpenAI: true, reasoningToContent: true }, headers: { 'x-workspace': '{{model}}' } };
  const sample = { model: 'kimi/k3', store: true, messages: [{ role: 'system', content: '客户端提示' }] };
  const result = previewChannelRequestRules(rules, sample, 200, { interfaceType: 'openai',
    headers: { 'X-Request-ID': 'client-id', Authorization: 'Bearer dummy' } });
  assert.equal(result.request.body.messages[0].content, '连接提示\n客户端提示');
  assert.equal(Object.hasOwn(result.request.body, 'store'), false);
  assert.deepEqual(result.request.headers, { 'x-request-id': 'client-id', 'x-workspace': 'kimi/k3' });
  assert.match(result.response.sample.choices[0].message.content, /<think>/);
  assert.throws(() => normalizeChannelRequestRules({ processing: { passBody: true, systemPrompt: '冲突' } }, 'openai'), /透传.*冲突/);
  assert.throws(() => normalizeChannelRequestRules({ processing: { responsesWebSocket: true } }, 'openai'), /仅适用于 Responses/);
  assert.throws(() => normalizeChannelRequestRules({ processing: { removeFields: ['store'] } }, 'anthropic'), /当前接口/);
});

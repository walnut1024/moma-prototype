import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { transform } from 'esbuild';
import * as sampleExperience from '../tenant-xa27/tenant-preview/sample-experience.mjs';
import { appBase } from '../src/prototype-ui.mjs';
import { isReadOnlyHistory } from '../tenant-xa27/tenant-preview/sample-events.mjs';

const script = new URL('../tenant-xa27/tenant-preview/projectExperience.js', import.meta.url);
const { code } = await transform(readFileSync(script, 'utf8'), { format: 'cjs' });

function setup() {
  const state = {
    identity: { userId: 'account-a', tenantId: 'tenant-a' },
    project: { id: 'project-a', status: '正常' },
    conversations: [], projectsByRequest: new Map()
  };
  const scope = { value: 'project-a/account-a' };
  const workspace = () => ({
    identity: { ...state.identity }, sampleExperience: state.sampleExperience,
    projects: [{ ...state.project }],
    requests: [...state.projectsByRequest].map(([requestId, projectId]) => ({ requestId, projectId }))
  });
  const pending = Promise.withResolvers();
  const storage = new Map();
  const calls = [];
  const changed = [];
  const dependencies = {
    './sample-events.mjs': { isReadOnlyHistory },
    './sample-experience.mjs': sampleExperience,
    '@workspace/workspaceNavigation': { activityScopeKey: scope },
    '../../src/prototype-ui.mjs': { appBase },
    './market.js': {
      selectedProject: snapshot => snapshot?.projects[0],
      textModels: () => ({ Demo: { Text: [{inferenceId:'one'},{inferenceId:'two'}] } }),
    },
    './live.js': {
      tenantSnapshot: () => ({ workspace: workspace(), catalogue: {} }),
      announceMarketChange: name => changed.push(name),
      marketRequest(path, body, options) {
        calls.push({ path, body });
        if (path === 'conversations') return { conversations: state.conversations };
        if (path === 'workspace') return workspace();
        if (path !== 'completions') throw Error('Unexpected operation');
        pending.resolve(options.signal);
        return new Promise((resolve, reject) => options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true }));
      }
    }
  };
  const module = { exports: {} };
  runInNewContext(code, {
    module, crypto: { randomUUID },
    sessionStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
    require: path => dependencies[path]
  });
  const response = (method, path, params = {}) => module.exports.projectSessionResponse(method, '/experience-center' + path, params);
  function record(id, index, project = 'project-a') {
    let row = state.conversations.find(item => item.id === id);
    if (!row) {
      row = { id, title: '会话', modelName: '本地测试模型', messages: [] };
      state.conversations.push(row);
    }
    const requestId = 'request-' + index;
    state.projectsByRequest.set(requestId, project);
    row.messages.push({
      id: 'message-' + index, requestId, question: '问题 ' + index,
      answer: '回答 ' + index, callId: 'demo/model', createdAt: new Date(index * 1000).toISOString(), images: []
    });
  }
  return { response, record, state, storage, pending, calls, changed, stream: module.exports.streamExperience };
}

test('XA history groups compare sessions, renames and suppresses only this project’s history', async () => {
  const { response, record, state, storage, calls } = setup();
  const a = (await response('post', '', { sessionLabel: '对比草稿' })).result;
  const b = (await response('post', '', { sessionLabel: '对比草稿', compareId: a.compareId })).result;
  assert.equal(b.compareId, a.compareId);
  assert.ok(storage.has('moma-xa27-experience-history:["/planning/","tenant-a","account-a","project-a"]'));
  record(a.sessionId, 1);
  record(b.sessionId, 2);
  record('other-project', 3, 'project-b');

  const [group] = await response('post', '/session/list/all');
  assert.equal(group.sessionIds.join(','), [a.sessionId, b.sessionId].join(','));
  assert.equal((await response('post', '/session/list/all')).length, 1);
  assert.equal((await response('get', '/history-messages', { sessionId: 'other-project' })).length, 0);
  await assert.rejects(response('put', '/other-project/rename', { sessionLabel: '不能修改' }), /没有此历史对话/);
  await response('put', '/' + a.sessionId + '/rename', { sessionLabel: '新版对比' });
  assert.equal((await response('post', '/session/list/all', { keywords: '新版' }))[0].sessionLabel, '新版对比');

  await response('delete', '/' + b.sessionId + '/delete-session');
  assert.equal((await response('post', '/session/list/all'))[0].sessionIds.join(','), a.sessionId);
  await response('delete', '/clear-sessions-by-domain/TEXT/TEXT');
  assert.equal((await response('post', '/session/list/all')).length, 0);

  state.project.id = 'project-b';
  assert.equal((await response('post', '/session/list/all'))[0].sessionIds[0], 'other-project');
  state.project.id = 'project-a';
  state.identity.userId = 'account-b';
  assert.equal((await response('post', '/session/list/all')).length, 2);
  assert.ok(calls.every(({ body }) => body === undefined));
});

test('clear context removes old messages from history and the same session can continue', async () => {
  const { response, record } = setup();
  const { sessionId } = (await response('post', '', { sessionLabel: '新会话' })).result;
  await response('delete', '/delete-messages', { sessionId });
  record(sessionId, 1);
  record(sessionId, 2);
  await response('delete', '/delete-messages', { sessionId });
  assert.equal((await response('get', '/history-messages', { sessionId })).length, 0);
  record(sessionId, 3);
  const [message] = await response('get', '/history-messages', { sessionId });
  assert.equal(message.sentence, '回答 3');
});

test('stopping a generation aborts the actual scoped request before delivery', async () => {
  const { stream, pending, calls, changed } = setup();
  const controller = new AbortController();
  const callbacks = {
    signal: controller.signal,
    onopen: () => assert.fail('Cannot open a stopped stream'),
    onmessage: () => assert.fail('Cannot deliver a stopped stream')
  };
  const request = { prompt: '你好', sessionId: 'session-a', systemPrompt:'请简短回答', maxTokens:128, temperature:0.4, topP:0.25 };
  const reply = stream('test/chat', request, callbacks);
  assert.equal(await pending.promise, controller.signal);
  controller.abort();
  await assert.rejects(reply, { name: 'AbortError' });
  await stream('test/chat', request, callbacks);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.projectId, 'project-a');
  for (const field of ['systemPrompt','maxTokens','temperature','topP']) {
    assert.equal(calls[0].body.textTurn[field], request[field]);
  }
  assert.equal(changed.length, 0);
});

test('an empty project allows transient comparisons and regeneration without market calls or saved history', async () => {
  const { response, state, storage, calls, stream, changed } = setup();
  state.sampleExperience = true;
  const a = (await response('post', '', {sessionLabel:'新会话'})).result;
  const b = (await response('post', '', {compareId:a.compareId})).result;
  assert.equal(a.compareId,b.compareId);
  assert.notEqual(a.sessionId,b.sessionId);
  const answer = async (model,sessionId,params={}) => {
    const updates = [];
    await stream(model, {sessionId, prompt:'你好', maxTokens:2, ...params}, {
      signal: new AbortController().signal,
      onopen: res => assert.ok(res.ok),
      onmessage: ev => updates.push(JSON.parse(ev.data))
    });
    assert.equal(updates.at(-1).finishReason,'STOP');
    return updates.at(-1);
  };
  const [first,second] = await Promise.all([answer('one',a.sessionId,{maxTokens:60}),answer('two',b.sessionId,{maxTokens:60})]);
  assert.notEqual(first.content,second.content);
  const again = await answer('one',a.sessionId,{systemPrompt:'只回复：收到指令',messageId:first.messageId});
  assert.equal(again.content,'收到');
  assert.equal(again.messageId,first.messageId);
  await response('delete','/delete-messages',{sessionId:a.sessionId});
  await assert.rejects(answer('one','sample-session-1'), /仅供查看/);
  await assert.rejects(response('post','',{compareId:'sample-session-1'}), /仅供查看/);
  await assert.rejects(answer('unknown',b.sessionId), /重新选择/);
  const controller = new AbortController();
  let chunks = 0;
  await stream('one', {sessionId:a.sessionId,prompt:'起草一封邮件'}, {
    signal:controller.signal, onopen:() => {},
    onmessage:() => { chunks++; controller.abort(); }
  });
  assert.equal(chunks,1);
  state.sampleExperience = false;
  await assert.rejects(answer('one',b.sessionId), /重新选择/);
  assert.equal(storage.size,0);
  assert.deepEqual(calls,[]);
  assert.deepEqual(changed,[]);
});

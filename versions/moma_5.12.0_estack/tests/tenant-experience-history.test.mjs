import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { transform } from 'esbuild';
import { appBase } from '../src/prototype-ui.mjs';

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
    identity: { ...state.identity },
    projects: [{ ...state.project }],
    requests: [...state.projectsByRequest].map(([requestId, projectId]) => ({ requestId, projectId }))
  });
  const pending = Promise.withResolvers();
  const storage = new Map();
  const calls = [];
  const changed = [];
  const dependencies = {
    '@workspace/workspaceNavigation': { activityScopeKey: scope },
    '../../src/prototype-ui.mjs': { appBase },
    './market.js': { selectedProject: snapshot => snapshot?.projects[0] },
    './live.js': {
      tenantSnapshot: () => ({ workspace: workspace() }),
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
  const request = { prompt: '你好', sessionId: 'session-a' };
  const reply = stream('test/chat', request, callbacks);
  assert.equal(await pending.promise, controller.signal);
  controller.abort();
  await assert.rejects(reply, { name: 'AbortError' });
  await stream('test/chat', request, callbacks);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.projectId, 'project-a');
  assert.equal(changed.length, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  channelHttpProbeAddresses, channelListPaths, channelListType, channelProtocolPaths, channelRequestUrls, prepareListedChannelInterface,
} from '../src/admin-v2/channel-connection-directory.js';
import { modelListRequestUrl, modelTaskUrl } from '../src/admin-v2/channel-interface.js';
import { inferenceConnectionTargets } from '../src/admin-v2/inference-connection-targets.js';

const baseUrl = 'https://provider.example/gateway/v1';
const formats = [
  ['openai-embeddings', 'OpenAI Embeddings', '/embeddings', 'embedding'],
  ['rerank', 'Rerank', '/rerank', 'rerank'],
];

test('directory, detail, probe and model requests agree on the saved protocol and path', () => {
  for (const [interfaceType, label, path, task] of formats) {
    assert.deepEqual(channelProtocolPaths({ interfaceType }), [path]);
    for (const endpointPath of [path, '/vendor/search']) {
      const endpoint = prepareListedChannelInterface({ interfaceType, endpointPath, baseUrl: baseUrl + '/' });
      const row = { endpoint, models: [] };
      assert.equal(channelListType(row), label);
      assert.deepEqual(channelListPaths(row), [endpointPath]);
      assert.deepEqual(channelProtocolPaths({ interfaceType }, row), [endpointPath]);
      assert.deepEqual(channelRequestUrls(row), [baseUrl + endpointPath]);
      assert.deepEqual(channelHttpProbeAddresses(endpoint), [baseUrl + endpointPath]);
      assert.equal(modelTaskUrl(endpoint, task), baseUrl + endpointPath);
    }
    const otherPath = formats.find(([id]) => id !== interfaceType)[2];
    assert.throws(() => prepareListedChannelInterface({ interfaceType, baseUrl, endpointPath: otherPath }), /配置不一致/);
    assert.throws(() => prepareListedChannelInterface({ interfaceType, baseUrl: baseUrl + otherPath, endpointPath: path }), /不匹配/);
    assert.throws(() => prepareListedChannelInterface({ interfaceType, baseUrl: baseUrl + path + '/', endpointPath: path }), /已包含接口端点/);
    for (const endpointPath of ['relative', '//another.example/query', '/query?flag=1', '/foo/../query']) {
      assert.throws(() => prepareListedChannelInterface({ interfaceType, baseUrl, endpointPath }), /接口端点/);
    }
  }
});

test('provider prefixes, model names and discovery paths stay separate from the selected format', () => {
  const root = 'https://example.test/gateway';
  function selected(interfaceType, baseUrl) {
    const [endpointPath] = channelProtocolPaths({ interfaceType, baseUrl });
    return prepareListedChannelInterface({ interfaceType, endpointPath, baseUrl });
  }
  for (const prefix of ['', '/v2/']) {
    const channel = selected('cohere-rerank-v2', root + prefix);
    assert.equal(modelListRequestUrl(channel), root + '/v1/models');
    assert.equal(modelTaskUrl(channel, 'rerank'), root + '/v2/rerank');
  }
  assert.throws(() => selected('cohere-rerank-v2', root + '/v1'), /不一致/);
  for (const prefix of ['', '/v1/']) {
    assert.equal(modelTaskUrl(selected('openai-video', root + prefix), 'video'), root + '/v1/videos');
  }
  assert.throws(() => prepareListedChannelInterface({
    interfaceType: 'cohere-rerank-v1', baseUrl, endpointPath: '/v1/rerank',
  }), /不一致/);
  for (const prefix of ['', '/compatible-api', '/compatible-api/v1/']) {
    const dashscope = selected('dashscope-rerank', root + prefix);
    assert.equal(modelListRequestUrl(dashscope), null);
    assert.equal(modelTaskUrl(dashscope, 'rerank'), root + '/compatible-api/v1/reranks');
  }
  assert.throws(() => selected('dashscope-rerank', root + '/compatible-mode/v1'), /不一致/);
  assert.throws(() => prepareListedChannelInterface({
    interfaceType: 'dashscope-rerank', baseUrl, endpointPath: '/compatible-api/v1/reranks',
  }), /不一致/);
  assert.equal(modelTaskUrl(selected('anthropic', baseUrl), 'text'), baseUrl + '/messages');
  const gemini = selected('gemini', root);
  assert.equal(modelTaskUrl(gemini, 'text', { upstreamModelId: 'vendor/model' }), root + '/v1beta/models/vendor%2Fmodel:generateContent');
  assert.equal(modelTaskUrl(gemini, 'text'), root + '/v1beta/models/{model}:generateContent');
});

test('ready inference instances expose the task-specific protocol for a shared OpenAI base URL', () => {
  for (const [interfaceType, , endpointPath, type] of formats) {
    const endpoint = { id: 'target', status: '运行中', modelIds: ['model'], protocol: 'OpenAI', baseUrl };
    const state = {
      providers: [], models: [{ id: 'model', type, modelId: 'vendor-model' }], endpoints: [endpoint],
      deployments: [{ id: 'deployment', deploymentId: 'search', modelId: 'model', endpointId: endpoint.id,
        status: '运行中', replicas: 1, readyReplicas: 1 }],
    };
    const [instance] = inferenceConnectionTargets(state);
    assert.equal(instance.interfaceType, interfaceType);
    assert.equal(instance.endpointPath, endpointPath);
    assert.equal(instance.baseUrl, baseUrl);
    assert.deepEqual(inferenceConnectionTargets({ ...state, endpoints: [{ ...endpoint, modelProtocol: 'openai' }] }), []);
  }
});

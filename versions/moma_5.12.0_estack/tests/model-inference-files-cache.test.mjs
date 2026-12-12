import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeCacheProviderDocument } from '../src/admin-v2/cache-provider-fields.js';
import { cacheInstances, cachePlacementChanged, modelFileCreation, modelFileNodeIssue, MODEL_SERVICE_PAGES } from '../src/admin-v2/ops-models.js';
import { changeInfrastructure, INFRASTRUCTURE_STORAGE, readInfrastructure } from '../src/admin-v2/infrastructure-state.js';
import { readModelSourceSetting } from '../src/admin-v2/infrastructure-source-settings.js';

const first = { id: 'worker-a', name: 'Node A', clusterId: 'cluster', status: '就绪', memoryGiB: 32, ram: 75 };
const second = { id: 'worker-b', name: 'Node B', clusterId: 'cluster', status: '就绪', memoryGiB: 128, ram: 10 };
const base = { clusters: [{ id: 'cluster', status: '运行中' }], 'ops-nodes': [first, second], 'ops-model-files': [] };
const filePage = MODEL_SERVICE_PAGES['ops-model-files'];
const cachePage = MODEL_SERVICE_PAGES['ops-cache-acceleration'];

test('local weights require a safe path unique to the chosen ready node', () => {
  const local = { source: '本地路径', workerId: first.id, mountPath: '/mnt/models/qwen/' };
  const selected = modelFileCreation(local, base);
  assert.equal(selected.mountPath, '/mnt/models/qwen');
  assert.equal(selected.localDir, null);
  assert.throws(() => modelFileCreation({ ...local, mountPath: '/mnt/../weights' }, base), /绝对文件路径/);
  assert.throws(() => modelFileCreation({ ...local, workerId: 'missing' }, base), /就绪状态/);
  const data = { ...base, 'ops-model-files':[selected] };
  assert.match(modelFileNodeIssue(local,data), /已登记/);
  assert.equal(modelFileNodeIssue({...local,workerId:second.id},data), undefined);
});

test('model file references check stable IDs and distinguish same-path files on different nodes', () => {
  const file = { id: 'file', source: '本地路径', workerId: first.id, clusterId: first.clusterId, mountPath: '/models/model.gguf' };
  const deployment = { name: 'Hosted Model', clusterId: first.clusterId, placement: '指定节点',
    placementTargets: [second.id], weightPath: file.mountPath };
  assert.equal(filePage.canDelete(file, { ...base, deployments: [deployment] }), undefined);
  assert.match(filePage.canDelete(file, { ...base, deployments: [{ ...deployment, modelFileId: file.id }] }), /Hosted Model/);
  assert.match(filePage.canDelete(file, { ...base, deployments: [{ ...deployment,
    previousConfig: { clusterId: first.clusterId, placement: '指定节点', placementTargets: [first.id], weightPath: file.mountPath } }] }), /Hosted Model/);
  assert.match(filePage.canDelete(file,{ ...base,deployments:[{ ...deployment,
    configHistory:[{revision:1,config:{modelFileId:file.id}}] }] }),/Hosted Model/);
});

test('source settings and catalog live records share one save and retain the previous source on failure', async t => {
  const oldCache = { mode: 'URL', url: 'https://cache.example.test/providers.yaml' };
  const saved = new Map([[`${INFRASTRUCTURE_STORAGE}:model-sources`, JSON.stringify({ 'cache-provider': oldCache })]]);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let writes = 0, quotaExceeded = false;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    locks: { request: (name, update) => {
      assert.equal(name, INFRASTRUCTURE_STORAGE);
      return Promise.resolve().then(update);
    } },
  } });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => saved.get(key) ?? null,
    setItem(key, value) {
      if (quotaExceeded) throw Error('quota exceeded');
      writes += 1;
      saved.set(key, value);
    },
  } });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
    if (navigatorDescriptor) Object.defineProperty(globalThis, 'navigator', navigatorDescriptor);
    else delete globalThis.navigator;
  });
  const page = 'ops-model-library';
  const previous = readInfrastructure()[page];
  const uploaded = [{ id: 'model-source-upload', name: 'Source Upload' }];
  const source = { mode: 'YAML 文件', content: 'model_sets: []' };
  quotaExceeded = true;
  await assert.rejects(changeInfrastructure(page, () => ({ rows: uploaded, modelSource: source })), /quota exceeded/);
  assert.deepEqual(readInfrastructure()[page], previous);
  assert.equal(readModelSourceSetting('catalog'), undefined);
  quotaExceeded = false;
  await changeInfrastructure(page, (latest, _, before) => {
    assert.deepEqual(latest, previous);
    assert.equal(before, undefined);
    return { rows: uploaded, modelSource: source };
  });
  assert.equal(writes, 1);
  assert.deepEqual(readInfrastructure()[page], uploaded);
  assert.deepEqual(readModelSourceSetting('catalog'), source);
  assert.deepEqual(readModelSourceSetting('cache-provider'), oldCache);
});

test('cache placement changes preserve live memory and status until each instance is rebuilt', () => {
  const current = { name: 'cache', provider: 'LMCache', clusterId: 'cluster', version: '0.4.2', memoryGiB: 16,
    ready: '2 / 2', status: '运行中', l2Entries: [], selector: '', workerId: '', configRevision: 1, image: '' };
  const parameters = { ...current,parameters:{ server:['--verbose'] } };
  assert.equal(cachePlacementChanged(current,parameters,base),false);
  const draft = { ...current,memoryGiB:24 };
  assert.equal(cachePlacementChanged(current,draft,base),true);
  const pinned = { ...current,workerId:first.id };
  assert.equal(cachePage.save({ ...draft,workerId:undefined },base,pinned).workerId,first.id);
  const after = { ...current, ...draft, ...cachePage.save(draft, base, current) };
  assert.equal(after.status, '运行中');
  assert.equal(after.configRevision, 2);
  assert.equal(after.operationStartedAt, undefined);
  assert.deepEqual(cacheInstances(after, base).map(item => [item.memoryGiB, item.configPending]), [[16, true], [16, true]]);
  const rebuilt = { ...after, instanceStatus: { revisions: { [first.id]: 2 } } };
  assert.deepEqual(cacheInstances(rebuilt, base).map(item => [item.memoryGiB, item.configPending]), [[24, false], [16, true]]);
});

test('provider-source import preserves declared fields and rejects dropping an in-use provider version', () => {
  const providers = [{ name: 'Test Cache', versions: ['latest'], topology: 'per_node',
    resource_profile: { ram_gib: '{{memory}}' },
    fields: [
      { name: 'memory', type: 'number', label: { 'zh-CN': '内存' }, min: 1, default: 16 },
      { name: 'api_key', type: 'password', default: 'transient' },
    ],
    l2_backends: { shared: { display_name: '共享存储', fields: [{ name: 'directory', required: true }] } },
  }];
  const [normalized] = normalizeCacheProviderDocument(providers, []);
  assert.equal(normalized.ramField, 'memory');
  assert.equal(normalized.declaredFields[0].label, '内存');
  assert.equal(normalized.declaredFields[1].credential, true);
  assert.equal(normalized.declaredFields[1].defaultValue, undefined);
  assert.equal(normalized.l2['共享存储'][0].required, true);
  assert.throws(() => normalizeCacheProviderDocument(providers, [{ name: 'Legacy', provider: 'Test Cache', version: 'v1' }]), /正在使用/);
});

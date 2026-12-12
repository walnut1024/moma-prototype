import assert from 'node:assert/strict';
import test from 'node:test';
import { benchmarkProfilePatch, initialBenchmarkDraft, isBenchmarkTargetReady, saveAlignedBenchmark } from '../src/admin-v2/benchmark-alignment.js';

const startedAt = new Date('2026-11-26T04:00:00Z');
const deployment = {
  id: 'deployment-a', deploymentId: 'chat', name: '主模型', clusterId: 'cluster-a', status: '运行中',
  endpointId: 'endpoint-a', readyReplicas: 2, replicas: 2, modelId: 'model-a',
};
const second = { ...deployment, id: 'deployment-b', deploymentId: 'chat-b', name: '备用模型', endpointId: 'endpoint-b' };
const route = { id: 'route-a', name: '生产路由', status: '已启用', targets: [
  { endpointId: second.endpointId, weight: 20 }, { endpointId: deployment.endpointId, weight: 80 },
] };
const records = {
  clusters: [{ id: 'cluster-a', name: '生产集群', status: '运行中', isDefault: true }],
  deployments: [deployment, second],
  endpoints: [deployment, second].map(item => ({ id: item.endpointId, status: '运行中' })),
  routes: [route, { ...route, id: 'route-off', status: '已停用' }],
  deployableModels: [{ id: 'model-a', categories: ['语言模型'] }],
};
const draft = (patch = {}) => ({ ...initialBenchmarkDraft(records), ...benchmarkProfilePatch('自定义'),
  name: 'benchmark-task', loadPattern: '单次', load: 0.25, requests: 25, duration: 60, ...patch });

test('route benchmarks pin a live target on submit and preserve history when it disappears', () => {
  const routeDraft = initialBenchmarkDraft(records, undefined, { targetMode: '路由' });
  assert.equal(routeDraft.targetSelection, route.id);
  assert.equal(routeDraft.targetId, deployment.id);
  const [current] = saveAlignedBenchmark([], records, { ...routeDraft, labels:[{ key:'scope',value:'production' }] });
  assert.equal(current.routeName,route.name);
  assert.equal(current.targetId,deployment.id);
  assert.equal(isBenchmarkTargetReady(current,records),true);
  const unavailable = { ...records,routes:[] };
  assert.equal(isBenchmarkTargetReady(current,unavailable),false);
  assert.throws(() => saveAlignedBenchmark([],unavailable,routeDraft), /可用路由/);
  const saved = saveAlignedBenchmark([current], unavailable,
    { name: 'renamed-test', description:'新描述', labels:[{ key:'scope', value:'' }], targetSelection:'removed' }, current, startedAt)[0];
  assert.deepEqual(saved, { ...current, name:'renamed-test', description:'新描述', updatedAt:startedAt.toISOString() });
});

test('stores an immutable point-in-time execution environment, excluding unassigned inventory and route guesswork', () => {
  const device = { id: 'gpu-0', clusterId: deployment.clusterId, nodeId: 'worker-1', name: 'NVIDIA H20', index: 0,
    vendor: 'NVIDIA', driver: '570.0', runtime: 'CUDA 12', vram: 96, utilization: 71 };
  const node = { id: 'worker-1', clusterId: deployment.clusterId, name: 'node one', os: 'Linux', cpuCores: 96, memoryGiB: 768 };
  const configured = { ...deployment, replicas: 1, readyReplicas: 1, placement: '指定 GPU', placementTargets: [device.id] };
  const source = { ...records, deployments: [configured], 'ops-nodes': [node],
    'ops-gpus': [device, { ...device, id: 'gpu-unassigned', index: 1 }] };
  const stage = saveAlignedBenchmark([], source, draft(), undefined, startedAt)[0].environment;
  assert.equal(stage.capturedAt, startedAt.toISOString());
  assert.equal(stage.workers[0].name, 'node one');
  assert.equal(stage.workers[0].main, true);
  assert.deepEqual(stage.workers[0].devices.map(gpu => [gpu.id, gpu.driver]), [['gpu-0','570.0']]);
  assert.equal(stage.workers[0].devices[0].utilization, undefined);
  node.name = 'node renamed';
  device.driver = 'new driver';
  assert.equal(stage.workers[0].name, 'node one');
  assert.equal(stage.workers[0].devices[0].driver, '570.0');
  const routeStage = saveAlignedBenchmark([], source, draft({ targetMode: '路由', targetSelection: route.id }), undefined, startedAt)[0].environment;
  assert.deepEqual(routeStage.workers, []);
  assert.deepEqual(routeStage.members, []);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { monitoringDashboards } from '../src/admin-v2/monitoring-layout.mjs';
import { monitoringFilters, monitoringGroup, monitoringInventory, monitoringPanelData, monitoringRoute } from '../src/admin-v2/standalone-monitoring.mjs';

const clusters = [{ id: 'nj', name: '南京' }, { id: 'sz', name: '苏州' }];
const state = { clusters, requests: [], deployments: [
  { id: 'regular', name: '标准部署', clusterId: 'nj', replicas: 2, readyReplicas: 1, backend: 'vLLM', status: '运行中' },
  { id: 'split', name: 'PD 部署', clusterId: 'sz', replicas: 2, readyReplicas: 2, roles: { prefill: 1, decode: 1 } },
] };
const at = Date.parse('2026-12-08T10:00:00+08:00');
const sampleRange = [at - 300000, at];
const source = {
  'ops-nodes': [{ id: 'nj-node', name: '南京节点', clusterId: 'nj' }, { id: 'sz-node', name: '苏州节点', clusterId: 'sz' }],
  'ops-gpus': [
    { id: 'nj-gpu', name: '南京 GPU', nodeId: 'nj-node', clusterId: 'nj', utilization: 20, vram: 40, vramUsed: 8, sampledAt: at },
    { id: 'sz-gpu', name: '苏州 GPU', nodeId: 'sz-node', clusterId: 'sz', utilization: 90, vram: 60, vramUsed: 50, sampledAt: at },
  ],
  'ops-cache-acceleration': [
    { id: 'nj-cache', name: '南京缓存', clusterId: 'nj', metrics: [{ at: new Date(at).toISOString(), worker: 'nj-node', hit: 63 }] },
    { id: 'sz-cache', name: '苏州缓存', clusterId: 'sz', metrics: [{ at: new Date(at).toISOString(), worker: 'sz-node', hit: 92 }] },
  ],
};

test('the six standalone monitoring groups retain the delivery panel counts', () => {
  assert.deepEqual(Object.entries(monitoringDashboards).map(([key, dashboard]) =>
    [key, dashboard.sections.flatMap(section => section.panels).length]), [
    ['model', 41], ['pd', 50], ['worker', 18], ['cache', 13], ['higress', 17], ['higress-ai', 7],
  ]);
});

test('a worker monitoring deep link keeps both the node and GPU scope', () => {
  const [page, query] = monitoringRoute('worker', { clusterId: 'nj', workerId: 'nj-node', gpuId: 'nj-gpu' }).split('?');
  assert.equal(page, 'ops-monitoring');
  const params = new URLSearchParams(query), group = monitoringGroup(params);
  const inventory = monitoringInventory(group, state, source, monitoringFilters(params));
  assert.deepEqual(inventory.workers.map(row => row.id), ['nj-node']);
  assert.deepEqual(inventory.devices.map(row => row.id), ['nj-gpu']);
  assert.deepEqual(inventory.filterOptions.find(field => field.key === 'gpuId').optionList, [{ value: 'nj-gpu', label: '南京 GPU（南京节点）' }]);
  assert.equal(monitoringPanelData(group, inventory, sampleRange)['Average GPU Utilization'].value, 20);
  const unrelated = monitoringInventory(group, state, source, { clusterId: ['sz'], gpuId: ['nj-gpu'] });
  assert.deepEqual(unrelated.devices, []);
  assert.equal(monitoringPanelData(group, unrelated, sampleRange)['Average GPU Utilization'].value, undefined);
});

test('monitored deployment statistics distinguish ready, unready and unavailable data', () => {
  const group = 'model', inventory = monitoringInventory(group, state, source, { deploymentId: ['regular'] });
  const result = monitoringPanelData(group, inventory, sampleRange);
  assert.equal(result['Desired Instances'].value, 2);
  assert.equal(result['Running Instances'].value, 1);
  assert.equal(result['Unready Instances'].value, 1);
  assert.equal(result.Runtime.value, 'vLLM');
  assert.deepEqual(result['Running Requests'], undefined);
  const roles = monitoringInventory('pd', state, source, { role: ['decode'] });
  assert.deepEqual(roles.instances.map(row => row.role), ['decode']);
  assert.deepEqual(roles.deployments.map(row => row.id), ['split']);
});

test('the selected cache reports its own samples and omits observations outside the chosen window', () => {
  const group = 'cache';
  const inventory = monitoringInventory(group, state, source, { cacheId: ['nj-cache'] });
  assert.equal(monitoringPanelData(group, inventory, sampleRange)['Hit Rate'].value, 63);
  assert.equal(monitoringPanelData(group, inventory, [at + 300000, at + 600000])['Hit Rate'].value, undefined);
});

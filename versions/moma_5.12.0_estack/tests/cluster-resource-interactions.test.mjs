import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finishClusterRegistration, validateClusterYaml } from '../src/admin-v2/ops-cluster-domain.js';
import { deploymentInstances } from '../src/admin-v2/deployments.js';
import { deviceDeployments, RESOURCE_PAGES, workerDeployments } from '../src/admin-v2/ops-resources.js';
import { deploymentCallTimeline, deploymentEndpointCalls, deploymentHardwareTimeline } from '../src/admin-v2/deployment-monitoring.js';

test('node and GPU assignments protect active placements even with unresolved PD replicas', () => {
  const node = { id: 'different-node', clusterId: 'cluster-1' };
  const gpu = { id: 'gpu-on-node', nodeId: node.id, clusterId: node.clusterId };
  const direct = { id:'deployment',clusterId:node.clusterId,status:'运行中' };
  const nodeTarget = { ...direct,placement:'指定节点',placementTargets:[node.id] };
  const gpuTarget = { ...direct,id:'gpu-deployment',placement:'指定 GPU',placementTargets:[gpu.id] };
  const records = { 'ops-gpus': [gpu], deployments: [nodeTarget, gpuTarget, { ...gpuTarget, clusterId: 'other' }, { ...gpuTarget, retiredAt: 'retired' }] };
  const actions = RESOURCE_PAGES['ops-nodes'];
  assert.deepEqual(workerDeployments(node, records), [nodeTarget, gpuTarget]);
  assert.deepEqual(deviceDeployments(gpu, records), [gpuTarget]);
  assert.match(actions.canDelete(node, records), /先停止/);
  assert.throws(() => actions.batchActions[0].apply([node], records), /先停止/);
  assert.equal(actions.canDelete(node, { ...records, deployments: [{ ...gpuTarget, status: '停止' }] }), undefined);
  const other = { id:'unmatched',clusterId:node.clusterId };
  const roleConfigs = {
    prefill: { placement: '指定 GPU', placementTargets: [gpu.id] },
    decode: { placement: '自动调度', placementTargets: [] },
    router: { placement: '指定节点', placementTargets: [other.id] },
  };
  const deployment = {
    id: 'pd', clusterId: node.clusterId, status: '运行中', replicas: 2, readyReplicas: 1,
    placement: '自动调度', roles: { prefill: 1, decode: 1, router: 0 }, roleConfigs,
  };
  const pd = { ...records, 'ops-nodes':[node,other],deployments:[deployment] };
  const [prefill, decode] = deploymentInstances(pd.deployments, pd);
  assert.deepEqual([prefill.workerId, prefill.devices[0]?.id, decode.workerId], [node.id, gpu.id, undefined]);
  assert.deepEqual(deviceDeployments(gpu, pd), [deployment]);
  assert.deepEqual(workerDeployments(node, pd), [deployment]);
  assert.match(actions.canDelete(node, pd), /先停止/);
  assert.equal(actions.canDelete(other, pd), undefined);
  const scaling = { ...deployment, readyReplicas: 0, replicas: 3, roles: { prefill: 2, decode: 1, router: 0 } };
  assert.ok(deploymentInstances([scaling], pd).every(instance => !instance.devices.length));
  assert.match(actions.canDelete(node, { ...pd, deployments: [scaling] }), /先停止/);
});

test('cluster registration retries completion without creating another browser-side node', async () => {
  const clusters = [{ id: 'cluster-1', status: '待注册' }, { id: 'cluster-2', status: '运行中' }];
  const row = { id: 'already-saved', clusterId: 'cluster-1' };
  const records = { clusters, 'ops-nodes': [row] };
  const commands = [];
  const dispatch = async command => {
    commands.push(command);
    return commands.length > 1 ? { clusters: [{ ...clusters[0], ...command.changes }, clusters[1]] } : undefined;
  };

  await assert.rejects(() => finishClusterRegistration({ row, records, dispatch }), /待|未能确认/);
  assert.equal(await finishClusterRegistration({ row, records, dispatch }), true);
  assert.deepEqual(records['ops-nodes'], [row]);
  assert.equal(await finishClusterRegistration({ row: { clusterId: 'cluster-2' }, records, dispatch }), false);
  assert.equal(commands.length, 2);
  assert.equal(commands[1].id, row.clusterId);
  assert.equal(commands[1].changes.status, '运行中');
});

test('cluster YAML validates shape, provider-specific values and stored credential boundaries', () => {
  assert.doesNotThrow(() => validateClusterYaml('debug: false\nworker_port: 10150\nresources:\n  cpu: 4', 'Docker'));
  assert.doesNotThrow(() => validateClusterYaml('gateway_mode: gateway\nproxy_mode: system', 'Kubernetes'));
  assert.doesNotThrow(() => validateClusterYaml('gpustack-operator:\n  worker:\n    replicas: 2', 'Kubernetes', 'chart'));
  assert.throws(() => validateClusterYaml('worker_port: 65536', 'Docker'), /worker_port/);
  assert.throws(() => validateClusterYaml('resources:\n  nested:\n    password: placeholder', 'Docker'), /凭证字段/);
  assert.throws(() => validateClusterYaml('worker: {enabled: false}\nimage: {tag: v2}', 'Kubernetes', 'chart'), /image\.tag.*worker\.enabled/);
});

test('deployment service statistics come only from observed calls attributed to its own endpoint', () => {
  const start = Date.parse('2026-11-25T11:00:00+08:00');
  const request = (id, endpointId, offset, fields = {}) => ({
    id, requestId: id, endpointId, startedAt: new Date(start + offset).toISOString(),
    modelType: 'text', stream: true, usageConfirmed: true, httpStatus: 200, ...fields,
  });
  const calls = deploymentEndpointCalls({ endpointId: 'deployment-endpoint' }, {
    requests: [
      request('a', 'deployment-endpoint', 1000, { durationMs: 10, ttftMs: 0, evidenceSource: 'mock', usage: { input: 18, output: 0 } }),
      request('b', 'deployment-endpoint', 30000, { durationMs: 300, usage: { input: 2, output: 1 } }),
      request('cache', 'deployment-endpoint', 30000, { cacheHit: true, durationMs: 900 }),
      request('unrelated', 'other-endpoint', 1000, { durationMs: 999 }),
      request('outside', 'deployment-endpoint', -1000, { durationMs: 700 }),
      request('recent', 'deployment-endpoint', 180000, { durationMs: 60, stream: false, ttftMs: 99 }),
    ],
  });
  assert.equal(calls.length, 4);
  const report = deploymentCallTimeline(calls, start, start + 300000, ['p50', 'p95']);
  const chart = id => report.charts.find(item => item.key === id);
  assert.equal(report.latest, start + 180000);
  assert.equal(report.stepMinutes, 1);
  assert.deepEqual(report.sourceLabels, ['模拟请求']);
  assert.deepEqual(chart('duration').series.map(line => [line.label, line.values.slice(0, 4)]), [
    ['P50', [10, null, null, 60]], ['P95', [300, null, null, 60]],
  ]);
  assert.deepEqual(chart('ttft').series[0].values.slice(0, 4), [0, null, null, null]);
  assert.deepEqual(chart('tokens').series.map(line => line.values[0]), [20, 1]);
  assert.deepEqual(deploymentCallTimeline(calls, start + 600000, start + 900000, ['p95']), { latest: null, labels: [], charts: [] });
  assert.deepEqual(deploymentEndpointCalls({}, { requests: calls }), []);
});

test('deployment hardware monitoring uses only confirmed placement and deduplicates shared resources', () => {
  const start = Date.parse('2026-11-25T11:00:00+08:00');
  const worker = { id: 'node', name: '节点 1', clusterId: 'cluster', samples: [{ at: start, cpu: 0 }] };
  const gpu = { id: 'gpu', index: 0, nodeId: worker.id, clusterId: worker.clusterId, samples: [{ at: start, utilization: 45 }] };
  const spare = { ...gpu, id: 'spare', index: 1, samples: [{ at: start, utilization: 99 }] };
  const infrastructure = { 'ops-nodes': [worker], 'ops-gpus': [gpu, spare] };
  const deployment = { id: 'deployment', deploymentId: 'qa', clusterId: worker.clusterId, status: '运行中', replicas: 1, readyReplicas: 1,
    placement: '指定 GPU', placementTargets: [gpu.id] };
  const linked = deploymentInstances([deployment], infrastructure);
  const report = deploymentHardwareTimeline([...linked, ...linked], infrastructure, start, start + 300000);
  assert.equal(report.deviceCount, 1);
  assert.equal(report.workerCount, 1);
  assert.equal(report.gpu.latest, start);
  assert.deepEqual(report.gpu.charts[0].series, [{ label: '节点 1 · GPU 0', values: [45] }]);
  assert.deepEqual(report.host.charts[0].series, [{ label: '节点 1', values: [0] }]);
  assert.equal(deploymentHardwareTimeline(linked, infrastructure, start + 1, start + 300000).gpu.latest, null);
  const unassigned = deploymentInstances([{ ...deployment, placement: '自动调度' }], infrastructure);
  assert.equal(deploymentHardwareTimeline(unassigned, infrastructure, start, start + 300000).deviceCount, 0);
});

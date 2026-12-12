import assert from 'node:assert/strict';
import test from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';
import { initializeInferenceDemo } from '../database/inference-demo.js';
import { loadModelWorkspace } from '../server/model-repository.js';
import { deploymentPlaygroundTargets } from '../src/admin-v2/deployment-playground.js';
import { connectionDirectoryRows } from '../src/admin-v2/channel-connection-directory.js';
import { supplierDirectory } from '../src/admin-v2/moma-provider.js';
import { applyInferencePracticeAction, changeInferencePracticeInfrastructure, createInferencePractice } from '../src/admin-v2/inference-practice.js';

test('reloading the inference demo preserves its linked connection and application revision', async t => {
  const { db, runtime } = await startLocalBackend({ demo: true, presets: true, inferenceDemo: true });
  t.after(() => runtime.dispose());
  const reference = await db.prepare('SELECT reference_json, application_revision FROM model_workspace WHERE id=1').first();
  const data = JSON.parse(reference.reference_json);
  const actor = { id: 'admin-001', role: '平台管理员' };
  const workspace = await loadModelWorkspace(db, actor, { simulation: false });
  const state = { ...workspace, ...data, currentRole: actor.role };
  const connections = connectionDirectoryRows(state, supplierDirectory(state));
  const inferenceConnection = connections.find(row => row.endpoint.inferenceSource);
  assert.ok(inferenceConnection);
  const source = inferenceConnection.endpoint.inferenceSource;
  const linked = state.deployments.find(row => row.id === source.deploymentId);
  assert.equal(linked.endpointId, source.endpointId);
  assert.deepEqual(inferenceConnection.credentials, []);
  assert.equal(inferenceConnection.endpoint.baseUrl, state.endpoints.find(row => row.id === source.endpointId).baseUrl);
  await initializeInferenceDemo(db);
  assert.equal(await db.prepare('SELECT application_revision FROM model_workspace WHERE id=1').first('application_revision'), reference.application_revision);
  const reloaded = await loadModelWorkspace(db, actor, { simulation: false });
  assert.deepEqual(reloaded.endpoints.filter(row => row.inferenceSource).map(row => row.id), [inferenceConnection.id]);
});

test('the model inference demo cannot be seeded into a persistent workspace', async () => {
  await assert.rejects(startLocalBackend({ demo: true, presets: true, inferenceDemo: true, persistPath: 'existing-workspace' }), /独立内存工作区/);
});

const role = '运维人员';
const deploymentId = 'deployment-ds';
const clusterId = 'cluster-nj-a';
const deployment = practice => practice.state.deployments.find(row => row.id === deploymentId);
const cluster = practice => practice.state.clusters.find(row => row.id === clusterId);
const lifecycle = (practice, operation, id = deploymentId) =>
  applyInferencePracticeAction(practice, { type: 'deploymentOperation', operation, deploymentId: id });

test('practice isolates lifecycle changes, preserves blocked state and rejects out-of-scope writes', () => {
  const initial = createInferencePractice(role);
  const active = deployment(initial);
  const targets = state => deploymentPlaygroundTargets(state, deploymentId);
  assert.equal(targets(initial.state)[0].endpointId, active.endpointId);
  assert.deepEqual(targets({ ...initial.state, currentRole: '运营人员' }), []);
  const stopped = lifecycle(initial, 'stop');
  assert.deepEqual(targets(stopped.state), []);
  const gpu = active.replicas * active.gpuPerReplica;
  assert.equal(deployment(stopped).status, '停止');
  assert.equal(cluster(stopped).allocatedGpu, cluster(initial).allocatedGpu - gpu);
  assert.equal(stopped.state.endpoints.find(row => row.id === active.endpointId).status, '停用');

  const booting = lifecycle(stopped, 'start');
  const ready = lifecycle(booting, 'check');
  assert.equal(deployment(booting).status, '部署中');
  assert.equal(deployment(ready).readyReplicas, active.replicas);
  assert.equal(cluster(ready).allocatedGpu, cluster(initial).allocatedGpu);
  assert.equal(deployment(initial).status, '运行中');

  const firstCheck = lifecycle(initial, 'check', 'deployment-qwen-06b-smoke');
  const checked = firstCheck.state.deployments.find(row => row.id === 'deployment-qwen-06b-smoke');
  const endpoint = firstCheck.state.endpoints.find(row => row.id === checked.endpointId);
  assert.match(endpoint.baseUrl, /^https:\/\/inference\.demo\.invalid\//);
  const maintenance = applyInferencePracticeAction(stopped, {
    type: 'update', collection: 'clusters', id: clusterId, changes: { status: '维护中' },
  });
  assert.throws(() => lifecycle(maintenance, 'start'), /请选择运行中的集群|集群.*运行/);
  assert.equal(deployment(maintenance).status, '停止');
  assert.equal(maintenance.state.revision, stopped.state.revision + 1);
  assert.throws(() => applyInferencePracticeAction(maintenance, {
    type: 'batch', changes: [{ type: 'update', collection: 'clusters', id: clusterId, changes: {} },
      { type: 'add', collection: 'orders', record: { id: 'external' } }],
  }), /演示的范围/);

  const added = changeInferencePracticeInfrastructure(maintenance, 'ops-nodes', rows => [...rows, { id: 'practice-node' }]);
  assert(added.infrastructure['ops-nodes'].some(row => row.id === 'practice-node'));
  assert(!initial.infrastructure['ops-nodes'].some(row => row.id === 'practice-node'));
  assert.throws(() => changeInferencePracticeInfrastructure(added, 'ops-nodes', rows => ({
    rows, related: { 'ops-model-files': [] },
  })), /更新范围/);
  assert.throws(() => lifecycle(createInferencePractice('只读观察员'), 'stop'), /无权/);
  assert.equal(cluster(createInferencePractice(role)).status, cluster(initial).status);
});

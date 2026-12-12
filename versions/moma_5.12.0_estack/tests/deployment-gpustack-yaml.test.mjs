import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadAll } from 'js-yaml';
import { deploymentPreflight } from '../src/admin-v2/deployments.js';
import { deploymentYamlText, readDeploymentYaml, yamlDeploymentDocument } from '../src/admin-v2/deployment-gpustack-yaml.js';

const retainedFields = {
  id: 'dep-1', deploymentId: 'stable-code', name: 'qwen-8b', modelId: 'model-1', clusterId: 'c1', status: '运行中',
  source: 'Hugging Face', repository: 'Qwen/Qwen-8B', filename: 'model.safetensors', weightId: '', weightPath: '/models/Qwen-8B',
  namespace: 'inference-prod', runtimeMode: '推理后端版本', backend: 'vLLM', backendVersion: '0.23.0', runtimeId: '',
  replicas: 2, gpuPerReplica: 2, tensorParallel: 2, pipelineParallel: 1, maxModelLen: 8192, gpuMemoryUtilization: .9, startupTimeout: 55,
  placement: '指定 GPU', placementTargets: ['demo-gpu-1', 'demo-gpu-2'], environment: 'LOG_LEVEL=debug', parameters: '--disable-log-stats',
  description: 'portable', roles: null, scalingRules: [], cacheAcceleration: null, loraAdapters: [{ name: 'qa', path: '/adapters/qa' }],
  speculative: { algorithm: 'N-gram', tokens: 2, min: 2, max: 5 },
  offloading: true, distributedInference: false, restartOnError: true, nativeAnthropic: true, enableInternalRoute: false,
};
const state = {
  clusters: [{ id: 'c1', name: 'production', totalGpu: 32, allocatedGpu: 4, status: '运行中' }, { id: 'c2', name: 'staging' }],
  artifacts: [], models: [{ id: 'model-1', modelId: 'Qwen-8B', name: 'Qwen 8B', type: 'text' }], deployments: [retainedFields],
};
const infra = {
  'ops-nodes': [{ id: 'node-x', name: 'worker-a', clusterId: 'c1', labels: 'zone=central, availability=qa' },
    { id: 'node-y', name: 'worker-b', clusterId: 'c1', labels: 'zone=north, availability=qa' }],
  'ops-gpus': [{ id: 'demo-gpu-1', index: 0, nodeId: 'node-x', clusterId: 'c1', vendor: 'NVIDIA' },
    { id: 'demo-gpu-2', index: 1, nodeId: 'node-x', clusterId: 'c1', vendor: 'NVIDIA' }],
  'ops-inference-backends': [{ name: 'vLLM', version: '0.23.0' }],
  'ops-cache-acceleration': [{ id:'moma-cache', name:'shared-cache', provider:'LMCache', clusterId:'c1', gpustackId:31 }],
};

test('exports GPUStack native fields and roundtrips a typed deployment without leaking MoMA record IDs', () => {
  const yaml = deploymentYamlText([retainedFields], state, infra);
  const [entry] = loadAll(yaml);
  assert.equal(entry.cluster_name, 'production');
  assert.deepEqual(entry.gpu_selector, { gpu_ids: ['worker-a:cuda:0', 'worker-a:cuda:1'], gpus_per_replica: 2 });
  assert.deepEqual(entry.lora_list, [{ lora_name: 'qa', source: 'local_path', local_path: '/adapters/qa' }]);
  assert.equal(entry.enable_model_route, false);
  assert.doesNotMatch(yaml, /modelId:|runtimeId:|clusterId:|deploymentId:|ready_replicas:|artifactId:/);
  const [decoded] = readDeploymentYaml([entry], state, undefined, infra);
  const prepared = deploymentPreflight(state, decoded, retainedFields);
  for (const key of ['clusterId', 'modelId', 'weightPath', 'backendVersion', 'parameters', 'tensorParallel', 'gpuPerReplica', 'maxModelLen',
    'startupTimeout', 'environment', 'placementTargets', 'loraAdapters', 'speculative', 'enableInternalRoute', 'nativeAnthropic']) assert.deepEqual(prepared[key], retainedFields[key], key);
  assert.equal(decoded.deploymentId, 'stable-code');
});

test('rejects managed, unsupported and incompatible nested fields instead of silently changing deployment', () => {
  const base = { name: 'qwen-8b', cluster_name: 'production', source: 'huggingface', huggingface_repo_id: 'Qwen/Qwen-8B', backend: 'vLLM' };
  assert.throws(() => readDeploymentYaml([{ ...base, ready_replicas: 2 }], state), /ready_replicas/);
  assert.throws(() => readDeploymentYaml([{ ...base, gpu_selector: { gpu_per_replica: 2 } }], state), /gpu_per_replica/);
  assert.throws(() => readDeploymentYaml([{ ...base, env: { HF_TOKEN: 'example' } }], state, undefined, infra), /凭证字段/);
  assert.throws(() => readDeploymentYaml([{ ...base, backend_parameters: ['--tp-size=2', '--tensor-parallel-size=4'] }], state, undefined, infra), /不得重复/);
  assert.throws(() => yamlDeploymentDocument({ ...retainedFields, source: '本地路径', weightPath: '' }, state, infra), /缺少可导出/);
});

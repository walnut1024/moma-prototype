import { withAdminSession } from './admin-session-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminSeed as baseCreateAdminSeed, commitAdminState, persistAdminAction } from '../src/admin-v2/store.js';
import { deploymentCanServe, deploymentInstances, deploymentPreflight, deploymentGpu } from '../src/admin-v2/deployments.js';

const baseSeed = withAdminSession(baseCreateAdminSeed());
// Deployment transactions clone the workspace. Keep a representative request, not the full usage history.
baseSeed.requests = baseSeed.requests.slice(0,1);
const values = { name:'知识问答服务', deploymentId:'qwen-test-prod', modelId:'model-1', runtimeId:'artifact-vllm', weightId:'', weightPath:'/models/deepseek', clusterId:'cluster-nj-a', namespace:'inference', replicas:2, gpuPerReplica:2, tensorParallel:2, pipelineParallel:1, maxModelLen:'', gpuMemoryUtilization:0.9, startupTimeout:600 };
const act = (state, operation, data={}, deploymentId) => commitAdminState(state,{type:'deploymentOperation',operation,data,deploymentId});
function created(){let state=act(createAdminSeed(),'create',values);return {state,id:state.deployments[0].id};}
function running(){let {state,id}=created();state=act(state,'check',{},id);return {state,id};}
const clusterGpu = state => state.clusters.find(item=>item.id===values.clusterId).allocatedGpu;
function createAdminSeed() { return structuredClone(baseSeed); }

test('create checks identity and reserves atomically without publishing until readiness', () => {
  const seed = createAdminSeed();
  const before = structuredClone(seed);
  assert.throws(() => act(seed, 'create', { ...values, deploymentId: 'BAD_ID' }));
  assert.throws(() => act(seed, 'create', { ...values, replicas: 100 }), /容量不足/);
  assert.throws(() => act(seed, 'create', { ...values, weightPath: '/models/../secrets' }));
  let state = act(seed,'create',values);
  const {id} = state.deployments[0];
  assert.throws(() => act(state,'create',values), /已存在/);
  assert.deepEqual(seed,before);
  assert.equal(state.deployments[0].status,'部署中');
  assert.equal(state.deployments[0].readyReplicas,0);
  assert.equal(state.deployments[0].endpointId,null);
  assert.equal(clusterGpu(state),clusterGpu(seed)+4);
  state = act(state,'check',{},id);
  const item = state.deployments[0];
  const endpoint = state.endpoints.find(ep=>ep.id===item.endpointId);
  assert.equal(item.readyReplicas,2);
  assert.equal(item.status,'运行中');
  assert.equal(state.endpoints.length,seed.endpoints.length+1);
  assert.equal(endpoint.providerId,'provider-self');
});

test('PD deployment rejects overlapping placement and counts engine GPUs through scale and stop', () => {
  const seed = createAdminSeed();
  const config = {...values,runtimeMode:'推理后端版本',backend:'vLLM',backendVersion:'0.27.1',replicas:3,
    roles:{prefill:1,decode:1,router:1},pdMode:'vllm-nixl',pdSettings:{vendor:'nvidia',readiness:'all'},
    roleConfigs:{prefill:{gpuPerReplica:1},decode:{gpuPerReplica:2},router:{resources:{cpu:1,memory:1073741824}}}};
  assert.throws(()=>deploymentPreflight(seed,{...config,roleConfigs:{prefill:{environment:'HF_TOKEN=demo'}}}),/凭证/);
  const sameGpu = {gpuPerReplica:1,placement:'指定 GPU',placementTargets:['gpu-1']};
  assert.throws(()=>deploymentPreflight(seed,{...config,roleConfigs:{prefill:sameGpu,decode:sameGpu}}),/互不重叠/);
  const created = act(seed,'create',config);
  const {id} = created.deployments[0];
  assert.equal(clusterGpu(created),clusterGpu(seed)+3);
  assert.equal(deploymentGpu(created.deployments[0]),3);
  let state = act(created,'check',{},id);
  assert.equal(deploymentCanServe(state.deployments[0]),true);
  assert.equal(deploymentCanServe({...state.deployments[0],readyReplicas:2}),false);
  state = act(state,'scale',{replicas:4,roles:{prefill:2,decode:1,router:1}},id);
  assert.equal(clusterGpu(state),clusterGpu(seed)+4);
  state = act(state,'stop',{},id);
  assert.equal(clusterGpu(state),clusterGpu(seed));
});

test('route opt-out leaves inference ready and creates no endpoint', () => {
  let state = createAdminSeed();
  assert.throws(()=>act(state,'create',{...values,enableInternalRoute:false,genericProxy:true}),/先启用模型路由/);
  const endpointCount = state.endpoints.length;
  state = act(state,'create',{...values,enableInternalRoute:false});
  state = act(state,'check',{},state.deployments[0].id);
  assert.equal(state.deployments[0].status,'运行中');
  assert.equal(state.deployments[0].readyReplicas,2);
  assert.equal(state.endpoints.length,endpointCount);
});

test('failed startup and subsequent stops release only reserved GPUs and reuse the recovered endpoint', () => {
  let {state,id} = created();
  const reserved = clusterGpu(state);
  const available = reserved - values.replicas * values.gpuPerReplica;
  const runtime = () => state.artifacts.find(item=>item.id===values.runtimeId);
  runtime().validation='失败';
  state = act(state,'check',{},id);
  assert.equal(clusterGpu(state),available);
  assert.equal(state.deployments[0].status,'失败');
  assert.match(state.deployments[0].failureReason,/运行时/);
  assert.equal(state.deployments[0].endpointId,null);
  const restart = () => {
    state = act(state,'stop',{},id);
    assert.equal(clusterGpu(state),available);
    assert.equal(deploymentGpu(state.deployments[0]),0);
    assert.throws(()=>act(state,'stop',{},id),/已经停止/);
    const {endpointId} = state.deployments[0];
    if (endpointId) assert.equal(state.endpoints.find(item=>item.id===endpointId).status,'停用');
    state = act(state,'start',{},id);
    assert.equal(clusterGpu(state),reserved);
    state = act(state,'check',{},id);
    assert.equal(state.deployments[0].status,'运行中');
  };
  runtime().validation='通过';
  restart();
  const {endpointId} = state.deployments[0];
  const count = state.endpoints.length;
  restart();
  assert.equal(state.endpoints.length,count);
  assert.equal(state.deployments[0].endpointId,endpointId);
});

test('description edits keep instances live, rollback restores registered artifacts and serving capacity', () => {
  let {state,id} = running();
  const instanceIds = deploymentInstances([state.deployments[0]]).map(row=>row.id);
  const endpointId = state.deployments[0].endpointId;
  state = act(state,'update',{description:'评审备注'},id);
  assert.equal(state.deployments[0].status,'运行中');
  assert.equal(state.deployments[0].configRevision,2);
  assert.deepEqual(deploymentInstances([state.deployments[0]]).map(row=>row.id),instanceIds);
  const reserved = clusterGpu(state);
  const artifacts = structuredClone(state.artifacts);
  state = act(state, 'update', {weightId:'artifact-ds', weightPath:''}, id);
  state = act(state, 'check', {}, id);
  state = act(state,'update',{weightId:'',weightPath:'/models/new',maxModelLen:4096},id);
  assert.equal(state.deployments[0].status,'更新中');
  assert.equal(state.deployments[0].previousConfig.maxModelLen,null);
  assert.equal(state.endpoints.find(item=>item.id===endpointId).status,'停用');
  assert.equal(clusterGpu(state),reserved);
  const revision = state.deployments[0].configRevision;
  state = act(state, 'check', {}, id);
  state = act(state, 'rollback', {}, id);
  state = act(state, 'check', {}, id);
  const deployment = state.deployments.find(row => row.id === id);
  assert.equal(deployment.status, '运行中');
  assert.equal(deployment.runtimeId, values.runtimeId);
  assert.equal(deployment.weightId, 'artifact-ds');
  assert.deepEqual(state.artifacts, artifacts);
  assert.equal(deployment.configRevision,revision+1);
  assert.equal(deployment.maxModelLen,null);
  assert.equal(deployment.endpointId,endpointId);
  assert.equal(deployment.readyReplicas,values.replicas);
});

test('YAML requires a stopped deployment and explicit overwrite of each changed item', () => {
  let {state,id} = running();
  const item = {...values,description:'从 YAML 更新'};
  assert.throws(()=>act(state,'import',{items:[item],overwrite:[item.deploymentId]}),/停止现有部署/);
  state = act(state,'stop',{},id);
  assert.throws(()=>act(state,'import',{items:[item]}),/确认覆盖/);
  state = act(state,'import',{items:[item],overwrite:[item.deploymentId]});
  assert.equal(state.deployments[0].id,id);
  assert.equal(state.deployments[0].description,'从 YAML 更新');
  assert.equal(state.deployments[0].status,'停止');
});

test('capacity checks use the currently applicable schedule and only reserve newly active target GPUs', () => {
  const scalingSchedule = {enabled:true,paused:false,baseline_replicas:0,rules:[{start_cron:'* * * * *',duration_seconds:120,replicas:2}]};
  let state = createAdminSeed();
  const before = clusterGpu(state);
  state = act(state,'create',{...values,replicas:0,scalingSchedule});
  assert.equal(state.deployments[0].replicas,2);
  assert.equal(state.deployments[0].scalingSchedule.baseline_replicas,0);
  assert.equal(clusterGpu(state),before+4);
  assert.throws(()=>deploymentPreflight(state,{...values,scalingSchedule:{...scalingSchedule,rules:[...scalingSchedule.rules,
    {...scalingSchedule.rules[0],replicas:3}]}},undefined,{enforceUniqueScheduleStarts:true}),/同一副本数/);
  const {id} = state.deployments[0];
  state = act(state,'check',{},id);
  const endpointId = state.deployments[0].endpointId;
  state.deployments[0].scalingSchedule.rules[0].replicas = 0;
  state = act(state,'reconcileSchedule',{},id);
  assert.equal(state.deployments[0].status,'等待定时计划');
  assert.equal(clusterGpu(state),before);
  assert.equal(state.endpoints.find(row=>row.id===endpointId).status,'停用');
  assert.throws(()=>act(state,'reconcileSchedule',{},id),/暂无定时伸缩变更/);
  state.deployments[0].scalingSchedule.rules[0].replicas = 2;
  state = act(state,'reconcileSchedule',{},id);
  state = act(state,'check',{},id);
  assert.equal(state.deployments[0].status,'运行中');
  assert.equal(state.deployments[0].endpointId,endpointId);
  assert.equal(clusterGpu(state),before+4);
});

test('a deployment conflict or storage failure leaves the previous workspace intact', () => {
  const seed = createAdminSeed();
  const before = structuredClone(seed);
  const action = { type: 'deploymentOperation', operation: 'create', data: values };
  assert.throws(() => commitAdminState(seed, action, '只读观察员'), /无权/);
  assert.throws(() => persistAdminAction(seed, action, {
    getItem: () => JSON.stringify({ ...seed, revision: seed.revision + 1 }),
    setItem: () => assert.fail('unexpected write'),
  }), /数据已变化/);
  assert.throws(() => persistAdminAction(seed, action, {
    getItem: () => JSON.stringify(seed),
    setItem: () => { throw new Error('quota'); },
  }), /quota/);
  assert.deepEqual(seed, before);
});

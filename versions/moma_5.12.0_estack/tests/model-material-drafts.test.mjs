import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAdminSeed, commitAdminState, persistModelAction, loadAdminState,
  parseAdminState, serializeAdminState, STORAGE_KEY,
} from '../src/admin-v2/store.js';
import { withAdminSession } from './admin-session-fixture.mjs';
import { libraryRecord, metadata, materialBase } from '../src/admin-v2/model-operations.js';
import { modelMaterial } from '../src/admin-v2/model-library.js';
import { MODEL_DATA_COLLECTIONS, modelOperationsView, applyModelDataset } from '../src/mock/model-data.js';
import { serviceDirectoryModels } from '../src/admin-v2/service-workspace.js';

const run=(state,operation,data)=>commitAdminState(state,{type:'modelOperations',operation,data});
const fixture=()=>{
  let state=withAdminSession(createAdminSeed());
  const source=state.models.find(row=>row.id==='model-2');
  state=run(state,'templateSave',{...metadata(source),modelId:'shared-material-p2',name:'共享资料'});
  const id=state.audits[0].objectId;
  for(const suffix of ['a','b'])state.models.push({...structuredClone(source),id:`p2-${suffix}`,modelId:`p2-call-${suffix}`,templateId:id,listingStatus:'已上架',visibility:'公开',callsEnabled:true});
  return {state,id};
};
const publish=(state,id,value,extra={})=>run(state,'templatePublish',{id,value,expectedBase:materialBase(state,modelMaterial(state,id)),confirmed:true,...extra});

test('publishing reference fields leaves online services, pricing and supplier checks intact', () => {
  const { state, id } = fixture();
  const record = modelMaterial(state, id);
  const saved = publish(state, id, {
    ...metadata(record), name: '参考名称', capabilities: { ...record.capabilities, context: 262144 },
    profile: { ...record.profile, secret: 'never-store' },
  });
  assert.equal(modelMaterial(saved, id).name, '参考名称');
  assert.equal(modelMaterial(saved, id).capabilities.context, 262144);
  assert.equal(JSON.stringify(modelMaterial(saved,id)).includes('never-store'), false);
  const removed = run(saved, 'templateDelete', { id, confirmed: true });
  assert.equal(modelMaterial(removed, id), undefined);
  assert.equal(libraryRecord(removed, id).id, id);
  for (const key of ['models', 'modelSalePrices', 'modelSupplies', 'validations', 'serviceRoutes', 'providers']) {
    assert.deepEqual(saved[key], state[key], key);
    assert.deepEqual(removed[key], state[key], key);
  }
});

test('stale versions, missing confirmation, permissions and storage failure never commit metadata or drafts',()=>{
 const {state,id}=fixture(),record=libraryRecord(state,id),value={...metadata(record),name:'直接提交'},base=materialBase(state,record),raw=JSON.stringify(state);
 for(const patch of [{expectedBase:'stale'},{confirmed:false}])assert.throws(()=>publish(state,id,value,patch));
 assert.throws(()=>publish({...state,currentRole:'运维人员'},id,value),/无权/);
 const newer=publish(state,id,value);assert.throws(()=>publish(newer,id,value,{expectedBase:base}),/重新核对/);
 assert.throws(()=>persistModelAction(state,{type:'modelOperations',operation:'templatePublish',data:{id,value,expectedBase:base,confirmed:true}},{getItem:()=>raw,setItem(){throw Error('quota');}}),/quota/);
 assert.equal(JSON.stringify(state),raw);
});

test('editing an existing reference preserves hidden metadata and does not require an unknown task',()=>{
 const {state,id}=fixture(),record=libraryRecord(state,id);
 record.profile={...record.profile,tasks:[],license:'MIT',architecture:'Dense',supportedParameters:['temperature'],detailDescription:'保留详细资料',releaseDate:'2026-01-01'};
 const before=structuredClone(record),value={...metadata(record),name:'卡片新名称',description:'卡片新简介',profile:{...record.profile,releaseDate:'2026-11-03'}};
 const saved=publish(state,id,value),current=modelMaterial(saved,id);
 assert.equal(current.name,'卡片新名称');assert.equal(current.description,'卡片新简介');assert.equal(current.profile.releaseDate,'2026-11-03');
 assert.equal(current.profile.tasks?.length || 0,0);
 for(const key of ['license','architecture','supportedParameters','detailDescription'])assert.deepEqual(current.profile[key],before.profile[key]);
 assert.deepEqual(current.capabilities,before.capabilities);assert.equal(current.modelId,before.modelId);assert.deepEqual(record,before);
 assert.throws(()=>publish(state,id,{...value,capabilities:{...value.capabilities,context:-1}}));
 assert.throws(()=>publish(state,id,{...value,profile:{...value.profile,releaseDate:'bad-date'}}));
});

test('custom material types retain explicit author and series IDs and reject mismatched ownership', () => {
  const state = withAdminSession(createAdminSeed());
  const author = { id: 'test-author-one', name: '作者一', aliases: [] };
  const second = { id: 'test-author-two', name: '作者二', aliases: [] };
  const series = { id: 'test-series', authorId: author.id, name: '选定系列', aliases: [] };
  state.modelData.modelClassification = { authors: [author, second], series: [series] };
  const data = { modelId: 'material-other', name: '其他专用模型资料', type: 'other',
    profile: { author: author.name, authorId: author.id, family: series.name, familyId: series.id } };
  assert.throws(() => run(state, 'templateSave', { ...data, profile: {
    ...data.profile, author: second.name, authorId: second.id,
  } }), /请选择该作者下已有的模型系列/);
  const next = run(state, 'templateSave', data);
  const record = modelMaterial(next, next.audits[0].objectId);
  assert.equal(record.type, 'other');
  assert.equal(record.profile.authorId, author.id);
  assert.equal(record.profile.familyId, series.id);
});
const storageFor = raw => { const data=new Map(raw?[[STORAGE_KEY,raw]]:[]); return {getItem:k=>data.get(k) || null,setItem:(k,v)=>data.set(k,v)}; };

test('saved manual records, removed defaults, credentials, drafts and histories are not refilled or overwritten',()=>{
 const state=applyModelDataset(createAdminSeed());
 state.models[0].name='手工名称'; state.models[0].commercialDrafts={price:{items:[{amount:'9'}]}};
 state.providers[0].description='手工资料'; state.modelTemplates=[]; state.modelSupplies=[];state.endpoints=[];
 const raw=serializeAdminState(state),storage=storageFor(raw),loaded=loadAdminState(storage);
 for(const key of MODEL_DATA_COLLECTIONS)assert.deepEqual(loaded[key],state[key]);
 assert.deepEqual(loaded.models[0].commercialDrafts,state.models[0].commercialDrafts);
 assert.equal(applyModelDataset(loaded),loaded);
});

test('unattributed existing data is user-owned and is not hidden, seeded or marked builtin',()=>{
 const state=createAdminSeed();delete state.modelData;
 state.models.push({...structuredClone(state.models[0]),id:'manual',name:'用户配置'});
 const loaded=parseAdminState(serializeAdminState(state));
 for(const key of MODEL_DATA_COLLECTIONS)assert.deepEqual(loaded[key],state[key]);
 assert.equal(loaded.modelData,undefined);assert.equal(modelOperationsView(loaded),loaded);
 assert.ok(serviceDirectoryModels(loaded).some(row=>row.id==='manual'));
 assert.equal(serviceDirectoryModels(loaded,null,'all').length,loaded.models.length);
});

test('preparation preserves user data on either provider ID or model code conflicts', () => {
  const seed = createAdminSeed();
  for (const [modify, error] of [
    [state => state.providers.find(row => row.id === 'provider-moma').name = '用户修改的平台', /冲突/],
    [state => state.models.find(row => row.modelId === 'glm-5.3').id = 'user-owned-glm', /编码.*冲突/],
  ]) {
    const state = structuredClone(seed);
    modify(state);
    const before = structuredClone(state);
    assert.throws(() => applyModelDataset(state), error);
    assert.deepEqual(state, before);
  }
});

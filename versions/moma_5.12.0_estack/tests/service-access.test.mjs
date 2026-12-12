import test from 'node:test';
import assert from 'node:assert/strict';
import { serviceReferences, serviceAccess, resolveUserIdentity, ADMIN_DATA_KEY, AUTH_DATA_KEY } from '../src/service-access.mjs';
import { linkedAccountFixture, activeAdmin } from '../src/linked-accounts.mjs';
import { createAdminSeed, persistAdminAction, commitAdminState } from '../src/admin-v2/store.js';
import { emptyAuthState, loginAuthAccount } from '../src/auth-state.mjs';
import { experienceTasks } from '../src/service-directory.mjs';
import { chooseModel, filterModels } from '../src/model-selection.mjs';
import { withAdminSession } from './admin-session-fixture.mjs';

const storageFor = state => { const rows = new Map([[ADMIN_DATA_KEY, JSON.stringify(state)]]); return { rows, getItem: key => rows.get(key) ?? null, setItem: (key, value) => rows.set(key, value) }; };
const fixture = () => linkedAccountFixture(createAdminSeed(), emptyAuthState());

test('mapping rejects duplicates, mismatched membership, inactive customer and unowned personal customer without name guessing', () => {
  const {state,auth} = fixture(), signed = loginAuthAccount(auth,'13800002001','enterprise');
  const alter = callback => { const next=structuredClone({state,auth:signed}); callback(next); assert.throws(()=>resolveUserIdentity(next.state,next.auth)); };
  alter(({auth})=>auth.identityLinks.push({...auth.identityLinks[0]}));
  alter(({state})=>state.memberships.find(row=>row.id==='member-link-enterprise-a').tenantId='tenant-nanjing');
  alter(({state})=>state.tenants.find(row=>row.id==='tenant-gov').status='停用');
  alter(({auth})=>auth.identityLinks=[]);
  alter(({auth})=>auth.identityLinks.find(link=>link.authUserId===auth.currentUserId).tenantId='other');
  alter(({state})=>state.memberships.find(row=>row.id==='member-link-enterprise-a').status='停用');
  alter(({auth})=>auth.memberships[0].status='已移除');
  const personal = loginAuthAccount(auth,'13800001001','personal');
  state.tenants.find(row=>row.id==='personal-demo-001').ownerId='other';
  assert.throws(()=>resolveUserIdentity(state,personal));
});

test('manager identity controls permission and audit regardless of a forged role; user session stays separate', () => {
  const {state}=fixture(), storage=storageFor(state);
  assert.throws(()=>persistAdminAction(state,{type:'setSettings',changes:{}},storage),/请先登录有效的后台账号/);
  let next=persistAdminAction(state,{type:'enterAdmin',accountId:'admin-link-maintenance'},storage);
  assert.throws(()=>persistAdminAction({...next,currentRole:'平台管理员'},{type:'update',collection:'models',id:next.models[0].id,changes:{name:'越权'}},storage),/无权/);
  next=persistAdminAction(next,{type:'enterAdmin',accountId:'admin-link-system'},storage);
  next=persistAdminAction(next,{type:'setSettings',changes:{environmentLabel:'测试'}},storage);
  assert.equal(next.audits[0].actorId,'admin-link-system'); assert.equal(storage.getItem(AUTH_DATA_KEY),null);
  next.admins.find(row=>row.id==='admin-link-system').status='已停用';assert.throws(()=>activeAdmin(next));
  assert.throws(()=>persistAdminAction(next,{type:'setRole',role:'平台管理员'},storage));
});

test('gray eligibility applies to enterprise A, B and personal P per provider and ignores retired model scope', () => {
  const tenants=['tenant-gov','tenant-nanjing','personal-demo-001'];
  const state={tenants:tenants.map(id=>({id,status:'正常'})),grants:[],models:[]};
  for (const [index,scope] of [[0,[tenants[0],tenants[2]]],[1,[tenants[1]]],[2,tenants],[3,[]]]) {
    const model={id:`s${index}`,modelId:`call${index}`,serviceMode:'provider',serviceProviders:[{providerId:'p1',callId:`c${index}p1`},{providerId:'p2',callId:`c${index}p2`}],listingStatus:'已上架',visibility:'公开',callsEnabled:true,releaseStage:'gray',releaseTenantIds:scope,openScope:'selected',tenantIds:[]};
    state.models=[model]; model.platformPublications=['p1','p2'].map(p=>({serviceId:`provider:${model.id}:${p}`,mockServiceId:p,source:'mock'}));
    const refs=serviceReferences(state);
    for(const ref of refs) for(const tenantId of tenants) {
      const live={id:ref.providerId,published:{config:{publicModelId:ref.callId,tenantIds:tenants}}};
      assert.equal(serviceAccess(state,ref,tenantId,live).allowed,scope.includes(tenantId));
      live.published.config.tenantIds=[];assert.equal(serviceAccess(state,ref,tenantId,live).allowed,scope.includes(tenantId));
    }
    model.listingStatus='已下架';assert.equal(serviceAccess(state,refs[0],tenants[0],{}).allowed,false);
  }
});

test('task and selection contracts use known capability and stable ids without guessing by name or subscription', () => {
  assert.deepEqual(experienceTasks({type:'text',profile:{}}),[]);
  assert.deepEqual(experienceTasks({profile:{tasks:['语音合成'],inputModalities:['文本'],outputModalities:['音频']}}),[]);
  assert.deepEqual(experienceTasks({profile:{tasks:['语音识别'],inputModalities:['音频'],outputModalities:['文本']}}),['voice']);
  const rows=[{id:'a',name:'同名',callable:true},{id:'b',name:'同名',callable:false,subscribed:true}];
  assert.deepEqual(chooseModel([],rows[0],false,1),['a']);assert.deepEqual(chooseModel([],rows[1],false,1),[]);
  assert.deepEqual(filterModels(rows).map(row=>row.id),['a']);rows[0].name='改名';assert.deepEqual(chooseModel(['a'],rows[0],true,3),[]);
});

test('auth commits reject old tab snapshots and failed writes; A→B→A never reuses a task identity generation', async () => {
  const { persistAuthState } = await import('../src/auth-state.mjs');
  const { state, auth }=fixture(), storage=storageFor(state);
  storage.setItem(AUTH_DATA_KEY,JSON.stringify(auth));
  const a=persistAuthState(auth,loginAuthAccount(auth,'13800002001','enterprise'),storage);
  const b=persistAuthState(a,loginAuthAccount(a,'13800002002','enterprise'),storage);
  assert.throws(()=>persistAuthState(a,{...a,currentUserId:null},storage),/已变化/);
  const again=persistAuthState(b,loginAuthAccount(b,'13800002001','enterprise'),storage);
  assert.notEqual(resolveUserIdentity(state,a).generation,resolveUserIdentity(state,again).generation);
  const before=storage.getItem(AUTH_DATA_KEY);
  assert.throws(()=>persistAuthState(again,{...again,currentUserId:null},{...storage,setItem(){throw new Error('quota');}}),/quota/);
  assert.equal(storage.getItem(AUTH_DATA_KEY),before);
});

test('ordinary downlisting rejects new orders and activation while existing orders and model history remain',async()=>{
  const {orderActivationCommand}=await import('../src/admin-v2/domain.js');
  let state=withAdminSession(createAdminSeed()),model=state.models.find(row=>row.listingStatus==='已上架');
  state.products.push({id:'p2-order-product',modelIds:[model.id],billingType:'payg'});
  const order={id:'p2-new-order',productId:'p2-order-product',tenantId:'tenant-gov',billingType:'payg',status:'待开通'};
  model.openScope='all';state.grants=state.grants.filter(row=>!(row.subjectType==='tenant'&&row.subjectId===order.tenantId));
  state=commitAdminState(state,{type:'add',collection:'orders',record:order});
  assert.ok(orderActivationCommand(state,order.id));
  const before=structuredClone(state.orders);
  state=commitAdminState(state,{type:'modelOperation',operation:'unlist',modelId:model.id,data:{}});
  assert.throws(()=>orderActivationCommand(state,order.id),/暂不能订购/);
  assert.throws(()=>commitAdminState(state,{type:'add',collection:'orders',record:{...order,id:'another'}}),/暂不能订购/);
  assert.deepEqual(state.orders,before);
});

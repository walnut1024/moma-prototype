import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';

test('only the configured Key limit expansion is reviewed and credentials are excluded', async t=>{
  const tenantId='zqzh', reviewerId='qa-key-reviewer', accessCode=randomUUID();
  const digest=createHash('sha256').update(accessCode).digest('hex');
  const local=await startLocalBackend({presets:true,loginHashes:{[tenantId]:digest,[reviewerId]:digest}});
  t.after(()=>local.runtime.dispose());
  const state=JSON.parse(await local.db.prepare('SELECT reference_json FROM model_workspace WHERE id=1').first('reference_json'));
  state.users.push({id:reviewerId,login:reviewerId,name:'审批人',status:'正常'});
  state.memberships.push({id:'member-'+reviewerId,userId:reviewerId,tenantId,role:'企业管理员',status:'正常'});
  await local.db.prepare('UPDATE model_workspace SET reference_json=? WHERE id=1').bind(JSON.stringify(state)).run();
  const origin='https://approval.test';
  async function api(path,cookie,body) {
    const response=await local.runtime.dispatchFetch(origin+'/api/v1'+path,{
      method:body?'POST':'GET',headers:{...(cookie&&{cookie}),...(body&&{origin,'x-moma-request':'1','content-type':'application/json'})},
      ...(body&&{body:JSON.stringify(body)}),
    });
    return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
  }
  const login=async identifier=>(await api('/auth/sign-in',null,{identifier,accessCode})).cookie;
  const applicant=await login(tenantId), reviewer=await login(reviewerId);
  const workspace=async ()=>(await api('/market/workspace',applicant)).data;
  async function command(action,data,approvalReason) {
    const current=await workspace();
    return api('/market/commands',applicant,{operationId:randomUUID(),expectedRevision:current.revision,tenantId,action,data,approvalReason});
  }
  const project=await command('projectCreate',{name:'密钥限额审批'});
  assert.equal(project.status,200,JSON.stringify(project.data));
  const projectId='project-'+project.data.operationId;
  const watched={id:randomUUID(),name:'需管控密钥',enabled:true,models:null,qpmLimit:120,secretPreview:'sk-demo*****abcd'};
  const peer={id:randomUUID(),name:'普通密钥',enabled:true,models:null,qpmLimit:120};
  const write=(a,b,reason)=>command('keys',{projectId,billing:'按量付费',rows:[a,b]},reason);
  const base=await write(watched,peer);
  assert.equal(base.status,200,JSON.stringify(base.data));
  const approvals='/tenant/approvals';
  const configured=await api(approvals,applicant,{action:'saveRule',ruleId:'project-key',enabled:true,projectId,keyId:watched.id,approverIds:[reviewerId]});
  assert.equal(configured.status,200,JSON.stringify(configured.data));
  const changedPeer={...peer,qpmLimit:300};
  assert.equal((await write(watched,changedPeer)).status,200);
  const changedTarget={...watched,qpmLimit:300};
  assert.equal((await write(changedTarget,changedPeer)).status,428);
  const blocked=await write(changedTarget,changedPeer,'Bearer '+randomUUID().replaceAll('-',''));
  assert.equal(blocked.data.error.code,'APPROVAL_UNSUPPORTED_PAYLOAD');
  const queued=await write(changedTarget,changedPeer,'提高指定 Key 的 RPM');
  assert.equal(queued.status,202,JSON.stringify(queued.data));
  const {id}=queued.data.approval;
  const inbox=await api(approvals,reviewer);
  const record=inbox.data.records.find(row=>row.id===id);
  assert.equal(record.canApprove,true);
  assert(!JSON.stringify(record).includes(watched.secretPreview));
  assert(!Object.hasOwn(record,'payload'));
  assert.equal((await workspace()).keys.find(row=>row.id===watched.id).qpmLimit,120);
  assert.equal((await api(approvals,reviewer,{action:'approve',id})).status,200);
  const applied=await api(approvals,applicant,{action:'apply',id});
  assert.equal(applied.data.approval.executionStatus,'applied',JSON.stringify(applied.data));
  assert.equal((await workspace()).keys.find(row=>row.id===watched.id).qpmLimit,300);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { startLocalBackend } from '../database/local-runtime.js';
import { restoreApprovedSoftwareLicense } from '../server/approval-license.js';

const origin = 'https://example.test';
import { API_PREFIX as prefix } from '../api-path.js';
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');

test('only platform administrators can install verified deployment licenses atomically', async () => {
  const accessCode = randomBytes(16).toString('hex');
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const keys = await crypto.subtle.generateKey({ name:'ECDSA', namedCurve:'P-256' }, true, ['sign','verify']);
  const reviewerId = 'license-reviewer';
  const publicKey = await crypto.subtle.exportKey('jwk', keys.publicKey);
  const now = Math.floor(Date.now()/1000);
  const expiry = now + 3600;
  const token = async (edition, claims = {}) => {
    const message = encode({alg:'ES256'}) + '.' + encode({
      aud:'test-deployment', edition, jti:'QA-license', sub:'测试授权对象', nbf:now-30, exp:expiry, ...claims,
    });
    const signature = await crypto.subtle.sign({ name:'ECDSA', hash:'SHA-256' }, keys.privateKey, Buffer.from(message));
    return message + '.' + Buffer.from(signature).toString('base64url');
  };
  const { runtime, db } = await startLocalBackend({ demo:true, licenseEdition:'commercial',
    loginHashes:{ 'admin-001':hash, 'admin-002':hash, [reviewerId]:hash },
    licensePublicKey:JSON.stringify(publicKey), licenseDeploymentId:'test-deployment' });
  const request = async (path, { body, cookie, operationId, from=origin } = {}) => {
    const response = await runtime.dispatchFetch(origin + prefix + path, {
      ...(body ? { method:'POST', body:JSON.stringify(body) } : {}),
      headers:{ ...(cookie ? {cookie} : {}), ...(body ? {origin:from,'content-type':'application/json','x-moma-request':'1'} : {}),
        ...(operationId ? {'idempotency-key':operationId} : {}) },
    });
    return {status:response.status, data:await response.json(), cookie:response.headers.get('set-cookie')?.split(';')[0]};
  };
  const licensePath = '/deployment/license';
  const detailsPath = licensePath + '?details=1';
  const login = async accountId => {
    const result = await request('/auth/login', {body:{accountId,accessCode}});
    assert.equal(result.status,200);
    return result.cookie;
  };

  try {
    await db.prepare('INSERT INTO admin_accounts(id,name,role,login_name) VALUES(?,?,?,?)')
      .bind(reviewerId,'软件授权审批人','平台管理员',reviewerId).run();
    const valid = await token('commercial');
    const invalid = valid.slice(0,valid.lastIndexOf('.')+1) + Buffer.alloc(64).toString('base64url');
    const initial = {license:valid, expectedRevision:0};
    assert.equal((await request(licensePath,{body:initial})).status,401);
    assert.equal((await request(detailsPath)).status,401);
    const operator = await login('admin-002');
    assert.equal((await request(licensePath,{body:initial,cookie:operator})).status,403);
    const cookie = await login('admin-001');
    assert.equal((await request(licensePath,{body:initial,cookie,from:'https://elsewhere.test'})).status,403);
    const apply = (body) => request(licensePath,{body,cookie});
    const saved = await apply(initial);
    assert.equal(saved.status,200);
    assert.equal(saved.data.revision,1);
    assert.equal(saved.data.licensedTo,'测试授权对象');
    assert.equal(saved.data.license.commerceWritable,true);
    const publicStatus = await request(licensePath);
    assert.deepEqual(publicStatus.data,saved.data.license);
    assert.equal((await apply(initial)).data.error.code,'REVISION_CONFLICT');

    for (const [license, error] of [
      [invalid, 'INVALID_LICENSE'],
      [await token('internal',{aud:'other-deployment'}), 'LICENSE_DEPLOYMENT_MISMATCH'],
      [await token('internal',{nbf:now-60,exp:now-1}), 'LICENSE_OUTSIDE_VALIDITY'],
      [await token('internal',{nbf:now+60}), 'LICENSE_OUTSIDE_VALIDITY'],
    ]) {
      assert.equal((await apply({license,expectedRevision:1})).data.error.code,error);
    }
    const downgrade = {license:await token('internal',{jti:'QA-internal'}),expectedRevision:1};
    assert.equal((await apply(downgrade)).data.error.code,'LICENSE_SCOPE_REDUCTION');
    assert.deepEqual((await request(detailsPath,{cookie})).data,saved.data);

    const approvalPath = '/approvals';
    const reviewer = await login(reviewerId);
    const settings = {action:'saveRule',ruleId:'software-license',enabled:true,approverIds:[reviewerId]};
    const configured = await request(approvalPath,{cookie,body:settings});
    assert.equal(configured.status,200,JSON.stringify(configured.data));
    assert.equal((await apply(downgrade)).data.error.code,'LICENSE_SCOPE_REDUCTION');
    const operationId = randomUUID();
    const replacement = {...downgrade,confirmReduction:true};
    const required = await request(licensePath,{cookie,operationId,body:replacement});
    assert.equal(required.status,428,JSON.stringify(required.data));
    assert.deepEqual(required.data.error.details.approverNames,['软件授权审批人']);
    assert.equal(required.data.error.details.after.授权编号,'QA-internal');
    const shanghaiExpiry = new Date((expiry + 8 * 3600) * 1000).toISOString().slice(0,19).replace('T',' ');
    assert.equal(required.data.error.details.after.有效期至,shanghaiExpiry);
    assert(!JSON.stringify(required.data).includes(downgrade.license));
    const sensitiveReason = await request(licensePath,{cookie,operationId,
      body:{...replacement,approvalReason:'原 License：'+downgrade.license}});
    assert.equal(sensitiveReason.data.error.code,'APPROVAL_UNSUPPORTED_PAYLOAD');
    assert(!JSON.stringify(sensitiveReason.data).includes(downgrade.license));

    const submission = {cookie,operationId,body:{...replacement,approvalReason:'切换为企业标准授权'}};
    const queued = await request(licensePath,submission);
    assert.equal(queued.status,202,JSON.stringify(queued.data));
    const { id } = queued.data.approval;
    assert.equal((await request(licensePath,submission)).data.approval.id,id);
    const stored = await db.prepare('SELECT record_json FROM approval_records WHERE id=?').bind(id).first('record_json');
    assert(!stored.includes(downgrade.license));
    const frozen = JSON.parse(stored).payload.body;
    assert.equal(frozen.verifiedGrant.licenseId,'QA-internal');
    assert(!JSON.stringify(queued.data).includes('verificationContext'));
    assert.equal((await apply(frozen)).status,400);
    const verification = { MOMA_LICENSE_PUBLIC_KEY:JSON.stringify(publicKey), MOMA_LICENSE_DEPLOYMENT_ID:'test-deployment' };
    await assert.rejects(restoreApprovedSoftwareLicense(frozen,verification,expiry * 1000), { code:'LICENSE_OUTSIDE_VALIDITY' });
    await assert.rejects(restoreApprovedSoftwareLicense(frozen,{...verification,MOMA_LICENSE_DEPLOYMENT_ID:'another-deployment'}),
      { code:'REVISION_CONFLICT' });
    assert.equal((await request(approvalPath,{cookie,body:{action:'approve',id}})).status,403);
    assert.deepEqual((await request(detailsPath,{cookie})).data,saved.data);

    const approved = await request(approvalPath,{cookie:reviewer,body:{action:'approve',id}});
    assert.equal(approved.data.approval.executionStatus,'ready');
    assert.deepEqual((await request(detailsPath,{cookie})).data,saved.data);
    const executed = await request(approvalPath,{cookie,body:{action:'apply',id}});
    assert.equal(executed.data.approval.executionStatus,'applied',JSON.stringify(executed.data));
    const replaced = await request(detailsPath,{cookie});
    assert.equal(replaced.data.revision,2);
    assert.equal(replaced.data.license.commercial,false);
    assert.equal((await request('/package-management',{cookie})).status,403);
    const persisted = await db.prepare("SELECT payload_json FROM simulation_records WHERE kind='deployment-license'").first('payload_json');
    assert.equal(JSON.parse(persisted).licenseId,'QA-internal');
    assert(!persisted.includes(downgrade.license));
  } finally {
    await runtime.dispose();
  }
});

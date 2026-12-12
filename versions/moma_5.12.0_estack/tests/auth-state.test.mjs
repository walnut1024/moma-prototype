import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyAuthState, enterpriseLoginPolicy, normalizeAuthLogin, registerAuthAccount, applicationErrors, realNameErrors, submitRealNameCertification, submitEnterpriseCertification, encodeAuthPassword, matchesAuthPassword } from '../src/auth-state.mjs';

const phone = '13800138000';
const registered = () => registerAuthAccount(emptyAuthState(), { phone });
const identity = { name: '张三', idNumber: '11010519491231002X', consent: true };
const company = { subjectType: 'enterprise', companyName: '青禾科技有限公司', taxId: 'REG20261006', province: '江苏省', city: '南京市', industry: 'I', contactName: '张三', contactType: 'phone', contactIdentity: phone, authorized: true, authorizationRole: 'authorized-agent', authorizationNote: '受单位委托办理企业认证' };

test('real-name submission validates identity syntax and consent, stores only masked data', () => {
  assert.equal(Object.keys(realNameErrors(identity)).length, 0);
  assert.ok(realNameErrors({ ...identity, idNumber: '110105194912310021' }).idNumber);
  assert.ok(realNameErrors({ ...identity, consent: false }).consent);
  assert.throws(() => submitRealNameCertification(emptyAuthState(), identity), /先登录/);
  const state = registered(), next = submitRealNameCertification(state, identity);
  assert.equal(next.accounts[0].realNameCertification.status, '审核中');
  assert.equal(JSON.stringify(next).includes(identity.idNumber), false);
  assert.deepEqual(next.memberships, state.memberships);
  assert.equal(next.activeSpace, 'personal');
  assert.throws(() => submitRealNameCertification(next, identity), /已有/);
});

test('enterprise certification belongs to the logged-in applicant and grants no role', () => {
  assert.throws(() => submitEnterpriseCertification(emptyAuthState(), company), /先登录/);
  const state = registered();
  assert.throws(() => submitEnterpriseCertification(state, { ...company, authorized: false }), /有权代表/);
  assert.throws(() => submitEnterpriseCertification(state, { ...company, authorizationRole: '' }), /申请人身份/);
  assert.throws(() => submitEnterpriseCertification(state, { ...company, authorizationNote: '' }), /授权说明/);
  assert.ok(applicationErrors({ ...company, province: '' }, 1).province);
  assert.deepEqual(applicationErrors({ ...company, contactName: '', contactIdentity: '' }, 1), {});
  assert.ok(applicationErrors({ contactType: 'phone' }, 2).contactName);
  assert.ok(applicationErrors({ ...company, contactType: 'email' }, 2, ['phone']).contactType);
  const next = submitEnterpriseCertification(state, { ...company, contactIdentity: '13900139000', adminIdentity: 'attacker@example.com' });
  assert.equal(next.applications[0].contactIdentity, phone);
  assert.equal(next.applications[0].adminIdentity, undefined);
  assert.equal(next.applications[0].adminUserId, undefined);
  assert.equal(next.applications[0].authorizationRole, 'authorized-agent');
  assert.equal(next.applications[0].applicantUserId, state.currentUserId);
  assert.equal(next.applications[0].status, '待处理');
  assert.deepEqual(next.accounts, state.accounts);
  assert.deepEqual(next.memberships, []);
  assert.throws(() => submitEnterpriseCertification(next, company), /已有/);
  const supplement = { ...next, applications: next.applications.map(item => ({ ...item, status: '需补充' })) };
  const corrected = submitEnterpriseCertification(supplement, { ...company, authorizationNote: '补充授权范围' }, next.applications[0].id);
  assert.equal(corrected.applications.length, 1);
  assert.equal(corrected.applications[0].status, '待处理');
  assert.deepEqual(corrected.accounts, state.accounts);
  const other = registerAuthAccount(next, { phone: '13900139000' });
  assert.throws(() => submitEnterpriseCertification(other, { ...company, contactIdentity: '13900139000' }, next.applications[0].id), /无权/);
});

test('password checking uses a salted verifier and rejects invalid or wrong passwords', async () => {
  const credential = await encodeAuthPassword('MoMA2026!');
  assert.equal(credential.digest.includes('MoMA2026'), false);
  assert.equal(await matchesAuthPassword('MoMA2026!', credential), true);
  assert.equal(await matchesAuthPassword('Wrong2026!', credential), false);
  assert.equal(await matchesAuthPassword('short', credential), false);
  await assert.rejects(encodeAuthPassword('12345678'), /包含字母和数字/);
});

test('project login policy permits phone, email or both without enabling email for individuals', () => {
  assert.deepEqual(enterpriseLoginPolicy('phone'), ['phone']);
  assert.deepEqual(enterpriseLoginPolicy('email'), ['email']);
  assert.deepEqual(enterpriseLoginPolicy('phone,email'), ['phone', 'email']);
  assert.throws(() => enterpriseLoginPolicy('anything'), /配置仅支持/);
  assert.equal(normalizeAuthLogin(' Member@Example.com ', 'enterprise', ['email']), 'member@example.com');
  assert.equal(normalizeAuthLogin('+86 13800138000', 'enterprise', ['phone']), '13800138000');
  assert.throws(() => normalizeAuthLogin('member@example.com', 'enterprise', ['phone']), /格式错误/);
  assert.throws(() => normalizeAuthLogin('13800138000', 'enterprise', ['email']), /邮箱格式错误/);
  assert.throws(() => normalizeAuthLogin('a..b@example.com', 'enterprise'), /邮箱格式错误/);
});

import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';

test('the retired requirements endpoint returns 404 for guests and authenticated administrators', { timeout: 30_000 }, async t => {
  const accessCode = randomUUID();
  const digest = createHash('sha256').update(accessCode).digest('hex');
  const local = await startLocalBackend({ presets: true, loginHashes: { 'admin-001': digest } });
  t.after(() => local.runtime.dispose());

  const origin = 'https://example.test';
  const login = await local.runtime.dispatchFetch(origin + '/api/v1/auth/sign-in', {
    method: 'POST',
    headers: { origin, 'x-moma-request': '1', 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: 'admin-001', accessCode }),
  });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).account.role, '平台管理员');
  const session = login.headers.getSetCookie().find(value => !value.includes('Max-Age=0'));
  assert(session);
  const cookie = session.split(';')[0];

  const path = origin + '/api/v1/docs/model-operations';
  for (const response of [
    await local.runtime.dispatchFetch(path),
    await local.runtime.dispatchFetch(path, { headers: { cookie } }),
    await local.runtime.dispatchFetch(path, { method: 'POST', headers: { origin, 'x-moma-request': '1', cookie } }),
  ]) {
    assert.equal(response.status, 404);
    const body = await response.json();
    assert.equal(body.error.code, 'NOT_FOUND');
    assert.equal(Object.hasOwn(body, 'html'), false);
  }
});

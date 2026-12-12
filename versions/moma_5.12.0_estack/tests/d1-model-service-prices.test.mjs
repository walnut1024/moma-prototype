import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import test from 'node:test';
import { API_PREFIX } from '../api-path.js';
import { startLocalBackend } from '../database/local-runtime.js';
import { resourceId } from '../src/resource-id.mjs';

test('enterprise model prices publish version history with an internal license and leave commercial sales separate', async t => {
  const accessCode = randomBytes(18).toString('hex');
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const { db, runtime } = await startLocalBackend({
    demo: true, licenseEdition: 'internal', loginHashes: { 'admin-001': hash, 'admin-002': hash, 'admin-003': hash },
  });
  t.after(() => runtime.dispose());
  await db.prepare("INSERT OR IGNORE INTO admin_accounts(id,name,role,enabled) VALUES('admin-003','企业价格验收运营','运营人员',1)").run();

  const origin = 'https://example.test';
  const request = async (path, { body, cookie, status = 200 } = {}) => {
    const response = await runtime.dispatchFetch(origin + API_PREFIX + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(cookie && { cookie }), ...(body?.operationId && { 'idempotency-key': body.operationId }),
        ...(body && { origin, 'x-moma-request': '1', 'content-type': 'application/json' }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
    const data = await response.json();
    assert.equal(response.status, status, path + ': ' + JSON.stringify(data.error || response.status));
    return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  const login = async accountId => (await request('/auth/login', { body: { accountId, accessCode } })).cookie;
  const admin = await login('admin-001');
  const maintenance = await login('admin-002');
  const operator = await login('admin-003');
  const pricePath = '/model-service-prices';
  await request(pricePath, { status: 401 });
  await request(pricePath, { cookie: maintenance, status: 403 });
  assert.equal((await request('/model-service-sales', { cookie: admin, status: 403 })).data.error.code, 'LICENSE_REQUIRED');

  const create = async suffix => {
    const row = {
      id: resourceId('model-service'), name: '企业价格验收模型 ' + suffix, callId: 'enterprise-prices-' + suffix,
      type: 'text', protocols: ['openai'], listed: false, channels: [],
    };
    return (await request('/model-services-new', {
      cookie: admin, body: { action: 'save', id: row.id, row, revision: 0, operationId: resourceId('operation') },
    })).data.row;
  };
  const service = await create('primary');
  const retired = await create('retired');
  const legacyOffer = await db.prepare('SELECT record_id FROM offers ORDER BY retired_at IS NOT NULL,record_id LIMIT 1').first('record_id');
  assert.ok(legacyOffer);
  await db.prepare("UPDATE new_model_services SET record_json=json_set(record_json,'$.controlledOfferId',?) WHERE id=?")
    .bind(legacyOffer, service.id).run();
  const saleRecord = { id: service.id, serviceId: service.id, stage: 'formal', grayTenantIds: [], prices: [] };
  await db.prepare('INSERT INTO model_service_sales(service_id,revision,record_json) VALUES(?,1,?)')
    .bind(service.id, JSON.stringify(saleRecord)).run();

  const read = async () => (await request(pricePath, { cookie: operator })).data.rows;
  const count = () => db.prepare('SELECT COUNT(*) AS n FROM model_service_prices').first('n');
  const initial = (await read()).find(row => row.id === service.id);
  assert.deepEqual(initial, {
    id: service.id, service: { id: service.id, name: service.name, callId: service.callId, type: 'text', listed: false },
    revision: 0, prices: [],
  });
  assert.equal(await count(), 0);

  const prices = amount => ['输入 Token', '输出 Token'].map((name, index) => ({
    name, amount: index ? '0' : amount, condition: '', currency: 'CNY', unit: '百万 Token',
  }));
  const publish = async (fields, status = 200, cookie = operator) => (await request(pricePath, {
    cookie, status, body: {
      action: 'price', serviceId: service.id, revision: 0, operationId: resourceId('operation'), items: prices('2'), ...fields,
    },
  })).data;
  await publish({}, 403, maintenance);
  for (const action of ['start', 'scope', 'pause']) {
    assert.equal((await publish({ action }, 400)).error.code, 'INVALID_INPUT');
  }
  assert.equal((await publish({ stage: 'formal' }, 400)).error.code, 'INVALID_INPUT');
  assert.equal((await publish({ items: prices('') }, 400)).error.code, 'INVALID_INPUT');
  assert.equal(await count(), 0);

  const operationId = resourceId('operation');
  const saved = { id: service.id, revision: 1 };
  assert.deepEqual(await Promise.all([publish({ operationId }), publish({ operationId })]), [saved, saved]);
  assert.equal((await publish({}, 409)).error.code, 'REVISION_CONFLICT');
  assert.equal((await publish({ operationId, items: prices('3') }, 409)).error.code, 'IDEMPOTENCY_CONFLICT');
  const [first] = (await read()).find(row => row.id === service.id).prices;
  assert.equal(first.version, 1);
  assert.equal(first.items[0].amount, 2_000_000);
  assert.equal(first.items[1].amount, 0);
  assert.ok(first.items[0].billing_item_id);
  assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM audit_events WHERE operation_id=?').bind(operationId).first('n'), 1);

  assert.deepEqual(await publish({ revision: 1, items: prices('3.25') }), { id: service.id, revision: 2 });
  const revised = (await read()).find(row => row.id === service.id);
  assert.equal(revised.revision, 2);
  assert.equal(revised.prices[1].version, 2);
  assert.equal(revised.prices[1].items[0].amount, 3_250_000);
  assert.deepEqual(revised.prices[0], first);
  assert.deepEqual((await db.prepare('SELECT * FROM model_service_sales').all()).results, [{
    service_id: service.id, revision: 1, record_json: JSON.stringify(saleRecord),
  }]);

  await publish({ serviceId: retired.id });
  await request('/model-services-new', { cookie: admin, body: {
    action: 'delete', id: retired.id, revision: retired.revision, operationId: resourceId('operation'),
  } });
  assert.equal((await read()).some(row => row.id === retired.id), false);
  assert.equal((await publish({ serviceId: retired.id, revision: 1 }, 404)).error.code, 'NOT_FOUND');
  assert.equal(await count(), 2);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, randomBytes } from 'node:crypto';
import { startLocalBackend } from '../database/local-runtime.js';
import { loadSimulationWorkspace } from '../server/model-repository.js';
import { savePublishedSiteSetting } from '../server/site-settings.js';
import { agreementFromHash, agreementHref } from '../src/agreement-route.mjs';

const prefix = '/api/v1';

test('public agreement URLs select exactly one document', () => {
  assert.equal(agreementFromHash(new URL(agreementHref('terms'), 'https://example.test').hash), 'terms');
  assert.equal(agreementFromHash(new URL(agreementHref('privacy'), 'https://example.test').hash), 'privacy');
  assert.equal(agreementFromHash('#/agreements/constructor'), null);
  assert.equal(agreementFromHash('#/admin-2/site-configuration'), null);
});

test('private site settings retain publication permissions and serve saved revisions to anonymous visitors', async t => {
  const oldSetting = process.env.VITE_MOMA_PRIVATE_SITE;
  t.after(() => {
    if (oldSetting === undefined) delete process.env.VITE_MOMA_PRIVATE_SITE;
    else process.env.VITE_MOMA_PRIVATE_SITE = oldSetting;
  });
  const origin = 'https://example.test';
  const path = '/site-agreements';
  const portalPath = '/site-portal';
  const brandPath = '/site-brand';
  process.env.VITE_MOMA_PRIVATE_SITE = '0';
  const publicBuild = await startLocalBackend();
  try {
    assert.equal((await publicBuild.runtime.dispatchFetch(origin + prefix + path)).status, 404);
    assert.equal((await publicBuild.runtime.dispatchFetch(origin + prefix + portalPath)).status, 404);
    assert.equal((await publicBuild.runtime.dispatchFetch(origin + prefix + brandPath)).status, 404);
  } finally {
    await publicBuild.runtime.dispose();
  }

  process.env.VITE_MOMA_PRIVATE_SITE = '1';
  const accessCode = randomBytes(18).toString('hex');
  const hash = createHash('sha256').update(accessCode).digest('hex');
  const local = await startLocalBackend({ licenseEdition: 'commercial', loginHashes: { 'admin-001': hash, 'admin-003': hash } });
  t.after(() => local.runtime.dispose());
  await local.db.prepare("INSERT OR IGNORE INTO admin_accounts(id,name,role,enabled) VALUES('admin-003','运营测试','运营人员',1)").run();
  async function request(endpoint, { body, cookie, requestOrigin = origin, runtime = local.runtime } = {}) {
    const response = await runtime.dispatchFetch(origin + prefix + endpoint, {
      method: body ? 'POST' : 'GET',
      headers: { ...(cookie ? { cookie } : {}), ...(body ? { origin: requestOrigin, 'x-moma-request': '1', 'content-type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const login = async (accountId, runtime) => {
    const result = await request('/auth/login', { body: { accountId, accessCode }, runtime });
    assert.equal(result.status, 200);
    return result.cookie;
  };
  const administrator = await login('admin-001');
  const operator = await login('admin-003');
  const body = { expectedRevision: 0, agreements: { terms: { text: '测试协议', url: '' }, privacy: { text: '', url: 'https://example.test/privacy' } } };
  assert.deepEqual((await request(path)).data, { revision: 0, agreements: {} });
  assert.equal((await request(path, { body })).status, 401);
  assert.equal((await request(path, { body, cookie: operator })).status, 403);
  assert.equal((await request(path, { body, cookie: administrator, requestOrigin: 'https://other.test' })).status, 403);
  const invalid = { ...body, agreements: { ...body.agreements, privacy: { text: '', url: 'javascript:alert(1)' } } };
  assert.equal((await request(path, { body: invalid, cookie: administrator })).status, 400);
  const writes = await Promise.all([1, 2].map(() => request(path, { body, cookie: administrator })));
  assert.deepEqual(writes.map(result => result.status).sort(), [200, 409]);
  assert.deepEqual((await request(path)).data, { revision: 1, agreements: body.agreements });

  const emptyBrand = { userConsoleName: '', workbenchName: '', title: '', logo: '', favicon: '', loginImage: '' };
  const brand = {
    userConsoleName: '企业模型控制台', workbenchName: '企业运营工作台', title: '模型服务',
    logo: 'https://assets.example.test/logo.png', favicon: 'data:image/png;base64,aW1hZ2U=',
    loginImage: 'https://assets.example.test/login.webp',
  };
  const brandWrite = { expectedRevision: 0, brand };
  assert.deepEqual((await request(brandPath)).data, { revision: 0, brand: emptyBrand });
  assert.equal((await request(brandPath, { body: brandWrite })).status, 401);
  assert.equal((await request(brandPath, { body: brandWrite, cookie: operator })).status, 403);
  assert.equal((await request(brandPath, { body: brandWrite, cookie: administrator, requestOrigin: 'https://other.test' })).status, 403);
  for (const invalid of [{ title: '字'.repeat(65) }, { logo: 'javascript:alert(1)' }, { favicon: 'data:text/html;base64,PGgxPg==' }, { unknown: 'value' }]) {
    const rejected = await request(brandPath, { body: { ...brandWrite, brand: { ...brand, ...invalid } }, cookie: administrator });
    assert.equal(rejected.status, 400);
    assert.equal(rejected.data.error.code, 'INVALID_INPUT');
  }
  assert.deepEqual((await request(brandPath)).data, { revision: 0, brand: emptyBrand });
  const brandWrites = await Promise.all([1, 2].map(() => request(brandPath, { body: brandWrite, cookie: administrator })));
  assert.deepEqual(brandWrites.map(result => result.status).sort(), [200, 409]);
  assert.equal(brandWrites.find(result => result.status === 409).data.error.code, 'REVISION_CONFLICT');
  assert.deepEqual((await request(brandPath)).data, { revision: 1, brand });

  assert.deepEqual((await request(portalPath)).data, { revision: 0, url: '', template: '', config: {} });
  const oldPortal = { revision: 1, url: 'https://portal.example.test/previous' };
  await savePublishedSiteSetting(local.db, 'site-portal', oldPortal);
  assert.deepEqual((await request(portalPath)).data, { ...oldPortal, template: '', config: {} });
  const portal = { expectedRevision: 1, url: 'https://portal.example.test/landing' };
  assert.equal((await request(portalPath, { body: portal })).status, 401);
  assert.equal((await request(portalPath, { body: portal, cookie: operator })).status, 403);
  assert.equal((await request(portalPath, { body: portal, cookie: administrator, requestOrigin: 'https://other.test' })).status, 403);
  for (const url of ['javascript:alert(1)', 'https://user:password@example.test/', origin + '/ui-modified/', origin + '/planning/', origin + '/moma_5.12.0_estack/']) {
    assert.equal((await request(portalPath, { body: { ...portal, url }, cookie: administrator })).status, 400);
  }
  const portalWrites = await Promise.all([1, 2].map(() => request(portalPath, { body: portal, cookie: administrator })));
  assert.deepEqual(portalWrites.map(result => result.status).sort(), [200, 409]);
  const externalPortal = { revision: 2, url: portal.url, template: '', config: {} };
  assert.deepEqual((await request(portalPath)).data, externalPortal);
  const builtIn = { expectedRevision: externalPortal.revision, url: '', template: 'southern' };
  for (const invalid of [{ url: portal.url }, { template: null }, { template: {} }, { template: 'unknown' },
    { template: 'csair' }, { template: 'citic' }, { template: 'xiongan' },
    { config: { regions: { banner: { trials: [{ title: '体验', prompt: '测试' }] } } } },
    { template: '', config: { title: '无内置门户' } }, { template: '', url: portal.url, config: { layout: 'split' } },
    { config: null }, { config: [] }, { config: { unexpected: true } }, { config: { layout: 'unknown' } },
    { config: { title: '字'.repeat(65) } }, { config: { description: '字'.repeat(161) } },
    { config: { logo: 'javascript:alert(1)' } }, { config: { image: 'data:text/html;base64,PGgxPg==' } },
    { config: { services: ['unknown'] } }, { config: { services: ['market', 'market'] } }]) {
    const rejected = await request(portalPath, { body: { ...builtIn, ...invalid }, cookie: administrator });
    assert.equal(rejected.status, 400);
    assert.equal(rejected.data.error.code, 'INVALID_INPUT');
  }
  assert.deepEqual((await request(portalPath)).data, externalPortal);
  let revision = externalPortal.revision;
  for (const template of ['developer', 'workspace', 'market', 'southern', 'citicgroup', 'directory', 'lab', 'applications', 'subscription']) {
    const selected = await request(portalPath, { body: { expectedRevision: revision, url: '', template }, cookie: administrator });
    assert.equal(selected.status, 200);
    revision += 1;
    const expected = { revision, url: '', template, config: {} };
    assert.deepEqual(selected.data, expected);
    assert.deepEqual((await request(portalPath)).data, expected);
  }
  const stale = await request(portalPath, { body: builtIn, cookie: administrator });
  assert.equal(stale.status, 409);
  assert.equal(stale.data.error.code, 'REVISION_CONFLICT');
  for (const layout of ['panorama', 'catalog', 'playground']) {
    const config = {
      layout, title: '集团模型门户', description: '在项目中管理模型调用',
      logo: 'https://assets.example.test/portal-logo.png', image: 'data:image/png;base64,aW1hZ2U=',
      services: ['keys', 'market'],
      regions: {
        catalog: { searchPlaceholder: '按名称查找' },
        playground: { trials: [{ title: '合同摘要', prompt: '标出付款和验收约定。' }] },
      },
    };
    const portalWithConfig = await request(portalPath, { body: { ...builtIn, expectedRevision: revision, config }, cookie: administrator });
    assert.equal(portalWithConfig.status, 200, layout);
    const publishedPortal = { revision: ++revision, url: '', template: builtIn.template, config };
    assert.deepEqual(portalWithConfig.data, publishedPortal);
    assert.deepEqual((await request(portalPath)).data, publishedPortal);
  }
  const oldConfig = { layout: 'banner', title: '历史品牌门户', regions: {
    banner: { servicesTitle: '服务索引' },
    plans: { planItems: [{ title: '周期', description: '按月计量' }] },
  } };
  const consolidated = await request(portalPath, { body: {
    ...builtIn, expectedRevision: revision, config: oldConfig,
  }, cookie: administrator });
  assert.equal(consolidated.status, 200);
  assert.deepEqual(consolidated.data, { revision: ++revision, url: '', template: builtIn.template, config: {
    layout: 'panorama', title: oldConfig.title, heroMode: 'overlay', regions: {
      panorama: oldConfig.regions.banner, catalog: oldConfig.regions.plans,
    },
  } });
  assert.deepEqual((await request(portalPath)).data, consolidated.data);
  assert.deepEqual((await request(brandPath)).data, { revision: 1, brand });
  const { cloudMockState } = await loadSimulationWorkspace(local.db);
  for (const key of ['site-agreements', 'site-brand', 'site-portal']) {
    assert.equal(Object.hasOwn(cloudMockState, key), false);
  }

  const hideServices = await request(portalPath, {
    body: { ...builtIn, expectedRevision: revision, config: { services: [] } }, cookie: administrator,
  });
  assert.equal(hideServices.status, 200);
  const withoutServices = { revision: ++revision, url: '', template: builtIn.template, config: { services: [] } };
  assert.deepEqual(hideServices.data, withoutServices);
  const resetBrand = await request(brandPath, { body: { expectedRevision: 1, brand: emptyBrand }, cookie: administrator });
  assert.equal(resetBrand.status, 200);
  assert.deepEqual(resetBrand.data, { revision: 2, brand: emptyBrand });
  assert.deepEqual((await request(portalPath)).data, withoutServices);

  const cleared = await request(portalPath, { body: { expectedRevision: revision, url: '', template: '' }, cookie: administrator });
  assert.equal(cleared.status, 200);
  const clearedPortal = { revision: revision + 1, url: '', template: '', config: {} };
  assert.deepEqual(cleared.data, clearedPortal);
  assert.deepEqual((await request(portalPath)).data, clearedPortal);
  assert.deepEqual((await request(path)).data, { revision: 1, agreements: body.agreements });

  for (const [licenseEdition, licenseExpiresAt] of [['internal'], ['commercial', '2000-01-01T00:00:00Z']]) {
    await t.test(licenseEdition === 'internal' ? 'internal deployment' : 'expired commercial license', async t => {
      const { db, runtime } = await startLocalBackend({ licenseEdition, licenseExpiresAt, loginHashes: { 'admin-001': hash } });
      t.after(() => runtime.dispose());
      const cookie = await login('admin-001', runtime);
      const saved = { revision: 1, agreements: body.agreements };
      await savePublishedSiteSetting(db, 'site-agreements', saved);
      const blocked = await request(path, { body: { ...body, expectedRevision: 1 }, cookie, runtime });
      assert.equal(blocked.status, 403);
      assert.equal(blocked.data.error.code, 'LICENSE_REQUIRED');
      const published = await request(path, { runtime });
      assert.equal(published.status, 200);
      assert.deepEqual(published.data, saved);
      const builtInPortal = await request(portalPath, { body: { expectedRevision: 0, url: '', template: 'workspace' }, cookie, runtime });
      assert.equal(builtInPortal.status, 200);
      assert.deepEqual(builtInPortal.data, { revision: 1, url: '', template: 'workspace', config: {} });
      const publishedBrand = await request(brandPath, { body: brandWrite, cookie, runtime });
      assert.equal(publishedBrand.status, 200);
      assert.deepEqual(publishedBrand.data, { revision: 1, brand });
    });
  }
});

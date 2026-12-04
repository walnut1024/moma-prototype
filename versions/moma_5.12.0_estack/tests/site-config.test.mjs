import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { canAccessPage } from '../src/admin-v2/navigation.mjs';
import { agreementWithDefault, DEFAULT_USER_TERMS } from '../src/default-site-terms.mjs';
import { DEFAULT_PRIVACY_POLICY } from '../src/default-site-privacy.mjs';
import { DEFAULT_USER_CONSOLE_NAME, DEFAULT_WORKBENCH_NAME, readSiteConfig, siteImage, siteUrl } from '../src/site-config.mjs';

import { isPortalHomeEntry, portalHomeTarget, portalHomeUrl } from '../src/portal-home.mjs';
import {
  normalizePortalConfig, portalExampleId, portalExamples, portalLayouts, portalTemplateFromLocation, portalTemplateHref,
  portalTemplates, portalTenantLinks, resolvePortalTemplate,
} from '../src/portal-templates.mjs';
import { LOGIN_BASE } from '../src/login-navigation.mjs';

test('a portal only replaces a fresh visit to the version home', () => {
  const origin = 'https://moma.example.test';
  for (const path of [LOGIN_BASE, LOGIN_BASE.slice(0, -1), LOGIN_BASE + 'index.html']) {
    assert.equal(isPortalHomeEntry(new URL(path, origin)), true);
    assert.equal(portalHomeUrl(origin + path, origin), '');
  }
  for (const path of ['/', '/index.html', '/moma_5.12.0_estack', '/moma_5.12.0_estack/index.html', '/moma_5.13.0_estack/retired', '/planning', '/planning/', '/planning/index.html']) {
    assert.equal(portalHomeUrl(origin + path, origin), '', path);
  }
  for (const path of ['/','?page=workspace','#/admin-2/dashboard','#/auth/login','#/agreements/terms','order/serviceOrder/']) {
    assert.equal(isPortalHomeEntry(new URL(path, origin + LOGIN_BASE)), false, path);
  }
  assert.equal(portalHomeUrl(' https://portal.example.test/landing ', origin), 'https://portal.example.test/landing');
  assert.equal(portalHomeUrl(origin + '/landing', origin), origin + '/landing');
  assert.equal(portalHomeUrl(origin + LOGIN_BASE + '?page=workspace', origin), origin + LOGIN_BASE + '?page=workspace');
  const savedPlanningLink = origin + '/moma_5.12.0_estack/#/admin-2/dashboard';
  assert.equal(portalHomeUrl(savedPlanningLink, origin), savedPlanningLink);
});

test('built-in portals resolve inside the current version and retain the standard entry links', () => {
  const origin = 'https://moma.example.test';
  const samples = [
    ['developer', '开发者门户', 'playground'],
    ['workspace', '品牌服务首页', 'panorama'],
    ['market', 'Token 服务门户', 'catalog'],
    ['southern', '南航集团门户', 'panorama'],
    ['citicgroup', '中信集团门户', 'panorama'],
    ['directory', '模型目录门户', 'catalog'],
    ['lab', '开发接入门户', 'playground'],
    ['applications', '应用场景门户', 'panorama'],
    ['subscription', 'Token 套餐门户', 'catalog'],
  ];
  assert.deepEqual(Object.keys(portalTemplates).sort(), samples.map(([id]) => id).sort());
  assert.deepEqual(new Set(Object.keys(portalLayouts)), new Set(samples.map(([, , layout]) => layout)));
  assert.deepEqual(Object.keys(portalExamples), ['workspace', 'directory', 'lab', 'southern', 'citicgroup']);
  assert.equal(portalExampleId('developer'), 'lab');
  assert.equal(portalExampleId('subscription'), 'directory');
  assert.equal(portalExampleId('applications'), 'workspace');
  for (const [id, name, layout] of samples) {
    const query = '?portal=' + id;
    assert.equal(portalTemplateFromLocation({ search: query, hash: '' }), id);
    assert.equal(portalTemplateHref(id), LOGIN_BASE + query);
    assert.equal(portalHomeTarget({ template: id, url: '' }, origin), origin + LOGIN_BASE + query);
    assert.equal(isPortalHomeEntry(new URL(portalHomeTarget({ template: id }, origin))), false);
    const template = resolvePortalTemplate(id);
    assert.equal(template.name, name);
    assert.equal(template.layout, layout);
    for (const action of template.actions) assert.ok(portalTenantLinks[action.id]?.startsWith(LOGIN_BASE));
  }
  for (const search of ['', '?portal=unknown', '?portal=__proto__', '?portal=developer&page=home']) {
    assert.equal(portalTemplateFromLocation({ search, hash: '' }), '');
  }
  assert.equal(portalTemplateFromLocation({ search: '?portal=developer', hash: '#/auth/login' }), '');
  assert(!resolvePortalTemplate('developer').services.includes('plans'));
  assert(!resolvePortalTemplate('workspace').services.includes('plans'));
  assert(resolvePortalTemplate('market').services.includes('plans'));
  assert.equal(resolvePortalTemplate('directory').lead, 'market');
  assert.equal(resolvePortalTemplate('lab').lead, 'experience');
  assert.equal(resolvePortalTemplate('applications').lead, 'experience');
  assert.equal(resolvePortalTemplate('subscription').lead, 'plans');
  assert.equal(portalHomeTarget({ template: '', url: '' }, origin), '');
  assert.equal(portalHomeTarget({ url: 'https://portal.example.test/landing' }, origin), 'https://portal.example.test/landing');
});

test('retired branded samples no longer resolve as built-in portals', () => {
  const origin = 'https://moma.example.test';
  for (const id of ['csair', 'citic', 'xiongan']) {
    assert.equal(portalTemplateFromLocation({ search: '?portal=' + id, hash: '' }), '');
    assert.equal(portalTemplateHref(id), '');
    assert.equal(portalHomeTarget({ template: id, url: '' }, origin), '');
    assert.equal(resolvePortalTemplate(id), null);
  }
});

test('portal overrides merge with site branding and template defaults independently', () => {
  const defaults = resolvePortalTemplate('developer');
  const siteLogo = 'https://assets.example.test/site-logo.png';
  const portalLogo = 'https://assets.example.test/portal-logo.png';
  const custom = resolvePortalTemplate('developer', {
    layout: 'banner', title: '自定义模型门户', logo: portalLogo,
    image: 'https://assets.example.test/portal.webp', services: ['keys', 'market'],
  }, siteLogo);
  assert.equal(defaults.title, portalTemplates.developer.heading);
  assert.equal(defaults.layout, 'playground');
  assert.equal(defaults.image, '');
  assert.equal(resolvePortalTemplate('developer', { layout: 'worklist' }).image, '');
  assert(resolvePortalTemplate('developer', { layout: 'banner' }).image.endsWith('/ribbon-server-hall.webp'));
  assert.equal(defaults.logo, '');
  assert.equal(custom.title, '自定义模型门户');
  assert.equal(custom.description, defaults.description);
  assert.equal(custom.layout, 'panorama');
  assert.equal(custom.heroMode, 'overlay');
  assert.equal(custom.logo, portalLogo);
  assert.equal(custom.image, 'https://assets.example.test/portal.webp');
  assert.deepEqual(custom.actions.map(({ id }) => id), ['keys', 'market']);
  const hiddenServices = resolvePortalTemplate('developer', { services: [] }, siteLogo);
  assert.equal(hiddenServices.logo, siteLogo);
  assert.equal(hiddenServices.image, defaults.image);
  assert.deepEqual(hiddenServices.actions, []);
  assert.deepEqual(resolvePortalTemplate('developer').actions, defaults.actions);
  for (const layout of Object.keys(portalLayouts)) {
    assert.deepEqual(normalizePortalConfig({ layout }), { layout });
    assert.equal(resolvePortalTemplate('developer', { layout }).layout, layout);
    assert.equal(resolvePortalTemplate('citicgroup', { layout }).theme, 'portal-citic');
  }
});

test('branded templates use bundled assets and respect logo and cover overrides', () => {
  const siteLogo = 'https://assets.example.test/site-logo.png';
  const portalLogo = 'https://assets.example.test/portal-logo.png';
  const portalImage = 'https://assets.example.test/portal.webp';
  const branded = [
    ['southern', '南航模型服务平台', 'playground'],
    ['citicgroup', '中信集团模型服务平台', 'playground'],
  ];
  const artwork = new Set();
  for (const [id, title, alternateLayout] of branded) {
    const defaults = resolvePortalTemplate(id);
    assert.equal(defaults.title, title);
    assert.equal(defaults.heroMode, id === 'southern' ? 'overlay' : 'separate');
    assert(!defaults.services.includes('plans'));
    for (const asset of [defaults.logo, defaults.image]) {
      assert(asset.startsWith(LOGIN_BASE + 'assets/'), asset);
      assert(existsSync(new URL('../public/' + asset.slice(LOGIN_BASE.length), import.meta.url)), asset);
      artwork.add(asset);
    }
    assert.notEqual(defaults.image, resolvePortalTemplate('market').image);
    const alternate = resolvePortalTemplate(id, { layout: alternateLayout });
    assert.equal(alternate.layout, alternateLayout);
    assert.equal(alternate.image, id === 'citicgroup' ? LOGIN_BASE + 'assets/customer-portals/citic-skyline.webp' : defaults.image);
    assert(existsSync(new URL('../public/' + alternate.image.slice(LOGIN_BASE.length), import.meta.url)), alternate.image);
    assert.equal(resolvePortalTemplate(id, {}, siteLogo).logo, siteLogo);
    const custom = resolvePortalTemplate(id, { logo: portalLogo, image: portalImage }, siteLogo);
    assert.equal(custom.logo, portalLogo);
    assert.equal(custom.image, portalImage);
  }
  assert.equal(artwork.size, 4);
});

test('saved legacy layout regions merge into the three current layouts without dropping configured sections', () => {
  const stored = { layout: 'banner', regions: {
    banner: { primaryLabel: '客户控制台' },
    panorama: { primaryLabel: '次选按钮', capabilitiesTitle: '平台能力' },
    plans: { planItems: [{ title: '用量', description: '查看额度' }] },
    worklist: { servicesTitle: '接入索引' },
  } };
  const current = normalizePortalConfig(stored);
  assert.deepEqual(current, { layout: 'panorama', heroMode: 'overlay', regions: {
    panorama: { primaryLabel: '客户控制台', capabilitiesTitle: '平台能力' },
    catalog: { planItems: stored.regions.plans.planItems },
    playground: { servicesTitle: '接入索引' },
  } });
  assert.deepEqual(normalizePortalConfig(current), current);
  assert.deepEqual(normalizePortalConfig({ ...stored, layout: 'panorama', heroMode: 'separate' }).regions.panorama,
    stored.regions.panorama);
  assert.equal(normalizePortalConfig({ layout: 'panorama', heroMode: 'unknown' }), null);
});

test('portal region overrides are stored by layout and resolve only for the selected layout', () => {
  const regions = {
    catalog: { servicesTitle: ' 项目目录 ', searchPlaceholder: '搜索模型入口' },
    playground: { trials: [{ title: '行程摘要', prompt: '提取日期和航班。' }] },
    banner: { scenarios: [] },
  };
  const normalized = normalizePortalConfig({ layout: 'catalog', regions });
  assert.deepEqual(normalized.regions.catalog, { servicesTitle: '项目目录', searchPlaceholder: '搜索模型入口' });
  assert.deepEqual(resolvePortalTemplate('citicgroup', normalized).regions, normalized.regions.catalog);
  assert.deepEqual(resolvePortalTemplate('citicgroup', { ...normalized, layout: 'playground' }).regions, regions.playground);
  assert.deepEqual(resolvePortalTemplate('citicgroup', { ...normalized, layout: 'banner' }).regions, regions.banner);
  assert.equal(normalizePortalConfig({ regions: { banner: { trials: regions.playground.trials } } }), null);
  assert.equal(normalizePortalConfig({ regions: { playground: { trials: [{ title: '行程摘要', prompt: '' }] } } }), null);
});

test('site settings accept image data and web URLs and render agreement text as data', () => {
  assert.equal(siteUrl('javascript:alert(1)'), '');
  assert.equal(siteUrl('https://account:password@example.test/'), '');
  assert.equal(siteImage('data:text/html;base64,PGgxPg=='), '');
  const logo = 'data:image/png;base64,aW1hZ2U=';
  const saved = readSiteConfig(JSON.stringify({
    name: '  私有化站点  ', logo, terms: { text: '<script>example</script>' },
    privacy: { url: 'https://example.test/privacy', text: 'unused' },
  }));
  assert.equal(saved.userConsoleName, '私有化站点');
  assert.equal(saved.workbenchName || DEFAULT_WORKBENCH_NAME, 'Token 管理工作台');
  assert.equal(Object.hasOwn(saved, 'name'), false);
  assert.equal(saved.logo, logo);
  assert.deepEqual(saved.terms, { text: '<script>example</script>', url: '' });
  assert.deepEqual(saved.privacy, { text: '', url: 'https://example.test/privacy' });
  assert.equal(readSiteConfig('invalid JSON').logo, '');
});

test('console names are independent and a cleared new field ignores the legacy name', () => {
  const config = readSiteConfig(JSON.stringify({
    name: '旧名称', userConsoleName: '  ', workbenchName: ' 运营中心 ', title: '自定义浏览器标题',
  }));
  assert.equal(config.userConsoleName || DEFAULT_USER_CONSOLE_NAME, '模型服务平台 MoMA 政企版');
  assert.equal(config.workbenchName, '运营中心');
  assert.equal(config.title, '自定义浏览器标题');
});

test('public builds leave site configuration unavailable', () => {
  assert.equal(canAccessPage('平台管理员', 'site-configuration'), false);
});

test('bundled agreements apply to empty settings and preserve saved text and links', () => {
  const { terms, privacy } = readSiteConfig(null);
  assert.equal(agreementWithDefault('terms', terms).text, DEFAULT_USER_TERMS);
  assert.ok(DEFAULT_USER_TERMS.length > 2500);
  assert.equal(agreementWithDefault('privacy', privacy).text, DEFAULT_PRIVACY_POLICY);
  assert.ok(DEFAULT_PRIVACY_POLICY.length > 2500);
  const custom = { text: '自定义条款', url: '' };
  const linked = { text: '', url: 'https://example.test/terms' };
  assert.equal(agreementWithDefault('terms', custom), custom);
  assert.equal(agreementWithDefault('terms', linked), linked);
  assert.equal(agreementWithDefault('privacy', custom), custom);
  assert.equal(agreementWithDefault('privacy', linked), linked);
});

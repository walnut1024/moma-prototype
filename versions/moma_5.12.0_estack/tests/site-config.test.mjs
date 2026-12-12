import assert from 'node:assert/strict';
import test from 'node:test';
import { assertSiteImageDimensions, siteImageSpecs } from '../src/admin-v2/site-image-specs.mjs';
import { agreementWithDefault, DEFAULT_USER_TERMS } from '../src/default-site-terms.mjs';
import { DEFAULT_PRIVACY_POLICY } from '../src/default-site-privacy.mjs';
import { readSiteConfig, siteImage, siteUrl } from '../src/site-config.mjs';

import { isPortalHomeEntry, portalHomeUrl } from '../src/portal-home.mjs';
import { normalizePortalConfig } from '../src/portal-templates.mjs';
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
  assert.equal(Object.hasOwn(saved, 'name'), false);
  assert.equal(saved.logo, logo);
  assert.deepEqual(saved.terms, { text: '<script>example</script>', url: '' });
  assert.deepEqual(saved.privacy, { text: '', url: 'https://example.test/privacy' });
  assert.equal(readSiteConfig('invalid JSON').logo, '');
});

test('bundled agreements apply to empty settings and preserve saved text and links', () => {
  const { terms, privacy } = readSiteConfig(null);
  assert.equal(agreementWithDefault('terms', terms).text, DEFAULT_USER_TERMS);
  assert.equal(agreementWithDefault('privacy', privacy).text, DEFAULT_PRIVACY_POLICY);
  const custom = { text: '自定义条款', url: '' };
  const linked = { text: '', url: 'https://example.test/terms' };
  assert.equal(agreementWithDefault('terms', custom), custom);
  assert.equal(agreementWithDefault('terms', linked), linked);
  assert.equal(agreementWithDefault('privacy', custom), custom);
  assert.equal(agreementWithDefault('privacy', linked), linked);
});

test('logo upload accepts a custom ratio and rejects invalid or oversized images', () => {
  const spec = siteImageSpecs.logo;
  const validate = (width, height) => assertSiteImageDimensions(width, height, spec, '平台 Logo');
  assert.doesNotThrow(() => validate(spec.maxWidth, 81));
  for (const [width, height] of [[0, 64], [64, NaN], [spec.maxWidth + 1, 64], [64, spec.maxHeight + 1]]) {
    assert.throws(() => validate(width, height), /平台 Logo/, width + ' × ' + height);
  }
});

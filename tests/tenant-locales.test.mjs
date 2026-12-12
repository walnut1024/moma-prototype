import assert from 'node:assert/strict';
import test from 'node:test';

function leaves(messages, prefix = '') {
  return Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix + key;
    return value && typeof value === 'object' ? leaves(value, path + '.') : [path];
  });
}

test('tenant and shared translations have unique ownership and matching keys across locales', async () => {
  const owners = new Map();
  for (const domain of ['shared', 'tenant']) {
    for (const locale of ['zh-CN', 'zh-HK', 'en-US']) {
      const { default: messages } = await import(`../versions/moma_5.12.0_estack/tenant-xa27/packages/${domain}/src/i18n/locales/${locale}.js`);
      const keys = new Set(leaves(messages));
      if (locale === 'zh-CN') owners.set(domain, keys);
      const baseline = owners.get(domain);
      assert.deepEqual({ domain, locale, missing: [...baseline.difference(keys)], extra: [...keys.difference(baseline)] },
        { domain, locale, missing: [], extra: [] });
    }
  }
  assert.deepEqual([...owners.get('tenant').intersection(owners.get('shared'))], []);
});

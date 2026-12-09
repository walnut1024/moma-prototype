import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const retiredVersions = ['moma_5.13.0_estack', 'moma_5.11.0_estack', 'moma_5.10.2_estack'];

test('retired 5.13.0, 5.11.0 and 5.10.2 have no source, public output, deployed output or executable task', () => {
  for (const id of retiredVersions) {
    for (const directory of [`versions/${id}`, `public/${id}`, `dist/client/${id}`]) {
      assert.equal(fs.existsSync(path.join(root, directory)), false, directory);
    }
  }
  // The root application that hosted both retired versions is gone as well.
  for (const entry of ['src', 'vite.config.mjs', 'public/assets', 'public/enterprise-regions']) {
    assert.equal(fs.existsSync(path.join(root, entry)), false, entry);
  }
  assert.ok(!read('.oxlintrc.json').includes('moma_5.13.0_estack'));
  const { scripts } = JSON.parse(read('package.json'));
  assert.ok(!Object.entries(scripts).some(([name, command]) => /5\.13\.0|5\.11\.0|5\.10\.2|test:admin|test:usage/.test(name + command)));
  assert.ok(!Object.hasOwn(scripts, 'build:ui-modified'));
  assert.ok(!Object.hasOwn(scripts, 'build:demo'));
});

test('the static root serves the portal and links to the planning sign-in', () => {
  const index = read('index.html');
  assert.equal(read('dist/client/index.html'), index);
  assert.ok(index.includes('<title>雄安国际 Token 服务平台</title>'));
  assert.ok(index.includes('href="/planning/#/auth/login">立即使用</a>'));
  assert.doesNotMatch(index, /http-equiv="refresh"|moma-preview-login/);
  const assets = [...index.matchAll(/(?:src|href)="(\/portal\/[^"]+)"/g)];
  assert.ok(assets.length > 0);
  for (const [, asset] of assets) {
    assert.ok(fs.existsSync(path.join(root, 'dist/client', asset)), asset);
  }
  const packagedDirectories = fs.readdirSync(path.join(root, 'dist/client'), { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  assert.deepEqual(packagedDirectories, ['planning', 'portal']);
});

test('Pages redirects shortcuts and retired version paths to planning', () => {
  const rules = read('dist/client/_redirects').trim().split('\n');
  assert.deepEqual(rules.sort(), [
    "/login /planning/#/auth/login 302",
    "/login/ /planning/#/auth/login 302",
    "/console /planning/tenant/ 302",
    "/console/ /planning/tenant/ 302",
    "/admin /planning/#/admin-2/ 302",
    "/admin/ /planning/#/admin-2/ 302",
    '/moma_5.12.0_estack /planning/ 301',
    '/moma_5.12.0_estack/ /planning/ 301',
    '/moma_5.12.0_estack/* /planning/:splat 301',
    ...retiredVersions.flatMap(id =>
      ['', '/', '/*'].map(suffix => `/${id}${suffix} /planning/ 301`)),
  ].sort());
});

test('the planning build retains resolvable runtime assets', () => {
  const entry = read('dist/client/planning/index.html');
  const assets = [...entry.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(match => match[1]);
  assert.ok(assets.length >= 2);
  for (const asset of assets) {
    for (const id of retiredVersions) assert.ok(!asset.includes(id));
    assert.ok(fs.existsSync(path.join(root, 'dist/client', asset)), asset);
  }
});

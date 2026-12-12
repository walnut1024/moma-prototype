import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { appBase } from '../versions/moma_5.12.0_estack/src/prototype-ui.mjs';
import viteConfig from '../versions/moma_5.12.0_estack/vite.config.mjs';
import { ADMIN_DATA_KEY, AUTH_DATA_KEY, infrastructureStoragePrefix, workspaceStoragePrefix } from '../versions/moma_5.12.0_estack/src/workspace-storage.mjs';
import { ORGANIZATION_STORAGE_KEY } from '../versions/moma_5.12.0_estack/src/organization-data.mjs';

const root = path.resolve(import.meta.dirname, '..');
const version = path.join(root, 'versions/moma_5.12.0_estack');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const retiredVersions = ['moma_5.13.0_estack', 'moma_5.11.0_estack', 'moma_5.10.2_estack'];

test('planning resolves its own sources and keeps persisted workspace keys', () => {
  const config = viteConfig();
  assert.equal(config.root, version);
  assert.equal(config.resolve.alias['@'], path.join(version, 'src'));
  assert.equal(config.base, appBase);
  assert.equal(appBase, '/planning/');
  assert.equal(workspaceStoragePrefix, 'moma-5120-workspace-v2:');
  assert.equal(infrastructureStoragePrefix, 'moma-5.12.0-estack:');
  assert.equal(ADMIN_DATA_KEY, workspaceStoragePrefix + 'admin');
  assert.equal(AUTH_DATA_KEY, workspaceStoragePrefix + 'auth');
  assert.equal(ORGANIZATION_STORAGE_KEY, workspaceStoragePrefix + 'organization');
});

test('version sources do not link to shared sources or root assets', () => {
  function check(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      assert.ok(!entry.isSymbolicLink(), file);
      if (entry.isDirectory()) { check(file); continue; }
      const source = fs.readFileSync(file, 'utf8');
      for (const match of source.matchAll(/(?:from\s*|import\s*\()\s*['"](\.[^'"]+)['"]/g)) {
        assert.ok(path.resolve(path.dirname(file), match[1]).startsWith(version + '/'), `Shared import: ${file} ${match[1]}`);
      }
      assert.ok(!source.includes('"/assets/') && !source.includes("'/assets/") && !source.includes('`/assets/'), file);
    }
  }
  check(path.join(version, 'src'));
});

test('planning, standalone order and tenant entries load their own packaged assets', () => {
  const entry = read('dist/client/planning/index.html');
  assert.equal(read('dist/client/planning/order/serviceOrder/index.html'), entry);
  assert.equal(JSON.parse(read('dist/client/planning/tenant/config.json')).features.demo, false);
  for (const base of [appBase, appBase + 'tenant/']) {
    const html = read('dist/client' + base + 'index.html');
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(([, asset]) => asset);
    for (const suffix of ['.js', '.css']) assert.ok(assets.some(asset => asset.endsWith(suffix)), base + suffix);
    for (const asset of assets) {
      assert.ok(asset.startsWith(base + 'assets/'), asset);
      assert.equal(path.posix.normalize(asset), asset);
      assert.ok(fs.statSync(path.join(root, 'dist/client', asset)).isFile(), asset);
    }
  }
});

test('retired versions stay out of the source tree, build tasks and published site', () => {
  const { scripts } = JSON.parse(read('package.json'));
  for (const id of retiredVersions) {
    for (const directory of [`versions/${id}`, `public/${id}`, `dist/client/${id}`]) {
      assert.equal(fs.existsSync(path.join(root, directory)), false, directory);
    }
    const number = id.split('_')[1];
    assert.ok(!Object.entries(scripts).some(([name, command]) => (name + command).includes(number)), id);
  }
});

test('the static root serves the portal and links to the planning sign-in', () => {
  const index = read('index.html');
  assert.equal(read('dist/client/index.html'), index);
  assert.match(index, /<a\b[^>]*\bhref=["']\/planning\/#\/auth\/login["'][^>]*>\s*立即使用\s*<\/a>/);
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

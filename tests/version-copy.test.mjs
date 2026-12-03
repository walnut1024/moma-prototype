import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { DEMO_BASE, PLANNING_BASE, prototypeProfile } from '../versions/moma_5.12.0_estack/src/prototype-ui.mjs';

const root = path.resolve(import.meta.dirname, '..');
const version = path.join(root, 'versions/moma_5.12.0_estack');

test('5.12.0 has its own source, styles, public assets and storage keys', () => {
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
  assert.ok(fs.readFileSync(path.join(version, 'src/styles.css'), 'utf8').includes('source("./")'));
  assert.ok(fs.existsSync(path.join(version, 'public/assets/jiangSuZhengWu.png')));
  assert.ok(fs.readFileSync(path.join(version, 'vite.config.mjs'), 'utf8').includes("path.join(import.meta.dirname, 'src')"));
  for (const [file, key] of [
    ['workspace-storage.mjs', 'appProfile.storagePrefix'],
    ['admin-v2/store.js', 'ADMIN_DATA_KEY'],
    ['auth-state.mjs', 'AUTH_DATA_KEY'],
    ['experience-drafts.mjs', 'workspaceStoragePrefix}draft:'],
    ['components/SavedFilterViews.jsx', "workspaceStoragePrefix + 'filter-views:'"],
    ['admin-v2/UsageAnalysisPage.jsx', "workspaceStoragePrefix + 'usage-analysis:card-order'"],
    ['organization-data.mjs', "workspaceStoragePrefix + 'organization'"],
  ]) {
    assert.ok(fs.readFileSync(path.join(version, 'src', file), 'utf8').includes(key));
  }
  const demo = prototypeProfile(DEMO_BASE);
  const planning = prototypeProfile(PLANNING_BASE);
  assert.equal(demo.storagePrefix, 'moma-5120-workspace-v2:ui-modified:');
  assert.equal(planning.storagePrefix, 'moma-5120-workspace-v2:');
  assert.notEqual(demo.infrastructurePrefix, planning.infrastructurePrefix);
  assert.notEqual(demo.languageKey, planning.languageKey);
  const textExperience=fs.readFileSync(path.join(version,'src/TextExperience.jsx'),'utf8');
  assert.match(textExperience,/marketRequest\('conversations'/);
  assert.doesNotMatch(textExperience,/localStorage/);
});

test('each built 5.12.0 entry and standalone order use their own JS and CSS', () => {
  for (const base of ['/planning/', '/ui-modified/']) {
    const html = fs.readFileSync(path.join(root, 'dist/client', base, 'index.html'), 'utf8');
    assert.equal(fs.readFileSync(path.join(root, 'dist/client', base, 'order/serviceOrder/index.html'), 'utf8'), html);
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(match => match[1]);
    assert.equal(assets.length, 2);
    for (const asset of assets) {
      assert.ok(asset.startsWith(base + 'assets/'), asset);
      assert.ok(fs.existsSync(path.join(root, 'dist/client', asset)));
    }
  }
});

test('each edition packages the XA tenant entry with its own JS and CSS', () => {
  for (const base of [PLANNING_BASE, DEMO_BASE]) {
    const entry = base + 'tenant/';
    const html = fs.readFileSync(path.join(root, 'dist/client', entry, 'index.html'), 'utf8');
    const config = JSON.parse(fs.readFileSync(path.join(root, 'dist/client', entry, 'config.json'), 'utf8'));
    assert.equal(config.features.demo, false);
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(([, asset]) => asset);
    assert.ok(assets.some(asset => asset.endsWith('.js')));
    assert.ok(assets.some(asset => asset.endsWith('.css')));
    for (const asset of assets) {
      assert.ok(asset.startsWith(entry + 'assets/compiled/'), asset);
      assert.ok(fs.existsSync(path.join(root, 'dist/client', asset)), asset);
    }
  }
});

test('the built 5.12.0 keeps order table, checkout and confirmation layout', () => {
  const assets = path.join(root, 'dist/client/ui-modified/assets/compiled');
  const orderStylesheet = fs.readdirSync(assets).find(file => /^ModelOrderList-.*\.css$/.test(file));
  assert.ok(orderStylesheet, 'Missing model order route CSS');
  const css = fs.readFileSync(path.join(assets, orderStylesheet), 'utf8');
  for (const selector of ['.model-order-table', '.service-order-table', '.service-order-footer', '.order-confirm-modal', '.order-quote']) {
    assert.match(css, new RegExp(selector.replace('.', '\\.') + '(?=[,{\\s])'), 'Missing order layout: ' + selector);
  }
});

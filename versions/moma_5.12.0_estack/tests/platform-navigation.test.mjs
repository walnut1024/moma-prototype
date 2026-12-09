import assert from 'node:assert/strict';
import test from 'node:test';
import { platformNavigation } from '../src/platform-navigation.mjs';

test('platform navigation starts at the portal and hides the workbench by default', () => {
  const items = platformNavigation('console');
  assert.deepEqual(items.map(item => item.label), ['首页', '模型广场', '控制台']);
  assert.equal(items[0].href, '/');
  assert.equal(items[1].href, '/planning/tenant/#/console/explore/modelSquare/modelSquareList?scope=space');
  assert.equal(items[2].href, '/planning/tenant/#/console/welcome');
  assert.deepEqual(items.filter(item => item.current).map(item => item.id), ['console']);
});

test('an authorized backend role opens its own workbench home in planning', () => {
  const options = { canAccessWorkbench: true };
  assert.equal(platformNavigation('workbench', { ...options, workbenchRole: '平台管理员' }).at(-1).href,
    '/planning/#/admin-2/dashboard');
  assert.equal(platformNavigation('workbench', { ...options, workbenchRole: '运维人员' }).at(-1).href,
    '/planning/#/admin-2/model-performance');
  assert.equal(platformNavigation('console', { ...options, workbenchRole: '租户管理员' }).some(item => item.id === 'workbench'), false);
});

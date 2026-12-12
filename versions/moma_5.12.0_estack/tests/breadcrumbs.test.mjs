import test from 'node:test';
import assert from 'node:assert/strict';
import { adminBreadcrumbs } from '../src/admin-v2/breadcrumbs.mjs';

const links = (page, query, names) => adminBreadcrumbs(page, new URLSearchParams(query), names)
  .map(crumb => crumb.href).filter(Boolean);

test('returning from detail preserves list filters and drops detail-only parameters', () => {
  for (const [page, query, names, expected] of [
    ['providers-reference', 'q=GLM&page=2&connection=c1&tab=api-keys&keyGroup=g', { connection: 'GLM' },
      'providers-reference?q=GLM&page=2'],
    ['model-prices', 'q=GLM&page=2&service=s1&edit=1&tab=sales', {}, 'model-prices?q=GLM&page=2'],
    ['customer-analysis-detail', 'customer=c1&mode=range&start=2026-11-15&end=2026-11-18', {},
      'customer-analysis?mode=range&start=2026-11-15&end=2026-11-18'],
  ]) {
    assert.equal(links(page, query, names).at(-1), '#/admin-2/' + expected, page);
  }
});

test('project details return to the owning organization or personal account', () => {
  const organization = { id: 'org', type: '企业', name: '测试组织' };
  const personal = { id: 'person', ownerId: 'account', type: '个人', name: '示例账号' };
  assert.equal(links('projects', 'tenant=org&project=p1&tab=members&projectQuery=help&projectPage=2',
    { project: '热线项目', projectTenant: organization }).at(-1),
    '#/admin-2/tenants?enterprise=org&tab=projects&projectQuery=help&projectPage=2');
  assert.equal(links('projects', 'tenant=person&project=p2', { project: '默认项目', projectTenant: personal }).at(-1),
    '#/admin-2/tenants?personal=account');
});

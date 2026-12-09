import test from 'node:test';
import assert from 'node:assert/strict';
import { adminMenuSections, adminSections, canAccessPage, pageFromHash, pageWorkspace } from '../src/admin-v2/navigation.mjs';
import { adminBreadcrumbs } from '../src/admin-v2/breadcrumbs.mjs';
import { LOGIN_BASE, loginDestination, loginLocation } from '../src/login-navigation.mjs';
import { readFileSync } from 'node:fs';
import { parseOperationsGuide } from '../src/admin-v2/model-operations-guide.mjs';
import { DEMO_BASE, PLANNING_BASE, prototypeProfile } from '../src/prototype-ui.mjs';

test('engineering notes is the last operations group with role access and reloadable routes', () => {
  const group = adminSections.find(item => item.id === 'getting-started');
  assert.equal(Boolean(group.direct), false);
  for (const role of ['平台管理员', '运营人员']) {
    const visible = adminSections.filter(item => item.workspace === 'operations' &&
      item.items.some(entry => canAccessPage(role, entry.children[0][0])));
    assert.equal(visible.at(-1).id, 'getting-started');
  }
  assert.equal(group.title, '研发须知');
  assert.deepEqual(group.items.map(item => item.label), ['平台术语', '需求文档']);
  assert.equal(pageFromHash('#/admin-2/getting-started', '运营人员'), 'dashboard');
  for (const route of ['model-operations-guide', 'requirements-documents']) {
    assert.equal(pageWorkspace(route), 'operations');
    assert.equal(pageFromHash('#/admin-2/' + route, '运营人员'), route);
    for (const role of ['平台管理员', '运营人员']) assert.equal(canAccessPage(role, route), true);
    for (const role of ['运维人员', '未知角色']) assert.equal(canAccessPage(role, route), false);
    for (const base of [DEMO_BASE, PLANNING_BASE]) {
      const notes = adminMenuSections('operations', 'internal', prototypeProfile(base)).find(item => item.id === 'getting-started');
      assert(notes.items.some(item => item.id === route));
    }
  }
});

test('guide parser preserves numbered steps across a field table', () => {
  const guide = parseOperationsGuide('## 接入\n1. 准备\n2. 填写\n\n| 字段 | 说明 |\n| --- | --- |\n| 地址 | 上游地址 |\n\n3. 保存')[0];
  assert.deepEqual(guide.blocks.filter(block => block.type === 'list').map(block => block.start), [1, 3]);
  assert.deepEqual(guide.blocks.find(block => block.type === 'table').rows, [['地址', '上游地址']]);
});

test('guide treats unsupported HTML as text and never turns it into an executable block', () => {
  const result = parseOperationsGuide('# Title\n> internal note\n\n## Task\n<script>alert(1)</script>\n\n1. First\n2. Second');
  assert.equal(result[0].blocks[0].type, 'paragraph');
  assert.equal(result[0].blocks[0].text, '<script>alert(1)</script>');
  assert.deepEqual(result[0].blocks[1].items, ['First', 'Second']);
});

test('model operations opens a single glossary with complete definitions in both languages', () => {
  const route = 'model-operations-guide';
  assert.equal(pageFromHash('#/admin-2/' + route, '运营人员'), route);
  assert.deepEqual(adminBreadcrumbs(route, new URLSearchParams()), [{ label: '研发须知' }, { label: '平台术语' }]);
  const content = readFileSync(new URL('../MODEL_OPERATIONS_GUIDE_FIELDS.md', import.meta.url), 'utf8');
  const guides = parseOperationsGuide(content);
  assert.equal(guides.length, 1);
  const [section] = guides;
  assert.equal(section.title, '关键概念和字段');
  assert.equal(section.tasks.length, 0);
  assert.equal(section.blocks.length, 1);
  const [table] = section.blocks;
  assert.deepEqual(table.headings, ['字段中文', '字段英文', '定义', 'Definition']);
  assert(table.rows.every(row => row.length === 4 && row.every(Boolean)));
  const names = new Set(table.rows.map(([name]) => name));
  assert.equal(names.size, table.rows.length);
  for (const name of ['模型档案 ID', '模型 ID', '上游模型 ID', '模型连接', '上游模型', '关联上游模型']) assert(names.has(name));
});

test('retired requirements links open the permitted workbench home after sign-in', () => {
  for (const route of ['model-operations-requirements', 'workbench-requirements']) {
    const hash = '#/admin-2/' + route;
    const target = LOGIN_BASE + hash;
    const signInHash = new URL(loginLocation(target), 'https://example.test').hash;
    const returnTo = new URLSearchParams(signInHash.split('?')[1]).get('returnTo');
    assert.equal(pageWorkspace(route), undefined);
    assert.equal(pageFromHash(hash, '运营人员'), 'dashboard');
    for (const role of ['平台管理员', '运营人员', '运维人员', '未知角色']) {
      assert.equal(canAccessPage(role, route), false);
    }
    for (const role of ['平台管理员', '运营人员']) {
      assert.equal(loginDestination(returnTo, { role }), LOGIN_BASE + '#/admin-2/dashboard');
    }
    assert.equal(loginDestination(returnTo, { role: '运维人员' }), LOGIN_BASE + '#/admin-2/model-performance');
    assert.equal(loginDestination(returnTo), LOGIN_BASE + '?page=home');
  }
  assert.equal(loginLocation('/api/v1/docs/model-operations'), LOGIN_BASE + '#/auth/login');
});

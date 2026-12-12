import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { scanCopy } from '../scripts/check-copy.mjs';

const version = 'versions/moma_5.12.0_estack';
const violations = (file, source) => scanCopy(file, source).filter(issue => issue.problem);

test('both failover translations are caught even when moved into a help label', () => {
  const file = version + '/src/admin-v2/FailoverFields.jsx';
  const old = `// 研发记录：原型默认值参考 LiteLLM 1.110.2。
const note = t('原型默认值参考 LiteLLM 1.110.2。',
  'Prototype defaults reference LiteLLM 1.110.2.');
return <XaHelp label="参考 Router 构造时回落到 5 秒。">{note}</XaHelp>;`;
  assert.deepEqual(violations(file, old).map(issue => issue.line), [2, 3, 4]);
  const current = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  assert.deepEqual(violations(file, current), []);
});

test('checks Vue text, bound attributes, accessible names, script setup and translated resources', () => {
  const vue = `<template>
  <!-- 仅供演示 -->
  <div aria-label="当前原型" :title="t('Prototype telemetry')">待研发实现</div>
</template>
<script setup lang="ts">
const note: string = '功能待接入'
</script>`;
  assert.deepEqual(violations('entry.vue', vue).map(issue => issue.line), [3, 3, 3, 6]);
  assert.equal(violations('en-US.js', "export default { tip:'API example feature pending integration' }").length, 1);
  assert.equal(violations('zh-HK.json', '{"tip":"僅供演示"}').length, 1);
});

test('covers API errors, dynamic messages, static help, export and copy text', () => {
  assert.equal(violations('server/api.js', 'throw Error(`当前原型不支持${action}`)').length, 1);
  assert.equal(violations('help.html', '<!-- 仅供演示 -->\n<p>已按本机 CC Switch 核对。</p>')[0].line, 2);
  assert.equal(violations('export.mjs', "const rows = [['示例订购']]; copy('仅供验收')").length, 2);
  assert.equal(violations('styles.css', '.title::after {content: "原型观测"}').length, 1);
});

test('technical names and result provenance prompt review without blocking business use', () => {
  const items = scanCopy('page.jsx', "const a = ['模拟检测','进入可操作演示','LiteLLM','记录保存在 localStorage','API 示例','版本 1.2.3']");
  assert.equal(items.length, 6);
  assert.ok(items.every(issue => !issue.problem));
  assert.deepEqual(scanCopy('page.jsx', `// 当前原型仅供演示
    const x = Object.prototype.hasOwnProperty;
    const p = <span>将原型图转为代码</span>;
    const q = ['默认值来自全局配置', '127.0.0.1', 'M3.3 2.1.1-3.4', 'role-demo-page', 'v0.12.0'];`), []);
});

test('developer-only content and old comparison values cannot grant a broad business exemption', () => {
  const file = version + '/src/display-copy.mjs';
  const source = "const phrases = [['原型演示', '原型默认值']];\nif (description === '原型模拟服务商') return '原型模拟服务商';";
  assert.deepEqual(violations(file, source).map(issue => issue.line), [1, 2]);
  const notes = "const notes = '本原型仅供演示'";
  assert.deepEqual(scanCopy(version + '/src/admin-v2/DevelopmentNotesDialog.jsx', notes), []);
  assert.equal(violations('portal/DevelopmentNotesDialog.jsx', notes).length, 1);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { formatForId } from '../src/admin-v2/api-formats.js';
import {
  exampleCheckState, examplePayload, exampleView, sameExamples, savedExamples, toggleExamples,
} from '../src/admin-v2/market-example-selection.mjs';

const snippets = [{ language: 'cURL', code: 'a' }, { language: 'Python', code: 'b' }, { language: 'Java', code: ' ' }];
const templates = [
  { id: 'chat', protocol: 'Chat', mode: '普通对话', snippets },
  { id: 'stream', protocol: 'Chat', mode: '流式对话', snippets },
  { id: 'draft', protocol: 'Chat', mode: '自定义场景', custom: true, snippets: snippets.slice(2) },
  { id: 'video', protocol: 'Video', mode: '视频生成', snippets },
];
const t = label => label === '普通对话' ? 'Conversation' : label;
const view = (selection, search = '') => exampleView(templates, selection, search, t);

test('linked scenarios keep their IDs and language choices under the standard protocol name', () => {
  const format = formatForId('openai');
  const linked = [
    { id: 'first', protocol: 'OpenAI Chat', mode: '普通对话', snippets },
    { id: 'second', protocol: format.label, mode: '定制场景', custom: true, snippets },
  ];
  const saved = new Map([['second', ['Python']], ['first', null]]);
  const result = exampleView(linked, saved, format.name, t);
  assert.equal(result.rows[0].protocol, format.name);
  assert.deepEqual(result.rows[0].group.map(item => item.id), ['first', 'second']);
  assert.deepEqual(result.valid, saved);
  assert.equal(exampleView(linked, saved, 'OpenAI Chat', t).rows[0].id, 'first');
});

test('upstream-only scenarios cannot be newly linked and existing selections are not silently rewritten', () => {
  const linked = [
    { id: 'ark-video', protocol: 'Ark Video', mode: '视频生成', snippets },
    { id: 'openai-video', protocol: 'OpenAI Videos', mode: '视频生成', snippets },
  ];
  const selection = new Map([['ark-video', null], ['openai-video', ['Python']]]);
  const result = exampleView(linked, selection, '', t);
  assert.deepEqual(result.rows.map(row => row.id), ['openai-video']);
  assert.equal(result.invalid, true);
  assert.deepEqual([...result.valid], [['openai-video', ['Python']]]);
  assert.equal(selection.has('ark-video'), true);
});

test('checking a protocol skips empty templates and serializes language subsets only', () => {
  const saved = savedExamples({ callExampleTemplateIds: ['video'] });
  const group = view(saved).rows[0].group;
  assert.equal(exampleCheckState([group[2]]).empty, true);
  const all = toggleExamples(saved, group, true);
  assert.deepEqual(examplePayload(all), { templateIds: ['video', 'chat', 'stream'], templateLanguages: {} });
  assert.equal(view(all).total, 6);
  assert.equal(exampleCheckState(view(all).rows[0].group).checked, true);
  const partial = toggleExamples(all, [{ ...group[0], visible: ['cURL'] }], false);
  const rows = view(partial).rows;
  assert.equal(exampleCheckState(rows[0].group).indeterminate, true);
  assert.equal(exampleCheckState([rows[0]]).indeterminate, true);
  assert.equal(exampleCheckState([rows[1]]).checked, true);
  assert.deepEqual(examplePayload(partial).templateLanguages, { chat: ['Python'] });
  assert.equal(sameExamples(partial, all), false);
  assert.equal(sameExamples(toggleExamples(partial, [rows[0]], true), all), true);
  assert.equal(sameExamples(toggleExamples(partial, rows[0].group, false), saved), true);
});

test('filtered toggles preserve hidden languages and reassign the default when its last selection is cleared', () => {
  const saved = savedExamples({ callExampleTemplateIds: ['stream', 'chat'], callExampleLanguages: { stream: ['Python'] } });
  const results = view(saved, '  pYTHon  ');
  assert.deepEqual(results.rows[0].visible, ['Python']);
  assert.equal(exampleCheckState(results.rows[0].group).checked, true);
  const selected = toggleExamples(saved, results.rows[0].group, false);
  assert.deepEqual(examplePayload(selected), { templateIds: ['chat'], templateLanguages: { chat: ['cURL'] } });
  assert.equal(view(selected, 'Java').rows.length, 0);
  const conversation = view(selected, 'conversation').rows;
  assert.equal(conversation.length, 1);
  assert.deepEqual(examplePayload(toggleExamples(selected, conversation, false)), { templateIds: [], templateLanguages: {} });
  assert.deepEqual(examplePayload(saved).templateIds, ['stream', 'chat']);
});

test('removing broken links keeps valid language choices in the saved display order', () => {
  const saved = savedExamples({ callExampleTemplateIds: ['missing', 'video', 'draft', 'stream', 'chat'],
    callExampleLanguages: { chat: ['Java'], video: ['Python', 'Java'] } });
  const result = view(saved, 'unmatched');
  assert.equal(result.invalid, true);
  assert.equal(result.total, 3);
  assert.deepEqual(examplePayload(result.valid), { templateIds: ['video', 'stream'], templateLanguages: { video: ['Python'] } });
  assert.equal(view(result.valid).invalid, false);
  assert.equal(sameExamples(saved, result.valid), false);
  const swapped = savedExamples({ callExampleTemplateIds: ['stream', 'video'], callExampleLanguages: { video: ['Python'] } });
  assert.equal(sameExamples(result.valid, swapped), false);
});

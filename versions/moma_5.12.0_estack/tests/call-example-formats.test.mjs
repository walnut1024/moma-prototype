import test from 'node:test';
import assert from 'node:assert/strict';
import { GATEWAY_FORMATS, formatForId } from '../src/admin-v2/api-formats.js';
import { callExampleFormats, findExampleFormat, isUpstreamExample } from '../src/admin-v2/call-example-formats.mjs';
import { callExampleTemplateDefinitions } from '../src/admin-v2/call-example-snippets.mjs';

test('template creation offers proxy formats without synthesizing missing scenarios', () => {
  const formats = callExampleFormats(callExampleTemplateDefinitions);
  assert.deepEqual(formats.map(format => format.name), GATEWAY_FORMATS.map(format => format.name));
  const linked = formats.flatMap(format => format.scenarios);
  assert.equal(linked.length, callExampleTemplateDefinitions.length);
  for (const template of callExampleTemplateDefinitions) assert.ok(linked.includes(template));
  const video = findExampleFormat(formats, formatForId('openai-video').name);
  assert.equal(video.scenarios[0].id, 'openai-video');
  for (const id of ['ark-video', 'dashscope-video', 'minimax-video', 'minimax-video-v2', 'dashscope-rerank']) {
    const { label, name } = formatForId(id);
    assert.equal(findExampleFormat(formats, name), undefined);
    assert.ok(isUpstreamExample(label));
    assert.ok(isUpstreamExample(name));
  }
  assert.ok(isUpstreamExample(' ARK   Video '));
  assert.ok(isUpstreamExample('MiniMax Video'));
  assert.equal(isUpstreamExample('Partner Video'), false);
  assert.deepEqual(findExampleFormat(formats, formatForId('cohere-rerank-v2').name).scenarios, []);
});

test('existing protocol aliases reuse one group while old Rerank and provider-defined formats stay independent', () => {
  const chat = formatForId('openai');
  const extra = [
    { id: 'custom-a', protocol: chat.label, custom: true, mode: '历史场景' },
    { id: 'custom-b', protocol: 'Partner Chat', custom: true, mode: '自定义场景' },
    { id: 'custom-c', protocol: 'Rerank', custom: true, mode: '重排序' },
  ];
  const formats = callExampleFormats([...callExampleTemplateDefinitions, ...extra]);
  const group = findExampleFormat(formats, chat.name);
  assert.equal(group.protocol, 'OpenAI Chat');
  assert.ok(group.scenarios.includes(extra[0]));
  assert.deepEqual(findExampleFormat(formats, 'partner chat').scenarios, [extra[1]]);
  assert.deepEqual(findExampleFormat(formats, 'Rerank').scenarios, [extra[2]]);
  assert.equal(findExampleFormat(formats, 'New Provider'), undefined);
});

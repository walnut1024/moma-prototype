import assert from 'node:assert/strict';
import test from 'node:test';
import { callExampleBaseUrl, callExampleTemplateDefinitions, callExampleTemplateMaxLength, chatCompletionSnippets, optionalCallExampleLanguages, renderChatCompletionSnippets, validateChatCompletionTemplate } from '../src/admin-v2/call-example-snippets.mjs';

const languages = ['cURL', 'Python', 'Golang', 'Java', 'Node.js'];

test('the library has one template slot per format and call mode', () => {
  assert.deepEqual(callExampleTemplateDefinitions.map(({ id }) => id), [
    'anthropic-messages', 'anthropic-messages-stream', 'ark-video', 'dashscope-video', 'minimax-video',
    'openai-chat', 'openai-chat-stream', 'openai-embeddings', 'openai-responses', 'openai-responses-stream',
  ]);
  assert.equal(new Set(callExampleTemplateDefinitions.map(({ protocol, mode }) => protocol + mode)).size, 10);
  for (const { id, snippets } of callExampleTemplateDefinitions) {
    assert.deepEqual(snippets?.map(({ language }) => language), languages, id);
  }
});

test('OpenAI Chat streaming uses the shared parameters in every language', () => {
  const template = callExampleTemplateDefinitions.find(({ id }) => id === 'openai-chat-stream');
  assert.equal(template?.mode, '流式对话');
  const rendered = renderChatCompletionSnippets({
    baseUrl: 'https://gateway.example.test/prefix/v1', modelId: 'vendor/test-model',
  }, template.snippets);
  for (const [index, { language, code }] of template.snippets.entries()) {
    assert.equal(validateChatCompletionTemplate(language, code), '');
    const { code: renderedCode } = rendered[index];
    assert.ok(renderedCode.includes('https://gateway.example.test/prefix/v1/chat/completions'));
    assert.match(renderedCode, /"stream"\s*:\s*true/i);
    assert.match(renderedCode, /"messages"\s*:/);
    assert.ok(renderedCode.includes('vendor/test-model'));
    assert.ok(renderedCode.includes('YOUR_API_KEY'));
  }
  assert.match(rendered[0].code, /--no-buffer\b/);
});

test('task formats use their documented paths and shared parameters in every language', () => {
  const formats = [
    ['openai-embeddings', '向量化', '/v1', ['/embeddings']],
    ['ark-video', '视频生成', '/api/v3', ['/contents/generations/tasks']],
    ['dashscope-video', '视频生成', '/api/v1', ['/services/aigc/video-generation/video-synthesis', '/tasks/']],
    ['minimax-video', '视频生成', '/v1', ['/video_generation', '/query/video_generation', '/files/retrieve']],
  ];
  for (const [id, mode, version, paths] of formats) {
    const definition = callExampleTemplateDefinitions.find(template => template.id === id);
    assert.equal(definition?.mode, mode, id);
    const baseUrl = 'https://gateway.example.test' + version;
    const rendered = renderChatCompletionSnippets({ baseUrl, modelId: 'vendor/test-model' }, definition.snippets);
    for (const [index, { language, code }] of definition.snippets.entries()) {
      const renderedCode = rendered[index].code;
      assert.equal(validateChatCompletionTemplate(language, code), '', id + ' ' + language);
      assert.ok(paths.every(path => renderedCode.includes(path)), id + ' ' + language);
      assert.ok(renderedCode.includes(baseUrl) && renderedCode.includes('vendor/test-model'), id + ' ' + language);
      assert.doesNotMatch(renderedCode, /\{\{(?:BASE_URL|MODEL_ID)\}\}/);
    }
  }
});

test('Messages and Responses provide renderable code in every language for each call mode', () => {
  for (const definition of callExampleTemplateDefinitions) {
    if (!['Anthropic Messages', 'OpenAI Responses'].includes(definition.protocol)) continue;
    const endpoint = definition.protocol === 'Anthropic Messages' ? '/messages' : '/responses';
    const stream = definition.mode === '流式对话';
    for (const { language, code } of definition.snippets) {
      assert.equal(validateChatCompletionTemplate(language, code), '');
      assert.ok(code.includes('{{BASE_URL}}' + endpoint), definition.id + ' ' + language);
      assert.match(code, new RegExp('"stream"\\s*:\\s*' + (stream ? 'true' : 'false'), 'i'));
    }
    const rendered = renderChatCompletionSnippets({
      baseUrl: 'https://gateway.example.test', modelId: 'vendor/test-model',
    }, definition.snippets);
    for (const { code } of rendered) {
      assert.ok(code.includes('https://gateway.example.test/v1' + endpoint));
      assert.ok(code.includes('vendor/test-model'));
      assert.doesNotMatch(code, /\{\{(?:BASE_URL|MODEL_ID)\}\}/);
    }
  }
});

test('the configured API address preserves its version and defaults to /v1', () => {
  const cases = [
    ['https://api.example.test', 'https://api.example.test/v1'],
    [' https://api.example.test/customer/token/v1/// ', 'https://api.example.test/customer/token/v1'],
    ['http://localhost:8787/api/v1', 'http://localhost:8787/api/v1'],
    ['https://ark.cn-beijing.volces.com/api/v3/', 'https://ark.cn-beijing.volces.com/api/v3'],
    ['http://[::1]:8787/proxy/[blue]', 'http://[::1]:8787/proxy/%5Bblue%5D/v1'],
  ];
  for (const [configured, expected] of cases) assert.equal(callExampleBaseUrl(configured), expected);

  for (const address of [undefined, '', '/v1', 'https:/api.example.test/v1', 'ftp://example.test',
    'https://user:secret@api.example.test/v1', 'https://@api.example.test/v1',
    'https://api.example.test/v1?q=secret', 'https://api.example.test/v1#fragment',
    'https://api.example.test/v1?', 'https://api.example.test/v1#']) {
    assert.equal(callExampleBaseUrl(address), '', address);
  }
});

test('all language templates render the configured address and exact call name while keeping the key local', () => {
  assert.deepEqual(chatCompletionSnippets.map(({ language }) => language), languages);
  for (const { code } of chatCompletionSnippets) {
    assert.deepEqual(code.match(/\{\{[A-Z_]+\}\}/g).sort(), ['{{BASE_URL}}', '{{MODEL_ID}}']);
  }

  const codeSamples = renderChatCompletionSnippets({
    baseUrl: 'https://api.example.test/proxy', modelId: 'MoMA/glm-5.3:stable_1', apiKey: 'should-never-be-included',
  });
  assert.deepEqual(codeSamples.map(({ language }) => language), languages);
  for (const { code } of codeSamples) {
    assert.ok(code.includes('https://api.example.test/proxy/v1/chat/completions'));
    assert.ok(code.includes('"MoMA/glm-5.3:stable_1"'));
    assert.ok(code.includes("export MOMA_API_KEY='YOUR_API_KEY'"));
    assert.doesNotMatch(code, /BASE_URL|MODEL_ID|should-never-be-included/);
  }
});

test('the renderer quotes shell path characters and preserves literal placeholder-like path content', () => {
  const baseUrl = "http://api.example.test/team's/$TENANT/{{MODEL_ID}}/[blue]";
  const [curl, ...sdks] = renderChatCompletionSnippets({ baseUrl, modelId: 'MoMA/glm-5.3' });
  assert.ok(curl.code.includes("'http://api.example.test/team'\"'\"'s/$TENANT/%7B%7BMODEL_ID%7D%7D/%5Bblue%5D/v1/chat/completions'"));
  for (const { code } of sdks) {
    assert.ok(code.includes('"' + callExampleBaseUrl(baseUrl) + '/chat/completions"'));
  }
  assert.equal(renderChatCompletionSnippets({ baseUrl: 'https://api.example.test', modelId: 'x'.repeat(200) }).length, languages.length);
});

test('invalid address or call name leaves no runnable code', () => {
  const baseUrl = 'https://api.example.test';
  for (const modelId of [undefined, '', ' leading', 'trailing\n', 'a"b', 'a/b?token=abc', 'x'.repeat(201)]) {
    assert.deepEqual(renderChatCompletionSnippets({ baseUrl, modelId }), [], modelId);
  }
  assert.deepEqual(renderChatCompletionSnippets({ baseUrl: '', modelId: 'glm-5.3' }), []);
  assert.deepEqual(renderChatCompletionSnippets(null), []);
});

test('saved templates retain the two shared parameters and the local key hint', () => {
  for (const { language, code } of chatCompletionSnippets) assert.equal(validateChatCompletionTemplate(language, code), '');
  const [{ language, code }] = chatCompletionSnippets;
  assert.equal(validateChatCompletionTemplate('Lua', code), 'invalid-language');
  assert.equal(validateChatCompletionTemplate(language, ''), 'invalid-length');
  assert.equal(validateChatCompletionTemplate(language, ' '), 'invalid-length');
  assert.equal(validateChatCompletionTemplate(language, code + ' '.repeat(callExampleTemplateMaxLength)), 'invalid-length');
  assert.equal(validateChatCompletionTemplate(language, code.replace('{{MODEL_ID}}', 'example')), 'missing-parameters');
  assert.equal(validateChatCompletionTemplate(language, code.replace('YOUR_API_KEY', 'example')), 'missing-parameters');
  assert.equal(validateChatCompletionTemplate(language, code + '\n# {{UNREGISTERED_PARAM}}'), 'unknown-parameter');
  assert.equal(validateChatCompletionTemplate(language, code + '\n# sk-' + 'a'.repeat(32)), 'contains-key');
});

test('optional languages allow blank templates but still validate populated code', () => {
  assert.deepEqual(optionalCallExampleLanguages, ['C#（.NET）', 'PHP', 'Ruby', 'Rust', 'Swift']);
  const code = 'const endpoint = "{{BASE_URL}}";\nconst model = "{{MODEL_ID}}";\n// Set MOMA_API_KEY to YOUR_API_KEY.';
  for (const language of optionalCallExampleLanguages) {
    assert.equal(validateChatCompletionTemplate(language, ''), '');
    assert.equal(validateChatCompletionTemplate(language, code), '');
    assert.equal(validateChatCompletionTemplate(language, code.replace('{{MODEL_ID}}', 'static-model')), 'missing-parameters');
  }
});

test('the tenant renderer uses the saved source while retaining existing value formatting', () => {
  const [{ language, code }] = chatCompletionSnippets;
  const [rendered] = renderChatCompletionSnippets({
    baseUrl: 'https://api.example.test', modelId: 'moma-glm',
  }, [{ language, code: code.replace('Hello!', '你好！'), revision: 1 }]);
  assert.equal(rendered.language, language);
  assert.match(rendered.code, /你好！/);
  assert.match(rendered.code, /"model": "moma-glm"/);
  assert.doesNotMatch(rendered.code, /\{\{[A-Z_]+\}\}/);
});

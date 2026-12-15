import assert from 'node:assert/strict';
import test from 'node:test';
import { callExampleBaseUrl, callExampleTemplateDefinitions, chatCompletionSnippets, renderChatCompletionSnippets, validateChatCompletionTemplate } from '../src/admin-v2/call-example-snippets.mjs';

const languages = ['cURL', 'Python', 'Golang', 'Java', 'Node.js'];

test('public task templates render versioned model paths and correct body types in all languages', () => {
  const baseUrl = 'https://gateway.example.test/proxy/v1';
  const modelId = 'team/model:latest';
  const targets = {
    gemini: '/v1beta/models/team%2Fmodel%3Alatest:generateContent',
    'cohere-rerank-v1': '/v1/rerank', 'cohere-rerank-v2': '/v2/rerank',
    images: '/v1/images/generations', speech: '/v1/audio/speech', transcription: '/v1/audio/transcriptions',
  };
  for (const [id, suffix] of Object.entries(targets)) {
    const { protocol, snippets } = callExampleTemplateDefinitions.find(row => row.id === id);
    const rendered = renderChatCompletionSnippets({ baseUrl, modelId, protocol }, snippets);
    assert.deepEqual(rendered.map(row => row.language), languages);
    for (const snippet of snippets) assert.equal(validateChatCompletionTemplate(snippet.language, snippet.code), '');
    for (const { language, code } of rendered) {
      assert.ok(code.includes('https://gateway.example.test/proxy' + suffix), id + ' ' + language);
      assert.doesNotMatch(code, /\{\{MODEL_ID\}\}|\{\{BASE_URL\}\}|\/chat\/completions/);
      if (id === 'gemini') assert.ok(code.includes('contents') && code.includes('parts'));
      else assert.ok(code.includes(modelId));
      if (id.startsWith('cohere')) for (const key of ['query', 'documents', 'top_n']) assert.ok(code.includes(key));
      if (id === 'speech') assert.ok(code.includes('speech.mp3'));
      if (id === 'transcription') {
        assert.match(code, /audio\.wav/);
        assert.doesNotMatch(code, /application\/json|model="team\/model/);
      }
    }
  }
});

test('OpenAI video examples create and query jobs through the proxy without a provider endpoint', () => {
  const video = callExampleTemplateDefinitions.find(template => template.id === 'openai-video');
  const output = renderChatCompletionSnippets({ baseUrl: 'https://gateway.example.test', modelId: 'video-model' }, video.snippets);
  assert.deepEqual(output.map(item => item.language), languages);
  for (const { language, code } of video.snippets) assert.equal(validateChatCompletionTemplate(language, code), '');
  for (const { code } of output) {
    assert.ok(code.includes('https://gateway.example.test/v1'));
    assert.ok(code.includes('/videos"'));
    assert.ok(code.includes('/videos/'));
    assert.ok(code.includes('video-model'));
    assert.doesNotMatch(code, /video_generation|video-synthesis|generations\/tasks|X-DashScope|\{\{MODEL_ID\}\}/);
  }
});

test('all language templates render the configured address and exact call name while keeping the key local', () => {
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
});

test('credential-bearing addresses and invalid call names leave no runnable code', () => {
  const baseUrl = 'https://api.example.test';
  assert.deepEqual(renderChatCompletionSnippets({ baseUrl, modelId: 'a"b' }), []);
  assert.deepEqual(renderChatCompletionSnippets({ baseUrl: 'https://user:secret@api.example.test', modelId: 'glm' }), []);
  assert.deepEqual(renderChatCompletionSnippets({ baseUrl: baseUrl + '?key=secret', modelId: 'glm' }), []);
});

test('saved templates retain the two shared parameters and the local key hint', () => {
  for (const { language, code } of chatCompletionSnippets) assert.equal(validateChatCompletionTemplate(language, code), '');
  const [{ language, code }] = chatCompletionSnippets;
  assert.equal(validateChatCompletionTemplate(language, code.replace('{{MODEL_ID}}', 'example')), 'missing-parameters');
  assert.equal(validateChatCompletionTemplate(language, code.replace('YOUR_API_KEY', 'example')), 'missing-parameters');
  assert.equal(validateChatCompletionTemplate(language, code + '\n# {{UNREGISTERED_PARAM}}'), 'unknown-parameter');
  assert.equal(validateChatCompletionTemplate(language, code + '\n# sk-' + 'a'.repeat(32)), 'contains-key');
});

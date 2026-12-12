import assert from 'node:assert/strict';
import test from 'node:test';
import {
  backendVersions, backendYaml, backendYamlEditorDraft, backendYamlTemplate, communityBackendCandidates,
  enableCommunityBackend, INFERENCE_BACKEND_PAGE, initialBackendDraft, saveInferenceBackend,
} from '../src/admin-v2/inference-backend.js';
import { communityProjectUrl, parseCommunityMarkdown } from '../src/admin-v2/inference-backend-community-markdown.js';

const seed = INFERENCE_BACKEND_PAGE.seed;
const byName = (rows, name) => rows.find(row => row.name === name);
const version = (name, patch = {}) => ({
  version: name, image: `registry.example.org/inference/example:${name}`, framework: 'CUDA',
  command: 'serve {{model_path}} --port {{port}}', env: [], ...patch,
});

test('backend form and YAML create equivalent custom rows and reject bad versions without saving', () => {
  const parameters = ['--max-model-len=1024', '--served-model-name example'];
  const commonParameters = ['--max-model-len', '--served-model-name'];
  const draft = { ...initialBackendDraft(), name: 'form-created', parameters, commonParameters, parameterFormat: 'equal',
    version: 'v2', versionEntries: [version('v1'), version('v2', { env: [{ key: 'WORKERS', value: '3' }] })] };
  const formRow = saveInferenceBackend(seed, {}, draft)[0];
  assert.equal(formRow.name, 'form-created-custom');
  const decoded = backendYamlEditorDraft(backendYaml(formRow, { forEditor: true }), formRow);
  assert.deepEqual(decoded.parameters, parameters);
  assert.deepEqual(decoded.commonParameters, commonParameters);
  assert.equal(decoded.parameterFormat, 'equal');
  assert.equal(decoded.version, 'v2');
  assert.deepEqual(decoded.versionEntries[1].env, { WORKERS: '3' });
  assert.equal(saveInferenceBackend(seed, {}, backendYamlEditorDraft(backendYamlTemplate), { mode: 'yaml' })[0].name, 'example-custom');
  assert.throws(() => saveInferenceBackend(seed, {}, { ...draft, version: 'unknown' }), /不在版本列表/);
  assert.throws(() => saveInferenceBackend(seed, {}, { ...draft, versionEntries: [version('v2'), version('v2')] }), /版本号 v2 已存在/);
  assert.throws(() => saveInferenceBackend(seed, {}, { ...draft, env: [{ key: 'OPENAI_API_KEY', value: 'example' }] }), /不可保存访问密钥/);
  assert.throws(() => backendYamlEditorDraft('backend_name: broken-custom\ndefault_version: ""\nversion_configs: []'), /配置对象/);
});

test('built-in versions remain read-only and added versions receive the suffix in form mode', () => {
  const original = byName(seed, 'vLLM');
  const options = { current: original };
  const draft = { ...initialBackendDraft(original), versionEntries: [version('lab')] };
  const row = byName(saveInferenceBackend(seed, {}, draft, options), 'vLLM');
  assert.equal(row.id, original.id);
  assert.equal(row.version, original.version);
  const managed = backendVersions(original).map(entry=>entry.version);
  assert.deepEqual(backendVersions(row).filter(entry=>entry.sourceManaged).map(entry=>entry.version),managed);
  assert.throws(() => saveInferenceBackend(seed, {}, { ...draft, name: 'rename' }, { ...options, mode: 'yaml' }), /名称无法修改/);
  assert.throws(() => saveInferenceBackend(seed, {}, { ...draft, version: 'lab-custom', versionEntries: [version('lab-custom')] }, { ...options, mode: 'yaml' }), /默认版本由系统管理/);
  assert.equal(INFERENCE_BACKEND_PAGE.deletable(original), false);
  const builtInEditorYaml = backendYaml(row, { forEditor: true });
  assert.doesNotMatch(builtInEditorYaml, /backend_name|default_version|built_in_version_configs/);
  const editable = backendYamlEditorDraft(builtInEditorYaml, row);
  assert.deepEqual(editable.versionEntries.map(entry => entry.version), ['lab-custom']);
  const [edited] = saveInferenceBackend([row], {}, editable, { current: row, mode: 'yaml' });
  assert.deepEqual(backendVersions(edited).map(entry=>entry.version), [...managed,'lab-custom']);
});

test('edits use the latest record and cannot remove a version pinned by a deployment or rollback', () => {
  const draft = { ...initialBackendDraft(), name: 'versioned', version: 'old', versionEntries: [version('old'), version('new')] };
  const rows = saveInferenceBackend(seed, {}, draft);
  const current = rows[0];
  const next = { ...initialBackendDraft(current), version: 'new', versionEntries: [version('new')] };
  const records = { deployments: [{ id: 'dep', name: '生产模型', backend: 'another', previousConfig: { inferenceBackend: current.name, backendVersion: 'old' } }] };
  assert.throws(() => saveInferenceBackend(rows, records, next, { current }), /版本 old.*生产模型/);
  assert.match(INFERENCE_BACKEND_PAGE.canDelete(current, records), /生产模型/);
  assert.equal(INFERENCE_BACKEND_PAGE.deletable(current), true);
  const changed = [ { ...current, description: 'Updated elsewhere' }, ...seed ];
  assert.throws(() => saveInferenceBackend(changed, {}, next, { current }), /已更新/);
});

test('enabling a community backend refreshes source-managed versions and preserves user settings', () => {
  const original = byName(seed, 'llama.cpp');
  const customized = { ...original, version: 'lab-custom', description: 'Owned description', healthPath: '', command: 'override',
    env: { WORKERS: '4' }, commonParameters: [], versionEntries: [
      { ...version('cuda', { image: 'registry.example.org/outdated:1' }), sourceManaged: true },
      { ...version('lab-custom', { command: 'local command' }), sourceManaged: false },
    ] };
  const requested = communityBackendCandidates([customized]).find(candidate => candidate.name === customized.name);
  const saved = enableCommunityBackend([customized], requested)[0];
  assert.equal(saved.description, customized.description);
  assert.equal(saved.command, customized.command);
  assert.equal(saved.healthPath, '');
  assert.deepEqual(saved.env, customized.env);
  assert.deepEqual(saved.commonParameters, []);
  assert.equal(saved.version, 'lab-custom');
  assert.equal(backendVersions(saved).find(entry => entry.version === 'lab-custom').command, 'local command');
  assert.equal(backendVersions(saved).find(entry => entry.version === 'cuda').image, 'ghcr.io/ggml-org/llama.cpp:server-cuda');
  assert.equal(enableCommunityBackend([{ ...saved, version: '', status: '已停用' }], requested)[0].version, '');
});

test('community Markdown parses code and links without activating markup or credential-bearing URLs', () => {
  const [safe] = parseCommunityMarkdown('Run `serve` at https://example.org/docs');
  assert(safe.content.some(token=>token.type==='code' && token.text==='serve'));
  assert(safe.content.some(token=>token.type==='link' && token.href==='https://example.org/docs'));
  const description = '<img src="https://example.org/image.png"> javascript:alert(1) https://user:password@example.org/ `https://example.org/code`';
  const [paragraph] = parseCommunityMarkdown(description);
  assert.deepEqual(paragraph.content, [
    { type: 'text', text: description.slice(0, description.indexOf('`')) },
    { type: 'code', text: 'https://example.org/code' },
  ]);
  assert.equal(communityProjectUrl('https://example.org/docs'), 'https://example.org/docs');
  assert.equal(communityProjectUrl('javascript:alert(1)'), undefined);
  assert.equal(communityProjectUrl('https://example.org@different.example'), undefined);
  const imported = { id: 'a-custom-source', name: '外部社区后端', source: '社区', description, versionEntries: [] };
  const candidate = byName(communityBackendCandidates([imported]), imported.name);
  assert.equal(candidate.markdownDescription, undefined);
  assert.equal(candidate.description, description);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readSheet } from 'read-excel-file/node';
import { createAdminSeed } from '../src/admin-v2/store.js';
import { operationsTransaction } from '../src/admin-v2/model-operations.js';
import {
  MODEL_IMPORT_HEADERS, MODEL_IMPORT_REQUIRED_HEADERS, MODEL_IMPORT_TEMPLATE_HEADERS,
  modelRowsFromCells, validateModelRows,
} from '../src/admin-v2/model-import.js';
import { materialImportRows, previewMaterialRows, submitMaterialRows } from '../src/admin-v2/material-batch-import.js';
import { modelMaterialProviders, providerMaterialModels } from '../src/admin-v2/provider-materials.js';

const row = values => MODEL_IMPORT_HEADERS.map(label => values[label] ?? '');
const base = { '模型编码': 'qa-import-001', '模型展示名称': '资料导入测试', '模型类型': '文本' };
const validate = (...values) => validateModelRows(createAdminSeed(), modelRowsFromCells([MODEL_IMPORT_HEADERS, ...values.map(value => row({ ...base, ...value }))]));

test('downloadable model template imports its examples without errors', async () => {
  const cells = await readSheet(await readFile(new URL('../public/templates/model-material-import.xlsx', import.meta.url)));
  assert.deepEqual(cells[0], MODEL_IMPORT_TEMPLATE_HEADERS);
  const rows = validateModelRows(createAdminSeed(), modelRowsFromCells(cells));
  assert.ok(rows.length > 0);
  for (const row of rows) assert.equal(row.status, 'ready', row.message);
});

test('catalogue import still allows an incomplete model record', () => {
  assert.deepEqual(MODEL_IMPORT_REQUIRED_HEADERS, ['模型编码', '模型展示名称', '模型类型']);
  const [result] = validate({});
  assert.equal(result.status, 'ready', result.message);
  assert.equal(result.data.description, '');
  assert.deepEqual(result.data.profile, {});
  assert.deepEqual(result.data.capabilities, { context: null, output: null, streaming: null, tools: null });
  for (const label of ['模型编码', '模型展示名称', '模型类型']) assert.equal(validate({ [label]: '' })[0].status, 'error', label);
  for (const slug of ['a/b', 'a:b', 'a_b', '.abc', 'A', 'a'.repeat(81)]) {
    assert.match(validate({ '模型编码': slug })[0].message, /模型编码须以/);
  }
  const service = validateModelRows(createAdminSeed(), modelRowsFromCells([MODEL_IMPORT_HEADERS, row(base)]), { catalogue: false })[0];
  assert.equal(service.status, 'error');
});

test('all model types import their applicable fields, with explicit visual type and audio task applicability', () => {
  const cases = [
    [{ '模型类型': '多模态', '支持任务': '图像理解', '输入模态': '文本、图片', '单次图片上限（张）': 8 }, 'multimodal', 'imageLimit', 8],
    [{ '模型类型': '视觉', '视觉任务类型': '图像', '支持任务': '文生图', '单次生成上限（张）': 4, '输出分辨率': '1024×1024' }, 'image', 'imageLimit', 4],
    [{ '模型类型': '视觉', '视觉任务类型': '视频', '支持任务': '文生视频', '最长生成时长（秒）': 10, '声音生成': '不支持' }, 'video', 'maxDuration', 10],
    [{ '模型类型': '语音', '支持任务': '语音合成、语音识别', '单次文本上限（字符）': 500, '单次音频上限（秒）': 60 }, 'audio', 'maxDuration', 60],
    [{ '模型类型': '向量', '支持任务': '文本向量化', '可选向量维度': '512、1024', '单批文本上限（条）': 32 }, 'embedding', 'batchSize', 32],
    [{ '模型类型': '重排', '支持任务': '文档重排', '候选文档上限（篇）': 50, '返回结果上限（Top N）（篇）': 10 }, 'rerank', 'topN', 10],
  ];
  for (const [values, type, key, expected] of cases) {
    const [result] = validate({ ...values, '上下文长度（Token）': 1024 });
    assert.equal(result.status, 'ready', result.message);
    assert.equal(result.data.type, type);
    assert.equal(result.data.profile[key], expected);
    assert.equal(result.data.capabilities.context, 1024);
  }
  for (const values of [{ '模型类型': '视觉' }, { '视觉任务类型': '图像' }, { '模型类型': '语音', '支持任务': '语音识别', '单次文本上限（字符）': 500 }, { '模型类型': '视觉', '视觉任务类型': '视频', '最大输出 Token 数（Token）': 100 }]) assert.equal(validate(values)[0].status, 'error');
});

test('headers support optional columns and reordering; source row numbers and Excel dates remain accurate', () => {
  const labels = ['模型展示名称', '模型发布日期', '模型类型', '模型编码'];
  const rows = modelRowsFromCells([labels, [], ['最小资料', new Date('2026-10-01T00:00:00Z'), '文本', 'qa-minimal']]);
  assert.equal(rows[0].rowNumber, 3);
  assert.equal(rows[0].cells[MODEL_IMPORT_HEADERS.indexOf('模型发布日期')], '2026-10-01');
  assert.equal(validateModelRows(createAdminSeed(), rows)[0].status, 'ready');
  for (const input of [[['模型展示名称'], ['无必填表头']], [[...labels, '旧字段'], ['x']], [[...labels, '模型展示名称'], ['x']], [labels, ['x', '', '文本', 'qa-x', '越界数据']], [labels], [labels, ...Array.from({ length: 501 }, () => ['x', '', '文本', 'qa-x'])]]) assert.throws(() => modelRowsFromCells(input));
});

test('duplicates are isolated in preview and rejected atomically on final import', () => {
  const state = createAdminSeed(), before = structuredClone(state);
  const rows = validateModelRows(state, modelRowsFromCells([MODEL_IMPORT_HEADERS, row(base), row(base), row({ ...base, '模型编码': state.modelTemplates[0].modelId })]));
  assert.deepEqual(rows.map(item => item.status), ['ready', 'error', 'error']);
  assert.match(rows[1].message, /批次内/);
  assert.match(rows[2].message, /已存在/);
  assert.throws(() => operationsTransaction(state, { operation: 'templateImport', data: { models: [rows[0].data, rows[0].data] } }), /已存在/);
  assert.deepEqual(state, before);
});
const provider = { id: 'provider-alpha', code: 'alpha', name: '甲服务商', sourceType: 'thirdParty', catalogModels: [], catalogModelIds: [] };
const model = { id: 'template-x', modelId: 'model-x', name: '模型 X', type: 'text', profile: {}, capabilities: {} };
const initial = { providers: [provider], models: [], modelTemplates: [], endpoints: [], modelSupplies: [], modelData: {} };

test('relationship preview distinguishes valid, repeated, unknown and registered rows by stable IDs', () => {
  const state = { ...initial, modelTemplates: [model, { ...model, id: 'template-y', modelId: 'model-y' }] };
  const rows = materialImportRows('relation', [
    ['服务商编码', '模型编码', '原文件行', '处理结果'],
    ['alpha', 'model-x', '3', '请重试'], ['unknown', 'model-x'], [], ['alpha', 'model-x'], ['alpha', 'model-y'],
  ]);
  const preview = previewMaterialRows(state, 'relation', rows);
  assert.deepEqual(preview.map(row => [row.rowNumber, row.status]), [[2, 'ready'], [3, 'error'], [5, 'skip'], [6, 'ready']]);
  assert.equal(preview[0].providerId, provider.id);
  assert.equal(preview[0].modelId, model.id);
});

test('retry only registers a model whose material was already committed', async () => {
  let state = structuredClone(initial), fail = true;
  const actions = [], outcomes = [];
  const transact = async ({ operation, data }) => {
    actions.push(operation);
    if (operation === 'templateImport') state.modelTemplates.push(model);
    if (operation === 'supplierModelsRegister') {
      if (fail) throw Error('模拟登记失败');
      const row = state.providers[0];
      row.catalogModels.push({ modelId: model.modelId, libraryId: data.libraryIds[0] });
      row.catalogModelIds.push(model.modelId);
    }
    return state;
  };
  const rows = materialImportRows('model', [['模型展示名称', '模型编码', '模型类型'], [model.name, model.modelId, '文本']]);
  const submit = async retry => {
    const preview = previewMaterialRows(state, 'model', rows, { providerId: provider.id, retry });
    assert.equal(preview[0].status, 'ready');
    await submitMaterialRows({
      state, kind: 'model', providerId: provider.id, rows: preview, transact, active: () => true,
      onResult: rows => outcomes.push(...rows),
    });
  };
  await submit(false);
  assert.deepEqual(actions, ['templateImport', 'supplierModelsRegister']);
  assert.equal(outcomes.at(-1).status, 'failed');
  assert.equal(outcomes.at(-1).masterCreated, true);
  assert.equal(state.modelTemplates.length, 1);
  fail = false;
  await submit(true);
  assert.deepEqual(actions, ['templateImport', 'supplierModelsRegister', 'supplierModelsRegister']);
  assert.equal(outcomes.at(-1).status, 'done');
  assert.equal(providerMaterialModels(state, state.providers[0])[0].channels.length, 0);
  assert.equal(modelMaterialProviders(state, model.id)[0].owner.id, provider.id);
  assert.equal(previewMaterialRows(state, 'model', rows, { providerId: provider.id })[0].status, 'skip');
});

test('one failed registration batch leaves later valid rows able to commit', async () => {
  const models = Array.from({ length: 6 }, (_, index) => ({ ...model, id: 'template-' + index, modelId: 'model-' + index }));
  const state = { ...initial, modelTemplates: models };
  const rows = materialImportRows('relation', [['服务商编码', '模型编码'], ...models.map(row => [provider.code, row.modelId])]);
  const sizes = [], outcomes = [];
  await submitMaterialRows({
    state, kind: 'relation', rows: previewMaterialRows(state, 'relation', rows), active: () => true,
    onResult: rows => outcomes.push(...rows),
    transact: async ({ data }) => {
      sizes.push(data.libraryIds.length);
      if (sizes.length === 1) throw Error('模拟小批提交失败');
      return state;
    },
  });
  assert.deepEqual(sizes, [5, 1]);
  assert.deepEqual(outcomes.map(row => row.status), ['failed', 'failed', 'failed', 'failed', 'failed', 'done']);
  assert.equal(outcomes.at(-1).rowNumber, 7);
});

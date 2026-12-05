import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';
import { readSheet } from 'read-excel-file/node';
import { createAdminSeed } from '../src/admin-v2/store.js';
import { operationsTransaction } from '../src/admin-v2/model-operations.js';
import { modelClassification, saveClassification } from '../src/admin-v2/model-classification.js';
import { MODEL_IMPORT_FIELDS, MODEL_IMPORT_HEADERS, MODEL_IMPORT_REQUIRED_HEADERS, MODEL_IMPORT_TEMPLATE_HEADERS, MODEL_IMPORT_TEMPLATE, modelCsv, modelRowsFromCells, parseModelText, validateModelRows } from '../src/admin-v2/model-import.js';
import { IDENTITY_FIELDS, TECHNICAL_FIELDS, PRESENTATION_FIELDS, COMMON_FIELDS, INTERFACE_FIELDS, RECORD_FIELDS, FEATURE_FIELDS, TASK_OPTIONS, specificationFields } from '../src/admin-v2/model-profile.js';

const row = values => MODEL_IMPORT_HEADERS.map(label => values[label] ?? '');
const base = { '模型编码': 'qa-import-001', '模型展示名称': '资料导入测试', '模型类型': '文本' };
const validate = (...values) => validateModelRows(createAdminSeed(), modelRowsFromCells([MODEL_IMPORT_HEADERS, ...values.map(value => row({ ...base, ...value }))]));

test('downloadable XLSX contains only the 16 manual fields and round-trips its examples', async () => {
  const file = fileURLToPath(new URL('../public/templates/model-material-import.xlsx', import.meta.url));
  const workbook = await readFile(file);
  const cells = await readSheet(workbook);
  const expectedHeaders = [
    '模型编码（必填）', '模型展示名称（必填）', '模型类型（必填）', '视觉任务类型（视觉模型必填）',
    '模型图标', '模型中文简介', '模型英文简介', '上下文长度（Token）', '模型作者', '模型系列', '输入模态',
    '输出模态', '模型精度', '模型标签', '模型发布日期', '参数量（B）',
  ];
  assert.deepEqual(MODEL_IMPORT_TEMPLATE_HEADERS, expectedHeaders);
  assert.deepEqual(cells[0], expectedHeaders);
  assert.equal(cells[1][2], '语言模型');
  assert.equal(cells[2][2], '视觉模型');
  const workbookFiles = unzipSync(workbook);
  const sheetXml = strFromU8(workbookFiles['xl/worksheets/sheet1.xml']);
  const stylesXml = strFromU8(workbookFiles['xl/styles.xml']);
  const cellStyles = stylesXml.match(/<(?:\w+:)?cellXfs\b[^>]*>([\s\S]*?)<\/(?:\w+:)?cellXfs>/)[1];
  const fillIds = [...cellStyles.matchAll(/\bfillId="(\d+)"/g)].map(match => Number(match[1]));
  const fillColors = [...stylesXml.matchAll(/<(?:\w+:)?fill\b[^>]*>[\s\S]*?<\/(?:\w+:)?fill>/g)]
    .map(match => match[0].match(/\brgb="([0-9A-F]+)"/i)?.[1]);
  const headerColors = [...sheetXml.matchAll(/<(?:\w+:)?c\b[^>]*\br="[A-P]1"[^>]*\bs="(\d+)"/g)]
    .map(match => fillColors[fillIds[Number(match[1])]]);
  assert.deepEqual(headerColors.slice(0, 4), ['FFB42318', 'FFB42318', 'FFB42318', 'FFFEC84B']);
  assert.equal(headerColors.length, expectedHeaders.length);
  assert(headerColors.slice(4).every(color => color !== 'FFB42318' && color !== 'FFFEC84B'));
  const rows = modelRowsFromCells(cells);
  assert.deepEqual(rows, modelRowsFromCells(MODEL_IMPORT_TEMPLATE));
  assert.deepEqual(validateModelRows(createAdminSeed(), rows).map(row => row.status), ['ready', 'ready', 'ready']);
  const guide = await readSheet(file, '填写说明');
  assert.equal(guide[2][0], '红色表头');
  assert.equal(guide[3][0], '橙色表头');
  assert.equal(guide[4][1], '选填');
});

test('required text markers work with reordered or reduced columns and cannot hide duplicate headers', () => {
  const headers = ['模型展示名称（必填）', '模型类型（必填）', '模型编码（必填）'];
  const rows = modelRowsFromCells([headers, ['基础资料', '文本', 'qa-decorated']]);
  assert.equal(validateModelRows(createAdminSeed(), rows)[0].status, 'ready');
  assert.throws(() => modelRowsFromCells([[...headers, '模型编码'], ['x', '文本', 'qa-x', 'qa-y']]), /重复/);
});

test('import parser still accepts extended metadata and capability fields without duplicate headers', () => {
  assert.equal(MODEL_IMPORT_HEADERS.length, new Set(MODEL_IMPORT_HEADERS).size);
  const matchingFormHeaders = { logo: '模型图标', releaseDate: '模型发布日期', precision: '模型精度', parameters: '参数量（B）' };
  for (const field of [...IDENTITY_FIELDS, ...TECHNICAL_FIELDS, ...PRESENTATION_FIELDS, ...COMMON_FIELDS, ...INTERFACE_FIELDS, ...RECORD_FIELDS, ...FEATURE_FIELDS, ...Object.keys(TASK_OPTIONS).flatMap(type => specificationFields(type, '', { tasks: TASK_OPTIONS[type] }))]) {
    const header = matchingFormHeaders[field.key] ?? (field.unit ? `${field.label}（${field.unit}）` : field.label);
    assert(MODEL_IMPORT_FIELDS.some(item => item.key === field.key && item.header === header), header);
  }
  const summaryColumn = MODEL_IMPORT_HEADERS.indexOf('模型中文简介');
  assert.deepEqual(MODEL_IMPORT_HEADERS.slice(summaryColumn, summaryColumn + 3), ['模型中文简介', '模型英文简介', '模型标签']);
  for (const label of ['视觉任务类型', '上下文长度（Token）', '最大输出 Token 数（Token）', '流式响应', '工具调用', '详细介绍']) assert(MODEL_IMPORT_HEADERS.includes(label), label);
  assert(validateModelRows(createAdminSeed(), modelRowsFromCells(MODEL_IMPORT_TEMPLATE)).every(item => item.status === 'ready'));
});

test('combined output choices save modalities and merge distinct supplemental result types', () => {
  const state = createAdminSeed();
  const [combined, supplemental] = validate(
    { '输出模态': '文本、结构化数据' },
    { '模型编码': 'qa-import-with-result-types', '输出模态': '文本、结构化数据', '结果类型': '结构化数据、向量' },
  );
  for (const [preview, resultTypes] of [[combined, ['结构化数据']], [supplemental, ['结构化数据', '向量']]]) {
    assert.equal(preview.status, 'ready', preview.message);
    const operation = operationsTransaction(state, { operation: 'templateImport', data: { models: [preview.data] } });
    const { profile } = operation.changes.find(change => change.collection === 'modelTemplates').record;
    assert.deepEqual(profile.outputModalities, ['文本']);
    assert.deepEqual(profile.resultTypes, resultTypes);
  }
  for (const [values, invalidProfile, message] of [
    [{ '输出模态': '文本、文件' }, { outputModalities: ['文本', '文件'] }, /输出模态/],
    [{ '输出模态': '文本', '结果类型': '文件' }, { resultTypes: ['文件'] }, /结果类型/],
  ]) {
    const [invalid] = validate(values);
    assert.equal(invalid.status, 'error');
    assert.match(invalid.message, message);
    const data = { ...combined.data, profile: { ...combined.data.profile, ...invalidProfile } };
    assert.throws(() => operationsTransaction(state, { operation: 'templateImport', data: { models: [data] } }), message);
  }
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

test('rich metadata survives validation and the existing atomic catalogue transaction without creating services or supply', () => {
  const state = createAdminSeed();
  const author = saveClassification(modelClassification(state), { kind: 'authors', name: '测试作者', aliases: ['Test Author'] });
  // Older dictionaries could disable authors. Their existing references still resolve.
  author.entry.active = false;
  const series = saveClassification(author.dictionary, { kind: 'series', authorId: author.entry.id, name: '测试系列', aliases: ['Test Series'] });
  assert.equal(Object.hasOwn(series.entry, "active"), false);
  series.entry.active = false; // Previously stopped series can still classify new imports.
  state.modelData.modelClassification = series.dictionary;
  const before = structuredClone(state);
  const values = {
    ...base, '模型作者': '测试作者', '模型系列': '测试系列', '模型版本': 'v2',
    '模型发布日期': '2026-10', '知识截止日期': '2026-09', '模型图标': 'https://example.test/logo.png',
    '模型中文简介': '用于校验资料导入', '模型英文简介': 'Model import sample', '模型标签': '编程、办公；示例', '模型精度': 'FP16',
    '支持任务': '对话、代码生成', '输入模态': '文本', '输出模态': '文本', '结果类型': '结构化数据',
    '支持语言': '中文、英文', '适用场景': '编程、办公', '上下文长度（Token）': 32768, '最大输出 Token 数（Token）': 8192,
    '流式响应': '支持', '工具调用': '不支持', '深度思考': '支持', '支持的参数': 'temperature、max_tokens',
    '默认参数': '{"temperature":0.7,"max_tokens":4096}', '模型架构': 'MoE（混合专家）', '许可协议': 'Apache 2.0',
    '参数量（B）': 100, '激活参数（B）': 10, '版本状态': '稳定版', '资料状态': '已核对',
    '资料链接': 'https://example.test/docs', '详细介绍': '第一行\n第二行，含"引号"',
  };
  const [result, mismatch, unknown] = validateModelRows(state, parseModelText(modelCsv([MODEL_IMPORT_HEADERS,
    row({ ...values, '模型作者': 'Test Author', '模型系列': 'Test Series' }),
    row({ ...values, '模型编码': 'qa-mismatched-series', '模型作者': '' }),
    row({ ...values, '模型编码': 'qa-unknown-author', '模型作者': '未登记作者' }),
  ])));
  assert.equal(result.status, 'ready', result.message);
  assert.equal(result.data.profile.author, '测试作者');
  assert.equal(result.data.profile.family, '测试系列');
  assert.equal(result.data.profile.familyId, series.entry.id);
  assert.match(mismatch.message, /模型系列/);
  assert.match(unknown.message, /模型作者/);
  assert.equal(result.data.profile.logo, values['模型图标']);
  assert.equal(result.data.profile.descriptionEn, values['模型英文简介']);
  assert.deepEqual(result.data.profile.tags, ['编程', '办公', '示例']);
  assert.equal(result.data.profile.precision, values['模型精度']);
  assert.equal(result.data.profile.releaseDate, '2026-10');
  assert.equal(result.data.profile.knowledgeCutoff, '2026-09');
  assert.deepEqual(result.data.profile.defaultParameters, { temperature: 0.7, max_tokens: 4096 });
  assert.equal(result.data.profile.architecture, 'MoE');
  assert.equal(result.data.profile.license, 'Apache-2.0');
  assert.equal(result.data.profile.parameters, 100);
  assert.equal(result.data.profile.tools, undefined);
  assert.equal(result.data.capabilities.tools, false);
  const transaction = operationsTransaction(state, { operation: 'templateImport', data: { models: [result.data] } });
  const added = transaction.changes.find(item => item.collection === 'modelTemplates').record;
  assert.equal(added.description, values['模型中文简介']);
  assert.deepEqual(added.profile, result.data.profile);
  assert.deepEqual(added.capabilities, result.data.capabilities);
  assert(transaction.changes.every(item => ['modelTemplates', 'audits'].includes(item.collection)));
  assert.deepEqual(state, before);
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

test('specialized model materials import and save with their supported tasks', () => {
  const tasks = ['文本分类', '3D生成'];
  const [result] = validate({ '模型类型': '其他专用模型', '支持任务': tasks.join('、'), '上下文长度（Token）': 1024 });
  assert.equal(result.status, 'ready', result.message);
  assert.equal(result.data.type, 'other');
  const saved = operationsTransaction(createAdminSeed(), { operation: 'templateSave', data: result.data });
  const record = saved.changes.find(change => change.collection === 'modelTemplates').record;
  assert.equal(record.type, 'other');
  assert.deepEqual(record.profile.tasks, tasks);
  assert.equal(record.capabilities.context, 1024);
});

test('invalid parameter JSON, enum, dates, type tasks and numeric bounds block individual rows', () => {
  for (const values of [{ '默认参数': '[]' }, { '默认参数': '{"temperature":1}' }, { '支持的参数': 'temperature', '默认参数': '{' }, { '模型发布日期': '2026-02-30' }, { '流式响应': '是' }, { '上下文长度（Token）': -1 }, { '上下文长度（Token）': 10, '最大输出 Token 数（Token）': 20 }, { '参数量（B）': 0 }, { '参数量（B）': 1, '激活参数（B）': 2 }, { '模型类型': '多模态', '支持任务': '文生图' }, { '输入模态': '文件' }]) {
    assert.equal(validate(values)[0].status, 'error', JSON.stringify(values));
  }
});

test('bulk model materials use the same summary and tag limits as manual entry', () => {
  const tags = ['标'.repeat(50), ...Array.from({ length: 19 }, (_, index) => `标签${index + 1}`)];
  const [valid] = validate({ '模型中文简介': '中'.repeat(5000), '模型英文简介': 'e'.repeat(5000), '模型标签': tags.join('、') });
  assert.equal(valid.status, 'ready', valid.message);
  assert.equal(valid.data.description.length, 5000);
  assert.equal(valid.data.profile.descriptionEn.length, 5000);
  assert.deepEqual(valid.data.profile.tags, tags);
  for (const [label, value] of [
    ['模型中文简介', '中'.repeat(5001)], ['模型英文简介', 'e'.repeat(5001)],
    ['模型标签', [...tags, '额外标签'].join('、')], ['模型标签', '标'.repeat(51)],
  ]) {
    const [invalid] = validate({ [label]: value });
    assert.equal(invalid.status, 'error', label);
    assert(invalid.message.includes(label), invalid.message);
  }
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

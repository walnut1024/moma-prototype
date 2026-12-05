import { MAX_SITE_TEXT } from './site-config.mjs';

export const MAX_PORTAL_DESCRIPTION = 160;

const text = (label, maxLength = MAX_SITE_TEXT, { multiline = false, required = false } = {}) =>
  ({ kind: 'text', label, maxLength, multiline, required });
const description = label => text(label, MAX_PORTAL_DESCRIPTION, { multiline: true });
const contentFields = { title: text('标题', MAX_SITE_TEXT, { required: true }), description: description('描述') };
const rows = (label, fields = contentFields, layouts) => ({ kind: 'rows', label, maxRows: 8, fields, layouts });

export const portalRegionFields = {
  primaryLabel: text('主按钮文案'),
  servicesTitle: text('服务区标题'),
  capabilitiesTitle: text('平台能力标题'),
  capabilitiesIntro: description('平台能力说明'),
  capabilities: rows('能力卡片'),
  advantagesTitle: text('平台优势标题'),
  advantages: rows('优势卡片'),
  scenariosTitle: text('应用场景标题'),
  scenariosIntro: description('应用场景说明'),
  scenarios: rows('场景', {
    ...contentFields,
    examples: { kind: 'examples', label: '典型任务', maxLength: MAX_PORTAL_DESCRIPTION, maxRows: 4 },
    service: { kind: 'service', label: '关联服务入口' },
  }),
  finalTitle: text('底部行动区标题'),
  finalDescription: description('底部行动区说明'),
  searchPlaceholder: { ...text('搜索框提示语'), layouts: ['catalog'] },
  modelsCategory: { ...text('模型与体验分类名称'), layouts: ['catalog'] },
  accessCategory: { ...text('开发接入分类名称'), layouts: ['catalog'] },
  accountCategory: { ...text('用量与订购分类名称'), layouts: ['catalog'] },
  trials: rows('体验任务', {
    title: contentFields.title,
    prompt: text('输入示例', 320, { multiline: true, required: true }),
  }, ['playground']),
  plansTitle: { ...text('套餐指引标题'), layouts: ['catalog'] },
  planItems: rows('选购要点', contentFields, ['catalog']),
};

function isRecord(value) {
  if (!value || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function cleanText(value, field) {
  if (typeof value !== 'string') return null;
  const result = value.trim();
  if (result.length > field.maxLength || field.required && !result) return null;
  return result;
}

function normalizeRowValue(value, field, services) {
  if (field.kind === 'text') {
    return cleanText(value === undefined ? '' : value, field);
  }
  if (field.kind === 'service') {
    return value === undefined || value === '' ? '' :
      typeof value === 'string' && Object.hasOwn(services, value) ? value : null;
  }
  const examples = value === undefined ? [] : value;
  if (!Array.isArray(examples) || examples.length > field.maxRows) return null;
  const normalized = Array.from(examples, example => cleanText(example, field));
  return normalized.includes(null) ? null : normalized.filter(Boolean);
}

function normalizeRows(value, field, services) {
  if (!Array.isArray(value) || value.length > field.maxRows) return null;
  const normalized = [];
  for (const row of value) {
    if (!isRecord(row) || Object.keys(row).some(key => !Object.hasOwn(field.fields, key))) return null;
    const fields = Object.entries(field.fields).map(([key, entry]) => [key, normalizeRowValue(row[key], entry, services)]);
    if (fields.some(([, entry]) => entry === null)) return null;
    normalized.push(Object.fromEntries(fields));
  }
  return normalized;
}

export function normalizePortalRegions(value, resolveLayout, services, savedLayout) {
  if (!isRecord(value)) return null;
  const entries = [];
  for (const [layout, region] of Object.entries(value)) {
    const displayLayout = resolveLayout(layout);
    if (!displayLayout || !isRecord(region)) return null;
    const result = {};
    for (const [key, input] of Object.entries(region)) {
      if (!Object.hasOwn(portalRegionFields, key)) return null;
      const field = portalRegionFields[key];
      if (field.layouts && !field.layouts.includes(displayLayout)) return null;
      const clean = field.kind === 'rows' ? normalizeRows(input, field, services) : cleanText(input, field);
      if (clean === null) return null;
      result[key] = clean;
    }
    const priority = layout === savedLayout ? 2 : layout === displayLayout ? 1 : 0;
    entries.push({ displayLayout, result, priority });
  }
  const normalized = {};
  // Prefer the content of the selected layout when retiring overlapping layouts.
  for (const { displayLayout, result } of entries.sort((first, second) => first.priority - second.priority)) {
    normalized[displayLayout] = { ...normalized[displayLayout], ...result };
  }
  return normalized;
}

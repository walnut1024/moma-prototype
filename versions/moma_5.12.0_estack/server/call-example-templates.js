import { callExampleTemplateDefinitions, chatCompletionSnippets, exampleGatewayFormat, normalizeCallExampleTemplateName,
  optionalCallExampleLanguages, upstreamVideoTemplates } from '../src/admin-v2/call-example-snippets.mjs';
import { isUpstreamExample } from '../src/admin-v2/call-example-formats.mjs';
import { readPublishedSiteSetting, savePublishedSiteSetting } from './site-settings.js';

const templateNamespace = 'call-template:';
const customTemplatePrefix = 'custom-';
const customTemplatePattern = /^custom-[0-9a-f]{64}$/;
const templateKey = id => templateNamespace + id;
const snippetKey = (id, language) => templateKey(id) + ':' + language;
const publicTemplate = callExampleTemplateDefinitions.find(template => template.id === 'openai-chat');
const optionalSnippets = optionalCallExampleLanguages.map(language => ({ language, code: '' }));
const emptySnippets = [...chatCompletionSnippets.map(({ language }) => ({ language, code: '' })), ...optionalSnippets];
const builtInTemplates = new Map([...callExampleTemplateDefinitions, ...upstreamVideoTemplates].map(template => [template.id, template]));
const fail = (status, code, message) => { throw Object.assign(new Error(message), { status, code }); };

// Count each card once, including drafts, hidden cards and cards derived from services.
const templateReferences = `
  SELECT link.key AS cardId, link.value AS templateId
    FROM model_workspace w, json_each(w.meta_json, '$.modelData.marketCallExampleTemplateIds') link WHERE w.id=1
  UNION
  SELECT link.key, extra.value
    FROM model_workspace w, json_each(w.meta_json, '$.modelData.marketAdditionalCallExampleTemplateIds') link,
      json_each(link.value) extra WHERE w.id=1`;

async function readTemplateSettings(db, prefix) {
  const { results } = await db.prepare('SELECT kind,payload_json FROM simulation_records WHERE kind GLOB ? AND id=?')
    .bind(prefix + '*', 'published').all();
  return new Map(results.map(({ kind, payload_json }) => [kind, JSON.parse(payload_json)]));
}

function readSnippets(settings, template) {
  const snippets = template.snippets ? [...template.snippets, ...optionalSnippets] : emptySnippets;
  return snippets.map(({ language, code }) => {
    const saved = settings.get(snippetKey(template.id, language));
    return { language, code: saved?.code ?? code, revision: saved?.revision ?? 0 };
  });
}

function customTemplates(settings) {
  return Array.from(settings, ([key, value]) => {
    const id = key.slice(templateNamespace.length);
    return customTemplatePattern.test(id) ? { id, protocol: value.protocol, mode: value.mode, custom: true } : null;
  }).filter(Boolean);
}

function templateSummary(settings, template, referenceCount = 0) {
  const { id, protocol, mode, custom } = template;
  return { id, protocol, mode, ...(custom && { custom, referenceCount }), snippets: readSnippets(settings, template) };
}

export async function readPublicCallExampleScenarios(db, templateIds, templateLanguages = {}, { skipUpstream = false, protocols } = {}) {
  const compatible = template => !protocols || protocols.includes(exampleGatewayFormat(template.protocol)?.id);
  const ids = templateIds.length ? templateIds : protocols
    ? callExampleTemplateDefinitions.filter(compatible).map(template => template.id)
    : [publicTemplate.id];
  if (!ids.length) return [];
  if (ids.some(id => !builtInTemplates.has(id) && !customTemplatePattern.test(id))) return null;
  // Read the selected scenarios and their language revisions in a single snapshot.
  const keys = ids.flatMap(id => [templateKey(id), ...emptySnippets.map(({ language }) => snippetKey(id, language))]);
  const { results } = await db.prepare('SELECT kind,payload_json FROM simulation_records WHERE kind IN (SELECT value FROM json_each(?)) AND id=?')
    .bind(JSON.stringify(keys), 'published').all();
  const settings = new Map(results.map(({ kind, payload_json }) => [kind, JSON.parse(payload_json)]));
  const scenarios = [];
  for (const id of ids) {
    const builtIn = builtInTemplates.get(id);
    const template = builtIn || settings.get(templateKey(id));
    if (!template) return null;
    if (isUpstreamExample(template.protocol)) {
      if (skipUpstream) continue;
      return null;
    }
    if (!compatible(template)) continue;
    const languages = templateLanguages[id];
    const templates = readSnippets(settings, { ...template, id })
      .filter(({ language, code }) => code.trim() && (!languages || languages.includes(language)));
    if (templates.length) scenarios.push({ protocol: template.protocol, mode: template.mode, custom: !builtIn, templates });
  }
  return scenarios;
}

export async function readCallExampleTemplate(db, id) {
  const builtIn = builtInTemplates.get(id);
  if (builtIn) return builtIn;
  if (typeof id !== 'string' || !customTemplatePattern.test(id)) return null;
  const setting = await readPublishedSiteSetting(db, templateKey(id));
  return setting && { id, protocol: setting.protocol, mode: setting.mode, custom: true };
}

export async function readCallExampleTemplates(db) {
  const [settings, references] = await Promise.all([
    readTemplateSettings(db, templateNamespace),
    db.prepare(`SELECT templateId, COUNT(*) AS count FROM (${templateReferences}) GROUP BY templateId`).all(),
  ]);
  const counts = new Map(references.results.map(row => [row.templateId, row.count]));
  const protocolLabels = new Map();
  // Keep linked and edited provider templates accessible to their administrators.
  const retained = upstreamVideoTemplates.filter(({ id }) => counts.has(id) ||
    emptySnippets.some(({ language }) => settings.has(snippetKey(id, language))));
  return [...callExampleTemplateDefinitions, ...retained, ...customTemplates(settings)].map(template => {
    const key = normalizeCallExampleTemplateName(template.protocol);
    if (!protocolLabels.has(key)) protocolLabels.set(key, template.protocol);
    return templateSummary(settings, { ...template, protocol: protocolLabels.get(key) }, counts.get(template.id));
  });
}

export async function createCallExampleTemplate(db, protocol, mode) {
  if (isUpstreamExample(protocol)) fail(400, 'INVALID_INPUT', '请选择对外接口格式');
  const protocolKey = normalizeCallExampleTemplateName(protocol);
  const modeKey = normalizeCallExampleTemplateName(mode);
  const isMatchingProtocol = template => normalizeCallExampleTemplateName(template.protocol) === protocolKey;
  const settings = await readTemplateSettings(db, templateKey(customTemplatePrefix));
  const templates = [...callExampleTemplateDefinitions, ...customTemplates(settings)];
  if (templates.some(template =>
    isMatchingProtocol(template) && normalizeCallExampleTemplateName(template.mode) === modeKey)) return null;

  // A new template must not accept stale edits or deletion requests for a previous template of the same name.
  const nameKey = JSON.stringify([protocolKey, modeKey]);
  const id = customTemplatePrefix + Array.from(crypto.getRandomValues(new Uint8Array(32)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  const existing = templates.find(isMatchingProtocol);
  const label = existing?.protocol ?? protocol;
  const saved = await db.prepare(`
    INSERT INTO simulation_records(kind,id,payload_json)
    SELECT ?, 'published', ? WHERE NOT EXISTS (
      SELECT 1 FROM simulation_records WHERE kind GLOB ? AND id='published' AND json_extract(payload_json,'$.nameKey')=?
    ) RETURNING kind
  `).bind(templateKey(id), JSON.stringify({ protocol: label, mode, revision: 1, nameKey }),
    templateKey(customTemplatePrefix) + '*', nameKey).first();
  return saved && templateSummary(settings, { id, protocol: label, mode, custom: true });
}

export async function deleteCallExampleTemplate(db, id, expectedRevisions) {
  if (builtInTemplates.has(id)) fail(409, 'BUILTIN_TEMPLATE', '内置模板不能删除');
  if (!customTemplatePattern.test(id)) fail(404, 'TEMPLATE_NOT_FOUND', '调用模板不存在');
  if (!expectedRevisions || typeof expectedRevisions !== 'object' || Array.isArray(expectedRevisions) ||
    Object.keys(expectedRevisions).length !== emptySnippets.length || emptySnippets.some(({ language }) =>
      !Number.isSafeInteger(expectedRevisions[language]) || expectedRevisions[language] < 0)) {
    fail(400, 'INVALID_INPUT', '请核对所有语言的模板版本');
  }
  const key = templateKey(id);
  const [deleted] = await db.batch([
    db.prepare(`
      DELETE FROM simulation_records
      WHERE id='published' AND (kind=? OR kind GLOB ?)
        AND EXISTS (SELECT 1 FROM simulation_records WHERE kind=? AND id='published')
        AND NOT EXISTS (SELECT 1 FROM (${templateReferences}) WHERE templateId=?)
        AND NOT EXISTS (
          SELECT 1 FROM json_each(?) expected LEFT JOIN simulation_records saved
            ON saved.kind=? || ':' || expected.key AND saved.id='published'
          WHERE COALESCE(json_extract(saved.payload_json,'$.revision'), 0) <> expected.value
        )
      RETURNING kind
    `).bind(key, key + ':*', key, id, JSON.stringify(expectedRevisions), key),
    // Invalidate a card transaction that checked this template before deletion.
    db.prepare('UPDATE db_state SET commit_seq=commit_seq+1 WHERE id=1 AND changes()>0'),
  ]);
  if (deleted.results.length) return { deleted: true };
  const current = await db.prepare(`SELECT (SELECT COUNT(*) FROM (${templateReferences}) WHERE templateId=?) AS count
    FROM simulation_records WHERE kind=? AND id='published'`).bind(id, key).first();
  if (!current) fail(404, 'TEMPLATE_NOT_FOUND', '调用模板不存在');
  if (current.count) fail(409, 'TEMPLATE_IN_USE', '该模板已关联模型卡片，请先解除关联');
  fail(409, 'REVISION_CONFLICT', '调用模板已更新，请核对后再删除');
}

export async function saveCallExampleSnippet(db, template, language, code, expectedRevision) {
  const key = snippetKey(template.id, language);
  const revision = expectedRevision + 1;
  const saved = await savePublishedSiteSetting(db, key, { code, revision }, template.custom ? templateKey(template.id) : null);
  if (saved) return { language, ...saved };
  // A retry after losing a successful response must not increment the revision again.
  const current = await readPublishedSiteSetting(db, key);
  return current?.revision === revision && current.code === code ? { language, ...current } : null;
}

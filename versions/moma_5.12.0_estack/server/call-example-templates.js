import { callExampleTemplateDefinitions, chatCompletionSnippets, normalizeCallExampleTemplateName,
  optionalCallExampleLanguages } from '../src/admin-v2/call-example-snippets.mjs';
import { readPublishedSiteSetting, savePublishedSiteSetting } from './site-settings.js';

const templateNamespace = 'call-template:';
const customTemplatePrefix = 'custom-';
const customTemplatePattern = /^custom-[0-9a-f]{64}$/;
const templateKey = id => templateNamespace + id;
const snippetKey = (id, language) => templateKey(id) + ':' + language;
const publicTemplate = callExampleTemplateDefinitions.find(template => template.id === 'openai-chat');
const optionalSnippets = optionalCallExampleLanguages.map(language => ({ language, code: '' }));
const emptySnippets = [...chatCompletionSnippets.map(({ language }) => ({ language, code: '' })), ...optionalSnippets];
const builtInTemplates = new Map(callExampleTemplateDefinitions.map(template => [template.id, template]));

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

function templateSummary(settings, template) {
  const { id, protocol, mode, custom } = template;
  return { id, protocol, mode, ...(custom && { custom }), snippets: readSnippets(settings, template) };
}

export async function readPublicCallExampleSnippets(db, template = publicTemplate) {
  const settings = await readTemplateSettings(db, templateKey(template.id) + ':');
  return readSnippets(settings, template).filter(({ code }) => code);
}

export async function readCallExampleTemplate(db, id) {
  const builtIn = builtInTemplates.get(id);
  if (builtIn) return builtIn;
  if (typeof id !== 'string' || !customTemplatePattern.test(id)) return null;
  const setting = await readPublishedSiteSetting(db, templateKey(id));
  return setting && { id, protocol: setting.protocol, mode: setting.mode, custom: true };
}

export async function readCallExampleTemplates(db) {
  const settings = await readTemplateSettings(db, templateNamespace);
  const protocolLabels = new Map();
  return [...callExampleTemplateDefinitions, ...customTemplates(settings)].map(template => {
    const key = normalizeCallExampleTemplateName(template.protocol);
    if (!protocolLabels.has(key)) protocolLabels.set(key, template.protocol);
    return templateSummary(settings, { ...template, protocol: protocolLabels.get(key) });
  });
}

export async function createCallExampleTemplate(db, protocol, mode) {
  const protocolKey = normalizeCallExampleTemplateName(protocol);
  const modeKey = normalizeCallExampleTemplateName(mode);
  const isMatchingProtocol = template => normalizeCallExampleTemplateName(template.protocol) === protocolKey;
  if (callExampleTemplateDefinitions.some(template =>
    isMatchingProtocol(template) && normalizeCallExampleTemplateName(template.mode) === modeKey)) return null;

  const names = new TextEncoder().encode(JSON.stringify([protocolKey, modeKey]));
  const id = customTemplatePrefix + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', names)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  const settings = await readTemplateSettings(db, templateKey(customTemplatePrefix));
  const existing = callExampleTemplateDefinitions.find(isMatchingProtocol) || customTemplates(settings).find(isMatchingProtocol);
  const label = existing?.protocol ?? protocol;
  const saved = await savePublishedSiteSetting(db, templateKey(id), { protocol: label, mode, revision: 1 });
  return saved && templateSummary(settings, { id, protocol: label, mode, custom: true });
}

export async function saveCallExampleSnippet(db, template, language, code, expectedRevision) {
  const key = snippetKey(template.id, language);
  const revision = expectedRevision + 1;
  const saved = await savePublishedSiteSetting(db, key, { code, revision });
  if (saved) return { language, ...saved };
  // A retry after losing a successful response must not increment the revision again.
  const current = await readPublishedSiteSetting(db, key);
  return current?.revision === revision && current.code === code ? { language, ...current } : null;
}

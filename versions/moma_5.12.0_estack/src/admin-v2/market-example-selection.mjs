import { workbenchProtocolLabel } from './workbench-protocol.js';
import { isUpstreamExample } from './call-example-formats.mjs';

// Map order is the display order. A null value follows all languages with code.
export function savedExamples(row) {
  return new Map((row.callExampleTemplateIds || []).map(id => [id, row.callExampleLanguages?.[id] ?? null]));
}

export function examplePayload(selection) {
  return {
    templateIds: [...selection.keys()],
    templateLanguages: Object.fromEntries([...selection].filter(([, languages]) => languages !== null)),
  };
}

export function sameExamples(left, right) {
  const ids = [...right.keys()];
  return left.size === right.size && [...left].every(([id, languages], index) => {
    if (id !== ids[index]) return false;
    const other = right.get(id);
    if (!languages || !other) return languages === other;
    return languages.length === other.length && languages.every(language => other.includes(language));
  });
}

export function exampleCheckState(items) {
  const count = items.reduce((sum, item) => sum + item.visible.length, 0);
  const selected = items.reduce((sum, item) => sum + item.visible.filter(language => item.selected.includes(language)).length, 0);
  return { checked: count > 0 && selected === count, indeterminate: selected > 0 && selected < count, empty: !count };
}

export function toggleExamples(selection, items, checked) {
  const next = new Map(selection);
  for (const { id, languages, visible } of items) {
    if (!visible.length) continue;
    const current = next.has(id) ? next.get(id) ?? languages : [];
    const selected = languages.filter(language => visible.includes(language) ? checked : current.includes(language));
    if (!selected.length) next.delete(id);
    else next.set(id, selected.length === languages.length ? null : selected);
  }
  return next;
}

const normalize = value => value.normalize('NFKC').trim().toLowerCase();

export function exampleView(templates, selection, search, t) {
  const query = normalize(search);
  const groups = new Map();
  const available = new Map();
  let total = 0;
  for (const { id, protocol, mode, custom, snippets } of templates) {
    if (isUpstreamExample(protocol)) continue;
    const label = custom ? mode : t(mode);
    const languages = snippets.filter(item => item.code.trim()).map(item => item.language);
    const saved = selection.get(id);
    const selected = saved === null ? languages : languages.filter(language => saved?.includes(language));
    total += selected.length;
    available.set(id, { languages, selected });

    const name = workbenchProtocolLabel(protocol);
    const matches = [name, protocol].some(value => normalize(value + ' ' + label).includes(query));
    const visible = matches ? languages : languages.filter(language => normalize(t(language)).includes(query));
    if (!matches && !visible.length) continue;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push({ id, protocol: name, mode: label, custom, languages, selected, visible });
  }
  const valid = new Map();
  let invalid = false;
  for (const [id, saved] of selection) {
    const item = available.get(id);
    if (!item?.selected.length || (saved && saved.length !== item.selected.length)) invalid = true;
    if (item?.selected.length) valid.set(id, item.selected.length === item.languages.length ? null : item.selected);
  }
  const rows = [...groups].sort(([a], [b]) => a.localeCompare(b, 'en')).flatMap(([, items]) =>
    items.map((item, index) => ({ ...item, group: index === 0 ? items : null })));
  return { rows, valid, invalid, total };
}

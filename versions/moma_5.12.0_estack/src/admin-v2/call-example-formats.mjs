import { ALL_API_FORMATS, GATEWAY_FORMATS, isGatewayFormat } from './api-formats.js';
import { normalizeCallExampleTemplateName, upstreamVideoTemplates } from './call-example-snippets.mjs';
import { workbenchProtocolLabel } from './workbench-protocol.js';

const key = protocol => normalizeCallExampleTemplateName(workbenchProtocolLabel(protocol));

const upstreamNames = new Set([
  ...ALL_API_FORMATS.filter(({ id }) => id !== 'rerank' && !isGatewayFormat(id)).flatMap(({ name, label, id }) => [name, label, id]),
  ...upstreamVideoTemplates.map(({ protocol }) => protocol),
].map(normalizeCallExampleTemplateName));

export const isUpstreamExample = protocol => upstreamNames.has(normalizeCallExampleTemplateName(protocol));

export function callExampleFormats(templates) {
  const formats = new Map(GATEWAY_FORMATS.map(({ label, name }) =>
    [key(name), { protocol: label, name, scenarios: [] }]));
  for (const template of templates) {
    const { protocol } = template;
    const id = key(protocol);
    if (!formats.has(id)) formats.set(id, { protocol, name: workbenchProtocolLabel(protocol), scenarios: [] });
    const format = formats.get(id);
    // The API checks uniqueness using the saved protocol text and scenario name.
    if (!format.scenarios.length) format.protocol = protocol;
    format.scenarios.push(template);
  }
  return [...formats.values()];
}

export function findExampleFormat(formats, protocol) {
  const id = key(protocol);
  return formats.find(format => key(format.name) === id);
}

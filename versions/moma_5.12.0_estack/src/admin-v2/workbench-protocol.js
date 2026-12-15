import { ALL_API_FORMATS, API_FORMATS, formatForId } from './api-formats.js';

export const PROTOCOL_ENDPOINT_LABEL = '接口格式及接口端点';

export function protocolSelectOptions(t, options = API_FORMATS) {
  const groups = Map.groupBy(options, format => format.group);
  return Array.from(groups, ([group, formats]) => ({
    label: t(group), children: formats.map(({ id, name }) => ({ value: id, label: name })),
  }));
}

const protocolNames = new Map([
  ...ALL_API_FORMATS.map(({ label, name }) => [label, name]),
  ['OpenAI Chat', formatForId('openai').name],
  ['OpenAI 兼容 API（Chat Completions）', formatForId('openai').name],
  ['OpenAI 兼容 API（Responses）', formatForId('openai-responses').name],
  ['Anthropic Messages API', formatForId('anthropic').name],
  ['Ark Video', formatForId('ark-video').name],
  ['MiniMax Video', formatForId('minimax-video').name],
]);

export const workbenchProtocolLabel = protocol => protocolNames.get(protocol) || protocol;

export function protocolAndEndpoint(protocol, address) {
  const label = workbenchProtocolLabel(protocol) || '—';
  try {
    const url = new URL(address);
    return label + '：' + url.pathname.replace('%7Bmodel%7D', '{model}');
  } catch {
    return label + '：—';
  }
}

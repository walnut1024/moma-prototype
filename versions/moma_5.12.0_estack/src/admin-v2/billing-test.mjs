import { tariffMeteringDetails } from './tariff-metering.js';

const deepSeekService = { id: 'model-service-demo-deepseek', name: 'DeepSeek V3.2', callId: 'deepseek-v3.2' };
const qwenService = { id: 'model-service-demo-qwen', name: 'Qwen3 32B', callId: 'qwen3-32b' };
const glmService = { id: 'model-service-demo-glm', name: 'GLM-4.5', callId: 'glm-4.5' };

const launchService = (name, callId) => ({ id: `model-service-demo-${callId}`, name, callId });

const textLaunchServices = [
  ['DeepSeek R1', 'deepseek-r1'],
  ['Qwen3 14B', 'qwen3-14b'],
  ['GLM-4.6', 'glm-4.6'],
  ['Kimi K2 Instruct', 'kimi-k2-instruct'],
  ['MiniMax M2', 'minimax-m2'],
].map(([name, callId]) => launchService(name, callId));

function meter(id, label, quoteUnit, yuan) {
  const { baseUnit, multiplier } = tariffMeteringDetails({ kind: 'unit', name: quoteUnit });
  return { id, label, unit: baseUnit, multiplier, priceMicros: Math.round(yuan * 1_000_000) };
}

const videoOutput = yuan => meter('video-output', '视频输出时长', '秒', yuan);
const imageOutput = yuan => meter('image-output', '图像输出', '张', yuan);
const speechCharacters = yuan => meter('speech-characters', '语音合成字符数', '万字符', yuan);

// These prices and quantities are for the billing test prototype.
const mediaLaunchExamples = [
  ['Wan3.0 Video', 'wan3.0-video', [videoOutput(0.8)], [[5], [10], [5]]],
  ['Qwen Image 3.0 Pro', 'qwen-image-3.0-pro', [imageOutput(0.16)], [[2], [4], [1]]],
  ['Qwen Audio 3.0 TTS Flash', 'qwen-audio-3.0-tts-flash', [speechCharacters(2)], [[360], [840], [120]]],
  ['HappyHorse 1.1 T2V', 'happyhorse-1.1-t2v', [videoOutput(0.65)], [[5], [10], [5]]],
  ['HappyHorse 1.1 I2V', 'happyhorse-1.1-i2v', [videoOutput(0.72)], [[5], [5], [10]]],
  ['MiniMax H3', 'minimax-h3', [
    meter('video-input', '视频输入时长', '秒', 0.2), videoOutput(0.9),
  ], [[4, 5], [8, 10], [5, 5]]],
  ['Wan2.7 Image Pro', 'wan2.7-image-pro', [
    meter('image-input', '图像输入', '张', 0.04), imageOutput(0.18),
  ], [[2, 1], [3, 2], [1, 2]]],
  ['FLUX.1 Dev', 'FLUX.1-dev', [imageOutput(0.12)], [[1], [2], [1]]],
  ['Qwen Image 2.1 Turbo', 'qwen-image-2.1-turbo', [imageOutput(0.09)], [[1], [3], [2]]],
  ['Qwen Audio 3.0 TTS Plus', 'qwen-audio-3.0-tts-plus', [speechCharacters(3.5)], [[460], [218], [960]]],
  ['CosyVoice v3.5 Plus', 'cosyvoice-v3.5-plus', [speechCharacters(3)], [[240], [520], [1050]]],
  ['SenseVoice Small', 'SenseVoiceSmall', [
    meter('audio-input', '音频输入时长', '分钟', 0.06),
  ], [[42.5], [95], [18]]],
].map(([name, callId, meters, quantities]) => ({
  service: launchService(name, callId), price: { version: 'v1', meters }, quantities,
}));

export const billingTestServices = [
  qwenService, glmService, deepSeekService,
  ...mediaLaunchExamples.map(({ service }) => service), ...textLaunchServices,
];

export const billingTestKeys = [
  { id: 'key-demo-ops-01', secretPreview: 'sk-demo-*****a17c' },
  { id: 'key-demo-sandbox-02', secretPreview: 'sk-demo-*****b28d' },
];

const cny = micros => micros == null ? null : { micros, currency: 'CNY' };

const tokenPrice = (version, input, output, cached) => ({
  version, meters: [
    meter('input', '输入 Token', '百万 Token', input),
    meter('output', '输出 Token', '百万 Token', output),
    meter('cached', '缓存读取 Token', '百万 Token', cached),
  ],
});
const deepseekPriceV1 = tokenPrice('v1', 2, 8, 1);
const deepseekPriceV2 = tokenPrice('v2', 3, 8, 1);
const qwenPriceV1 = tokenPrice('v1', 2, 6, 1);
const glmPriceV1 = tokenPrice('v1', 3, 11, 1);

function sample(requestId, minutesAgo, quantities, price, bill = {}) {
  const request = { id: requestId, requestId, minutesAgo };
  if (!price) return { ...request, usage: null, items: [], expectedVersion: null, actualVersion: null,
    expected: null, actual: null, delta: null, status: 'not-billable' };

  const actualVersion = bill ? bill.version ?? price.version : null;
  const items = price.meters.map(({ id, label, unit, multiplier, priceMicros }, index) => {
    const estimatedQuantity = quantities[index];
    const estimatedMicros = Math.ceil(estimatedQuantity * priceMicros / multiplier);
    const booked = bill ? bill.items?.[id] ?? { quantity: estimatedQuantity, micros: estimatedMicros } : null;
    return { id, label, unit, estimatedQuantity, actualQuantity: booked?.quantity ?? null,
      expected: cny(estimatedMicros), actual: cny(booked?.micros),
      delta: booked ? cny(booked.micros - estimatedMicros) : null };
  });
  const expectedMicros = items.reduce((total, item) => total + item.expected.micros, 0);
  const actualMicros = bill ? items.reduce((total, item) => total + item.actual.micros, 0) : null;
  const matches = actualVersion === price.version && items.every(item =>
    item.estimatedQuantity === item.actualQuantity && item.delta?.micros === 0);
  return { ...request, items, expectedVersion: price.version, actualVersion,
    expected: cny(expectedMicros), actual: cny(actualMicros), delta: bill ? cny(actualMicros - expectedMicros) : null,
    status: !bill ? 'pending' : matches ? 'matched' : 'difference' };
}

function tokenSample(requestId, minutesAgo, [input, output, cached], price, bill) {
  return { ...sample(requestId, minutesAgo, [input - cached, output, cached], price, bill),
    usage: { input, output, cached } };
}

function repricingSample(requestId, minutesAgo, usage, bill) {
  const price = minutesAgo <= 60 ? deepseekPriceV2 : deepseekPriceV1;
  return tokenSample(requestId, minutesAgo, usage, price, bill);
}

const repricing = [
  repricingSample('req-billing-012', 42 * 60, [1080, 260, 0]),
  repricingSample('req-billing-011', 33 * 60, [1600, 310, 800],
    { items: { output: { quantity: 308, micros: 2464 } } }),
  repricingSample('req-billing-001', 152, [980, 384, 0]),
  repricingSample('req-billing-002', 138, [1240, 256, 512]),
  repricingSample('req-billing-003', 117, [1100, 400, 0]),
  repricingSample('req-billing-004', 56, [1250, 360, 0]),
  repricingSample('req-billing-005', 48, [1280, 320, 640]),
  repricingSample('req-billing-006', 39, [1000, 500, 0],
    { version: 'v1', items: { input: { quantity: 1000, micros: 2000 } } }),
  repricingSample('req-billing-007', 30, [850, 210, 0]),
  repricingSample('req-billing-008', 21, [1150, 290, 0]),
  repricingSample('req-billing-009', 13, [900, 160, 0], null),
  sample('req-billing-010', 6, null, null),
  ...Array.from({ length: 20 }, (_, index) => repricingSample(
    `req-billing-${String(index + 13).padStart(3, '0')}`, 180 + index * 41,
    [900 + (index % 7) * 120, 180 + (index % 5) * 44, index % 4 === 0 ? 320 : 0],
  )),
];

const qwenSandbox = [
  tokenSample('req-launch-001', 19, [1320, 318, 0], qwenPriceV1),
  tokenSample('req-launch-002', 12, [880, 240, 0], qwenPriceV1),
  tokenSample('req-launch-003', 8, [1064, 300, 0], qwenPriceV1),
];

const qwenLaunch = Array.from({ length: 12 }, (_, index) => tokenSample(
  `req-batch-qwen-${String(index + 1).padStart(3, '0')}`, 5 + index * 7,
  [820 + index * 48, 180 + (index % 4) * 42, index % 3 === 0 ? 280 : 0], qwenPriceV1,
));

const glmLaunch = [
  tokenSample('req-batch-glm-001', 35, [1540, 420, 0], glmPriceV1),
  tokenSample('req-batch-glm-002', 24, [1200, 310, 400], glmPriceV1),
  tokenSample('req-batch-glm-003', 16, [940, 256, 0], glmPriceV1),
  tokenSample('req-batch-glm-004', 7, [1380, 360, 0], glmPriceV1, null),
];

const deepSeekLaunch = [
  tokenSample('req-batch-deepseek-001', 46, [1030, 235, 0], deepseekPriceV1),
  tokenSample('req-batch-deepseek-002', 33, [1680, 390, 640], deepseekPriceV1),
  tokenSample('req-batch-deepseek-003', 22, [940, 268, 0], deepseekPriceV1),
  tokenSample('req-batch-deepseek-004', 11, [1240, 312, 320], deepseekPriceV1,
    { items: { input: { quantity: 1240, micros: 2480 } } }),
];

const additionalTextRequests = textLaunchServices.map(({ id, callId }, modelIndex) => {
  const price = tokenPrice('v1', 2 + modelIndex % 5, 6 + modelIndex % 7, 1);
  const rows = Array.from({ length: 4 + modelIndex % 5 }, (_, requestIndex) => {
    const requestId = `req-batch-${callId}-${String(requestIndex + 1).padStart(3, '0')}`;
    const minutesAgo = 4 + modelIndex % 7 + requestIndex * (8 + modelIndex % 3);
    const usage = [760 + modelIndex * 32 + requestIndex * 57, 146 + modelIndex * 7 + requestIndex * 33,
      requestIndex % 3 === 1 ? 320 : 0];
    const bill = modelIndex % 6 === 2 && requestIndex === 0 ? null : undefined;
    return tokenSample(requestId, minutesAgo, usage, price, bill);
  });
  return { example: 'launch', serviceId: id, keyId: billingTestKeys[0].id, rows };
});

const mediaLaunchRequests = mediaLaunchExamples.map(({ service, price, quantities }, modelIndex) => ({
  example: 'launch', serviceId: service.id, keyId: billingTestKeys[0].id,
  rows: quantities.map((usage, index) => {
    const requestId = `req-batch-${service.callId}-${String(index + 1).padStart(3, '0')}`;
    const bill = service.callId === 'wan3.0-video' && index === 0
      ? { items: { 'video-output': { quantity: 6, micros: 4_800_000 } } } : undefined;
    return sample(requestId, 6 + modelIndex % 4 + index * 11, usage, price, bill);
  }),
}));

export const billingTestRequestLimits = [10, 20, 30];

const exampleDefaults = {
  keyId: billingTestKeys[0].id,
  period: '24h',
  requestLimit: billingTestRequestLimits[0],
};

export const billingTestExamples = {
  launch: { ...exampleDefaults, example: 'launch', serviceIds: billingTestServices.map(({ id }) => id) },
  repricing: { ...exampleDefaults, example: 'repricing', serviceIds: [deepSeekService.id] },
};

const exampleRequests = [
  { example: 'repricing', serviceId: deepSeekService.id, keyId: billingTestKeys[0].id, rows: repricing },
  { example: 'launch', serviceId: qwenService.id, keyId: billingTestKeys[0].id, rows: qwenLaunch },
  { example: 'launch', serviceId: qwenService.id, keyId: billingTestKeys[1].id, rows: qwenSandbox },
  { example: 'launch', serviceId: glmService.id, keyId: billingTestKeys[0].id, rows: glmLaunch },
  { example: 'launch', serviceId: deepSeekService.id, keyId: billingTestKeys[0].id, rows: deepSeekLaunch },
  ...mediaLaunchRequests,
  ...additionalTextRequests,
];

const hour = 3_600_000;
const periodHours = { '1h': 1, '24h': 24, '48h': 48 };

export function billingTestWindow({ period = '24h', start, end }, now = Date.now()) {
  if (period === 'custom') {
    return Number.isFinite(start) && Number.isFinite(end) && start <= end && end <= now && end - start <= 48 * hour
      ? { start, end } : null;
  }
  return Object.hasOwn(periodHours, period) ? { start: now - periodHours[period] * hour, end: now } : null;
}

function recentRequests(rows, window, now, requestLimit) {
  return rows.flatMap(({ minutesAgo, ...row }) => {
    const time = now - minutesAgo * 60_000;
    if (row.actual == null || time < window.start || time > window.end) return [];
    return [{ ...row, createdAt: new Date(time).toISOString(),
      billingPeriod: new Date(time + 8 * hour).toISOString().slice(0, 7) }];
  }).sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, requestLimit);
}

export function billingTestResults(filters, now = Date.now()) {
  const { example, serviceIds, keyId, requestLimit = exampleDefaults.requestLimit } = filters;
  const window = billingTestWindow(filters, now);
  if (!window || !billingTestRequestLimits.includes(requestLimit)) return [];

  return [...new Set(serviceIds)].flatMap(serviceId => {
    const service = billingTestServices.find(item => item.id === serviceId);
    if (!service) return [];

    const scenario = exampleRequests.find(item => item.example === example && item.serviceId === serviceId && item.keyId === keyId);
    const requests = recentRequests(scenario?.rows ?? [], window, now, requestLimit);
    const counts = { matched: 0, difference: 0 };
    for (const { status } of requests) counts[status] += 1;

    const outcome = counts.difference > 0 ? 'failed'
      : counts.matched > 0 ? 'passed' : 'no-samples';
    return [{ service, requests, counts, outcome }];
  });
}


import { flash, glm, idb } from './customer-analysis-demo.js';
import { splitObservationVolume } from './customer-detail-demo.js';
import { ROUTING_STRATEGIES } from './service-routing-strategies.mjs';

export const refreshMs = 5000;
export const observationMinutes = 5;
export const thirdPartyDemoTenantId = 'demo-11';

const clusterSpecs = [
  { id: 'jinan', name: '济南 B300 集群', gateway: 'VIP', model: glm, registered: true, capacity: 390000000,
    instances: [
      { id: 'b300-01', name: '智算-济南-B300-01', gpu: 'nvidia-b300', cards: 72, capacity: 135000000 },
      { id: 'b300-02', name: '智算-济南-B300-02', gpu: 'nvidia-b300', cards: 72, capacity: 135000000 },
      { id: 'b300-03', name: '智算-济南-B300-03', gpu: 'nvidia-b300', cards: 64, capacity: 120000000 },
    ] },
  { id: 'shanghai', name: '上海 H100 / H200 集群', gateway: 'VIP', model: flash, registered: true, capacity: 616000000,
    instances: [
      { id: 'h100-01', name: '智算-上海-H100-01', gpu: 'nvidia-h100', cards: 64, capacity: 280000000 },
      { id: 'h200-01', name: '智算-上海-H200-01', gpu: 'nvidia-h200', cards: 64, capacity: 336000000 },
    ] },
  { id: 'ali-flash', name: '阿里云', model: idb, tag: '服务商' },
  { id: 'ali-glm', name: '阿里云', model: glm, tag: '服务商' },
  { id: 'unknown', name: '未知集群', model: '', tag: '未归属' },
];
const frames = [
  [346150000, 42872400, 41200, .3434, .3722, .58],
  [352630100, 49613500, 42480, .3512, .3821, .61],
  [387268400, 46314900, 44810, .3443, .3911, .54],
  [394820900, 37844600, 43920, .3486, .3642, .56],
  [338860400, 54103300, 40910, .3572, .3678, .57],
];
const alibaba = {
  id: 'ali-flash', name: '阿里云', connections: [
    { id: 'ali-deepseek-connection', name: '阿里云 DeepSeek 连接', model: idb },
  ],
};
const demoTrafficVariation = [1.19, 1.25, 1.08, 1.31, 1.14];
const minutesPerDay = 1440;
const sum = (nodes, field) => nodes.reduce((total, node) => total + node[field], 0);

export const ratio = (value, total) => total ? value / total : 0;
export const flowPercent = (value, total) => (ratio(value, total) * 100).toFixed(2) + '%';
export function flowAmount(value) {
  if (value == null) return '—';
  if (value < 1e4) return value.toLocaleString('zh-CN');
  const divisor = value >= 1e8 ? 1e8 : 1e4;
  return (value / divisor).toFixed(2) + (divisor === 1e8 ? '亿' : '万');
}

function observedTraffic(total, variation) {
  const requests = Math.round(total.requests * variation * observationMinutes / minutesPerDay);
  return {
    tpm: Math.round(total.tokens * variation / minutesPerDay),
    requests,
    success: Math.round(requests * ratio(total.success, total.requests)),
  };
}

function providerNode(spec, observedModels, variation) {
  const connections = spec.connections.filter(connection => observedModels.has(connection.model))
    .map(connection => ({ ...connection, ...observedTraffic(observedModels.get(connection.model), variation) }));
  return {
    id: spec.id, name: spec.name, kind: 'third-party', gateway: 'MoMA', instances: [], connections,
    model: connections.map(connection => connection.model).join(' / '),
    tpm: sum(connections, 'tpm'), requests: sum(connections, 'requests'), success: sum(connections, 'success'),
  };
}

function serviceNode(service, total, variation) {
  const traffic = observedTraffic(total, variation);
  const shares = service.routes.map(route => route.share);
  const tpm = splitObservationVolume(traffic.tpm, shares);
  const successes = splitObservationVolume(traffic.success, shares);
  const failures = splitObservationVolume(traffic.requests - traffic.success, shares);
  const attempts = service.routes.map((route, index) => ({
    ...route, nodeId: JSON.stringify([service.id, 'upstream', route.associationId]),
    tpm: tpm[index], requests: successes[index] + failures[index], success: successes[index],
  }));
  const connections = [...Map.groupBy(attempts, route => route.connectionId).values()].map(routes => {
    const connection = routes[0];
    return {
      id: connection.connectionId, name: connection.connectionName, providerName: connection.providerName,
      nodeId: JSON.stringify([service.id, 'connection', connection.connectionId]),
      format: connection.format, endpointPaths: connection.endpointPaths, upstreams: routes,
      tpm: sum(routes, 'tpm'), requests: sum(routes, 'requests'), success: sum(routes, 'success'),
    };
  });
  return {
    id: service.id, serviceId: service.id, name: service.name, model: service.callId,
    kind: 'third-party', gateway: 'MoMA', instances: [], connections, ...traffic,
    policyId: JSON.stringify([service.id, 'policy']), strategy: service.strategy, priority: service.priority,
  };
}

export function serviceFlowEdges(snapshot, focusedService) {
  return snapshot.clusters.flatMap(service => {
    const active = !focusedService || focusedService === service.id;
    const label = ROUTING_STRATEGIES[service.strategy]?.label ?? '路由策略';
    return [
      { from: service.gateway, to: service.id, fromName: service.gateway, toName: service.name,
        tpm: service.tpm, total: snapshot.tpm, active },
      { from: service.id, to: service.policyId, fromName: service.name, toName: label,
        tpm: service.tpm, total: service.tpm, active, showShare: false },
      ...service.connections.flatMap(connection => [
        { from: service.policyId, to: connection.nodeId, fromName: label, toName: connection.name,
          tpm: connection.tpm, total: service.tpm, active, showShare: service.connections.length > 1 },
        ...connection.upstreams.map(upstream => ({
          from: connection.nodeId, to: upstream.nodeId, fromName: connection.name, toName: upstream.upstreamModelId,
          tpm: upstream.tpm, total: connection.tpm, active, showShare: connection.upstreams.length > 1,
        })),
      ]),
    ];
  });
}

export function customerFlowSnapshot(index, model = '', modelTotals = null, thirdPartyServices = null) {
  const [jinan, shanghai, requests, first, second, other] = frames[index % frames.length];
  const primaryCalls = Math.round(requests * ratio(jinan, jinan + shanghai));
  const counts = { jinan: primaryCalls, shanghai: requests - primaryCalls };
  const rates = { jinan, shanghai };
  const observedModels = modelTotals && new Map(modelTotals.filter(total => !model || total.model === model)
    .map(total => [total.model, total]));
  const thirdPartyOnly = thirdPartyServices !== null;
  const variation = demoTrafficVariation[index % demoTrafficVariation.length];
  const inferenceSpecs = thirdPartyOnly ? [] : clusterSpecs.filter(spec => (!model || spec.model === model) &&
    (!observedModels || spec.registered && observedModels.has(spec.model)));
  const clusters = inferenceSpecs.map(spec => {
    const traffic = observedModels ? observedTraffic(observedModels.get(spec.model), variation)
      : { tpm: rates[spec.id] ?? 0, requests: counts[spec.id] ?? 0 };
    const { tpm } = traffic;
    const a = Math.round(tpm * (spec.id === 'jinan' ? first : other));
    const b = Math.round(tpm * second);
    const instanceRates = spec.id === 'jinan' ? [a, b, tpm - a - b] : [a, tpm - a];
    const instances = (spec.instances || []).map((instance, position) => ({
      ...instance, model: spec.model, tpm: instanceRates[position],
    }));
    return { ...spec, ...traffic, instances };
  });
  if (thirdPartyOnly) {
    const totalsByService = new Map((modelTotals || []).map(total => [total.serviceId, total]));
    for (const service of thirdPartyServices) {
      const total = totalsByService.get(service.id);
      if (total && (!model || model === service.id)) clusters.push(serviceNode(service, total, variation));
    }
  } else if (observedModels) {
    const provider = providerNode(alibaba, observedModels, variation);
    if (provider.connections.length) clusters.push(provider);
  }
  const gatewayIds = thirdPartyOnly ? ['MoMA'] : ['MoMA', 'VIP'];
  const gateways = gatewayIds.map(id => {
    const targets = clusters.filter(cluster => cluster.gateway === id);
    return { id, tpm: sum(targets, 'tpm'), requests: sum(targets, 'requests') };
  });
  const tpm = sum(gateways, 'tpm');
  const calls = sum(gateways, 'requests');
  const edges = clusters.filter(cluster => cluster.tpm > 0).flatMap(cluster => [
    { from: cluster.gateway, to: cluster.id, fromName: cluster.gateway, toName: cluster.name,
      tpm: cluster.tpm, total: gateways.find(gateway => gateway.id === cluster.gateway).tpm, model: cluster.model,
      ...(cluster.serviceId && { serviceId: cluster.serviceId }) },
    ...(cluster.serviceId ? cluster.connections.flatMap(connection => connection.upstreams.map(upstream => ({
      from: cluster.id, to: connection.id, fromName: cluster.name, toName: connection.name,
      tpm: upstream.tpm, total: cluster.tpm, model: cluster.model, serviceId: cluster.serviceId,
      connectionId: connection.id, upstreamModel: upstream.upstreamModelId, associationId: upstream.associationId,
    }))) : (cluster.connections ?? cluster.instances).map(target => ({
      from: cluster.id, to: target.id, fromName: cluster.name, toName: target.name,
      tpm: target.tpm, total: cluster.tpm, model: target.model,
    }))),
  ]);
  return { gateways, clusters, tpm, calls, edges };
}


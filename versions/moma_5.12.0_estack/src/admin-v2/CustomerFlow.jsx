import { useDisplayLabel } from './channel-language';

import { useEffect, useMemo, useRef } from 'react';
import { Button, Progress, Tag, Typography } from './xa24/HaloUI.jsx';
import { flowAmount, flowPercent, ratio, serviceFlowEdges } from './customer-flow-demo';
import { ROUTING_STRATEGIES } from './service-routing-strategies.mjs';

const { Text } = Typography;
const serviceColumns = ['网关', '模型服务', '路由策略', '模型连接', '上游模型'];

// The canvas shares the scrolling coordinate system with the cards.
function FlowLines({ board, edges, running }) {
  const canvas = useRef(null);
  useEffect(() => {
    const root = board.current;
    const layer = canvas.current;
    const context = layer.getContext('2d');
    if (!context) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let paths = [], width = 0, height = 0, frame = 0;

    function draw(time = 0) {
      context.clearRect(0, 0, width, height);
      for (const { edge, x1, y1, x2, y2, bend } of paths) {
        const pointAt = t => {
          const s = 1 - t;
          return [
            s ** 3 * x1 + 3 * s * s * t * (x1 + bend) + 3 * s * t * t * (x2 - bend) + t ** 3 * x2,
            y1 + (y2 - y1) * (3 * s * t * t + t ** 3),
          ];
        };
        context.globalAlpha = edge.active ? 1 : .4;
        context.strokeStyle = edge.active ? '#66a7ff' : '#a7c8f3';
        context.lineWidth = edge.active ? 1.25 + 1.25 * ratio(edge.tpm, edge.total) : 1.3;
        context.beginPath();
        context.moveTo(x1, y1);
        context.bezierCurveTo(x1 + bend, y1, x2 - bend, y2, x2, y2);
        context.stroke();
        if (edge.showShare !== false) {
          const [labelX, labelY] = pointAt(.48);
          context.textAlign = 'center';
          context.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
          context.strokeStyle = '#f4f7fb';
          context.lineJoin = 'round';
          context.lineWidth = 4;
          const label = flowPercent(edge.tpm, edge.total);
          context.strokeText(label, labelX, labelY - 5);
          context.fillStyle = '#176bd5';
          context.fillText(label, labelX, labelY - 5);
        }
        if (running && !motion.matches && edge.active) {
          for (const offset of [0, .5]) {
            const [x, y] = pointAt((time / 1600 + offset) % 1);
            context.beginPath();
            context.arc(x, y, 2.7, 0, Math.PI * 2);
            context.fill();
          }
        }
      }
      context.globalAlpha = 1;
    }

    function measure() {
      const bounds = root.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const scale = Math.min(devicePixelRatio || 1, 2);
      layer.width = Math.ceil(width * scale);
      layer.height = Math.ceil(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      const cards = new Map([...root.querySelectorAll('[data-flow-id]')].map(card =>
        [card.dataset.flowId, card.getBoundingClientRect()]));
      paths = edges.flatMap(edge => {
        const source = cards.get(edge.from), target = cards.get(edge.to);
        if (!source?.width || !target?.width) return [];
        const x1 = source.right - bounds.left, x2 = target.left - bounds.left;
        return [{
          edge, x1, x2, y1: source.top + source.height / 2 - bounds.top,
          y2: target.top + target.height / 2 - bounds.top, bend: (x2 - x1) * .37,
        }];
      });
      draw(performance.now());
    }

    function animate(time) {
      draw(time);
      frame = requestAnimationFrame(animate);
    }
    function syncMotion() {
      cancelAnimationFrame(frame);
      if (running && !motion.matches) frame = requestAnimationFrame(animate);
      else draw();
    }

    const observer = new ResizeObserver(measure);
    observer.observe(root);
    root.querySelectorAll('[data-flow-id]').forEach(card => observer.observe(card));
    measure();
    syncMotion();
    motion.addEventListener('change', syncMotion);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener('change', syncMotion);
    };
  }, [board, edges, running]);

  return <canvas ref={canvas} className="ca-flow-lines" role="img"
    aria-label={edges.map(edge => edge.fromName + ' 到 ' + edge.toName +
      (edge.showShare === false ? '' : ' ' + flowPercent(edge.tpm, edge.total))).join('，') || '当前无分流连线'}/>;
}

function GatewayCard({ item, total, selected, dimmed, onSelect }) {
  return <button type="button" data-flow-id={item.id} className="ca-gateway"
    data-dimmed={dimmed} aria-pressed={selected} onClick={onSelect}>
    <span><span className="ca-gateway-name"><i aria-hidden="true"/><strong>{item.id}</strong> <small>{flowAmount(item.requests)} 请求</small></span>
      <span><small>TPM </small><b>{flowAmount(item.tpm)}</b></span></span>
    <strong className="ca-flow-number">{flowPercent(item.tpm, total)}</strong>
  </button>;
}

function DestinationCard({ cluster, selected, dimmed, onSelect, onDetails }) {
  const thirdParty = cluster.kind === 'third-party';
  const load = ratio(cluster.tpm, cluster.capacity);
  const tag = cluster.tag || (load >= 1 ? '超载' : '自有算力');
  const color = cluster.tag ? 'blue' : load >= 1 ? 'orange' : 'green';
  return <article className="ca-node" data-flow-id={cluster.id} data-registered={thirdParty ? undefined : Boolean(cluster.registered)}
    data-selected={selected} data-dimmed={dimmed}>
    <button type="button" className="ca-cluster-focus" aria-pressed={selected} onClick={onSelect}>
      <span className="ca-cluster-name"><i aria-hidden="true"/><strong>{cluster.name}</strong>
        {!thirdParty && <Tag size="small" color={color}>{tag}</Tag>}
      </span>
      <span className="ca-node-data">
        <span>实时 TPM <b>{flowAmount(cluster.tpm)}</b></span>
        {thirdParty ? <span>请求数 <b>{flowAmount(cluster.requests)}</b></span> : <>
          <span>产能 TPM <b>{flowAmount(cluster.capacity)}</b></span>
          <span>剩余 <b>{flowAmount(cluster.capacity == null ? null : Math.max(0, cluster.capacity - cluster.tpm))}</b></span>
        </>}
      </span>
      {thirdParty ? <span className="ca-spread ca-node-footer">
        <span>{cluster.serviceId ? `模型 ID ${cluster.model}` : `${cluster.connections.length} 条连接`}</span>
        <span>成功率 {cluster.requests ? flowPercent(cluster.success, cluster.requests) : '—'}</span>
      </span> : <>
        {cluster.capacity
          ? <Progress percent={Math.min(100, load * 100)} stroke={load >= 1 ? '#ef933b' : '#80b5fc'} showInfo={false} aria-label="集群负载"/>
          : <span className="ca-node-track"/>}
        <span className="ca-spread ca-node-footer"><span>负载 {cluster.capacity ? flowPercent(cluster.tpm, cluster.capacity) : '—'}</span><span>{cluster.model || '—'}</span></span>
      </>}
    </button>
    {cluster.serviceId
      ? <a className="ca-action-link ca-flow-details" aria-label={'查看服务 ' + cluster.name}
        href={'#/admin-2/listing-new?' + new URLSearchParams({ service: cluster.serviceId, tab: 'channels' })}>
        查看服务
      </a>
      : <Button className="ca-flow-details" theme="borderless" size="small"
        aria-label={'查看详情 ' + cluster.name + (cluster.model ? ' ' + cluster.model : '')}
        onClick={onDetails}>查看详情</Button>}
  </article>;
}

function RouteTraffic({ sample }) {
  return <div className="ca-node-data">
    <span>实时 TPM <b>{flowAmount(sample.tpm)}</b></span>
    <span>请求数 <b>{flowAmount(sample.requests)}</b></span>
    <span>成功率 <b>{sample.requests ? flowPercent(sample.success, sample.requests) : '—'}</b></span>
  </div>;
}

function ConnectionCard({ connection }) {
  return <article className="ca-flow-instance" data-flow-id={connection.id}>
    <strong>{connection.name}</strong>
    <div className="ca-instance-tags"><Tag size="small" color="blue">{connection.model}</Tag></div>
    <RouteTraffic sample={connection}/>
  </article>;
}

export function CustomerServiceFlow({ snapshot, focus, onFocus, running }) {
  const labelWithDetail = useDisplayLabel();
  const board = useRef(null);
  const [gateway] = snapshot.gateways;
  const selectedService = focus.cluster;
  const edges = useMemo(() => serviceFlowEdges(snapshot, selectedService), [snapshot, selectedService]);
  const connectionHref = params => '#/admin-2/providers-reference?' + new URLSearchParams(params);
  return <div className="ca-flow-scroll" tabIndex={0} role="region" aria-label="流量去向图">
    <div className="ca-flow-grid ca-service-flow" ref={board}>
      <FlowLines board={board} edges={edges} running={running}/>
      {serviceColumns.map(column => <strong className="ca-service-flow-heading" key={column}>{column}</strong>)}
      <div className="ca-service-flow-gateway" style={{ gridRow: `2 / span ${snapshot.clusters.length}` }}>
        <GatewayCard item={gateway} total={snapshot.tpm} selected={focus.gateway === gateway.id} onSelect={() =>
          onFocus({ gateway: focus.gateway === gateway.id && !selectedService ? '' : gateway.id, cluster: '' })}/>
      </div>
      {snapshot.clusters.map(service => {
        const dimmed = Boolean(selectedService && service.id !== selectedService);
        return <div className="ca-service-flow-lane" key={service.id}>
          <DestinationCard cluster={service} selected={selectedService === service.id} dimmed={dimmed}
            onSelect={() => onFocus({ gateway: gateway.id, cluster: selectedService === service.id ? '' : service.id })}/>
          <article className="ca-flow-instance ca-service-flow-policy" data-flow-id={service.policyId} data-dimmed={dimmed}>
            <strong>{ROUTING_STRATEGIES[service.strategy]?.label ?? '—'}</strong>
            <small>生效优先级 {service.priority}</small>
          </article>
          <div className="ca-service-flow-connections">
            {service.connections.map(connection => <div className="ca-service-flow-branch" key={connection.nodeId}>
              <article className="ca-flow-instance" data-flow-id={connection.nodeId} data-dimmed={dimmed}>
                <a className="ca-action-link" href={connectionHref({ connection: connection.id })}>{connection.name}</a>
                {connection.providerName !== connection.name && <small>{connection.providerName}</small>}
                <div className="ca-instance-tags"><Tag size="small" color="blue">第三方模型服务</Tag></div>
                <small>{connection.format}</small>
                {connection.endpointPaths.length > 0 && <code>{connection.endpointPaths.join('、')}</code>}
                <RouteTraffic sample={connection}/>
              </article>
              <div className="ca-service-flow-upstreams">
                {connection.upstreams.map(upstream => <article className="ca-flow-instance" key={upstream.nodeId}
                  data-flow-id={upstream.nodeId} data-dimmed={dimmed}>
                  <a className="ca-action-link" aria-label={'查看上游模型 ' + labelWithDetail(upstream.upstreamModelId, connection.name)}
                    href={connectionHref({ connection: connection.id, tab: 'models', modelQ: upstream.upstreamModelId })}>
                    <code>{upstream.upstreamModelId}</code>
                  </a>
                  {upstream.weight != null && <small>配置权重 {upstream.weight}</small>}
                  <RouteTraffic sample={upstream}/>
                </article>)}
              </div>
            </div>)}
          </div>
        </div>;
      })}
    </div>
  </div>;
}

export default function CustomerFlow({ snapshot, focus, onFocus, onDetails, running }) {
  const board = useRef(null);
  const cluster = snapshot.clusters.find(item => item.id === focus.cluster);
  const instances = cluster?.instances ?? [];
  const connections = cluster?.connections ?? [];
  const showConnections = cluster?.kind === 'third-party' ||
    (!cluster && snapshot.clusters.some(item => item.kind === 'third-party') && !snapshot.clusters.some(item => item.registered));
  const destinationDetails = '实例 / 上游模型';
  const edges = useMemo(() => snapshot.edges.filter(edge =>
    !snapshot.clusters.some(item => item.id === edge.from) || edge.from === focus.cluster,
  ).map(edge => ({
    ...edge,
    active: (!focus.gateway || edge.from === focus.gateway || edge.from === focus.cluster)
      && (!focus.cluster || edge.from === focus.cluster || edge.to === focus.cluster),
  })), [snapshot, focus]);
  function selectGateway(gateway) {
    if (focus.gateway === gateway) { onFocus({ gateway: '', cluster: '' }); return; }
    const target = snapshot.clusters.find(item => item.gateway === gateway && item.tpm);
    onFocus({ gateway, cluster: target?.id || '' });
  }
  const groups = [
    ['内置模型推理服务', snapshot.clusters.filter(item => item.registered)],
    ['第三方模型服务', snapshot.clusters.filter(item => item.kind === 'third-party')],
    ['未注册集群', snapshot.clusters.filter(item => !item.registered && item.kind !== 'third-party')],
  ];
  return <div className="ca-flow-scroll" tabIndex={0} role="region" aria-label="流量去向图">
    <div className="ca-flow-grid" ref={board}>
      <FlowLines board={board} edges={edges} running={running}/>
      <section className="ca-flow-column" aria-label="网关">
        <h3 className="ca-flow-column-heading">网关</h3>
        {snapshot.gateways.map(item => <GatewayCard key={item.id} item={item} total={snapshot.tpm}
          dimmed={Boolean(focus.gateway && focus.gateway !== item.id)}
          selected={focus.gateway === item.id} onSelect={() => selectGateway(item.id)}/>)}
      </section>
      <section className="ca-flow-column" aria-label="集群 / 连接">
        <h3 className="ca-flow-column-heading">集群 / 连接</h3>
        {groups.map(([title, clusters]) => clusters.length > 0 && (
          <section className="ca-flow-clusters" key={title} aria-label={title}>
            <Text type="secondary" size="small">{title}</Text>
            {clusters.map(item => <DestinationCard key={item.id} cluster={item} selected={item.id === focus.cluster}
              dimmed={Boolean(focus.cluster ? item.id !== focus.cluster : focus.gateway && item.gateway !== focus.gateway)}
              onSelect={() => onFocus({ gateway: item.gateway || '', cluster: focus.cluster === item.id ? '' : item.id })}
              onDetails={() => onDetails(item.id)}/>)}
          </section>
        ))}
      </section>
      <section className="ca-flow-column" aria-label={destinationDetails}>
        <h3 className="ca-flow-column-heading">{destinationDetails}</h3>
        {showConnections ? (connections.length
          ? connections.map(item => <ConnectionCard key={item.id} connection={item}/>)
          : <p className="ca-instance-empty">点击流量去向查看上游连接</p>) : instances.map(item => <article className="ca-flow-instance" data-flow-id={item.id} key={item.id}>
          <div className="ca-spread"><strong>{item.name}</strong><Tag size="small" color="green">可用</Tag></div>
          <div className="ca-instance-tags"><Tag size="small">{item.gpu}</Tag><Tag size="small">{item.cards} 卡</Tag><Tag size="small" color="blue">{item.model}</Tag></div>
          <div className="ca-node-data"><span>实时 TPM <b>{flowAmount(item.tpm)}</b></span><span>产能 TPM <b>{flowAmount(item.capacity)}</b></span></div>
        </article>)}
        {!showConnections && !instances.length && <p className="ca-instance-empty">
          {cluster ? '该去向暂无实例数据' : '点击流量去向查看明细'}
        </p>}
      </section>
    </div>
  </div>;
}


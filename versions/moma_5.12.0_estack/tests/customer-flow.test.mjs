
import test from 'node:test';
import assert from 'node:assert/strict';
import { customerFlowSnapshot, flowPercent, serviceFlowEdges, thirdPartyDemoTenantId } from '../src/admin-v2/customer-flow-demo.js';
import { customerDetailSample, customerDetailWindow } from '../src/admin-v2/customer-detail-demo.js';
import { demoTenants, flash, idb } from '../src/admin-v2/customer-analysis-demo.js';

test('initial snapshot reproduces the reference TPM splits at both levels', () => {
  const { edges, calls, tpm } = customerFlowSnapshot(0);
  assert.equal(calls, 41200);
  assert.equal(tpm, 389022400);
  assert.deepEqual(edges.filter(edge => edge.from === 'VIP').map(edge => flowPercent(edge.tpm, edge.total)), ['88.98%', '11.02%']);
  assert.deepEqual(edges.filter(edge => edge.from === 'jinan').map(edge => flowPercent(edge.tpm, edge.total)), ['34.34%', '37.22%', '28.44%']);
});

test('refreshes and model filters derive consistent gateway, cluster, and instance totals', () => {
  assert.notEqual(customerFlowSnapshot(1).tpm, customerFlowSnapshot(0).tpm);
  const sum = nodes => nodes.reduce((total, node) => total + node.tpm, 0);
  for (const model of ['', flash, idb]) {
    for (let frame = 0; frame < 8; frame++) {
      const { clusters, gateways, edges, tpm } = customerFlowSnapshot(frame, model);
      assert.equal(sum(clusters), tpm);
      assert.equal(sum(gateways), tpm);
      assert.equal(sum(edges.filter(edge => edge.from === 'VIP')), tpm);
      assert.ok(edges.every(edge => edge.tpm > 0 && edge.tpm <= edge.total));
      for (const cluster of clusters.filter(cluster => cluster.instances.length)) {
        assert.equal(sum(cluster.instances), cluster.tpm);
      }
      if (model) assert.ok(edges.every(edge => edge.model === model));
    }
  }
  assert.deepEqual(customerFlowSnapshot(0, idb).edges, []);
});

test('demo tenants have distinct observations and every model can be traced to its gateway', () => {
  const end = customerDetailWindow.end;
  const [dongwu, beijing] = [demoTenants[0], demoTenants[6]].map(tenant =>
    customerDetailSample(tenant, { start: end, end }).modelTotals);
  assert.notEqual(customerFlowSnapshot(0, '', dongwu).tpm, customerFlowSnapshot(0, '', beijing).tpm);
  for (const { model } of dongwu) {
    const snapshot = customerFlowSnapshot(0, model, dongwu);
    const upstream = snapshot.edges.filter(edge => snapshot.gateways.some(node => node.id === edge.from));
    assert(snapshot.tpm > 0 && snapshot.calls > 0);
    assert(snapshot.edges.every(edge => edge.model === model));
    assert.equal(upstream.reduce((sum, edge) => sum + edge.tpm, 0), snapshot.tpm);
    assert.equal(snapshot.clusters.reduce((sum, node) => sum + node.requests, 0), snapshot.calls);
  }
  const deepSeek = customerFlowSnapshot(0, idb, dongwu);
  assert.ok(deepSeek.edges.some(edge => edge.from === 'MoMA' && edge.model === idb));
  assert.equal(deepSeek.clusters[0].kind, 'third-party');
  assert.equal(deepSeek.clusters[0].connections[0].tpm, deepSeek.tpm);
  assert.deepEqual(customerFlowSnapshot(0, 'unknown-model', dongwu).edges, []);
});

test('Guangzhou observations use model service IDs and physical connection IDs', () => {
  const tenant = demoTenants.find(tenant => tenant.id === thirdPartyDemoTenantId);
  assert.match(tenant.name, /^广州极飞/);
  const end = customerDetailWindow.end;
  const services = [{
    id: 'service-a', name: '测试服务 A', callId: 'customer-text',
    routes: [
      { connectionId: 'connection-a', connectionName: '正式连接 A', providerName: '测试服务商', upstreamModelId: 'upstream-a', associationId: 'id-a', share: .3 },
      { connectionId: 'connection-a', connectionName: '正式连接 A', providerName: '测试服务商', upstreamModelId: 'upstream-b', associationId: 'id-b', share: .2 },
      { connectionId: 'connection-b', connectionName: '正式连接 B', providerName: '测试服务商', upstreamModelId: 'upstream-c', associationId: 'id-c', share: .5 },
    ],
  }, {
    id: 'service-b', name: '测试服务 B', callId: 'customer-summary',
    routes: [{ connectionId: 'connection-a', connectionName: '正式连接 A', providerName: '测试服务商', upstreamModelId: 'upstream-b', associationId: 'id-b', share: 1 }],
  }];
  const { modelTotals } = customerDetailSample(tenant, { start: end, end }, undefined, services);
  assert.deepEqual(modelTotals.map(total => [total.serviceId, total.model]), services.map(service => [service.id, service.callId]));
  for (const model of ['', ...services.map(service => service.id)]) {
    const snapshot = customerFlowSnapshot(0, model, modelTotals, services);
    assert(snapshot.tpm > 0 && snapshot.calls > 0);
    assert.deepEqual(snapshot.gateways, [{ id: 'MoMA', tpm: snapshot.tpm, requests: snapshot.calls }]);

    const upstream = snapshot.edges.filter(edge => edge.from === 'MoMA');
    assert.equal(upstream.length, snapshot.clusters.length);
    assert.equal(upstream.reduce((total, edge) => total + edge.tpm, 0), snapshot.tpm);
    assert(upstream.every(edge => edge.total === snapshot.tpm));
    assert.equal(snapshot.clusters.reduce((total, node) => total + node.requests, 0), snapshot.calls);
    for (const node of snapshot.clusters) {
      assert.equal(node.kind, 'third-party');
      assert.deepEqual(node.instances, []);
      const downstream = snapshot.edges.filter(edge => edge.from === node.id);
      assert.equal(downstream.length, node.connections.flatMap(connection => connection.upstreams).length);
      for (const field of ['tpm', 'requests', 'success']) {
        assert.equal(node.connections.reduce((total, connection) => total + connection[field], 0), node[field]);
        for (const connection of node.connections) {
          assert.equal(connection.upstreams.reduce((total, upstream) => total + upstream[field], 0), connection[field]);
        }
      }
      assert(downstream.every(edge => edge.total === node.tpm));
      assert(node.connections.every(connection => connection.success >= 0 && connection.success <= connection.requests));
    }
    if (model) assert(snapshot.edges.every(edge => edge.serviceId === model));
    else assert.deepEqual(snapshot.clusters.map(node => [node.id, node.connections.length]), [['service-a', 2], ['service-b', 1]]);
  }
  const filtered = customerFlowSnapshot(0, 'service-a', modelTotals, services);
  assert.deepEqual(filtered.edges.filter(edge => edge.connectionId).map(edge =>
    [edge.connectionId, edge.model, edge.upstreamModel, edge.associationId, flowPercent(edge.tpm, edge.total)]), [
    ['connection-a', 'customer-text', 'upstream-a', 'id-a', '30.00%'],
    ['connection-a', 'customer-text', 'upstream-b', 'id-b', '20.00%'],
    ['connection-b', 'customer-text', 'upstream-c', 'id-c', '50.00%'],
  ]);
  const all = customerFlowSnapshot(0, '', modelTotals, services);
  const [first, second] = all.clusters;
  const [shared, other] = first.connections;
  const [firstUpstream, secondUpstream] = shared.upstreams;
  const firstEdges = serviceFlowEdges(all, first.id).filter(edge => edge.active);
  assert.notEqual(shared.nodeId, second.connections[0].nodeId);
  assert.notEqual(secondUpstream.nodeId, second.connections[0].upstreams[0].nodeId);
  assert.deepEqual(firstEdges.map(edge => [edge.from, edge.to]), [
    ['MoMA', first.id], [first.id, first.policyId],
    [first.policyId, shared.nodeId], [shared.nodeId, firstUpstream.nodeId], [shared.nodeId, secondUpstream.nodeId],
    [first.policyId, other.nodeId], [other.nodeId, other.upstreams[0].nodeId],
  ]);
  assert.deepEqual(firstEdges.filter(edge => edge.from === shared.nodeId).map(edge =>
    flowPercent(edge.tpm, edge.total)), ['60.00%', '40.00%']);
  assert.equal(firstEdges.find(edge => edge.to === first.policyId).showShare, false);
  assert.deepEqual(customerFlowSnapshot(0, '', modelTotals, []).edges, []);
});


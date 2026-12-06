import assert from 'node:assert/strict';
import test from 'node:test';
import { modelServiceExamples, modelServiceSampleDefinitions } from '../src/admin-v2/model-service-samples.mjs';
import { modelServiceDisplayId } from '../src/model-identities.mjs';
import { isResourceId } from '../src/resource-id.mjs';

test('model service examples keep stable UUIDs and the usual service list data', () => {
  const rows = modelServiceExamples({ rows:[], deletedIds:[] });
  assert.equal(rows.length, 12);
  assert.equal(new Set(rows.map(row => row.id)).size, 12);
  assert.equal(rows.filter(row => row.listed).length, 10);
  assert(rows.every(row => row.example && isResourceId(row.id, 'model-service') && row.endpoints.length > 0));
  assert.deepEqual(rows.map(row => row.id), modelServiceSampleDefinitions.map(row => row.id));
  assert.deepEqual(rows.map(row => modelServiceDisplayId(row.id)), rows.map(row => row.id.slice(-36)));
  assert.equal(modelServiceDisplayId('legacy-service-id'), 'legacy-service-id');
});

test('saved, importable and deleted service identities take precedence over examples', () => {
  const list = modelServiceExamples({ rows:[], deletedIds:[] });
  const rows = [{ id:list[0].id }, { callId:list[1].callId }, { name:' QWEN3.5-PLUS ' }];
  const deletedIds = [list[3].id];
  const browserRows = [{ id:list[4].id }];
  assert.deepEqual(modelServiceExamples({ rows, deletedIds }, browserRows), list.slice(5));
  assert.deepEqual(modelServiceExamples({ rows, deletedIds, loading:true }), []);
  assert.deepEqual(modelServiceExamples({ rows, deletedIds, error:'unavailable' }), []);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { formatForId, isGatewayFormat } from '../src/admin-v2/api-formats.js';
import { examples, planDemoRequest, protocols } from '../src/admin-v2/model-link-demo.mjs';

test('request replay uses standard names and paths, including a native Cohere Rerank v2 route', () => {
  const rerank = examples.find(example => example.service === 'rerank');
  assert.equal(protocols[rerank.protocol].id, 'cohere-rerank-v2');
  for (const example of examples) {
    const format = formatForId(protocols[example.protocol].id);
    assert.ok(isGatewayFormat(format.id));
    const { steps, chosen } = planDemoRequest(example);
    assert.equal(steps[0].message, `${format.name}（POST ${format.path}）`);
    if (example === rerank) {
      assert.ok(chosen);
      assert.ok(steps.some(step => step.message.includes('https://') && step.message.endsWith('/v2/rerank）')));
    }
    if (example.service === 'video') {
      assert.equal(format.path, '/v1/videos');
      assert.equal(chosen, 'video-' + example.hit);
      const paths = { Ark: '/api/v3/contents/generations/tasks', DashScope: '/api/v1/services/aigc/video-generation/video-synthesis',
        MiniMax: '/v2/video_generation' };
      assert.ok(steps.some(step => step.message.endsWith(paths[example.hit] + '）')));
      assert.match(steps.at(-1).message, /返回任务 ID/);
    }
  }
});

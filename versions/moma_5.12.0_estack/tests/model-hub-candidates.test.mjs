import assert from 'node:assert/strict';
import test from 'node:test';
import { modelHubCandidates } from '../src/admin-v2/model-hub-candidates.js';

test('omits auxiliary GGUF files and groups only a verified complete set of numbered shards', () => {
  const parts = {
    'ops-model-library': [{ id: 'catalog-gguf-example', name: 'Quantized model', specs: [
      'weights/mmproj-q2_k.gguf', 'weights/imatrix.gguf', 'weights/main-q4_k_m-00002-of-00002.gguf',
      'weights/main-q4_k_m-00001-of-00002.gguf', 'weights/partial-q8_0-00001-of-00002.gguf',
    ].map(filename => ({ repository: 'Example/Quantized', source: 'huggingface', filename })) }],
  };
  const [candidate] = modelHubCandidates(parts, 'Hugging Face');
  assert.deepEqual(candidate.files, ['weights/main-q4_k_m-*.gguf', 'weights/partial-q8_0-00001-of-00002.gguf']);
  assert.deepEqual(candidate.fileOptions[0].parts.map(item => item.path), [
    'weights/main-q4_k_m-00001-of-00002.gguf', 'weights/main-q4_k_m-00002-of-00002.gguf',
  ]);
  assert.equal(candidate.fileOptions[0].sizeBytes, undefined);
});

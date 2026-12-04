import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertSiteImageDimensions, portalArtworkSpec, portalLogoSpec, siteImageSpecs,
} from '../src/admin-v2/site-image-specs.mjs';

const sizes = ({ width, height, maxWidth, maxHeight }) => [width, height, maxWidth, maxHeight];

test('site image roles define their own recommended dimensions and limits', () => {
  assert.deepEqual(sizes(siteImageSpecs.logo), [128, 128, 1024, 1024]);
  assert.deepEqual(sizes(siteImageSpecs.favicon), [64, 64, 512, 512]);
  assert.deepEqual(sizes(siteImageSpecs.loginImage), [1000, 720, 4096, 4096]);
  assert.deepEqual(sizes(portalLogoSpec), [320, 96, 1024, 1024]);
});

test('portal artwork recommendations follow the layout and title placement', () => {
  assert.deepEqual(sizes(portalArtworkSpec('panorama', 'separate', false)), [2480, 960, 4096, 4096]);
  assert.deepEqual(sizes(portalArtworkSpec('panorama', 'overlay', false)), [2480, 1024, 4096, 4096]);
  assert.deepEqual(sizes(portalArtworkSpec('catalog', 'overlay', false)), [1200, 500, 4096, 4096]);
  assert.deepEqual(sizes(portalArtworkSpec('playground', 'separate', true)), [1200, 300, 4096, 4096]);
  assert.deepEqual(sizes(portalArtworkSpec('playground', 'separate', false)), [1200, 500, 4096, 4096]);
});

test('image validation accepts different ratios and rejects either dimension beyond the limit', () => {
  const spec = siteImageSpecs.logo;
  assert.doesNotThrow(() => assertSiteImageDimensions(1024, 1024, spec, '平台 Logo'));
  assert.doesNotThrow(() => assertSiteImageDimensions(300, 81, spec, '平台 Logo'));
  assert.throws(() => assertSiteImageDimensions(1025, 81, spec, '平台 Logo'),
    /平台 Logo.*1025 × 81 px.*1024 × 1024 px/);
  assert.throws(() => assertSiteImageDimensions(81, 1025, spec, '平台 Logo'),
    /平台 Logo.*81 × 1025 px.*1024 × 1024 px/);
});

test('image validation rejects unusable dimensions', () => {
  for (const [width, height] of [[0, 64], [64, -1], [NaN, 64], [64, 10.5], ['64', 64], [64, Infinity]]) {
    assert.throws(() => assertSiteImageDimensions(width, height, siteImageSpecs.favicon, 'Favicon'),
      /Favicon的尺寸无法识别/);
  }
});

// Keep page-specific libraries behind their existing lazy imports.
export function manualChunks(id) {
  const locale = id.match(/\/packages\/tenant\/src\/i18n\/locales\/([\w-]+)\.js$/);
  if (locale) return 'locale-' + locale[1];
  if (id.endsWith('/views/static/modelSquare/mockData/data.js')) return 'model-samples';
  if (!id.includes('/node_modules/')) return;
  // HaloE ships its own dependencies. Keep them together with its internal helpers.
  const halo = id.split('/@cmss-bfs/haloe/dist/es/')[1];
  if (halo) {
    if (/^(node_modules|_virtual|utils|locale|directives|mixins)\//.test(halo)) return 'haloe-core';
    // The table imports the other controls. Leave it with the package entry.
    if (halo.startsWith('components/') && !halo.startsWith('components/table/') && halo !== 'components/index.js') return 'haloe';
    return;
  }
  if (/\/node_modules\/(?:vue|@vue\/[^/]+)\//.test(id)) return 'vue';
  if (id.includes('/node_modules/zrender/')) return 'zrender';
  if (id.includes('/node_modules/echarts/')) return 'echarts';
  if (/\/node_modules\/(?:react|react-dom|scheduler)\//.test(id)) return 'react';
  if (/\/@douyinfe\/semi-ui\/lib\/es\/(select|tabs|modal|tooltip)\//.test(id)) return 'semi-controls';
  if (id.includes('/node_modules/katex/')) return 'katex';
  // Preserve support for every syntax without a single oversized grammar bundle.
  const language = id.match(/\/highlight\.js\/lib\/languages\/(\w)/);
  if (language) return 'syntax-' + (language[1] < 'i' ? 'a-h' : language[1] < 'n' ? 'i-m' : 'n-z');
  if (/\/node_modules\/(?:crypto-js|jsencrypt)\//.test(id)) return 'crypto';
}

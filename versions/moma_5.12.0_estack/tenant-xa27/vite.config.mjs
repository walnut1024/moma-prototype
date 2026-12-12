import { manualChunks } from '../build-chunks.mjs';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import autoImport from 'unplugin-auto-import/vite';
import { createSvgIconsPlugin } from 'vite-plugin-svg-icons';
import { moduleHeaderSource } from './project-preview/module-headers.cjs';
import { appBase } from '../src/prototype-ui.mjs';

const root = import.meta.dirname;
const tenant = path.join(root, 'packages/tenant/src');
const shared = path.join(root, 'packages/shared');
const workspace = path.join(root, 'project-preview');
const preview = path.join(root, 'tenant-preview');
const require = createRequire(import.meta.url);

function replace(source, landmark, replacement) {
  if (!source.includes(landmark)) throw new Error('XA 2.7 template landmark missing: ' + landmark);
  return source.replace(landmark, replacement);
}

// These overlays are the attachment's project-preview composition. The live
// entry and API adapters are imported independently of the preview server.
function xa27Workspace() {
  return {
    name: 'moma-xa27-workspace',
    enforce: 'pre',
    load(id) {
      if (id.includes('?') || !id.startsWith(tenant + path.sep)) return;
      const relative = 'src/' + path.relative(tenant, id);
      if (relative === 'src/views/console/components/leftMenu.vue') {
        const source = path.join(workspace, 'leftMenuProxy.vue');
        this.addWatchFile(source);
        return readFileSync(source, 'utf8');
      }
      if (relative === 'src/views/console/explore/modelMonitor/index.vue') {
        const source = replace(readFileSync(id, 'utf8'), '<keep-alive ', '<keep-alive :key="scopeKey" ');
        return replace(source, '<script setup></script>', [
          '<script setup>',
          "import { computed } from 'vue'",
          "import { useRoute } from 'vue-router'",
          "import { activityDataKey, workspaceState } from '@workspace/workspaceNavigation'",
          'const route = useRoute()',
          "const scopeKey = computed(() => route.name === 'statisticsList' && route.query.scope === 'project'",
          "  ? 'project-statistics/' + workspaceState.value.actorId",
          "  : [activityDataKey.value, route.query.model, route.query.key, route.query.request].join('/'))",
          '</script>',
        ].join('\n'));
      }
      if (relative === 'src/views/console/explore/modelMonitor/statisticsList.vue' ||
          relative === 'src/views/console/explore/modelMonitor/callLogs.vue') {
        const source = replace(readFileSync(id, 'utf8'), '<script setup>',
          "<script setup>\nimport ProjectActivityScope from '@workspace/ProjectActivityScope.vue'");
        if (relative.endsWith('statisticsList.vue')) {
          return replace(source, '<div class="xa-usage-heading-actions">',
            '<div class="xa-usage-heading-actions"><ProjectActivityScope />');
        }
        return replace(source, '          :img="HeaderIcon"\n        />', [
          '          :img="HeaderIcon"',
          '        >',
          '          <template #right><ProjectActivityScope /></template>',
          '        </NewHeader>',
        ].join('\n'));
      }
      if (relative.startsWith('src/views/console/') && relative.endsWith('.vue')) {
        return moduleHeaderSource(relative, () => readFileSync(id, 'utf8'), replace);
      }
    },
    transform(source, id) {
      // HaloE ships a legacy Vue selector in its global stylesheet.
      if (id.endsWith('/@cmss-bfs/haloe/dist/styles/haloe.css')) {
        return source.replace(/\s+\/deep\/\s+/g, ' ');
      }
      if (id.includes('/views/static/modelSquare/mockData/') || id.includes('/views/console/explore/toolAccess/tool-access.')) {
        return source
          .replace(/https?:\/\/10(?:\.\d{1,3}){3}(?::\d+)?/g, 'https://xxxxxx.com')
          .replace(/\bxatokenhub\.com:\d+\b/g, 'xxxxxx.com');
      }
    },
  };
}

export default defineConfig(() => {
  const base = appBase + 'tenant/';
  return {
    root,
    base,
    cacheDir: path.join(root, 'node_modules', '.vite', 'planning'),
    envPrefix: [],
    define: {
      'import.meta.env.VITE_MOMA_XA27': 'true',
      'import.meta.env.VITE_MOMA_PRIVATE_SITE': JSON.stringify(process.env.VITE_MOMA_PRIVATE_SITE || ''),
      'import.meta.env.VITE_PLATFORM': JSON.stringify('duoyun'),
      'import.meta.env.VITE_APP_PAGE_URL': JSON.stringify(base),
      'import.meta.env.VITE_APP_BASE_URL': JSON.stringify('/api/v1'),
    },
    plugins: [
      xa27Workspace(),
      vue(),
      autoImport({ imports: [{ 'vue-i18n': ['useI18n'] }], dts: false }),
      createSvgIconsPlugin({
        iconDirs: [path.join(tenant, 'icons')],
        symbolId: 'icon-[dir]-[name]',
      }),
    ],
    resolve: {
      extensions: ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json', '.vue'],
      alias: [
        { find: /^@moma\/shared$/, replacement: path.join(shared, 'src/index.js') },
        { find: '@moma/shared', replacement: shared },
        { find: '@workspace', replacement: workspace },
        { find: '@preview', replacement: preview },
        { find: '@prototype', replacement: path.resolve(root, '../src') },
        { find: '@', replacement: tenant },
        { find: '~@', replacement: tenant },
        { find: 'preview-xlsx', replacement: require.resolve('xlsx/xlsx.mjs') },
      ],
    },
    server: {
      host: '127.0.0.1',
      proxy: {
        '/api/v1': {
          target: 'http://127.0.0.1:' + Number(process.env.MOMA_5120_BACKEND_PORT || 15120),
          changeOrigin: false,
        },
      },
    },
    build: {
      outDir: path.resolve(root, '../../../dist/planning/tenant'),
      assetsDir: 'assets/compiled',
      emptyOutDir: true,
      rollupOptions: { output: { manualChunks, onlyExplicitManualChunks: true } },
      reportCompressedSize: false,
    },
  };
});

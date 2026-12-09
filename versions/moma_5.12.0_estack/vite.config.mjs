import { API_PREFIX } from './api-path.js';
import { DEMO_BASE, PLANNING_BASE } from './src/prototype-ui.mjs';
import { PORTAL_HOME_ENDPOINT } from './src/portal-home.mjs';
import {validateApplicationConfig} from './src/mock/application-data.js';
import { createServer, defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { createRequire } from 'node:module';
import { validateModelDataset, validateSystemModelData } from './src/mock/model-data.js';
import { copyFileSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

const portalAssetTypes = { '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.txt': 'text/plain', '.webp': 'image/webp' };

function servePublicPortal() {
  const root = path.resolve(import.meta.dirname, '../..');
  return {
    name: 'serve-public-portal',
    apply: 'serve',
    configureServer({ middlewares }) {
      middlewares.use(async (request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') return next();
        const pathname = request.url?.split('?')[0];
        const isHome = pathname === '/';
        const isAsset = /^\/portal\/(?:[\w-]+\/)*[\w.-]+\.[a-z]+$/.test(pathname);
        const type = isHome ? 'text/html; charset=utf-8' : isAsset && portalAssetTypes[path.extname(pathname)];
        if (!type) return next();
        try {
          const body = await readFile(path.resolve(root, isHome ? 'index.html' : pathname.slice(1)));
          response.setHeader('Content-Type', type);
          response.end(request.method === 'GET' ? body : undefined);
        } catch (error) {
          next(error.code === 'ENOENT' ? undefined : error);
        }
      });
    },
  };
}

function portalStartup() {
  let config;
  return {
    name: 'portal-startup',
    configResolved(resolved) { config = resolved; },
    transformIndexHtml() {
      if (config.env.VITE_MOMA_PRIVATE_SITE !== '1') return;
      return [{ tag: 'script', injectTo: 'head-prepend', children: `{
        const base = ${JSON.stringify(config.base)};
        const { pathname, search, hash, href } = location;
        if (!search && !hash && [base, base.slice(0, -1), base + 'index.html'].includes(pathname)) {
          const response = fetch(${JSON.stringify(API_PREFIX + PORTAL_HOME_ENDPOINT)}, {
            credentials: 'omit', signal: AbortSignal.timeout(2500),
          }).catch(() => null);
          window.momaPortalStartup = { entry: href, response };
        }
      }` }];
    },
  };
}

function serveTenant() {
  let tenant;
  return {
    name: 'serve-xa27-tenant',
    apply: 'serve',
    async configureServer(server) {
      const tenantBase = server.config.base + 'tenant/';
      const httpServer = server.httpServer || server.config.server.hmr?.server;
      tenant = await createServer({
        configFile: path.join(import.meta.dirname, 'tenant-xa27/vite.config.mjs'),
        mode: server.config.mode,
        server: {
          middlewareMode: true,
          hmr: httpServer ? { server: httpServer } : false,
          ws: Boolean(httpServer),
        },
      });
      server.middlewares.use((request, response, next) => {
        if (request.url?.startsWith(tenantBase)) return tenant.middlewares(request, response, next);
        next();
      });
    },
    closeBundle() { return tenant?.close(); },
  };
}

function serveOtherEdition() {
  let alternate;
  return {
    name: 'serve-other-prototype-edition',
    apply: 'serve',
    async configureServer(server) {
      const { httpServer } = server;
      // Only the listening server mounts the other edition.
      if (!httpServer) return;
      const mode = server.config.mode === 'planning' ? 'demo' : 'planning';
      alternate = await createServer({
        configFile: path.join(import.meta.dirname, 'vite.config.mjs'),
        mode,
        server: { middlewareMode: true, hmr: { server: httpServer } },
      });
      const base = alternate.config.base;
      const editionRoots = [server.config.base, base].map(path => path.slice(0, -1));
      server.middlewares.use((request, response, next) => {
        const url = request.url || '';
        if (url.startsWith(base)) return alternate.middlewares(request, response, next);
        const pathname = url.split('?')[0];
        if (!editionRoots.includes(pathname)) return next();
        response.writeHead(302, { Location: pathname + '/' + url.slice(pathname.length) }).end();
      });
    },
    closeBundle() { return alternate?.close(); },
  };
}
const semiPackage = createRequire(import.meta.url).resolve('@douyinfe/semi-ui');
const semiDate = (source, importer) => importer?.includes('/date-fns-tz/') && source.startsWith('date-fns/') ? createRequire(semiPackage).resolve(source) : null;

const adminScope = ':where(.xa24-admin)';
const tableTooltipScope = ':where(.xa24-table-tooltip)';
const documentElement = /^(?::root|body|html)(?![\w-])/;
const isHaloeStyle = node => node.source?.input.file?.replaceAll(path.sep, '/')
  .endsWith('/@cmss-bfs/haloe/dist/styles/haloe.css');
const scopeHaloeStyles = {
  postcssPlugin: 'xa24-scope-haloe',
  OnceExit(root) {
    const animations = new Set();
    root.walkAtRules(/keyframes$/, atRule => {
      if (!isHaloeStyle(atRule)) return;
      animations.add(atRule.params);
      atRule.params = 'xa24-' + atRule.params;
    });
    root.walkDecls(/^(?:-webkit-)?(?:animation(?:-name)?|font-family)$/, declaration => {
      if (!isHaloeStyle(declaration)) return;
      declaration.value = declaration.value.replace(/[\w-]+/g, token =>
        (declaration.prop === 'font-family' ? token === 'iconfont' : animations.has(token))
          ? 'xa24-' + token : token);
    });
    root.walkRules(rule => {
      if (!isHaloeStyle(rule) || /keyframes$/.test(rule.parent?.name || '')) return;
      rule.selectors = rule.selectors.flatMap(selector => {
        const normalized = selector.replace(/\s+\/deep\/\s+/g, ' ');
        if (documentElement.test(normalized)) return normalized.replace(documentElement, adminScope);
        const scoped = adminScope + ' ' + normalized;
        // HaloE moves marked table tooltips to body, outside the admin scope.
        if (/^\.haloe-tooltip-(popper|light)\b/.test(normalized)) return [scoped, tableTooltipScope + normalized];
        if (/^\.haloe-tooltip-(inner|arrow)\b/.test(normalized)) return [scoped, tableTooltipScope + ' ' + normalized];
        return scoped;
      });
    });
  },
};

export default defineConfig(({ mode }) => {
  const base = mode === 'planning' ? PLANNING_BASE : DEMO_BASE;
  const outDir = path.resolve(import.meta.dirname, '../../dist', base.slice(1, -1));
  return {
    root: import.meta.dirname,
    base,
    // Keep optimized modules inside the Vite root so imports share one browser URL.
    cacheDir: path.join(import.meta.dirname, 'node_modules', '.vite', base.slice(1, -1)),
    resolve: { alias: { '@': path.join(import.meta.dirname, 'src') } },
    css: { postcss: { plugins: [scopeHaloeStyles] } },
    optimizeDeps: { entries: ['index.html'], esbuildOptions: { plugins: [{ name: 'semi-date-fns', setup(build) {
      build.onResolve({ filter: /^date-fns\// }, ({ path: source, importer }) => {
        const path = semiDate(source, importer); if (path) return { path };
      });
    } }] } },
    server: { host: '127.0.0.1', proxy: { [API_PREFIX]: { target:'http://127.0.0.1:'+Number(process.env.MOMA_5120_BACKEND_PORT || 15120), changeOrigin: false } } },
    build: {
      outDir,
      assetsDir: "assets/compiled",
      emptyOutDir: true,
    },
    plugins: [{
      name: 'semi-date-fns',
      // Semi's date-fns-tz 1.x needs Semi's date-fns 2.x, while the application uses 4.x.
      enforce: 'pre',
      resolveId(source, importer) {
        return semiDate(source, importer);
      },
    }, react(), tailwindcss(), portalStartup(), servePublicPortal(), serveTenant(), serveOtherEdition(), {
      name: 'standalone-order-entry',
      buildStart() { validateModelDataset(); validateSystemModelData(); validateApplicationConfig(); },
      writeBundle() {
        const orderDir = path.join(outDir, 'order/serviceOrder');
        mkdirSync(orderDir, { recursive: true });
        copyFileSync(path.join(outDir, 'index.html'), path.join(orderDir, 'index.html'));
      },
    }],
  };
});

import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { API_PREFIX, isApiPath } from '../api-path.js';
import { startLocalBackend } from './local-runtime.js';
import { initializeModelServicesDemo } from './model-services-demo.js';
import { initializeOrganizationDemo } from './organization-demo.js';

const { values } = parseArgs({ options: {
  port: { type:'string', default:'5173' }, mode: { type:'string', default:'planning' }, 'complexity-routing-demo': { type:'boolean' },
} });
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535 || !['demo','planning'].includes(values.mode)) {
  throw Error('用法：npm run dev:preview -- [--port 5173] [--mode planning|demo] [--complexity-routing-demo]');
}

const admin = 'admin-001';
const accessCode = randomBytes(24).toString('hex');
const hash = createHash('sha256').update(accessCode).digest('hex');
const host = '127.0.0.1';
const origin = `http://${host}:${port}`;
const adminCookie = 'moma5120_v2_session=';
const previewCookie = `moma5120_preview_${port}=`;
const sessionPath = API_PREFIX + '/auth/me';
const loginPath = API_PREFIX + '/auth/login';
const archivedRequirements = fileURLToPath(new URL('../../../../prd/MoMA 管理工作台需求文档（演示版图文）.html', import.meta.url));
if (!process.env.MOMA_WORKBENCH_REQUIREMENTS_HTML && existsSync(archivedRequirements)) {
  process.env.MOMA_WORKBENCH_REQUIREMENTS_HTML = archivedRequirements;
}
const local = await startLocalBackend({ demo:true, presets:true, loginHashes:{ [admin]:hash } });

const forwardCookie = value => value.startsWith(adminCookie) ? previewCookie + value.slice(adminCookie.length) : value;
const backendRequest = (path, options) => local.runtime.dispatchFetch(new URL(path, local.url), options);

const previewSession = {
  name:'moma-local-preview-session',
  configureServer(server) {
    server.middlewares.use(async (request, response, next) => {
      const [pathname] = (request.url || '').split('?');
      if (!isApiPath(pathname)) return next();
      const cookies = (request.headers.cookie || '').split(';').map(value => value.trim()).filter(Boolean);
      const preview = cookies.find(value => value.startsWith(previewCookie));
      const otherCookies = cookies.filter(value => !value.startsWith(adminCookie) && !value.startsWith(previewCookie));
      if (preview) otherCookies.push(adminCookie + preview.slice(previewCookie.length));
      request.headers.cookie = otherCookies.join('; ');
      const { host:requestHost, origin:requestOrigin, 'sec-fetch-site':site } = request.headers;
      if (pathname !== sessionPath || request.method !== 'GET' || requestHost !== `${host}:${port}` ||
        (requestOrigin && requestOrigin !== origin) || (site && site !== 'same-origin')) return next();

      try {
        if (preview && (await backendRequest(sessionPath, { headers:{ cookie:request.headers.cookie } })).ok) return next();
        const signed = await backendRequest(loginPath, { method:'POST', headers:{ origin:local.url.origin,
          'content-type':'application/json', 'x-moma-request':'1' }, body:JSON.stringify({accountId:admin,accessCode}) });
        const session = signed.headers.getSetCookie().find(value => value.startsWith(adminCookie));
        if (!signed.ok || !session) throw Error('本地演示会话初始化失败');
        response.setHeader('Set-Cookie', forwardCookie(session));
        request.headers.cookie = [...otherCookies.filter(value => !value.startsWith(adminCookie)), session.split(';')[0]].join('; ');
        return next();
      } catch (error) {
        return next(error);
      }
    });
  },
};

let server;
try {
  await initializeOrganizationDemo(local.db);
  if (values['complexity-routing-demo']) {
    const { initializeComplexityRoutingDemo } = await import('./complexity-routing-demo.js');
    await initializeComplexityRoutingDemo(local.db);
  } else await initializeModelServicesDemo(local.db);
  server = await createServer({ configFile:fileURLToPath(new URL('../vite.config.mjs', import.meta.url)), mode:values.mode,
    plugins:[previewSession], server:{ host, port, strictPort:true, proxy:{ [API_PREFIX]:{
      target:local.url.origin, changeOrigin:false, configure:proxy => proxy.on('proxyRes', response => {
        const cookies = response.headers['set-cookie'];
        if (cookies) response.headers['set-cookie'] = cookies.map(forwardCookie);
      }),
    } } } });
  await server.listen();
  const page = values['complexity-routing-demo'] ? 'smart-routing' : 'dashboard';
  console.log(`本地免登录预览 ${origin}${server.config.base}#/admin-2/${page}`);
} catch (error) {
  await Promise.all([server?.close(), local.runtime.dispose()]);
  throw error;
}

for (const signal of ['SIGINT','SIGTERM']) process.once(signal, async () => {
  await Promise.all([server.close(), local.runtime.dispose()]);
  process.exit(0);
});

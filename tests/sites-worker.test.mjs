import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import test from "node:test";
import worker from "../worker/index.js";

test("serves existing static assets without a fallback", async () => {
  const calls = [];
  const response = await worker.fetch(new Request("https://example.test/assets/app.js"), {
    ASSETS: {
      fetch: async (request) => {
        calls.push(new URL(request.url).pathname);
        return new Response("asset", { status: 200 });
      },
    },
  });

  assert.equal(response.status, 200);
  assert.deepEqual(calls, ["/assets/app.js"]);
});

test('routes API v1 to the backend and never serves its failures as HTML', async () => {
  const env = { ASSETS: { fetch: () => { throw Error('API must not read assets'); } } };
  const missingBinding = await worker.fetch(new Request('https://example.test/api/v1/services'), env);
  assert.equal(missingBinding.status, 503);
  assert.equal((await missingBinding.json()).error.code, 'DATABASE_UNAVAILABLE');
  const unknown = await worker.fetch(new Request('https://example.test/api/v1/unknown', { headers: { accept: 'text/html' } }), env);
  assert.equal(unknown.status, 404);
  assert.equal((await unknown.json()).error.code, 'NOT_FOUND');
});

test('answers retired demo entry points with 410 rather than falling back to the portal', async () => {
  const env = { ASSETS: { fetch: () => { throw Error('A removed edition must not read assets'); } } };
  for (const path of ['/ui-modified', '/ui-modified/', '/ui-modified/tenant/', '/ui-modified/anything?next=1']) {
    const response = await worker.fetch(new Request('https://example.test' + path, { headers: { accept: 'text/html' } }), env);
    assert.equal(response.status, 410);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  }
});

test('answers retired supplier-template URLs with 410 without looking up static assets', async () => {
  const env = { ASSETS: { fetch: () => { throw Error('Retired template must not read assets'); } } };
  for (const base of ['ui-modified', 'planning', 'moma_5.12.0_estack']) {
    const url = 'https://example.test/' + base + '/templates/supplier-offers.xlsx';
    for (const request of [
      new Request(url),
      new Request(url, { method: 'HEAD' }),
      new Request(url + '?download=1', { headers: { Range: 'bytes=0-1023' } }),
    ]) {
      const response = await worker.fetch(request, env);
      assert.equal(response.status, 410);
      assert.equal(response.headers.get('Cache-Control'), 'no-store');
      assert.equal(await response.text(), '');
    }
  }
});

test("falls back to index.html for an unknown app route", async () => {
  const calls = [];
  const response = await worker.fetch(
    new Request("https://example.test/flow/step-two?source=share", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async (request) => {
          const url = new URL(request.url);
          calls.push(url.pathname + url.search);
          return new Response(url.pathname === "/index.html" ? "app" : "missing", {
            status: url.pathname === "/index.html" ? 200 : 404,
          });
        },
      },
    },
  );

  assert.equal(response.status, 200);
  assert.deepEqual(calls, ["/flow/step-two?source=share", "/index.html"]);
});

test("does not turn missing API or write requests into the app shell", async () => {
  for (const request of [
    new Request("https://example.test/api/5120/health", { headers: { accept: "text/html" } }),
    new Request("https://example.test/flow", { method: "POST", headers: { accept: "text/html" } }),
  ]) {
    let calls = 0;
    const response = await worker.fetch(request, {
      ASSETS: {
        fetch: async () => {
          calls += 1;
          return new Response("missing", { status: 404 });
        },
      },
    });

    assert.equal(response.status, 404);
    assert.equal(calls, 1);
  }
});

test('uses the planning shell for a nested planning route', async () => {
  const calls = [];
  await worker.fetch(new Request('https://example.test/planning/order/serviceOrder', {
    headers: { accept: 'text/html' },
  }), { ASSETS: { fetch: async request => {
    const pathname = new URL(request.url).pathname;
    calls.push(pathname);
    return new Response('', { status: calls.length === 1 ? 404 : 200 });
  } } });
  assert.deepEqual(calls, ['/planning/order/serviceOrder', '/planning/index.html']);
});

test("emits the files required by Sites packaging", async () => {
  await access(new URL("../dist/client/index.html", import.meta.url));
  await access(new URL("../dist/server/index.js", import.meta.url));
  await access(new URL("../dist/.openai/hosting.json", import.meta.url));
});

test('the release contains no retired failover, catalog or monitoring notes in either language', async () => {
  const client = new URL('../dist/client/', import.meta.url);
  const retired = /原型默认值参考|Prototype defaults reference|参考 Router 构造|The reference Router|更新间隔保存在原型设置中|The prototype saves the interval|原型观测|Prototype telemetry/i;
  const files = await readdir(client, { recursive: true });
  for (const file of files) {
    if (file === '_worker.js' || !/\.(?:html|js)$/.test(file)) continue;
    const match = retired.exec(await readFile(new URL(file, client), 'utf8'));
    if (match) assert.fail(`${file}: ${match[0]}`);
  }
});

test('the packaged Worker requires login for the enabled HTML document and keeps the retired document unavailable', async () => {
  const { default: packagedWorker } = await import('../dist/client/_worker.js');
  const env = { MODEL_OPS_DB: {}, ASSETS: { fetch: () => { throw Error('Documents must not read static assets'); } } };
  const headers = { accept: 'text/html' };
  const retired = await packagedWorker.fetch(new Request('https://example.test/api/v1/docs/model-operations', { headers }), env);
  assert.equal(retired.status, 404);
  assert.equal((await retired.json()).error.code, 'NOT_FOUND');
  const response = await packagedWorker.fetch(new Request('https://example.test/api/v1/docs/workbench-requirements', { headers }), env);
  const supplement = await packagedWorker.fetch(new Request('https://example.test/api/v1/docs/workbench-requirements/2026-12-06', { headers }), env);
  assert.equal(supplement.status, 401);
  for (const version of ['v5.11.1', 'v5.11.2']) {
    const path = '/api/v1/docs/workbench-requirements/' + version;
    const page = await packagedWorker.fetch(new Request('https://example.test' + path, { headers }), env);
    assert.equal(page.status, 401);
    assert.equal(page.headers.get('cache-control'), 'private, no-store');
    const text = await page.text();
    assert(text.includes('/planning/#/auth/login?returnTo=' + encodeURIComponent(path)));
    assert.doesNotMatch(text, /JIUTIAN-|<article/);
  }
  assert.equal(supplement.headers.get('Cache-Control'), 'private, no-store');
  assert.match(await supplement.text(), /\/planning\/#\/auth\/login\?returnTo=%2Fapi%2Fv1%2Fdocs%2Fworkbench-requirements%2F2026-12-06/);
  if (process.env.MOMA_WORKBENCH_REQUIREMENTS_HTML) {
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    const html = await response.text();
    assert.match(html, /登录后查看需求文档/);
    assert.doesNotMatch(html, /<article|data:image/);
  } else {
    assert.equal(response.status, 404);
    assert.equal((await response.json()).error.code, 'NOT_FOUND');
  }
});

test('routes retired template URLs to the Worker and ships the shared model-material workbook', async () => {
  const routes = JSON.parse(await readFile(new URL('../dist/client/_routes.json', import.meta.url), 'utf8'));
  assert.deepEqual(routes, {
    version: 1,
    include: ['/api/v1', '/api/v1/*', '/ui-modified', '/ui-modified/*', '/planning/templates/supplier-offers.xlsx', '/moma_5.12.0_estack/templates/supplier-offers.xlsx'],
    exclude: [],
  });
  const assets = new URL('../dist/client/planning/templates/', import.meta.url);
  await assert.rejects(access(new URL('supplier-offers.xlsx', assets)), { code: 'ENOENT' });
  const workbook = await readFile(new URL('model-material-import.xlsx', assets));
  assert.deepEqual(workbook.subarray(0, 4), Buffer.from([80, 75, 3, 4]));
});

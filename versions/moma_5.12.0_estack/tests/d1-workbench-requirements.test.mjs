import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { startLocalBackend } from '../database/local-runtime.js';

const origin = 'https://example.test';
const url = origin + '/api/v1/docs/workbench-requirements';
const supplementUrl = url + '/2026-12-06';
const versionStories = {
  '5.11.1': ['17739', '17752', '17753'],
  '5.11.2': ['17754', '17755', '17756', '17757', '17758', '17759', '17785'],
};
const oldUrl = origin + '/api/v1/docs/model-operations';
const expectedHeaders = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'private, no-store',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex, nofollow, noarchive',
};

test('workbench HTML is private, role-gated, read-only and byte-exact', { timeout: 30_000 }, async t => {
  const configuredSource = process.env.MOMA_WORKBENCH_REQUIREMENTS_HTML;
  let source = configuredSource;
  if (!source) {
    const directory = await mkdtemp(join(tmpdir(), 'moma-workbench-contract-'));
    t.after(() => rm(directory, { recursive: true, force: true }));
    source = join(directory, 'workbench.html');
    await writeFile(source, '<!doctype html><title>管理工作台需求文档</title><h1>模型接入</h1>');
  }
  const expected = await readFile(source);
  const accessCode = randomUUID();
  const digest = createHash('sha256').update(accessCode).digest('hex');
  const loginHashes = Object.fromEntries(['admin-001', 'workbench-ops', 'workbench-operator', 'zqzh'].map(id => [id, digest]));
  process.env.MOMA_WORKBENCH_REQUIREMENTS_HTML = source;
  let local;
  try {
    local = await startLocalBackend({ presets: true, loginHashes });
  } finally {
    if (configuredSource === undefined) delete process.env.MOMA_WORKBENCH_REQUIREMENTS_HTML;
    else process.env.MOMA_WORKBENCH_REQUIREMENTS_HTML = configuredSource;
  }
  t.after(() => local.runtime.dispose());
  await local.db.batch([
    local.db.prepare('INSERT INTO admin_accounts(id,name,role) VALUES(?,?,?)').bind('workbench-ops', '运维测试', '运维人员'),
    local.db.prepare('INSERT INTO admin_accounts(id,name,role) VALUES(?,?,?)').bind('workbench-operator', '运营测试', '运营人员'),
  ]);

  async function login(path, identity, cookieName, expectedRole) {
    const response = await local.runtime.dispatchFetch(origin + path, {
      method: 'POST',
      headers: { origin, 'x-moma-request': '1', 'content-type': 'application/json' },
      body: JSON.stringify({ ...identity, accessCode }),
    });
    assert.equal(response.status, 200);
    if (expectedRole) assert.equal((await response.json()).account.role, expectedRole);
    const session = response.headers.getSetCookie().find(value => value.startsWith(cookieName + '=') && !value.includes('Max-Age=0'));
    assert(session);
    assert(session.includes('Path=/api/v1'));
    return session.split(';')[0];
  }

  const admin = await login('/api/v1/auth/login', { accountId: 'admin-001' }, 'moma5120_v2_session', '平台管理员');
  const operator = await login('/api/v1/auth/login', { accountId: 'workbench-operator' }, 'moma5120_v2_session', '运营人员');
  const ops = await login('/api/v1/auth/login', { accountId: 'workbench-ops' }, 'moma5120_v2_session', '运维人员');
  const tenant = await login('/api/v1/market/login', { username: 'zqzh', accountType: 'enterprise' }, 'moma5120_v2_market');

  for (const [cookie, expectedStatus, code] of [
    ['', 401, 'SESSION_EXPIRED'],
    [tenant, 401, 'SESSION_EXPIRED'],
    [ops, 403, 'FORBIDDEN'],
  ]) {
    for (const target of [url, supplementUrl, ...Object.keys(versionStories).map(version => url + '/v' + version)]) {
      const denied = await local.runtime.dispatchFetch(target, { headers: { cookie } });
      assert.equal(denied.status, expectedStatus);
      assert.equal(denied.headers.get('cache-control'), 'no-store');
      const error = await denied.json();
      assert.equal(error.error.code, code);
      assert.equal(Object.hasOwn(error, 'html'), false);
    }
  }

  const loginLink = '/planning/#/auth/login?returnTo=%2Fapi%2Fv1%2Fdocs%2Fworkbench-requirements';
  for (const [cookie, status, text] of [
    ['', 401, '登录后查看需求文档'],
    [tenant, 401, '登录后查看需求文档'],
    [ops, 403, '当前账号无权查看需求文档'],
  ]) {
    const page = await local.runtime.dispatchFetch(url, {
      headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', cookie },
    });
    assert.equal(page.status, status);
    assert.match(page.headers.get('content-type'), /^text\/html/);
    assert.equal(page.headers.get('cache-control'), 'private, no-store');
    assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(page.headers.get('vary'), 'Accept');
    const html = await page.text();
    assert(html.includes(text));
    assert(html.includes('href="' + loginLink + '"'));
    assert(!html.includes('data:image'));
    assert(!html.includes('<script'));
  }

  for (const cookie of [admin, operator]) {
    const get = await local.runtime.dispatchFetch(url, { headers: { cookie } });
    assert.equal(get.status, 200);
    for (const [name, value] of Object.entries(expectedHeaders)) assert.equal(get.headers.get(name), value, name);
    const received = Buffer.from(await get.arrayBuffer());
    assert(received.equals(expected), 'Protected response differs from the verified HTML input');

    const head = await local.runtime.dispatchFetch(url, { method: 'HEAD', headers: { cookie } });
    assert.equal(head.status, 200);
    for (const [name, value] of Object.entries(expectedHeaders)) assert.equal(head.headers.get(name), value, name);
    assert.equal((await head.arrayBuffer()).byteLength, 0);
  }

  const post = await local.runtime.dispatchFetch(url, { method: 'POST', headers: { origin, 'x-moma-request': '1', cookie: admin } });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
  assert.equal((await post.json()).error.code, 'METHOD_NOT_ALLOWED');

  const loginPage = await local.runtime.dispatchFetch(supplementUrl, { headers: { accept: 'text/html' } });
  assert.equal(loginPage.status, 401);
  const loginHtml = await loginPage.text();
  assert(loginHtml.includes('href="' + loginLink + '%2F2026-12-06"'));
  assert.doesNotMatch(loginHtml, /批量新建模型服务/);
  for (const cookie of [admin, operator]) {
    const get = await local.runtime.dispatchFetch(supplementUrl, { headers: { cookie } });
    assert.equal(get.status, 200);
    for (const [name, value] of Object.entries(expectedHeaders)) assert.equal(get.headers.get(name), value, name);
    const html = await get.text();
    assert.match(html, /<title>MoMA 管理工作台需求文档（2026-12-06）<\/title>/);
    assert.match(html, /批量新建模型服务/);
    assert.match(html, /待确认项/);
    assert.match(html, /<nav aria-label="目录"><details open><summary>目录<\/summary>/);
    assert.match(html, /<article id="content" tabindex="-1">/);
    assert.deepEqual([...html.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map(([, heading]) => heading),
      ['1 引言', '2 软件需求概述', '3 需求详细描述', '4 待确认项']);
    for (const [, fragment] of html.matchAll(/<a href="#([^"]+)"/g)) {
      assert(html.includes('id="' + decodeURIComponent(fragment) + '"'), fragment);
    }
  }
  const supplementHead = await local.runtime.dispatchFetch(supplementUrl, { method: 'HEAD', headers: { cookie: admin } });
  assert.equal(supplementHead.status, 200);
  assert.equal(await supplementHead.text(), '');
  const unknownDate = await local.runtime.dispatchFetch(url + '/2026-12-07', { headers: { cookie: admin } });
  assert.equal(unknownDate.status, 404);

  for (const [version, issues] of Object.entries(versionStories)) {
    const target = url + '/v' + version;
    for (const cookie of [admin, operator]) {
      const response = await local.runtime.dispatchFetch(target, { headers: { cookie } });
      assert.equal(response.status, 200);
      for (const [name, value] of Object.entries(expectedHeaders)) assert.equal(response.headers.get(name), value, name);
      const html = await response.text();
      assert(html.includes('<title>MoMA V' + version + ' 版本需求文档</title>'));
      assert.deepEqual([...html.matchAll(/JIUTIAN-(\d+)/g)].map(match => match[1]), issues);
      const links = [...html.matchAll(/<li class="level-(\d)"><a href="#([^"]+)"/g)];
      const chapters = links.filter(([, level]) => level === '1');
      const stories = links.filter(([, level]) => level === '2');
      assert.equal(chapters.length, 5);
      assert.equal(stories.length, issues.length);
      for (const [, level, fragment] of links) {
        assert(html.includes('<h' + (Number(level) + 1) + ' id="' + decodeURIComponent(fragment) + '"'));
      }
      const sections = html.split('<h3 ').filter(part => /^[^>]*>3\.\d+\s/.test(part));
      assert.equal(sections.length, issues.length);
      for (const [index, id] of issues.entries()) {
        const section = sections[index].split('<h2 ')[0];
        assert(section.includes('JIUTIAN-' + id));
        if (id === '17752') {
          assert.equal(section.split('JIUTIAN-17752')[1].replace(/<[^>]*>/g, '').trim(), '');
        } else {
          assert.match(section, /FR-\d+-\d+/);
          assert.match(section, /AC-\d+-\d+/);
        }
      }
    }
    const head = await local.runtime.dispatchFetch(target, { method: 'HEAD', headers: { cookie: admin } });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
    const write = await local.runtime.dispatchFetch(target, { method: 'POST', headers: { origin, 'x-moma-request': '1', cookie: admin } });
    assert.equal(write.status, 405);
  }

  for (const options of [
    {},
    { headers: { cookie: admin } },
    { method: 'POST', headers: { origin, 'x-moma-request': '1', cookie: admin } },
  ]) {
    const removed = await local.runtime.dispatchFetch(oldUrl, options);
    assert.equal(removed.status, 404);
    const body = await removed.json();
    assert.equal(body.error.code, 'NOT_FOUND');
    assert.equal(Object.hasOwn(body, 'html'), false);
  }
});

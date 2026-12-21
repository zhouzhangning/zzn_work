import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createTestHarness } from 'wrangler';
import { empty } from '../cloud/validate.mjs';
import { signForm } from './signin.mjs';

const configPath = 'wrangler.jsonc';
const key = randomBytes(32).toString('base64url');
test('Pages serves the production host and forwards authenticated requests to the private Worker', async t => {
  // The Wrangler test harness requires a Worker-style entry even for a Pages _worker.js.
  const proxy = 'tests/pages.worker.jsonc';
  const pages = JSON.parse(readFileSync('pages/wrangler.jsonc', 'utf8'));
  const backend = JSON.parse(readFileSync(configPath, 'utf8'));
  assert.deepEqual(pages.services, JSON.parse(readFileSync(proxy, 'utf8')).services);
  assert.equal(pages.services[0].service, backend.name);
  assert.equal(backend.workers_dev, false);
  const service = createTestHarness({ workers: [
    { configPath: proxy }, { configPath, secrets: { ORBIT_KEY: key } }
  ] });
  t.after(() => service.close());
  await service.listen();
  const origin = 'https://' + pages.name + '.pages.dev';
  const entry = service.getWorker();
  const send = (path, options = {}) => entry.fetch(origin + path, { redirect: 'manual', ...options });
  assert.equal((await entry.fetch('https://preview.zznw.pages.dev/')).status, 404);
  assert.match(await (await send('/')).text(), /设置管理员/);
  assert.equal((await send('/api/workspace')).status, 401);
  assert.equal((await send('/api/tasks')).status, 401);
  assert.equal((await send('/orbit-handoff.zip')).status, 401);
  const signIn = await send('/session', { method: 'POST', headers: { Origin: origin },
    body: await signForm(key) });
  assert.equal(signIn.status, 303);
  const cookie = signIn.headers.get('set-cookie');
  assert.match(cookie, /^__Host-orbit=.*; Secure/);
  const headers = { Cookie: cookie.split(';')[0], 'X-Orbit': 'personal-v1' };
  assert.match(await (await send('/', { headers })).text(), /data-cloud="true"/);
  const ui = await send('/orbit.js', { headers });
  assert.equal(ui.status, 200);
  const bundle = await ui.text();
  assert.match(bundle, /createTaskSupport\(\)/);
  assert.doesNotMatch(bundle, /createTaskBoard\(\)|我的项目|代码工具库/);
  assert.match(bundle, /项目管理中心/);
  assert.match(bundle, /工具库中心/);
  assert.match(bundle, /问题报告中心/);
  assert.match(bundle, /#tasks.*tab = 1/);
  assert.match(bundle, /#reports.*tab = 9/);
  assert.match(bundle, /href="\/orbit-handoff\.zip"/);
  const download = await send('/orbit-handoff.zip', { headers });
  assert.equal(download.status, 200);
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), readFileSync('dist/team/orbit-handoff.zip'));
  assert.equal((await send('/api/tasks', { headers })).status, 401);
  const tasks = await send('/api/tasks', { headers: { ...headers, 'X-Orbit-Account': 'u0' } });
  assert.equal(tasks.status, 200);
  assert.deepEqual((await tasks.json()).tasks, []);
  assert.equal((await send('/api/workspace', { headers })).status, 200);
  assert.equal((await send('/api/library', { headers })).status, 200);
});

async function runtime(t, secret) {
  const server = createTestHarness({ workers: [{ configPath, secrets: { ORBIT_KEY: secret } }] });
  t.after(() => server.close());
  const { url } = await server.listen();
  const origin = url.origin;
  const send = (path, method = 'GET', body, headers = {}) =>
    server.fetch(path, { method, headers: { Origin: origin, ...headers }, body, redirect: 'manual' });
  const login = async (value, headers) => send('/session', 'POST', await signForm(key,{setup:value}), headers);
  const cookie = async () => {
    const response = await login(key);
    assert.equal(response.status, 303);
    const header = response.headers.get('set-cookie');
    assert.match(header, /HttpOnly; SameSite=Strict/);
    return header.split(';')[0];
  };
  const client = token => (path, method = 'GET', doc, revision, headers) => send('/api/' + path,
    method, JSON.stringify(doc), { Cookie: token, 'X-Orbit': 'personal-v1', 'Content-Type': 'application/json',
      ...(revision === undefined ? {} : { 'X-Revision': String(revision) }), ...headers });
  return { server, send, login, cookie, client };
}
const request = {
  id: 'r1', name: '云端测试', source: '', notes: '', d: '2026-12-17', priority: 0, state: 0, project: ''
};
const workspace = { ...empty.workspace, requests: [request] };
const tool = {
  id: 't1', name: '计算', desc: '示例工具', type: 0, kind: 0, fav: false, day: '2026-12-17',
  cmd: '', doc: '', next: '', path: '', repo: '', slug: '', io: ['', ''], stack: [],
  links: [], releases: [], version: ''
};
const library = { ...empty.library, tools: [tool] };

test('no personal access without a configured secret', async t => {
  const { send } = await runtime(t, '');
  assert.equal((await send('/')).status, 503);
  assert.equal((await send('/api/workspace')).status, 503);
});

test('sign-in, origin checks, protected assets and logout', async t => {
  const { send, login, cookie, client } = await runtime(t, key);
  assert.match(await (await send('/')).text(), /设置管理员/);
  assert.equal((await send('/api/workspace')).status, 401);
  assert.equal((await send('/orbit.js')).status, 401);
  assert.equal((await login('invalid')).status, 401);
  assert.equal((await login(key, { Origin: 'https://other.invalid' })).status, 403);
  const token = await cookie();
  const home = await send('/', 'GET', undefined, { Cookie: token });
  assert.equal(home.status, 200);
  assert.match(await home.text(), /data-cloud="true"/);
  assert.match(home.headers.get('cache-control'), /no-store/);
  assert.equal((await client(token + 'x')('workspace')).status, 401);
  assert.equal((await send('/api/library', 'GET', undefined, { Cookie: token })).status, 403);
  assert.equal((await client(token)('stop','POST')).status, 404);
  assert.equal((await client(token)('workspace','PUT', workspace, 0, { Origin: 'null' })).status, 403);
  const logout = await send('/session', 'DELETE', undefined, { Cookie: token });
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
});

test('two devices, independent stores, atomic conflicts and snapshot restore after restart', async t => {
  const { server, cookie, client } = await runtime(t, key);
  const pc = client(await cookie()), phone = client(await cookie());
  for (const [kind, doc, prefix] of [['workspace',workspace,''],['library',library,'library/']]) {
    assert.deepEqual(await (await pc(kind)).json(), { revision: 0, workspace: empty[kind], backedUp: true });
    assert.equal((await phone(kind, 'PUT', {}, 0)).status, 422);
    assert.equal((await phone(kind, 'PUT', doc)).status, 400);
    const writes = await Promise.all([pc(kind, 'PUT', doc, 0), phone(kind, 'PUT', doc, 0)]);
    assert.deepEqual(writes.map(r => r.status).sort(), [200,409]);
    assert.deepEqual((await (await phone(kind)).json()).workspace, doc);
    const [snapshot] = await (await pc(prefix + 'backups')).json();
    assert.match(snapshot.file, /^orbit-\d{8}-\d{6}-\d{3}-r1\.json$/);
    const restore = prefix + 'restore?file=' + snapshot.file;
    assert.equal((await pc(kind, 'PUT', empty[kind], 1)).status, 200);
    await server.getWorker().evictDurableObject('OrbitSpace', { name: kind });
    assert.equal((await phone(restore, 'POST', undefined, 1)).status, 409);
    const restored = await (await phone(restore, 'POST', undefined, 2)).json();
    assert.equal(restored.revision, 3);
    assert.deepEqual(restored.workspace, doc);
    assert.equal((await (await pc(prefix + 'backups')).json()).length, 3);
  }
  assert.equal((await phone('restore?file=../x', 'POST', undefined, 3)).status, 404);
  assert.deepEqual((await (await pc('workspace')).json()).workspace, workspace);
});

test('large UTF-8 records span SQLite chunks, retention and invalid data', async t => {
  const { cookie, client } = await runtime(t, key);
  const api = client(await cookie());
  const doc = structuredClone(workspace);
  doc.requests[0].notes = '资料'.repeat(180000);
  assert.equal((await api('workspace', 'PUT', doc, 0)).status, 200);
  assert.deepEqual((await (await api('workspace')).json()).workspace, doc);
  doc.requests[0].notes = '';
  doc.requests[0].d = '2026-02-29';
  assert.equal((await api('workspace', 'PUT', doc, 1)).status, 422);
  for (let i = 1; i <= 31; i++) assert.equal((await api('workspace', 'PUT', workspace, i)).status, 200);
  const files = await (await api('backups')).json();
  assert.equal(files.length, 30);
  assert.match(files[0].file, /-r32\.json$/);
  assert.deepEqual(await (await api('library/backups')).json(), []);
});

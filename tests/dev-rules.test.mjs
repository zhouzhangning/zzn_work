import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createTestHarness } from 'wrangler';
import { digest } from '../cloud/dingtalk.mjs';
import { normalizeDevRule } from '../cloud/dev-rules.mjs';
import { initial, OWNER } from '../cloud/team.mjs';
import { empty } from '../cloud/validate.mjs';

const route = '/api/dev-rules';
const base = { mode: 'ui', agent: 'codex', domain: '', note: '保留现有工作台样式' };
const project = { ...base, projectId: 'p1', domain: 'research', note: '私人项目验收约定' };
const workspace = {
  ...empty.workspace,
  projects: [{ id: 'p1', name: '个人项目', c: 0, goal: '', links: '', logs: [
    { d: '2026-01-01', s: 0, t: '立项', start: '', due: '', proof: '', node: '', next: '' },
  ] }],
};
const save = (revision, entry = project) => ({ op: 'save', requestId: randomUUID(), revision, entry });
const clear = (revision, projectId) => ({ op: 'clear', requestId: randomUUID(), revision, projectId });
const restore = (revision, backup) => ({ op: 'import', requestId: randomUUID(), revision, backup });
const categories = (revision, items) => ({ op: 'categories', requestId: randomUUID(), revision, categories: items });

async function ok(promise) {
  const res = await promise;
  const body = await res.text();
  assert.equal(res.status, 200, body);
  return JSON.parse(body);
}

// Bound members in a disposable local worker only, no OAuth or real accounts.
async function setup(t) {
  const config = { owner: 'owner', appKey: 'key', corpId: 'company', secret: 'placeholder' };
  const server = createTestHarness({ workers: [{
    configPath: 'wrangler.jsonc',
    secrets: { ORBIT_KEY: randomBytes(32).toString('hex'), DING_CONFIG: JSON.stringify(config) },
  }] });
  t.after(() => server.close());
  const { url } = await server.listen();
  await server.fetch('/');
  const worker = server.getWorker();
  const db = await worker.getDurableObjectStorage('OrbitSpace', { name: 'org-v2' });
  const directory = initial();
  directory.bound = { corp: config.corpId, app: config.appKey, owner: config.owner };
  directory.checked = Date.now();
  directory.users.push({ ...directory.users[0], id: 'u1', login: 'member', name: '成员' });
  await db.exec('INSERT OR REPLACE INTO chunks VALUES(?,?,?)', 'directory', 0,
    new TextEncoder().encode(JSON.stringify(directory)).buffer);
  async function session(uid) {
    const token = randomUUID() + randomUUID();
    await db.exec('INSERT INTO tickets VALUES(?,?,?,?)',
      'session:' + await digest(token), uid, Date.now() + 120000, String(Date.now()));
    const call = (path = route, method = 'GET', body, extra) => server.fetch(path, {
      method, body: JSON.stringify(body), redirect: 'manual',
      headers: {
        Origin: url.origin, Cookie: 'orbit_local=' + token, 'X-Orbit': 'personal-v1',
        'X-Orbit-Account': uid, 'Content-Type': 'application/json', ...extra,
      },
    });
    return {
      call, post: (x, extra) => call(route, 'POST', x, extra),
      workspace: (revision, data) => call('/api/workspace', 'PUT', data, { 'X-Revision': String(revision) }),
    };
  }
  return {
    a: await session(OWNER), b: await session(OWNER), member: await session('u1'),
    restart: () => worker.evictDurableObject('OrbitSpace', { name: 'workspace' }),
  };
}

test('only portable rule selections and short, non-sensitive notes are accepted', () => {
  for (const note of ['x'.repeat(1201), 'D:\\临时\\test', '根目录为D:/work', '/home/name/repo',
    '使用 /tmp/src', '用 ~/work', 'file:///private/a', '\\\\server\\share', 'API_KEY = hidden',
    '密码：私有值', 'Bearer secret', 'sk-sample-value', 'https://me:pass@test.invalid/']) {
    assert.throws(() => normalizeDevRule({ ...base, note }), { status: 422 });
  }
  for (const bad of [null, [], {}, project, { ...base, mode: 'run' }, { ...base, agent: '' },
    { ...base, domain: 'server' }, { ...base, note: 1 }]) {
    assert.throws(() => normalizeDevRule(bad), { status: 422 });
  }
  const note = '先看 docs/guide.md 和 https://example.org/docs/guide，不要上传 Token';
  assert.equal(normalizeDevRule({ ...base, note: '  ' + note }).note, note);
});

test('private rule updates survive restart and respect session, revision and retry boundaries', async t => {
  const { a, b, member, restart } = await setup(t);
  assert.equal((await a.call(route, 'GET', undefined, { Cookie: '' })).status, 401);
  assert.equal((await a.call(route, 'GET', undefined, { 'X-Orbit-Account': '' })).status, 401);
  assert.equal((await a.post(save(0), { 'X-Orbit': '' })).status, 403);
  assert.equal((await a.post(save(0), { Origin: 'https://invalid.example' })).status, 403);
  assert.equal((await a.post(save(0), { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await member.post(save(0), { 'X-Orbit-Account': OWNER })).status, 401);
  assert.equal((await a.post(save(0))).status, 422);
  assert.equal((await a.post({ ...save(0), account: OWNER })).status, 422);
  assert.equal((await a.post(save(0, { ...project, command: 'test' }))).status, 422);
  assert.deepEqual(await ok(a.call()), {
    format: 'orbit-dev-rules-1', account: OWNER, revision: 0, entries: [], categories: null,
  });
  await ok(a.workspace(0, workspace));
  const request = save(0);
  const result = await ok(a.post(request));
  assert.deepEqual(result.entries, [project]);
  assert.equal(result.revision, 1);
  await restart();
  assert.deepEqual(await ok(b.call()), result);
  assert.equal((await ok(b.post(request))).replayed, true);
  assert.equal((await b.post({ ...request, revision: 1 })).status, 409);
  for (const path of ['/api/team', '/api/workspace', '/api/tasks', '/api/library'])
    assert.doesNotMatch(JSON.stringify(await ok(a.call(path))), /私人项目验收约定/);
  const responses = await Promise.all([a.post(save(1)), b.post(clear(1, project.projectId))]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
  assert.equal((await ok(a.call())).revision, 2);
  assert.equal((await ok(b.call('/api/workspace'))).revision, 1);
  assert.deepEqual((await ok(member.call())).entries, []);
  assert.equal((await member.post(save(0))).status, 422);
  await ok(member.workspace(0, workspace));
  assert.equal((await ok(member.post(save(0)))).revision, 1);
  assert.equal((await member.post(restore(1, result))).status, 403);
  assert.equal((await ok(a.call())).revision, 2);
});

test('private backup import is atomic, fills gaps, skips missing projects and allows orphan cleanup', async t => {
  const { a } = await setup(t);
  await ok(a.workspace(0, workspace));
  const global = { ...base, projectId: '' };
  await ok(a.post(save(0, global)));
  const backup = await ok(a.post(save(1)));
  await ok(a.post(clear(2, '')));
  await ok(a.post(save(3, { ...project, note: '较新的项目约定' })));
  for (const bad of [{ ...project, note: 'API_KEY=x' }, global]) {
    assert.equal((await a.post(restore(4, { ...backup, entries: [global, bad] }))).status, 422);
    assert.equal((await ok(a.call())).entries.length, 1);
  }
  const result = await ok(a.post(restore(4, backup)));
  assert.equal(result.imported, 1);
  assert.equal(result.entries.find(r => r.projectId).note, '较新的项目约定');
  assert.deepEqual(result.entries.find(r => !r.projectId), global);
  await ok(a.workspace(1, empty.workspace));
  assert.equal((await a.post(save(5))).status, 422);
  assert.deepEqual((await ok(a.post(clear(5, 'p1')))).entries, [global]);
  const command = restore(6, backup);
  assert.equal((await ok(a.post(command))).imported, 0);
  assert.deepEqual((await ok(a.post(command))).entries, [global]);
  assert.equal((await ok(a.call())).revision, 7);
  assert.deepEqual((await ok(a.call())).entries, [global]);
});

test('personal rule categories preserve code and order, reject stale writes and stay account-private', async t => {
  const { a, b, member, restart } = await setup(t);
  const ui = { id: 'ui', name: '网站 UI', text: '保留现有工作台样式' };
  const extra = { id: 'b'.repeat(32), name: '脚本检查', text: '  # 私人代码示例\n  cd .\\src\n  node /tmp/check.js\n' };
  const command = categories(0, [extra, ui]);
  const original = await ok(a.post(command));
  assert.deepEqual(original.categories, [extra, ui]);
  await restart();
  assert.deepEqual(await ok(b.call()), original);
  assert.equal((await ok(b.post(command))).replayed, true);
  assert.equal((await b.post(categories(0, []))).status, 409);
  assert.equal((await ok(member.call())).categories, null);
  assert.equal((await member.post(restore(0, original))).status, 403);
  for (const path of ['/api/team', '/api/workspace', '/api/tasks', '/api/library'])
    assert.doesNotMatch(JSON.stringify(await ok(a.call(path))), /私人代码示例/);
  const global = { ...base, projectId: '' };
  const saved = await ok(a.post(save(1, global)));
  assert.deepEqual(saved.categories, original.categories);
  const cleared = await ok(a.post(categories(2, [])));
  assert.deepEqual(cleared.entries, [global]);
  assert.deepEqual((await ok(b.call())).categories, []);
  const { categories: ignored, ...legacy } = saved;
  assert.deepEqual((await ok(a.post(restore(3, legacy)))).categories, []);
  const edited = { ...ui, text: '本机修改' };
  const sameName = { ...extra, id: 'script' };
  await ok(a.post(categories(4, [edited, sameName])));
  const newItem = { id: 'automation', name: '自动化', text: '确认运行范围。' };
  const restored = await ok(a.post(restore(5, { ...original, categories: [ui, extra, newItem] })));
  assert.equal(restored.imported, 1);
  assert.deepEqual(restored.categories, [edited, sameName, newItem]);
  assert.deepEqual(restored.entries, [global]);
});

test('categories reject duplicates, credentials and oversize documents without partial writes', async t => {
  const { a } = await setup(t);
  const row = { id: 'security', name: '安全检查', text: '请勿粘贴密码或密钥。' };
  const items = Array.from({ length: 61 }, (_, i) =>
    ({ ...row, id: i.toString(16).padStart(32, '0'), name: String(i) }));
  for (const invalid of [
    null, {}, items, [{ ...row, id: '' }], [{ ...row, id: 'bad' }], [{ ...row, command: 'run' }],
    [row, { ...row, name: '其他' }], [row, { ...row, id: 'ui', name: ' 安全检查 ' }],
    [{ ...row, name: 'A' }, { ...row, id: 'ui', name: 'a' }],
    [{ ...row, name: 'x'.repeat(37) }], [{ ...row, name: '' }], [{ ...row, text: '  ' }],
    [{ ...row, text: 'a'.repeat(12001) }], [{ ...row, text: 'API_KEY=do-not-store' }],
  ]) assert.equal((await a.post(categories(0, invalid))).status, 422);
  const large = items.slice(0, 31).map(item => ({ ...item, text: '验'.repeat(12000) }));
  assert.equal((await a.post(categories(0, large))).status, 413);
  const before = await ok(a.call());
  assert.equal(before.revision, 0);
  assert.equal(before.categories, null);
  const invalid = { ...before, entries: [{ ...base, projectId: '' }], categories: [row, row] };
  assert.equal((await a.post(restore(0, invalid))).status, 422);
  assert.deepEqual(await ok(a.call()), before);
  assert.equal((await ok(a.post(categories(0, items.slice(0, 60))))).categories.length, 60);
  assert.equal((await a.post(restore(1, { ...before, categories: [row] }))).status, 422);
});

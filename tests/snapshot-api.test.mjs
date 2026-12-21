import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createTestHarness } from 'wrangler';
import { empty } from '../cloud/validate.mjs';
import { signForm } from './signin.mjs';

const size = doc => Buffer.byteLength(JSON.stringify(doc));
const docs = {
  workspace: { ...empty.workspace, requests: [{
    id: 'r1', name: '测试', source: '', notes: '资料'.repeat(180000), d: '2026-12-17',
    priority: 0, state: 0, project: '',
  }] },
  library: { ...empty.library, tools: [{
    id: 't1', name: '测试', desc: '说明'.repeat(400), type: 0, kind: 0, fav: false, day: '2026-12-17',
    cmd: '', doc: '', next: '', path: '', repo: '', slug: '', io: ['', ''], stack: [],
    links: [], releases: [], version: '',
  }] },
};

test('revision polling, byte totals and read-only backup preview survive a restart', async t => {
  const key = randomBytes(32).toString('base64url');
  const server = createTestHarness({
    workers: [{ configPath: 'wrangler.jsonc', secrets: { ORBIT_KEY: key } }],
  });
  t.after(() => server.close());
  const { url } = await server.listen();
  const login = await server.fetch('/session', {
    method: 'POST', redirect: 'manual', headers: { Origin: url.origin }, body: await signForm(key),
  });
  assert.equal(login.status, 303);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const api = (path, method = 'GET', revision, doc) => server.fetch('/api/' + path, {
    method, body: JSON.stringify(doc), headers: {
      Cookie: cookie, Origin: url.origin, 'X-Orbit': 'personal-v1', 'X-Orbit-Account': 'u0',
      'Content-Type': 'application/json', ...(revision == null ? {} : { 'X-Revision': String(revision) }),
    },
  });
  const get = async path => {
    const response = await api(path);
    assert.equal(response.status, 200, path);
    return response.json();
  };
  for (const [kind, doc] of Object.entries(docs)) {
    const prefix = kind === 'library' ? 'library/' : '';
    assert.deepEqual(await get(kind + '?since=0'), { same: true, revision: 0 });
    assert.deepEqual(await get(kind + '?revision=1'), {revision:0});
    assert.deepEqual(await get(kind + '?usage=1'),
      { revision: 0, versions: 0, bytes: 0, rawBytes: 0, storedBytes: 0 });
    for (const query of ['since=-1', 'since=1&since=2', 'since=2&usage=1', 'usage=0'])
      assert.equal((await api(kind + '?' + query)).status, 400);
    assert.equal((await api(kind, 'PUT', 0, doc)).status, 200);
    const [snapshot] = await get(prefix + 'backups');
    assert.deepEqual(await get(kind + '?revision=1'), {revision:1});
    assert.equal(snapshot.size, size(doc));
    assert.equal((await api(kind, 'PUT', 1, empty[kind])).status, 200);
    await server.getWorker().evictDurableObject('OrbitSpace', { name: kind });
    const usage = await get(kind + '?usage=1');
    assert.equal(usage.revision, 2);
    assert.equal(usage.versions, 2);
    assert.equal(usage.bytes, size(empty[kind]));
    assert.equal(usage.rawBytes, size(doc) + size(empty[kind]));
    assert.ok(usage.storedBytes > usage.bytes && usage.storedBytes < usage.rawBytes);
    assert.deepEqual(await get(kind + '?since=2'), { same: true, revision: 2 });
    if (kind === 'workspace') {
      assert.equal((await server.fetch('/api/backups?file=' + snapshot.file)).status, 401);
      assert.equal((await api('backups?file=unknown')).status, 404);
      assert.deepEqual(await get('backups?file=' + snapshot.file), { revision: 1, workspace: doc });
      assert.deepEqual(await get(kind + '?usage=1'), usage);
    }
    assert.deepEqual(await get(kind + '?since=1'), {
      revision: 2, backedUp: true, workspace: empty[kind],
    });
    const restore = prefix + 'restore?file=' + snapshot.file;
    assert.equal((await api(restore, 'POST', 1)).status, 409);
    const restored = await api(restore, 'POST', 2);
    assert.equal(restored.status, 200);
    assert.deepEqual((await restored.json()).workspace, doc);
    assert.equal((await get(kind + '?usage=1')).versions, 3);
  }
});

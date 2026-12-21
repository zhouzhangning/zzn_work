import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createTestHarness } from 'wrangler';
import { OWNER, access, changeProject, initial, manage, reconcile, teamView } from '../cloud/team.mjs';
import { beginSync, advance, digest, seal, verifyEvent, identify } from '../cloud/dingtalk.mjs';
import { access as preview } from '../cloud/ui/model.mjs';

const owner = 'owner001';
const cfg = {
  owner,
  corpId: 'orgTest',
  secret: 'placeholder',
  appKey: 'testclient',
  org: 'Example',
  root: '1',
  token: 'localtesttoken',
  aesKey: randomBytes(32).toString('base64').slice(0, -1),
};
const id = 'tp' + randomUUID().replaceAll('-', '');
const date = new Date().toISOString().slice(0, 10);
const log = {
  d: date,
  start: date,
  due: '',
  node: '联调',
  next: '验证',
  s: 0,
  t: '检查',
  proof: 'never return',
};
const create = {
  kind: 'create',
  pid: id,
  info: { name: '团队测试', owner: '业务联系人', goal: '验收', c: 0, links: 'private path' },
  log,
};
test('public accounts never inherit root grants, and feature limits cap real and displayed roles', () => {
  const s = initial();
  s.passwords = true;
  s.projects.push({ id });
  const u = { id: 'guest', name: 'guest', status: 'active', publicSignup: true,
    depts: [], rights: { m: '110000000', extra: '000', until: 0 } };
  s.users.push(u);
  s.grants.push({ id: 'all', p: id, level: 2, deep: true });
  const check = n => {
    assert.equal(access(s,u.id,id).level,n);
    assert.equal(preview(s,u.id,id).level,n);
  };
  check(0);
  s.grants.push({ id: u.id, p: id, level: 3 });
  check(1);
  u.rights.m='220000000';
  check(3);
  u.rights.until=Date.now()-1;
  check(0);
  u.rights.until=0;
  for(const status of ['disabled','active']) {
    manage(s,OWNER,{version:s.version,kind:'status',changes:[{id:u.id,status}]});
    check(status==='active'?3:0);
  }
});

const fixture = () => {
  const s = initial();
  s.bound = { corp: cfg.corpId, app: cfg.appKey, owner };
  const job = beginSync(cfg);
  job.depts.push(
    { external: '2', parent: '1', name: '产品' },
    { external: '3', parent: '2', name: '平台' },
  );
  for (const [external, d] of [
    [owner, ['1']],
    ['lin', ['3']],
    ['fang', ['2', '3']],
    ['outside', ['1']],
  ]) {
    job.users.push({ name: external, external, post: '成员', groups: d, union: 'union-' + external });
  }
  reconcile(s, job);
  const [, lin, fang, outside] = s.users;
  for (const u of [lin, fang, outside]) u.status = 'active';
  const p = changeProject(s, OWNER, create, null);
  const d = s.depts.find((a) => a.external === '2').id;
  const grant = (uid, level, deep = false) =>
    manage(s, OWNER, { version: s.version, kind: 'grant', changes: [{ id: uid, p: id, level, deep }] });
  grant(d, 2, true);
  grant(fang.id, 1);
  return { s, lin: lin.id, fang: fang.id, outside: outside.id, p, grant, job, d };
};
test('team scope and individual overrides are independent of project owner text', () => {
  const { s, lin, fang, outside, p, grant, d } = fixture();
  assert.equal(p.links, '');
  assert.equal(p.logs[0].proof, '');
  assert.equal(p.logs[0].t, '');
  for (const [u, n] of [
    [OWNER, 4],
    [lin, 2],
    [fang, 1],
    [outside, 0],
  ]) {
    assert.equal(access(s, u, id).level, n);
    assert.equal(preview(s, u, id).level, n);
  }
  grant(lin, 0);
  assert.equal(access(s, lin, id).level, 0);
  grant(lin, -1);
  assert.equal(access(s, lin, id).level, 2);
  grant(d, 1, false);
  assert.equal(access(s, lin, id).level, 0);
  assert.throws(() => grant(OWNER, 0));
  assert.throws(() => grant(lin, 4));
  assert.throws(() => grant(d, 3));
  assert.throws(() => manage(s, fang, { version: 0, changes: [] }));
  const r = teamView(s, outside, () => p, [], cfg);
  assert.deepEqual(r.teams, []);
  assert.deepEqual(r.s.projects, []);
  assert.deepEqual(
    r.s.users.map((u) => u.id),
    [outside],
  );
  assert.doesNotMatch(JSON.stringify(r), /owner001|union-|团队测试/);
});
test('archiving requires task management permission, is reversible and preserves progress', () => {
  const { s, lin, fang, p, grant } = fixture();
  const archive = { kind:'archive', pid:id, rev:p.rev, archived:true };
  for (const uid of [lin,fang]) assert.throws(() => changeProject(s, uid, archive, p));
  grant(lin,3);
  const hidden = changeProject(s, lin, archive, p);
  assert.equal(hidden.archived, true);
  assert.deepEqual(hidden.logs, p.logs);
  assert.throws(() => changeProject(s, OWNER, archive, hidden));
  const shown = changeProject(s, OWNER, {...archive,rev:hidden.rev,archived:false}, hidden);
  assert.equal(!!shown.archived, false);
  assert.deepEqual(shown.logs, p.logs);
});
test('collaborators can append concurrently, never set the author, overwrite schedules or edit another author', () => {
  const { s, lin, fang, p } = fixture();
  const op = { kind: 'log', pid: id, rev: p.rev, log: { ...log, s: 2, node: 'attempt', author: OWNER } };
  assert.throws(() => changeProject(s, fang, op, p));
  assert.throws(() => changeProject(s, lin, { ...op, kind: 'edit' }, p));
  let saved = changeProject(s, lin, op, p);
  assert.equal(saved.logs.at(-1).author, lin);
  assert.equal(saved.logs.at(-1).s, 0);
  assert.equal(saved.logs.at(-1).node, '联调');
  saved = changeProject(s, OWNER, { ...op, log }, saved);
  assert.equal(saved.logs.length, 3);
  const entry = saved.logs[2];
  const update = { pid: id, index: 2, entryId: entry.id, rev: saved.rev, body: 'changed' };
  assert.throws(() => changeProject(s, lin, { ...update, kind: 'correct' }, saved));
  const replied = changeProject(s, lin, { ...update, kind: 'reply' }, saved);
  assert.equal(replied.logs[2].replies[0].u, lin);
  assert.throws(() => changeProject(s, OWNER, { ...update, kind: 'correct', next: '' }, replied));
  assert.throws(() => changeProject(s, lin, { ...op, kind: 'create' }, null));
});
test('transfer and missing staff lose inherited access; directory refresh never activates a disabled user', () => {
  const { s, lin, job, grant } = fixture();
  job.users[1].groups = ['1'];
  reconcile(s, job);
  assert.equal(access(s, lin, id).level, 0);
  grant(lin, 1);
  assert.equal(access(s, lin, id).level, 1);
  const gone = structuredClone(job);
  gone.users.splice(1, 1);
  assert.ok(reconcile(s, gone).includes(lin));
  assert.equal(access(s, lin, id).level, 0);
  reconcile(s, job);
  assert.equal(access(s, lin, id).level, 0);
  const bad = structuredClone(job);
  bad.users.shift();
  assert.throws(() => reconcile(structuredClone(s), bad));
});
test('department paging deduplicates memberships and refuses an incomplete result', async () => {
  const job = beginSync(cfg);
  await advance(job, 'local', async (_, path, q) => {
    if (path.endsWith('listsub'))
      return q.dept_id === 1 ? [{ dept_id: 2, parent_id: 1, name: '子部门' }] : [];
    return { list: [{ name: '成员', userid: 'u1' }], has_more: !q.cursor, next_cursor: 100 };
  });
  assert.deepEqual(job.users[0].groups, ['1', '2']);
  assert.equal(job.users.length, 1);
  await assert.rejects(() => advance(beginSync(cfg), 'local', async () => ({})));
});
test('DingTalk callback encryption, signature and tenant validation', async () => {
  const v = await seal(cfg, JSON.stringify({ EventType: 'user_modify_org', CorpId: cfg.corpId }));
  const params = new URLSearchParams(v);
  assert.equal((await verifyEvent(cfg, params, v.encrypt)).CorpId, cfg.corpId);
  await assert.rejects(() => verifyEvent(cfg, params, v.encrypt + 'x'));
  await assert.rejects(() => verifyEvent({ ...cfg, corpId: 'another' }, params, v.encrypt));
  await assert.rejects(() => verifyEvent({ ...cfg, appKey: 'another' }, params, v.encrypt));
});
test('OAuth resolves the verified user through the corporate directory', async (t) => {
  const saved = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = saved;
  });
  const replies = [
    { accessToken: 'ut' },
    { unionId: 'union' },
    { accessToken: 'at' },
    { errcode: 0, result: { userid: 'uid' } },
    { errcode: 0, result: { userid: 'uid', unionid: 'union', dept_id_list: [1], name: 'Test' } },
  ];
  globalThis.fetch = async (url, init) => {
    assert.ok(url.startsWith('https://'));
    assert.equal(init.redirect, 'error');
    return Response.json(replies.shift());
  };
  const result = await identify(cfg, 'code');
  assert.equal(result.external, 'uid');
  assert.equal(result.corp, cfg.corpId);
  assert.deepEqual(result.groups, ['1']);
});
async function setup(t, c) {
  const key = randomBytes(30).toString('hex');
  const server = createTestHarness({
    workers: [
      {
        configPath: 'wrangler.jsonc',
        secrets: { ORBIT_KEY: key, ...(c ? { DING_CONFIG: JSON.stringify(c) } : {}) },
      },
    ],
  });
  t.after(() => server.close());
  const { url } = await server.listen(),
    origin = url.origin;
  const call = (path, token = '', method = 'GET', body, headers = {}) =>
    server.fetch(path, {
      method,
      headers: { Origin: origin, Cookie: token, 'X-Orbit': 'personal-v1', ...headers },
      body,
      redirect: 'manual',
    });
  const {signForm} = await import('./signin.mjs');
  const sign = async () => call('/session', '', 'POST', await signForm(key));
  const response = await sign();
  assert.equal(response.status, 303);
  const token = response.headers.get('set-cookie').split(';')[0];
  const api = (path, cookie = token, data, extra = {}) =>
    call(
      '/api/' + path,
      cookie,
      data ? 'POST' : 'GET',
      data ? JSON.stringify({ requestId: randomUUID(), ...data }) : undefined,
      { 'Content-Type': 'application/json', ...extra },
    );
  return { api, token, server, call, key, sign };
}
test('a real Workers runtime saves team projects separately, handles retry and rejects logged-out sessions', async (t) => {
  const { api, server, call, token } = await setup(t);
  assert.equal((await api('team', '')).status, 401);
  const data = await (await api('team')).json();
  assert.equal(data.s.users.length, 1);
  assert.equal(data.admin, true);
  assert.equal(data.s.configured, false);
  const requestId = randomUUID();
  assert.equal((await api('workspace', token, null, { 'X-Orbit-Account': 'another' })).status, 401);
  assert.equal((await api('team', token, null, { 'X-Orbit-Account': 'another' })).status, 401);
  for (let n = 0; n < 2; n++)
    assert.equal((await api('team/project', token, { ...create, requestId })).status, 200);
  await server.getWorker().evictDurableObject('OrbitSpace', { name: 'org-v2' });
  const team = await (await api('team')).json();
  const cached = await (await api('team?since=' + team.version)).json();
  assert.equal(cached.same, true);
  assert.equal(cached.version, team.version);
  assert.equal(cached.teams, undefined);
  assert.equal(cached.s, undefined);
  assert.equal((await (await api('team?since=' + data.version)).json()).teams.length,1);
  assert.equal(
    (
      await api('team/manage', token, {
        kind: 'grant',
        version: team.version,
        changes: [{ id: 'all', p: id, level: 2, deep: true }],
      })
    ).status,
    200,
  );
  assert.equal(team.teams.length, 1);
  assert.equal(team.teams[0].name, '团队测试');
  assert.equal((await (await api('workspace')).json()).workspace.projects.length, 0);
  assert.equal(
    (
      await api('team/manage', token, {
        kind: 'status',
        version: team.version + 1,
        changes: [{ id: OWNER, status: 'disabled' }],
      })
    ).status,
    422,
  );
  assert.equal((await call('/session', token, 'DELETE')).status, 204);
  assert.equal((await api('team')).status, 401);
  assert.equal((await api('workspace')).status, 401);
});
test('Worker enforces per-account private routing, revocation and a single owner after binding', async (t) => {
  const { api, call, server, key, token, sign } = await setup(t, cfg);
  const bind = await call('/auth/dingtalk/bind', token, 'POST', new URLSearchParams({ key }));
  assert.equal(bind.status, 303);
  assert.equal(new URL(bind.headers.get('Location')).hostname, 'login.dingtalk.com');
  assert.equal((await call('/auth/dingtalk/callback?authCode=x&state=wrong')).status, 403);
  const { s, p, lin, fang, outside } = fixture();
  const sql = await server.getWorker().getDurableObjectStorage('OrbitSpace', { name: 'org-v2' });
  // Test-only identities inside the ephemeral harness. Production has no impersonation endpoint.
  for (const [k, v] of [
    ['directory', s],
    ['project:' + id, p],
  ])
    await sql.exec(
      'INSERT OR REPLACE INTO chunks VALUES(?,?,?)',
      k,
      0,
      new TextEncoder().encode(JSON.stringify(v)).buffer,
    );
  const cookies = [];
  for (const uid of [OWNER, lin, fang, outside]) {
    const value = randomUUID() + randomUUID();
    await sql.exec(
      'INSERT INTO tickets VALUES (?,?,?,?)',
      'session:' + (await digest(value)),
      uid,
      Date.now() + 100000,
      String(Date.now()),
    );
    cookies.push(token.split('=')[0] + '=' + value);
  }
  const [admin, collab, view, other] = cookies;
  for (const path of ['workspace?usage=1','library?usage=1']) {
    assert.equal((await api(path,collab,null,{'X-Orbit-Account':lin})).status,403);
  }

  const reader = (cookie, uid, body) => api('reader', cookie, body, { 'X-Orbit-Account': uid });
  assert.equal((await api('reader', '')).status, 401);
  assert.equal((await api('reader', collab)).status, 401);
  assert.equal((await reader(collab, OWNER)).status, 401);
  const setupReader = { op: 'setup', starters: false };
  const opened = await (await reader(collab, lin, setupReader)).json();
  assert.equal(opened.initialized, true);
  assert.deepEqual(opened.list, []);
  const settings = { topic: 1, keywords: '', freq: '每日' };
  const local = {
    id: 'testfile',
    items: [{ title: 'Article', url: 'https://example.com/entry', date }],
  };
  const file = { info: { id: local.id, name: 'local', type: 'XML' }, settings };
  const pending = {
    info: { id: 'pending', url: 'https://example.com/feed', name: 'pending' },
    settings,
  };
  const prefs = {
    section: 'all',
    topic: '',
    source: '',
    q: 'Article',
    time: 0,
    type: '',
    who: '',
    layout: 'list',
    view: '',
  };
  const cols = [0, 1, 2, 3, 4, 5];
  const state = {
    read: [],
    pins: [],
    saved: [],
    less: [],
    notes: {},
    req: {},
    follow: [],
    allAuthors: true,
    prefs,
    custom: [{ id: 'abcde', name: 'Test', cols, q: prefs }],
    cols,
  };
  const save = { op: 'save', version: opened.version, state, updates: [file, pending], local };
  assert.equal((await reader(collab, lin, save)).status, 200);
  assert.equal((await reader(collab, lin, save)).status, 409);
  const loaded = await (await reader(collab, lin)).json();
  assert.equal(loaded.blocks.length, 1);
  assert.equal(loaded.sources.pending.wait, true);
  assert.equal(loaded.state.custom[0].q.q, 'Article');
  const row = loaded.blocks[0].id;
  state.notes[row] = 'private-note';
  state.saved.push(row);
  state.read.push(row);
  const marked = {
    op: 'save',
    version: loaded.version,
    state,
    updates: [{ ...file, settings: { ...settings, gone: true } }],
  };
  assert.equal((await reader(collab, lin, marked)).status, 200);
  const kept = await (await reader(collab, lin, setupReader)).json();
  assert.equal(kept.list.length, 2);
  assert.equal(kept.blocks[0].id, row);
  assert.equal(kept.state.notes[row], 'private-note');
  assert.equal((await reader(collab, lin, { op: 'preview', url: pending.info.url })).status, 422);
  const bad = {
    ...marked,
    version: kept.version,
    state: { ...state, notes: {} },
    updates: [{ ...pending, settings: { ...settings, topic: 99 } }],
  };
  assert.equal((await reader(collab, lin, bad)).ok, false);
  const after = await (await reader(collab, lin)).json();
  assert.equal(after.version, kept.version);
  assert.equal(after.state.notes[row], 'private-note');
  assert.equal((await (await reader(admin, OWNER)).json()).initialized, false);
  assert.deepEqual(
    await (await api('reader?since=' + kept.seq, collab, null, { 'X-Orbit-Account': lin })).json(),
    { seq: kept.seq, same: true },
  );

  // Seed the private, time-limited directory cache in the harness only.
  // No third-party network or personal credentials are used by this test.
  const dbReader = await server
    .getWorker()
    .getDurableObjectStorage('OrbitReader', { name: 'reader-v1:' + lin });
  const stamp = Date.now();
  const limits = { fetches: Array(30).fill(stamp), times: {} };
  await dbReader.exec(
    'INSERT OR REPLACE INTO reader VALUES(?,?)',
    'discover-limit',
    JSON.stringify(limits),
  );
  const cache = Array.from({ length: 14 }, (_, i) => ({
    feed: 'bair',
    at: stamp,
    item: {
      id: 'i' + (i + 1).toString(16).padStart(32, '0'),
      title: 'Reading ' + i,
      orig: 'Reading ' + i,
      paths: [['bair', 'https://example.com/read/' + i]],
      topics: [2],
      published: stamp + i - 11,
      time: date,
      kind: '文章',
      explore: true,
      historical: false,
    },
  }));
  cache[12].item.published = stamp + 86400000;
  cache[13].item.title = 'Article';
  await dbReader.exec(
    'INSERT OR REPLACE INTO articles VALUES(?,?,?)',
    '@pool',
    0,
    new TextEncoder().encode(JSON.stringify(cache)).buffer,
  );
  const draw = async () => (await reader(collab, lin, { op: 'discover' })).json();
  const one = await draw(),
    two = await draw(),
    three = await draw();
  assert.equal(one.live, false);
  assert.equal(one.items.length, 6);
  assert.equal(two.items.length, 6);
  assert.equal(three.items.length, 0);
  const drawn = [...one.items, ...two.items];
  assert.equal(new Set(drawn.map((x) => x.id)).size, 12);
  assert.ok(drawn.every((x) => x.explore && x.published <= Date.now() && x.title !== 'Article'));
  assert.equal((await reader(collab, OWNER, { op: 'discover' })).status, 401);
  const trial = one.items[0].id;
  const later = {
    ...state,
    later: [trial],
    interests: 'robot,MCP',
    collapse: false,
    layouts: { later: 'list' },
    positions: { later: trial },
    prefs: { ...prefs, section: 'later' },
  };
  assert.equal(
    (await reader(collab, lin, { op: 'save', state: later, version: kept.version })).status,
    200,
  );
  const reread = await (await reader(collab, lin)).json();
  assert.equal(reread.list.length, 2);
  assert.deepEqual(reread.state.later, [trial]);
  assert.equal(reread.state.prefs.section, 'later');
  assert.equal(reread.state.positions.later, trial);
  assert.equal(reread.state.collapse, false);
  assert.ok(reread.blocks.some((x) => x.id === trial));
  assert.equal(
    (
      await reader(collab, lin, {
        op: 'save',
        version: reread.version,
        state: { ...later, later: ['bad-id'] },
      })
    ).status,
    422,
  );
  const separate = await (await reader(admin, OWNER, setupReader)).json();
  assert.equal(separate.state, null);
  assert.deepEqual(separate.blocks, []);
  assert.equal((await reader(collab, lin, { op: 'bundle', name: 'untrusted' })).status, 422);

  assert.equal((await sign()).status, 403);
  assert.equal((await api('team', token)).status, 401);
  assert.equal((await api('team/history?pid=' + id, collab)).status, 403);
  assert.equal((await api('team/manage', collab, { kind: 'grant', changes: [] })).status, 403);
  assert.equal((await api('team/project', view, { kind: 'log', pid: id, log })).status, 403);
  assert.deepEqual((await (await api('team', other)).json()).teams, []);
  const body = {
    version: 2,
    projects: [],
    requests: [
      { id: 'r1', name: 'private', notes: '', source: '', state: 0, priority: 1, project: '', d: date },
    ],
  };
  assert.equal(
    (
      await call('/api/workspace', collab, 'PUT', JSON.stringify(body), {
        'X-Revision': '0',
        'Content-Type': 'application/json',
      })
    ).status,
    200,
  );
  assert.equal((await (await api('workspace', admin)).json()).workspace.requests.length, 0);
  assert.equal((await (await api('workspace', collab)).json()).workspace.requests.length, 1);
  const changes = [{ id: lin, status: 'disabled' }];
  const version = (await (await api('team', admin)).json()).version;
  assert.equal((await api('team/manage', admin, { kind: 'status', version, changes })).status, 200);
  assert.equal((await api('team', collab)).status, 401);
  assert.equal((await api('workspace', collab)).status, 401);
  assert.equal((await reader(collab, lin)).status, 401);
});
test('only a fresh revision may restore a team snapshot, without deleting subsequent activity', async (t) => {
  const { api, token } = await setup(t);
  const post = async (body) => api('team/project', token, { pid: id, ...body });
  const initial = await (await post(create)).json();
  assert.equal(initial.teams[0].rev, 1);
  const next = await (await post({ kind: 'log', rev: 1, log: { ...log, node: 'changed' } })).json();
  const entryId = next.teams[0].logs[1].id;
  assert.equal((await post({ kind: 'reply', rev: 2, index: 1, entryId, body: 'received' })).status, 200);
  const history = await (await api('team/history?pid=' + id + '&rev=1')).json();
  assert.equal(history.latest, 3);
  assert.deepEqual(history.revisions, [2, 1]);
  assert.equal(history.record.logs.length, 1);
  assert.equal((await post({ kind: 'restore', source: 1, rev: 2 })).status, 409);
  const restored = await (await post({ kind: 'restore', source: 1, rev: 3 })).json();
  const result = restored.teams[0];
  assert.equal(result.rev, 4);
  assert.equal(result.logs[1].replies[0].body, 'received');
  assert.equal(result.logs.at(-1).node, log.node);
  assert.equal(result.logs.at(-1).restoredFrom, 1);
  assert.equal(restored.s.grants.length, 0);
});

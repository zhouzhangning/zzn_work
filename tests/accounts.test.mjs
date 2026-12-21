import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, createHash, pbkdf2Sync } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createTestHarness } from 'wrangler';
import { Journal, limits } from '../cloud/journal.mjs';
import { signForm } from './signin.mjs';
import { mac, verifyChallenge } from '../cloud/challenge.mjs';
import { initial } from '../cloud/team.mjs';
import { Accounts } from '../cloud/accounts.mjs';

const secret = () => randomBytes(24).toString('hex');
const sha = (s) => createHash('sha256').update(s).digest('hex');
async function app(t) {
  const key = secret(),
    setup = secret(),
    password = secret();
  const server = createTestHarness({
    workers: [
      { configPath: 'wrangler.jsonc', secrets: { ORBIT_KEY: key, ORBIT_SETUP_SHA256: sha(setup) } },
    ],
  });
  t.after(() => server.close());
  const { url } = await server.listen();
  const api = (cookie, uid, path, body) =>
    server.fetch('/api/' + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'manual',
      headers: {
        Origin: url.origin,
        Cookie: cookie,
        'X-Orbit': 'personal-v1',
        'X-Orbit-Account': uid,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const post = (body) =>
    server.fetch('/session', {
      method: 'POST',
      redirect: 'manual',
      headers: { Origin: url.origin },
      body,
    });
  const login = async (fields = {}) =>
    post(await signForm(key, { username: 'owner', password, confirm: password, setup, ...fields }));
  return { key, setup, password, api, server, login, post, origin: url.origin };
}
async function cookie(response) {
  assert.equal(response.status, 303);
  return response.headers.get('set-cookie').split(';')[0];
}

test('registration is isolated until reviewed, resubmission invalidates old decisions and changes revoke sessions', async (t) => {
  const { server, key, api, login, origin } = await app(t);
  const owner = await cookie(await login());
  const admin = (body) => api(owner, 'u0', 'access', body);
  const password = secret(),
    fields = {
      username: 'reviewer',
      password,
      confirm: password,
      name: '访客',
      company: '测试团队',
      intent: '项目协作',
      note: '测试仅在申请中出现',
    };
  const form = await signForm(key, fields);
  const submit = (body) =>
    server.fetch('/register', { method: 'POST', body, headers: { Origin: origin }, redirect: 'manual' });
  assert.match(await (await server.fetch('/')).text(), /申请注册/);
  const signup = await submit(form);
  assert.equal(signup.status, 202);
  assert.equal(signup.headers.has('Set-Cookie'), false);
  assert.equal((await submit(form)).status, 400);
  assert.equal((await submit(await signForm(key, fields))).status, 409);
  let state = await (await admin()).json();
  const id = state.rows[0].id;
  assert.ok(!/verifier|salt/.test(JSON.stringify(state)));
  assert.equal((await login(fields)).status, 202);
  assert.equal(
    (await admin({ action: 'returned', id, version: state.version, reply: '补充职责 <测试>' })).status,
    200,
  );
  const returned = await login(fields);
  assert.match(await returned.text(), /补充职责 &lt;测试&gt;/);
  assert.equal((await login({ ...fields, amend: '联调验收' })).status, 202);
  const approval = {
    action: 'approve',
    id,
    version: state.version,
    rights: { m: '110000000', extra: '000', days: 7, plan: 0 },
    changes: [],
  };
  assert.equal((await admin(approval)).status, 409);
  state = await (await admin()).json();
  approval.id = state.rows[0].id;
  assert.equal(state.rows[0].note, '联调验收');
  const approved = await admin(approval);
  assert.equal(approved.status, 200);
  const { id: uid } = await approved.json();
  assert.equal((await admin(approval)).status, 409);
  const member = await cookie(await login(fields));
  const view = await (await api(member, uid, 'team')).json();
  assert.equal(view.admin, false);
  assert.ok(!view.s.registration && !view.s.reviewCount);
  for (const path of ['access', 'tasks', 'reader', 'library', 'journal', 'dev-rules', 'backups', 'reports',
    'reports?view=products', 'reports?view=summary', 'reports?view=events',
    'reports?id=00000000-0000-0000-0000-000000000000'])
    assert.equal((await api(member, uid, path)).status, 403, path);
  assert.equal((await api(member, uid, 'reports/key', {})).status, 403);
  const change = {
    action: 'rights',
    id: uid,
    version: view.version,
    rights: { m: '002000000', extra: '000', plan: 0, days: 0 },
    changes: [],
  };
  assert.equal((await admin({ ...change, id: 'u0' })).status, 403);
  assert.equal((await admin({ ...change, rights: { ...change.rights, m: '002002000' } })).status, 422);
  assert.equal((await admin({ ...change, rights: { ...change.rights, m: '000000020' } })).status, 422);
  assert.equal((await admin(change)).status, 200);
  assert.equal((await api(member, uid, 'team')).status, 401);
  const other = await cookie(await login(fields));
  const put = (doc) =>
    server.fetch('/api/workspace', {
      method: 'PUT',
      headers: {
        Origin: origin,
        Cookie: other,
        'X-Orbit': 'personal-v1',
        'X-Orbit-Account': uid,
        'X-Orbit-Rights': '222220222111',
        'X-Revision': '0',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(doc),
    });
  const doc = {
    version: 2,
    requests: [],
    projects: [
      {
        id: 'p1',
        name: 'hidden',
        c: 1,
        goal: '',
        links: '',
        logs: [{ s: 0, d: '2025-03-01', t: '', node: '', next: '', proof: '', start: '', due: '' }],
      },
    ],
  };
  assert.equal((await put(doc)).status, 403);
  assert.equal((await put({ ...doc, projects: [] })).status, 200);
  const journal = await (await api(owner, 'u0', 'journal')).text();
  assert.ok(!journal.includes(fields.note) && !journal.includes(password));
});

test('registration can close without approving the backlog, and personal saves preserve non-visible fields', async (t) => {
  const { server, api, login, origin, key } = await app(t);
  const owner = await cookie(await login());
  const admin = (body) => api(owner, 'u0', 'access', body);
  const cfg = await (await admin()).json();
  const password = secret(),
    fields = {
      username: 'editor1',
      password,
      confirm: password,
      name: '项目成员',
      note: '申请协作',
      intent: '项目协作',
    };
  const submit = async (b) =>
    server.fetch('/register', {
      method: 'POST',
      redirect: 'manual',
      headers: { Origin: origin },
      body: await signForm(key, b),
    });
  assert.equal((await submit(fields)).status, 202);
  assert.equal(
    (await admin({ ...cfg.config, action: 'settings', open: false, version: cfg.version })).status,
    200,
  );
  assert.equal((await submit({ ...fields, username: 'editor2' })).status, 403);
  assert.equal((await login(fields)).status, 202);
  const list = await (await admin()).json(),
    row = list.rows[0];
  const rights = { m: '222000000', days: 30, plan: 2, extra: '000' };
  assert.equal(
    (
      await admin({
        id: row.id,
        version: list.version,
        action: 'approve',
        rights,
        changes: [{ p: 'invalid', level: 3 }],
      })
    ).status,
    422,
  );
  // A cached client may still submit the old card and card-publish flags.
  const ok = await admin({ id: row.id, version: list.version, action: 'approve',
    rights: { ...rights, m: '222000020', extra: '010' }, changes: [] });
  assert.equal(ok.status, 200);
  const { id } = await ok.json();
  let token = await cookie(await login(fields));
  assert.equal((await api(token, id, 'tasks')).status, 403);
  assert.equal((await api(token, id, 'tasks', {})).status, 403);
  const get = async () => (await api(token, id, 'workspace')).json();
  const put = (workspace, revision) =>
    server.fetch('/api/workspace', {
      method: 'PUT',
      headers: {
        Origin: origin,
        Cookie: token,
        'X-Orbit': 'personal-v1',
        'X-Orbit-Account': id,
        'X-Revision': String(revision),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(workspace),
    });
  const grant = async (m) => {
    const { version } = await (await admin()).json();
    assert.equal(
      (await admin({ action: 'rights', id, version, rights: { ...rights, m }, changes: [] })).status,
      200,
    );
    token = await cookie(await login(fields));
  };
  const doc = {
    version: 2,
    requests: [
      {
        id: 'r1',
        name: 'request',
        source: '',
        notes: '',
        priority: 1,
        state: 1,
        d: '2026-01-01',
        project: 'p1',
      },
    ],
    projects: [
      {
        id: 'p1',
        name: 'secret project',
        c: 1,
        goal: '',
        links: '',
        logs: [{ s: 0, d: '2025-03-01', t: '', node: '', next: '', proof: '', start: '', due: '' }],
      },
    ],
  };
  assert.equal((await put(doc, 0)).status, 200);
  await grant('002000000');
  const intake = await get();
  assert.deepEqual(intake.workspace.projects, []);
  assert.equal(intake.workspace.requests[0].project, '');
  intake.workspace.requests[0].name = 'updated';
  const update = await put(intake.workspace, 1);
  assert.equal(update.status, 200);
  assert.ok(!(await update.text()).includes('secret project'));
  await grant('021000000');
  const after = await get();
  assert.deepEqual(after.workspace.projects, doc.projects);
  assert.equal(after.workspace.requests[0].project, 'p1');
  assert.equal(after.workspace.requests[0].name, 'updated');
  after.workspace.requests = [];
  assert.equal((await put(after.workspace, 2)).status, 403);
  assert.equal((await get()).revision, 2);
});

test('new credentials avoid the production PBKDF2 cap and old local records still verify', () => {
  let record;
  const a = new Accounts({
    run(sql, ...fields) {
      if (sql.startsWith('INSERT OR REPLACE INTO credentials')) {
        const [uid, login, salt, verifier] = fields;
        record = { uid, login, salt, verifier };
      }
    },
    revoke() {},
  });
  const password = secret(),
    u = initial().users[0];
  a.save(u, password);
  assert.match(record.verifier, /^s1\$[a-f0-9]{64}$/);
  assert.ok(a.check(record, password));
  assert.ok(!a.check(record, secret()));
  assert.ok(!a.check({ ...record, verifier: 'unknown' }, password));
  const old = pbkdf2Sync(password, record.salt, 600000, 32, 'sha256').toString('hex');
  assert.ok(a.check({ ...record, verifier: old }, password));
});

test('five characters are accepted at every password entry point, including repeated digits', async (t) => {
  const { server, login, api } = await app(t);
  const page = await (await server.fetch('/')).text();
  assert.match(page, /name="password"[^>]+minlength="5"/);
  assert.match(page, /name="confirm"[^>]+minlength="5"/);
  assert.doesNotMatch(page, /minlength="12"|5 种不同字符/);
  const fields = (password) => ({ password, confirm: password });
  const short = '1122',
    five = '11223',
    temp = '22111',
    username = 'member';
  assert.equal((await login(fields(short))).status, 422);
  const owner = await cookie(await login(fields(five)));
  const admin = (data) => api(owner, 'u0', 'accounts', { current: five, ...data });
  const create = { action: 'create', login: username, name: '成员' };
  assert.equal((await admin({ ...create, ...fields(short) })).status, 422);
  assert.equal((await admin({ ...create, ...fields(temp) })).status, 200);
  const uid = (await (await api(owner, 'u0', 'team')).json()).s.users[1].id;
  const memberLogin = (next) => login({ username, password: temp, next, confirm: next });
  const invalid = await memberLogin(short);
  assert.equal(invalid.status, 422);
  assert.match(await invalid.text(), /name="next"[^>]+minlength="5"/);
  const member = await cookie(await memberLogin('33222'));
  const change = (v) =>
    api(member, uid, 'accounts', { action: 'change', current: '33222', ...fields(v) });
  assert.equal((await change(short)).status, 422);
  assert.equal((await change('44111')).status, 200);
  await cookie(await login({ username, password: '44111' }));
  assert.equal((await admin({ action: 'reset', id: uid, ...fields(short) })).status, 422);
  assert.equal((await admin({ action: 'reset', id: uid, ...fields('55333') })).status, 200);
  await cookie(await login(fields(five)));
});

test('one-time setup protects pre-existing u0, rejects the old key and replays, and never overwrites an existing owner', async (t) => {
  const { server, key, setup, post, login, api, password } = await app(t);
  const page = await (await server.fetch('/')).text();
  assert.ok(page.includes('设置管理员') && page.includes('data:image/png') && !page.includes(setup));
  const db = await server.getWorker().getDurableObjectStorage('OrbitSpace', { name: 'org-v2' });
  const s = initial();
  s.users[0].name = '原管理员';
  s.version = 9;
  await db.exec(
    'INSERT INTO chunks VALUES(?,?,?)',
    'directory',
    0,
    new TextEncoder().encode(JSON.stringify(s)).buffer,
  );
  assert.equal((await post(new URLSearchParams({ key }))).status, 400);
  const proof = await signForm(key, { setup });
  const valid = proof.get('captcha');
  proof.set('captcha', 'invalid');
  assert.equal((await post(proof)).status, 400);
  proof.set('captcha', valid);
  assert.equal((await post(proof)).status, 400);
  assert.equal((await login({ setup: key })).status, 401);
  const other = secret();
  const responses = await Promise.all([
    login(),
    login({ username: 'other', password: other, confirm: other }),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [303, 401]);
  const owner = await cookie(responses.find((r) => r.status === 303));
  const view = await (await api(owner, 'u0', 'team')).json();
  assert.equal(view.uid, 'u0');
  assert.equal(view.version, 10);
  assert.equal(view.s.users[0].name, '原管理员');
  assert.equal(view.s.users.length, 1);
  assert.ok(view.s.passwords);
  const next = await (await server.fetch('/')).text();
  assert.ok(!next.includes('一次性设置凭证') && next.includes('登录个人工作台'));
  const reset = secret();
  assert.equal((await login({ password: reset, confirm: reset })).status, 401);
  const audit = await (await api(owner, 'u0', 'journal?category=0')).json();
  assert.ok(audit.rows.some((x) => x.action === '初始化管理员'));
  const returned = JSON.stringify({ view, audit });
  for (const x of [setup, password, key, '127.0.0.1', 'verifier', 'nonce', 'salt'])
    assert.ok(!returned.includes(x));
  const id = Date.now() - 151000 + '.' + randomUUID();
  const nonce = id + '.' + (await mac(key, 'captcha|' + id)).slice(0, 32);
  assert.deepEqual(await verifyChallenge(key, new URLSearchParams({ nonce })), {});
});

test('member enrollment, forced change, access boundaries, resets, status revocation and self-service password change', async (t) => {
  const { login, api, password, server } = await app(t);
  const owner = await cookie(await login());
  const admin = (path, data) => api(owner, 'u0', path, data);
  const temp = secret(),
    pwd = secret(),
    username = 'tester';
  const create = {
    action: 'create',
    current: password,
    login: username,
    name: '成员甲',
    password: temp,
    confirm: temp,
  };
  assert.equal((await admin('accounts', create)).status, 200);
  assert.equal((await admin('accounts', { ...create, login: 'TESTER' })).status, 409);
  const view = await (await admin('team')).json();
  const uid = view.s.users[1].id;
  const forced = await login({ username, password: temp });
  assert.equal(forced.status, 428);
  assert.equal(forced.headers.get('set-cookie'), null);
  const member = await cookie(await login({ username, password: temp, next: pwd, confirm: pwd }));
  const own = (path, data) => api(member, uid, path, data);
  assert.equal((await own('journal')).status, 403);
  assert.equal((await own('accounts', create)).status, 403);
  assert.equal((await api(member, 'u0', 'accounts', create)).status, 401);
  assert.equal((await own('team')).status, 200);
  assert.equal((await own('workspace')).status, 200);
  assert.equal((await login({ username, password: temp })).status, 401);
  const reset = secret();
  assert.equal(
    (
      await admin('accounts', {
        action: 'reset',
        current: password,
        id: uid,
        password: reset,
        confirm: reset,
      })
    ).status,
    200,
  );
  assert.equal((await own('workspace')).status, 401);
  const reactivated = await cookie(await login({ username, password: reset, next: pwd, confirm: pwd }));
  const version = (await (await admin('team')).json()).version;
  assert.equal(
    (
      await admin('team/manage', {
        requestId: randomUUID(),
        version,
        kind: 'status',
        changes: [{ id: uid, status: 'disabled' }],
      })
    ).status,
    200,
  );
  assert.equal((await api(reactivated, uid, 'team')).status, 401);
  assert.equal((await login({ username, password: pwd })).status, 401);
  await server.getWorker().evictDurableObject('OrbitSpace', { name: 'org-v2' });
  const history = await (await admin('journal?q=' + encodeURIComponent('成员甲'))).json();
  assert.ok(history.rows.some((x) => x.desc.includes('停用')));
  const next = secret();
  assert.equal(
    (await admin('accounts', { action: 'change', current: password, password: next, confirm: next }))
      .status,
    200,
  );
  assert.equal((await admin('team')).status, 401);
  await cookie(await login({ password: next }));
});

test('cooldown persists, failures merge and login with a correct password is blocked during cooldown', async (t) => {
  const { login, api } = await app(t);
  const owner = await cookie(await login());
  for (let i = 0; i < 5; i++)
    assert.equal((await login({ password: secret() })).status, i === 4 ? 429 : 401);
  assert.equal((await login()).status, 429);
  const log = await (await api(owner, 'u0', 'journal?category=2')).json();
  assert.equal(
    log.rows.filter((r) => r.action === '认证失败').reduce((n, r) => n + r.total, 0),
    4,
  );
  assert.ok(log.rows.some((r) => r.action === '账号冷却'));
});

test('edge limit applies even to requests without a challenge and a used setup proof cannot be replayed', async (t) => {
  const { key, setup, password, post } = await app(t);
  const form = await signForm(key, { setup, password, confirm: password });
  await cookie(await post(form));
  assert.equal((await post(form)).status, 400);
  for (let i = 0; i < 8; i++) assert.equal((await post(new URLSearchParams({ key }))).status, 400);
  assert.equal((await post(new URLSearchParams({ key }))).status, 429);
});

test('server records backup reads and failed mutations without private bodies or query strings', async (t) => {
  const { login, api } = await app(t);
  const owner = await cookie(await login()),
    tag = secret();
  const call = (p, b) => api(owner, 'u0', p, b);
  assert.equal((await call('backups?ignored=' + tag)).status, 200);
  assert.equal(
    (await call('team/project', { requestId: randomUUID(), kind: 'create', pid: tag })).status,
    422,
  );
  let rows = [];
  for (let i = 0; i < 8; i++) {
    rows = (await (await call('journal')).json()).rows;
    if (rows.some((e) => e.subject === '任务备份') && rows.some((e) => e.code === 422)) break;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  assert.ok(rows.some((e) => e.subject === '任务备份' && e.cat === 1));
  assert.ok(rows.some((e) => e.subject === '团队任务' && e.code === 422 && e.cat === 2));
  assert.ok(!JSON.stringify(rows).includes(tag));
});

test('journal keeps legacy history, enforces independent counts, truncation, cursor and expiration', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(
    "CREATE TABLE audit(id INTEGER PRIMARY KEY, actor TEXT, action TEXT, subject TEXT, desc TEXT, time TEXT); INSERT INTO audit VALUES(1,'old','old','old','old','2020-01-01 00:00')",
  );
  const exec = (sql, ...args) => {
    const rows = db.prepare(sql).all(...args);
    return { toArray: () => rows };
  };
  const j = new Journal(exec);
  assert.equal(j.page('u0', {}).rows[0].actor, 'old');
  j.prune();
  assert.equal(j.page('u0', {}).rows.length, 0);
  for (const [cat, { rows }] of limits.entries()) {
    for (let i = 0; i < rows + 3; i++)
      j.add({ cat, subject: 'a' + i, action: '操作', desc: 'x'.repeat(8000) });
    const page = j.page('u0', { category: String(cat) });
    assert.equal(page.counts.find((x) => x.cat === cat).n, rows);
    assert.equal(page.rows.length, 40);
    assert.ok(page.rows[0].desc.length <= 384);
    const last = page.rows.at(-1).id;
    assert.ok(j.page('u0', { category: String(cat), before: last }).rows[0].id < last);
  }
  assert.throws(() => j.page('u2', {}));
  console.log(
    'Full journal SQLite size (bytes)',
    db.prepare('PRAGMA page_count').get().page_count * db.prepare('PRAGMA page_size').get().page_size,
  );
  db.close();
});

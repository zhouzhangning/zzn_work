import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createTestHarness } from 'wrangler';
import { initial, OWNER } from '../cloud/team.mjs';
import { digest } from '../cloud/dingtalk.mjs';
import { empty } from '../cloud/validate.mjs';

const projectId = 'project1';
const plan = {
  d: '2025-12-01', start: '2025-12-01', due: '', s: 0,
  t: '立项', proof: '', node: '联调', next: '核对数据',
};
const workspace = {
  ...empty.workspace,
  projects: [{ id: projectId, name: '设备月报', c: 0, goal: '减少误报', links: '', logs: [plan] }],
};
const fields = {
  projectId, title: '修复跨夜统计', criteria: '用现场样本复核', next: '补月底用例',
  environment: '现场机', progress: '私人调试笔记',
};
const handoff = {
  schema: 'orbit-handoff/v1', repo: 'sha256:' + 'a'.repeat(64), branch: 'fix/night',
  commit: 'b'.repeat(40), remote: 'verified', staged: 0, modified: 0, untracked: 0,
  conflicts: 0, checkedAt: new Date().toISOString(),
};
const devRule = { mode: 'ui', agent: 'codex', domain: '', note: '仅自己可见的窄屏规则' };
const receipt = task => ({
  schema: 'orbit-check/v1', taskId: task.id, revision: task.revision,
  mode: devRule.mode, agent: devRule.agent, domain: devRule.domain,
  commit: handoff.commit, workspace: 'c'.repeat(64), rules: 'd'.repeat(64),
  scope: 'visual', passed: true, checkedAt: new Date().toISOString(),
});
const command = (op, task, data = {}) => ({
  op, requestId: randomUUID(), ...(task && { id: task.id, revision: task.revision }), ...data,
});
const create = (patch = {}) => command('create', null, { patch: { ...fields, ...patch } });
const report = (task, target, patch) =>
  command('handoff', task, { runId: task.runId, target, patch });

async function ok(request) {
  const response = await request;
  const body = await response.text();
  assert.equal(response.status, 200, body);
  return JSON.parse(body);
}

// Each test gets its own disposable Worker and SQLite storage. Both browser
// sessions use normal HTTP routes, even when racing to claim the same task.
async function setup(t) {
  const key = randomBytes(32).toString('hex');
  const config = { owner: 'owner', appKey: 'key', corpId: 'company', secret: 'placeholder' };
  const server = createTestHarness({ workers: [{
    configPath: 'wrangler.jsonc', secrets: { ORBIT_KEY: key, DING_CONFIG: JSON.stringify(config) },
  }] });
  t.after(() => server.close());
  const { url } = await server.listen();
  const headers = { Origin: url.origin, 'X-Orbit': 'personal-v1' };
  const client = (cookie, uid = OWNER) => {
    const call = (path, method = 'GET', body, extra) => server.fetch(path, {
      method, body: JSON.stringify(body), redirect: 'manual',
      headers: { ...headers, Cookie: cookie, 'X-Orbit-Account': uid, 'Content-Type': 'application/json', ...extra },
    });
    const post = (op, extra) => call('/api/tasks', 'POST', op, extra);
    return {
      call, post, write: async op => (await ok(post(op))).task,
      get: async id => (await ok(call('/api/tasks?id=' + id))).task,
      list: async () => (await ok(call('/api/tasks'))).tasks,
      backup: () => ok(call('/api/tasks?export=1')),
      workspace: () => ok(call('/api/workspace')),
      save: (doc, revision) => call('/api/workspace', 'PUT', doc, { 'X-Revision': String(revision) }),
    };
  };
  async function login() {
    const {signForm} = await import('./signin.mjs');
    const response = await server.fetch('/session', {
      method: 'POST', headers, body: await signForm(key), redirect: 'manual',
    });
    assert.equal(response.status, 303);
    return client(response.headers.get('set-cookie').split(';')[0]);
  }
  const a = await login(), b = await login();
  await ok(a.save(workspace, 0));
  const worker = server.getWorker();
  const restart = () => worker.evictDurableObject('OrbitSpace', { name: 'workspace' });

  // Mirror the bound-account fixture in team.test.mjs. Only the temporary
  // directory and sessions are seeded; no third-party authorization is invoked.
  async function bindMembers() {
    const directory = initial();
    directory.bound = { corp: config.corpId, app: config.appKey, owner: config.owner };
    directory.checked = Date.now();
    const member = 'u1';
    directory.users.push({ ...directory.users[0], id: member, name: '成员', login: 'member' });
    const db = await worker.getDurableObjectStorage('OrbitSpace', { name: 'org-v2' });
    await db.exec('INSERT OR REPLACE INTO chunks VALUES(?,?,?)', 'directory', 0,
      new TextEncoder().encode(JSON.stringify(directory)).buffer);
    const clients = [];
    for (const uid of [OWNER, member]) {
      const value = randomUUID() + randomUUID();
      await db.exec('INSERT INTO tickets VALUES (?,?,?,?)',
        'session:' + await digest(value), uid, Date.now() + 120000, String(Date.now()));
      clients.push(client('orbit_local=' + value, uid));
    }
    return clients;
  }
  return { a, b, restart, bindMembers };
}

test('task reads, exports and mutations require the current private account', async t => {
  const { a, bindMembers } = await setup(t);
  assert.equal((await a.call('/api/tasks', 'GET', undefined, { Cookie: '' })).status, 401);
  assert.equal((await a.post(create(), { 'X-Orbit': '' })).status, 403);
  assert.equal((await a.post(create(), { 'X-Orbit-Account': '' })).status, 401);
  assert.equal((await a.post(create(), { Origin: 'https://other.invalid' })).status, 403);
  assert.equal((await a.post(create({ projectId: 'missing' }))).status, 422);
  assert.equal((await a.post(create({ title: '  ' }))).status, 422);
  assert.equal((await a.post(create({ handoff: { ...handoff, repo: 'D:/private' } }))).status, 422);
  assert.equal((await a.post(create({ handoff: { ...handoff, path: 'D:/private' } }))).status, 422);
  assert.equal((await a.post(create({ state: 'done' }))).status, 422);
  assert.deepEqual(await a.list(), []);
  const task = await a.write(create({ devRule }));
  const [owner, member] = await bindMembers();
  assert.equal((await a.call('/api/tasks')).status, 401);
  assert.equal((await owner.get(task.id)).title, task.title);
  assert.deepEqual(await member.list(), []);
  assert.equal((await member.call('/api/tasks?id=' + task.id)).status, 404);
  assert.equal((await member.call('/api/tasks?export=1', 'GET', undefined,
    { 'X-Orbit-Account': OWNER })).status, 401);
  assert.equal((await member.post(command('import', null, { backup: await owner.backup() }))).status, 403);
  assert.deepEqual((await member.backup()).tasks, []);
  assert.equal((await member.post(command('claim', task, { device: 'B' }))).status, 404);
  assert.equal((await member.post(create())).status, 422);
  await ok(member.save(workspace, 0));
  const other = await member.write(create({ title: '成员个人任务' }));
  assert.deepEqual((await member.list()).map(item => item.id), [other.id]);
  assert.deepEqual((await owner.list()).map(item => item.id), [task.id]);
  assert.doesNotMatch(JSON.stringify(await ok(owner.call('/api/team'))), /私人调试笔记|成员个人任务|窄屏规则/);
  assert.equal((await member.call('/session', 'DELETE')).status, 204);
  assert.equal((await member.call('/api/tasks')).status, 401);
});

test('task rules are optional, strict, and edits invalidate proof while old histories still replay', async t => {
  const { a, b } = await setup(t);
  for (const bad of [{ agent: 'unknown' }, { domain: 'unknown' }, { mode: 'unknown' },
    { unknown: 'extra' }, { note: 'secret=example' }, { note: 'D:/private' }, { note: 'x'.repeat(1201) }]) {
    assert.equal((await a.post(create({ devRule: { ...devRule, ...bad } }))).status, 422);
  }
  const old = await a.write(create({ proof: '原验收记录' }));
  const revised = await b.write(command('edit', old, { patch: { criteria: '改为检查手机布局' } }));
  assert.equal(revised.proof, '');
  const legacy = await a.backup();
  // Before task rules, an edit to criteria did not clear the original proof.
  const prior = legacy.tasks[0];
  delete prior.history[1].patch.proof;
  prior.proof = old.proof;
  const { a: restored } = await setup(t);
  assert.equal((await ok(restored.post(command('import', null, { backup: legacy })))).imported, 1);
  assert.deepEqual(await restored.get(old.id), prior);
  const fixed = await a.write(command('edit', revised, { patch: { devRule, proof: '一次核对' } }));
  assert.deepEqual((await b.get(fixed.id)).devRule, devRule);
  const changed = await a.write(command('edit', fixed, { patch: { devRule: { ...devRule, note: '新增条件' } } }));
  assert.equal(changed.proof, '');
  const following = await a.write(command('edit', changed, { patch: { devRule: null } }));
  assert.equal(following.devRule, null);
  assert.equal((await a.post(command('edit', following, { patch: { check: receipt(following) } }))).status, 422);
  assert.equal((await ok(a.post(command('import', null, { backup: await a.backup() })))).skipped, 1);
});

test('only a matching local check can accompany a handoff, stays private and survives backup', async t => {
  const { a, b, restart } = await setup(t);
  const ready = await a.write(create({ handoff, devRule: null }));
  const active = await a.write(command('claim', ready, { device: 'A' }));
  const check = receipt(active);
  const evidence = { artifact: '手机界面 v2', proof: '窄屏已核对' };
  const submit = patch => a.post(report(active, 'review', { ...evidence, ...patch }));
  assert.equal((await submit({ devRule })).status, 422);
  assert.equal((await submit({ check })).status, 422);
  for (const bad of [
    { taskId: '9'.repeat(32) }, { revision: active.revision - 1 }, { mode: 'fix' }, { agent: 'gemini' },
    { domain: 'paper' }, { scope: 'unknown' }, { passed: 'true' }, { passed: false }, { workspace: '' },
    { commit: 'a'.repeat(40) }, { rules: 'abc' }, { checkedAt: 'yesterday' }, { path: 'D:/private' },
  ]) {
    assert.equal((await submit({ devRule, check: { ...check, ...bad } })).status, 422);
  }
  const review = (await ok(submit({ devRule, check }))).task;
  assert.deepEqual(review.devRule, devRule);
  assert.deepEqual(review.check, check);
  await restart();
  assert.deepEqual((await b.get(active.id)).check, check);
  const done = await b.write(command('accept', review));
  await b.write(command('publish', done, { summary: '布局适配', workspaceRevision: 1 }));
  assert.doesNotMatch(JSON.stringify(await b.workspace()), /窄屏|orbit-check|devRule/);
  const backup = await a.backup();
  const tampered = structuredClone(backup);
  tampered.tasks[0].check.workspace = 'e'.repeat(64);
  const { a: restored } = await setup(t);
  assert.equal((await restored.post(command('import', null, { backup: tampered }))).status, 422);
  await ok(restored.post(command('import', null, { backup })));
  assert.deepEqual(await restored.get(done.id), await a.get(done.id));
});

test('failed checks, late reports and earlier runs cannot certify a new result', async t => {
  const { a } = await setup(t);
  const claim = task => a.write(command('claim', task, { device: 'A' }));
  const active = await claim(await a.write(create({ devRule })));
  const proof = { proof: '本轮记录', artifact: 'v1' };
  const check = receipt(active);
  assert.equal((await a.post(report(active, 'review', { ...proof, check, devRule: { ...devRule, note: '替换' } }))).status, 422);
  const failed = await a.write(report(active, 'ready', { ...proof, check: { ...check, passed: false } }));
  assert.equal(failed.check.passed, false);
  const retry = await claim(failed);
  assert.equal(retry.check, null);
  assert.equal(retry.proof, '');
  assert.equal((await a.post(report(retry, 'review', {}))).status, 422);
  assert.equal((await ok(a.post(report(active, 'review', { ...proof, check })))).late, true);
  assert.equal((await a.get(active.id)).check, null);
  const checked = await a.write(report(retry, 'ready', { ...proof, check: receipt(retry) }));
  const changed = await a.write(command('edit', checked, { patch: { criteria: '新增长标题测试' } }));
  assert.equal(changed.check, null);
  assert.equal(changed.proof, '');
  const updated = await claim(changed);
  const logged = await a.write(report(updated, 'ready', { ...proof, check: receipt(updated) }));
  const switched = await a.write(command('edit', logged, { patch: { devRule: { ...devRule, note: '改用新规范' } } }));
  assert.equal(switched.check, null);
  assert.equal(switched.proof, '');
  const run = await claim(switched);
  const submitted = await a.write(report(run, 'review', { ...proof, check: receipt(run) }));
  const back = await a.write(command('return', submitted, { patch: { next: '修改布局' } }));
  assert.equal(back.check, null);
  assert.equal(back.proof, '');
  const last = await claim(back);
  const again = await a.write(report(last, 'review', { ...proof, check: receipt(last) }));
  const accepted = await a.write(command('accept', again));
  assert.deepEqual(accepted.check, again.check);
  assert.equal((await a.post(command('accept', again))).status, 409);
  assert.equal((await ok(a.post(command('import', null, { backup: await a.backup() })))).skipped, 1);
});

test('separate cards do not contend; concurrent claims, transfer and late receipts survive restart', async t => {
  const { a, b, restart } = await setup(t);
  const first = create({ toolId: 't1', handoff });
  const card = await a.write(first);
  const retry = await ok(b.post(first));
  assert.equal(retry.task.id, card.id);
  assert.equal((await b.post({ ...first, patch: { ...first.patch, title: '变更' } })).status, 409);
  const second = await a.write(create({ toolId: 't1', title: '改排版' }));
  const [left, right] = await Promise.all([
    a.write(command('edit', card, { patch: { next: '补月底用例 2' } })),
    b.write(command('edit', second, { patch: { next: '测试窄屏' } })),
  ]);
  assert.equal(left.next, '补月底用例 2');
  assert.equal(right.next, '测试窄屏');
  assert.equal((await b.post(command('edit', card, { patch: { title: '旧稿' } }))).status, 409);
  assert.deepEqual((await b.get(left.id)).handoff, handoff);
  const candidates = [command('claim', left, { device: 'A' }), command('claim', left, { device: 'B' })];
  const claims = await Promise.all([a.post(candidates[0]), b.post(candidates[1])]);
  assert.deepEqual(claims.map(r => r.status).sort(), [200, 409]);
  const winner = claims.findIndex(r => r.ok);
  const active = (await ok(claims[winner])).task;
  assert.equal(active.state, 'active');
  assert.equal(active.device, candidates[winner].device);
  assert.ok(active.runId);
  const originalClaim = candidates[winner];
  const replay = await ok(a.post(originalClaim));
  assert.equal(replay.replayed, true);
  assert.equal(replay.task.runId, active.runId);
  const newDevice = candidates[1 - winner].device;
  assert.equal((await a.post(command('claim', active, { device: newDevice }))).status, 409);
  assert.equal((await a.post(command('archive', active))).status, 409);
  const move = command('transfer', active, { device: newDevice });
  const transfer = await b.write(move);
  assert.ok(transfer.runId && transfer.runId !== active.runId);
  assert.equal((await a.post(originalClaim)).status, 409);
  assert.equal((await ok(b.post(move))).task.runId, transfer.runId);
  assert.equal((await a.post(command('edit', transfer, {
    runId: active.runId, patch: { title: '原电脑不应能继续修改' },
  }))).status, 409);
  const unknown = { ...transfer, runId: 'f'.repeat(32) };
  assert.equal((await b.post(report(unknown, 'ready', { next: '不明来源' }))).status, 409);
  const previous = await ok(b.call('/api/tasks'));
  const changes = () => ok(b.call('/api/tasks?since=' + previous.revision));
  assert.deepEqual(await changes(), { revision: previous.revision, workspaceRevision: 1, unchanged: true });
  const delayed = report(active, 'ready', { progress: '晚到的结果', next: '旧的下一步' });
  assert.equal((await ok(a.post(delayed))).late, true);
  const after = await changes();
  assert.ok(after.revision > previous.revision);
  await restart();
  await ok(a.post(delayed));
  assert.equal((await changes()).revision, after.revision);
  const current = await b.get(card.id);
  assert.equal(current.device, newDevice);
  assert.equal(current.runId, transfer.runId);
  assert.equal(current.revision, transfer.revision);
  assert.equal(current.progress, transfer.progress);
  assert.equal(current.next, transfer.next);
  assert.equal(current.history.filter(row => JSON.stringify(row).includes('晚到的结果')).length, 1);
  assert.equal(current.history.at(-1).op, 'late');
  assert.equal(current.history.filter(row => row.op === 'claim').length, 1);
  const checked = await b.write(command('edit', current, {
    runId: current.runId, patch: { artifact: '版本 1', proof: '原提交已测' },
  }));
  const changed = await b.write(command('edit', checked, {
    runId: current.runId, patch: { handoff: { ...handoff, commit: 'c'.repeat(40) } },
  }));
  assert.equal(changed.proof, '');
  assert.equal((await b.post(report(changed, 'review', {}))).status, 422);
  assert.equal((await a.get(second.id)).next, right.next);
  assert.equal((await a.workspace()).revision, 1);

  const review = await b.write(report(changed, 'review', { proof: '新提交已测' }));
  assert.equal((await b.post(move)).status, 409);
  const accepted = await b.write(command('accept', review));
  await b.write(command('publish', accepted, { workspaceRevision: 1, summary: '复测通过' }));
  const archive = await ok(b.call('/api/tasks?export=1&id=' + card.id));
  assert.equal(archive.tasks.length, 1);
  const { a: restored } = await setup(t);
  await ok(restored.post(command('import', null, { backup: archive })));
  assert.deepEqual(await restored.get(card.id), await a.get(card.id));
  // An imported publication history must never write a new project log by itself.
  assert.deepEqual((await restored.workspace()).workspace, workspace);
});

test('evidence, human review and publishing are separate; only one approved summary enters the project', async t => {
  const { a, b, restart } = await setup(t);
  const card = await a.write(create());
  const claim = task => a.write(command('claim', task, { device: '现场电脑' }));
  assert.equal((await a.post(command('claim', card, { device: '' }))).status, 422);
  const first = await claim(card);
  const evidence = { artifact: '版本 1', proof: '私人样本记录' };
  assert.equal((await a.post(report(first, 'review', { artifact: '版本 1' }))).status, 422);
  assert.equal((await a.post(report(first, 'waiting', { blocker: '' }))).status, 422);
  const blocked = await a.write(report(first, 'waiting', { blocker: '等待现场样本', next: '上机' }));
  assert.equal(blocked.state, 'waiting');
  assert.equal((await a.post(command('accept', blocked))).status, 409);
  const ready = await a.write(command('resume', blocked));
  assert.equal(ready.state, 'ready');
  assert.equal(ready.blocker, '');
  const review = await a.write(report(await claim(ready), 'review', evidence));
  assert.equal(review.state, 'review');
  const publication = { summary: '跨夜数据已核对', workspaceRevision: 1 };
  assert.equal((await b.post(command('publish', review, publication))).status, 409);
  assert.equal((await b.post(command('return', review, { patch: { next: '' } }))).status, 422);
  const returned = await b.write(command('return', review, { patch: { next: '补测二月' } }));
  assert.equal(returned.state, 'ready');
  assert.equal(returned.proof, '');
  const repair = await claim(returned);
  assert.equal((await b.post(report(repair, 'review', { artifact: '版本 2' }))).status, 422);
  const fixed = await a.write(report(repair, 'review', { artifact: '版本 2', proof: '私人复核记录' }));
  const accepted = await b.write(command('accept', fixed));
  assert.equal(accepted.state, 'done');
  const pending = await ok(a.call('/api/tasks?export=1&id=' + card.id));
  assert.equal(pending.tasks.length, 1);
  assert.equal(pending.tasks[0].id, card.id);
  assert.deepEqual((await a.workspace()).workspace, workspace);
  assert.equal((await a.post(command('publish', accepted, { ...publication, summary: ' ' }))).status, 422);
  const stalePublish = command('publish', accepted, publication);
  const edited = structuredClone(workspace);
  edited.projects[0].logs[0].next = '另一台更新的项目计划';
  const { revision } = await ok(a.call('/api/tasks'));
  await ok(b.save(edited, 1));
  assert.deepEqual(await ok(a.call('/api/tasks?since=' + revision)),
    { revision, workspaceRevision: 2, unchanged: true });
  assert.equal((await a.post(stalePublish)).status, 409);
  assert.equal((await a.get(card.id)).revision, accepted.revision);
  assert.deepEqual((await a.workspace()).workspace, edited);

  const publish = command('publish', accepted, { ...publication, workspaceRevision: 2 });
  const published = await ok(a.post(publish));
  assert.equal(published.workspaceRevision, 3);
  assert.ok(published.task.publishedAt);
  await restart();
  assert.equal((await ok(b.post(publish))).replayed, true);
  assert.equal((await a.post(command('publish', published.task,
    { ...publication, workspaceRevision: 3 }))).status, 409);
  assert.equal((await b.save(edited, 2)).status, 409);
  const current = await a.workspace();
  assert.equal(current.revision, 3);
  const logs = current.workspace.projects[0].logs;
  assert.equal(logs.length, 2);
  assert.equal(logs[1].t, publication.summary);
  assert.equal(logs[1].proof, '');
  for (const key of ['next', 'node', 's', 'start', 'due']) assert.equal(logs[1][key], logs[0][key]);
  assert.doesNotMatch(JSON.stringify(current), /私人|现场电脑|补测二月/);
  assert.deepEqual((await ok(a.call('/api/library'))).workspace, empty.library);

  // The project was backed up after publication, the task just before. When
  // restored together, the project must still recognize the original source.
  const { a: restored } = await setup(t);
  await ok(restored.save(current.workspace, 1));
  await ok(restored.post(command('import', null, { backup: pending })));
  assert.equal((await restored.post(command('publish', accepted, {
    ...publication, workspaceRevision: 2,
  }))).status, 409);
  assert.deepEqual((await restored.workspace()).workspace, current.workspace);
});

test('task backup validates before restoring, pauses old runs and never replaces newer work', async t => {
  const { a } = await setup(t);
  const open = await a.write(create());
  const active = await a.write(command('claim', open, { device: 'A' }));
  const other = await a.write(create({ title: '核对图纸' }));
  const archived = await a.write(command('archive', other));
  assert.equal(archived.archived, true);
  assert.equal((await a.post(command('claim', archived, { device: 'B' }))).status, 409);
  const backup = await a.backup();
  assert.equal(backup.format, 'orbit-tasks-1');
  assert.equal(backup.account, OWNER);
  assert.equal(backup.tasks.length, 2);
  assert.ok(backup.tasks.every(row => row.history.length >= 2));
  assert.ok((await a.list()).every(row => !('history' in row)));

  // Multi-file exports must use a single revision across all parts. The byte
  // estimate must cover non-ASCII text, including the nested history.
  const manifest = await ok(a.call('/api/tasks?export=manifest'));
  assert.equal(manifest.account, OWNER);
  assert.equal(manifest.format, backup.format);
  assert.equal(manifest.cards.length, 2);
  const part = ids => a.call('/api/tasks?export=1&revision=' + manifest.revision + '&ids=' + ids.join(','));
  for (const { id, size } of manifest.cards) {
    const task = backup.tasks.find(row => row.id === id);
    const bytes = Buffer.byteLength(JSON.stringify(task));
    assert.ok(size >= bytes && size <= bytes + 16);
    assert.deepEqual((await ok(part([id]))).tasks, [task]);
  }
  assert.deepEqual(await ok(part([active.id, archived.id])), backup);
  assert.equal((await part([active.id, active.id])).status, 422);
  const tooMany = Array.from({ length: 65 }, (_, i) => i.toString(16).padStart(32, '0'));
  assert.equal((await part(tooMany)).status, 422);
  await a.write(command('unarchive', archived));
  assert.equal((await part([active.id])).status, 409);

  const { a: dest, restart } = await setup(t);
  const invalid = structuredClone(backup);
  invalid.tasks[1].title = '';
  assert.equal((await dest.post(command('import', null, { backup: invalid }))).status, 422);
  const inconsistent = structuredClone(backup);
  inconsistent.tasks[0].history[0].patch.criteria = '与任务上的验收条件不符';
  assert.equal((await dest.post(command('import', null, { backup: inconsistent }))).status, 422);
  assert.deepEqual(await dest.list(), []);
  const restore = () => ok(dest.post(command('import', null, { backup })));
  assert.equal((await restore()).imported, 2);
  await restart();
  const paused = await dest.get(active.id);
  assert.equal(paused.state, 'decision');
  assert.ok(!paused.runId);
  assert.ok(paused.history.some(row => row.op === 'claim'));
  const restored = await dest.get(archived.id);
  assert.equal(restored.archived, true);
  const fresh = await dest.write(command('unarchive', restored));
  assert.equal(fresh.archived, false);
  assert.equal((await restore()).skipped, 2);
  assert.equal((await dest.get(archived.id)).archived, false);
  assert.equal((await dest.list()).length, 2);

  // Workspace snapshots keep their original shape; restoring a project must
  // neither roll back its private cards nor discard the orphaned history.
  const [snapshot] = await ok(dest.call('/api/backups'));
  await ok(dest.save(empty.workspace, 1));
  assert.equal((await dest.get(archived.id)).projectId, projectId);
  assert.equal((await dest.post(command('claim', fresh, { device: 'B' }))).status, 422);
  await ok(dest.call('/api/restore?file=' + snapshot.file, 'POST', undefined, { 'X-Revision': '2' }));
  assert.deepEqual((await dest.workspace()).workspace, workspace);
  assert.equal((await dest.get(archived.id)).revision, fresh.revision);
});

test('missing projects preserve review and acceptance; only explicit relinking may move unpublished results', async t => {
  const { a, b } = await setup(t);
  const nextProject = 'project2';
  const replacement = structuredClone(workspace);
  Object.assign(replacement.projects[0], { id: nextProject, name: '后续项目' });
  const relink = (task, projectId = nextProject) => command('relink', task, { patch: { projectId } });
  const evidence = { artifact: '月报 v2', proof: '现场复核通过' };
  const start = async () => {
    const card = await a.write(create({ blocker: '先核对旧设备' }));
    const active = await a.write(command('claim', card, { device: '现场机' }));
    assert.equal(active.blocker, '');
    return active;
  };
  const first = await start();
  const busy = await a.write(command('edit', first, {
    runId: first.runId, patch: { blocker: '换机前确认' },
  }));
  const next = await a.write(command('transfer', busy, { device: '复核机' }));
  assert.equal(next.blocker, '');
  const ready = await a.write(report(next, 'ready', { next: '提交复核', blocker: '旧阻碍' }));
  assert.equal(ready.blocker, '');
  const active = await a.write(command('claim', ready, { device: '复核机' }));
  const review = await a.write(report(active, 'review', { ...evidence, next: '', blocker: '旧阻碍' }));
  assert.equal(review.blocker, '');
  const second = await start();
  await ok(b.save({ ...workspace, projects: [...workspace.projects, ...replacement.projects] }, 1));
  assert.equal((await a.post(relink(review))).status, 409);
  await ok(b.save(replacement, 2));
  assert.equal((await a.post(command('transfer', second, { device: 'B' }))).status, 422);
  assert.equal((await a.post(relink(second))).status, 409);
  const finished = await a.write(report(second, 'review', { ...evidence, next: '' }));
  const done = await a.write(command('accept', finished));
  const summary = { summary: '月报已验收', workspaceRevision: 3 };
  assert.equal((await a.post(command('publish', done, summary))).status, 422);
  assert.equal((await a.post(relink(done, projectId))).status, 409);
  assert.equal((await a.post(relink(review, 'unknown'))).status, 422);
  const archived = await a.write(command('archive', review));
  assert.equal((await a.post(relink(archived))).status, 409);
  const restored = await a.write(command('unarchive', archived));
  for (const previous of [restored, done]) {
    const updated = await a.write(relink(previous));
    assert.equal(updated.projectId, nextProject);
    assert.equal(updated.revision, previous.revision + 1);
    assert.equal(updated.state, previous.state);
    assert.equal(updated.artifact, evidence.artifact);
    assert.equal(updated.proof, evidence.proof);
    assert.equal((await b.get(updated.id)).history.at(-1).op, 'relink');
  }
  assert.deepEqual((await a.workspace()).workspace, replacement);
  const published = await a.write(command('publish', await a.get(done.id), summary));
  await ok(b.save(workspace, 4));
  assert.equal((await a.post(relink(published, projectId))).status, 409);
  const backup = await a.backup();
  const result = await ok(a.post(command('import', null, { backup })));
  assert.equal(result.skipped, 2);
});

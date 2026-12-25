import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OWNER, changeProject, initial } from '../cloud/team.mjs';
import { TaskStore } from '../cloud/tasks.mjs';
import { validateWorkspace } from '../cloud/validate.mjs';

const pid = 'tpproject001';
const info = { name: '工装试制', owner: '张工', goal: '样件全部通过', c: 0 };
const day = (n) => '2025-04-' + String(n).padStart(2, '0');
const old = {
  d: day(1),
  start: day(1),
  due: day(4),
  node: '出图',
  next: '核对尺寸',
  s: 0,
  t: '',
  proof: '',
};
const first = { ...old, action: 'create', end: day(12) };
const update = (action, fields) => ({ ...first, d: day(4), t: '尺寸已核对', action, ...fields });
const advance = update('advance', {
  nodeDone: day(3),
  start: day(4),
  due: day(8),
  node: '试装',
  next: '交付试样',
});
const review = update('review', {
  nodeDone: day(4),
  start: day(4),
  due: day(12),
  phase: 'review',
  node: '项目验收',
  reviewer: '李工',
  next: '确认结果',
});
const pass = update('pass', {
  start: '',
  node: '',
  due: '',
  next: '',
  reviewer: '李工',
  s: 2,
  actual: day(4),
  t: '李工验收通过',
});
const doc = (...logs) => ({
  version: 2,
  projects: [{ ...info, id: pid, links: '', logs }],
  requests: [],
});
const validate = (...logs) => validateWorkspace(doc(...logs));

test('legacy projects retain their node date and can add a project end independently', () => {
  const historical = doc(old, { ...old, d: day(2), s: 2 });
  historical.projects[0].archived = true;
  validateWorkspace(historical);
  assert.equal(historical.projects[0].logs.at(-1).actual, undefined);
  const keep = { ...old, action: 'keep', t: '继续确认' };
  const plan = { ...old, action: 'plan', end: day(10) };
  validate(old, keep, plan);
  validate(old, { ...advance, end: '' });
  assert.throws(() => validate(old, plan, { ...plan, end: day(13) }));
  validate(old, plan, { ...plan, end: day(13), reason: '试验台重新排期' });
  assert.throws(() => validate(old, { ...plan, end: '2025-02-30' }));
  assert.throws(() => validate(old, { ...plan, s: 2 }));
});

test('changes keep the original commitment, distinguish waiting from delay, and allow overruns', () => {
  const wait = update('wait', { s: 1, follow: day(6), dependency: '等客户回复' });
  const pause = update('pause', { s: 3, follow: day(9), t: '客户暂缓' });
  const delay = update('delay', { due: day(15), reason: '设备未到' });
  validate(first, wait, pause, delay);
  assert.equal(delay.end, first.end);
  assert.equal(first.due, day(4));
  for (const bad of [
    { ...wait, follow: day(3) },
    { ...wait, dependency: '' },
    { ...pause, due: day(9) },
    { ...delay, reason: '' },
    { ...delay, due: first.due },
    { ...delay, end: delay.due },
    { ...advance, nodeDone: day(5) },
    { ...advance, next: '' },
    { ...advance, due: day(3) },
    { ...advance, nodeDone: '' },
    { ...advance, phase: 'review' },
    { ...advance, reviewer: {} },
    { ...advance, action: 'nonsense' },
  ])
    assert.throws(() => validate(first, bad));
  for (const key of ['start', 'due', 'end', 'node', 'next'])
    assert.throws(() => validate({ ...first, [key]: '' }));
  const archived = doc(first);
  archived.projects[0].archived = true;
  assert.throws(() => validateWorkspace(archived));
});

test('a plan may fill missing dates but cannot disguise a delay or bypass acceptance', () => {
  const partial = { ...old, node: '', start: '', due: '' };
  validate(partial, update('plan'));
  for (const action of ['plan', 'keep']) {
    for (const changes of [{ start: day(2) }, { due: day(5) }, { node: '' }, { node: '试装' }, { s: 2 }])
      assert.throws(() => validate(first, update(action, changes)));
  }
  assert.throws(() => validate(first, review, { ...review, action: 'keep', nodeDone: '', phase: '' }));
  assert.throws(() => validate(first, { ...old, t: '漏掉项目期限' }));
  assert.throws(() => validate(first, { ...first, action: '', t: '跳过验收', s: 2 }));
  const wait = update('wait', { s: 1, follow: day(6), dependency: '客户确认' });
  assert.throws(() => validate(first, wait, { ...wait, action: 'plan', follow: '' }));
  const closedPlan = { ...pass, t: '', action: 'plan' };
  assert.throws(() => validate(first, review, pass, { ...closedPlan, node: '新增' }));
  assert.throws(() => validate(first, review, pass, { ...closedPlan, actual: day(1) }));
  assert.throws(() => validate(first, review, { ...pass, actual: day(3) }));
  assert.throws(() => validate(partial, { ...partial, action: 'keep', t: '继续处理' }));
  assert.throws(() =>
    validate(partial, { ...partial, action: 'delay', due: day(7), t: '延期', reason: '改期' }),
  );
  assert.throws(() => validate(first, update('keep', { follow: day(3) })));
  validate({ ...first, follow: day(1) }, { ...advance, follow: day(8) });
  assert.throws(() => validate({ ...first, follow: day(5) }));
  assert.throws(() => validate(first, { ...advance, follow: day(3) }));
  assert.throws(() => validate(first, { ...advance, follow: day(9) }));
  assert.throws(() => validate(first, update('delay', { due: day(6), reason: '改期', follow: day(7) })));
  assert.throws(() =>
    validate(first, review, { ...advance, action: 'reject', nodeDone: '', follow: day(3) }),
  );
  assert.throws(() =>
    validate(first, review, pass, { ...advance, action: 'reopen', nodeDone: '', follow: day(9) }),
  );
});

test('review, rework, completion, reopening and termination preserve separate dates', () => {
  const chase = { ...review, action: 'chase', nodeDone: '', follow: day(5) };
  const reject = { ...advance, action: 'reject', nodeDone: '', t: '公差超出' };
  const reopen = { ...advance, action: 'reopen', nodeDone: '', end: day(20), t: '增加试验' };
  const stop = { ...pass, action: 'stop', phase: 'stopped', end: day(20), t: '需求取消' };
  validate(first, advance, review, chase, reject, review, pass, reopen, stop);
  assert.throws(() => validate(first, pass));
  assert.throws(() => validate(first, review, { ...pass, actual: day(7) }));
  assert.throws(() => validate(first, review, { ...pass, next: '不应残留' }));
  assert.throws(() => validate(first, review, { ...chase, follow: '' }));
  assert.throws(() => validate(first, review, pass, update('keep')));
  assert.throws(() => validate(first, reopen));
  assert.throws(() => validate(first, { ...review, reviewer: '' }));
});

function team() {
  const s = initial();
  for (const level of [1, 2, 3]) {
    const id = 'u' + level;
    s.users.push({ id, status: 'active', depts: [] });
    s.grants.push({ p: pid, level, id });
  }
  const p = changeProject(s, OWNER, { kind: 'create', pid, info, log: first }, null);
  const submit = (before, log, uid = 'u3', rev = before.rev) =>
    changeProject(s, uid, { kind: 'log', pid, rev, log }, before);
  return { p, s, submit };
}

test('collaborators can append to the latest schedule without injecting or repeating transitions', () => {
  const { p, submit } = team();
  const inReview = submit(p, review);
  assert.throws(() => submit(inReview, pass, 'u1'), { status: 403 });
  assert.throws(() => submit(inReview, pass, 'u3', p.rev), { status: 409 });
  const note = submit(inReview, { ...pass, proof: '本机地址', reason: '篡改' }, 'u2', p.rev);
  const latest = note.logs.at(-1);
  assert.equal(latest.author, 'u2');
  assert.equal(latest.proof, '');
  for (const k of ['s', 'node', 'start', 'due', 'end', 'phase', 'reviewer', 'next'])
    assert.equal(latest[k], review[k]);
  for (const k of ['nodeDone', 'action', 'reason', 'actual']) assert.equal(latest[k], undefined);
  assert.throws(() => submit(note, { ...old, t: '旧客户端' }), { status: 422 });
  const closed = submit(note, pass);
  assert.throws(() => submit(closed, { ...old, t: '补充材料', d: day(5) }, 'u2'), { status: 409 });
});

test('team edits and recovery retain the selected schedule without replaying the event', () => {
  const { p, s, submit } = team();
  const edit = {
    kind: 'edit',
    pid,
    info,
    rev: p.rev,
    log: {
      action: 'plan',
      d: day(2),
      end: day(18),
      reason: '客户调整',
    },
  };
  const rescheduled = changeProject(s, 'u3', edit, p);
  assert.equal(rescheduled.logs.at(-1).due, first.due);
  assert.equal(rescheduled.logs.at(-1).reason, '客户调整');
  const active = submit(rescheduled, { ...review, end: day(18) });
  const closed = submit(active, { ...pass, end: day(18) });
  const archive = { kind: 'archive', pid, archived: true, rev: active.rev };
  assert.throws(() => changeProject(s, 'u3', archive, active), { status: 422 });
  const hidden = changeProject(s, 'u3', { ...archive, rev: closed.rev }, closed);
  const restore = { kind: 'restore', pid, source: active.rev, rev: hidden.rev };
  const restored = changeProject(s, OWNER, restore, hidden, active);
  assert.equal(!!restored.archived, false);
  assert.deepEqual(restored.logs.slice(0, -1), hidden.logs);
  const last = restored.logs.at(-1);
  assert.equal(last.end, day(18));
  assert.equal(last.phase, 'review');
  assert.equal(last.reviewer, review.reviewer);
  assert.equal(last.nodeDone, undefined);
  assert.equal(last.action, undefined);
});

test('a published legacy card inherits only current state, not a second review submission', () => {
  let saved;
  const store = new TaskStore(
    {
      sql: { exec: () => ({ toArray: () => [{ revision: 2 }] }) },
      read: () => new TextEncoder().encode(JSON.stringify(doc(first, review))),
      write: (_, bytes) => {
        saved = JSON.parse(new TextDecoder().decode(bytes));
      },
    },
    1_000_000,
  );
  store.project(
    { id: 'a'.repeat(32), projectId: pid },
    {
      op: 'publish',
      at: '2025-04-05T00:00:00.000Z',
      summary: '试样完成',
    },
    2,
  );
  const l = saved.projects[0].logs.at(-1);
  assert.equal(l.end, first.end);
  assert.equal(l.phase, 'review');
  assert.equal(l.reviewer, review.reviewer);
  assert.equal(l.nodeDone, undefined);
  assert.equal(l.action, undefined);
});

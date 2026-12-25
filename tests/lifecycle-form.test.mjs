import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { validateWorkspace } from '../cloud/validate.mjs';

const read = (name) => readFileSync(new URL('../cloud/ui/' + name + '.js', import.meta.url), 'utf8');
const orbit = read('orbit');
const d = '2026-12-25';
const ui = runInNewContext(
  read('lifecycle-form') +
    '\n' +
    orbit.slice(orbit.indexOf('function cleanImported('), orbit.indexOf('function onScope(')) +
    '\n({lifeProjectLog,lifeLog,cleanImported,lifeDefault,lifeOptions})',
  {
    L: (zh) => zh,
    today: () => d,
    last: (p) => p.logs.at(-1),
    valid: (v) =>
      typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && new Date(v).toISOString().startsWith(v),
  },
);
const initial = {
  name: '试样',
  owner: '负责人',
  start: '2026-12-16',
  end: '2026-12-31',
  goal: '提交报告',
  node: '试测',
  next: '测量',
  due: d,
};
function fresh() {
  return {
    id: 'a',
    c: 0,
    name: initial.name,
    owner: initial.owner,
    goal: initial.goal,
    links: '',
    logs: [ui.lifeProjectLog(null, initial)],
  };
}
function append(p, lifeAction, data) {
  const row = ui.lifeLog(p, { lifeAction, t: '实际记录', d, ...data });
  p.logs.push(row);
  const doc = { version: 2, projects: [p], requests: [] };
  validateWorkspace(doc);
  const sanitized = ui.cleanImported(doc);
  assert.deepEqual(structuredClone(sanitized), structuredClone(doc));
  return row;
}
test('old projects can supply a deadline while recording yesterday’s actual milestone finish', () => {
  const p = fresh(),
    first = p.logs[0];
  delete first.action;
  delete first.end;
  first.d = first.due = '2026-12-24';
  const f = { nodeDone: first.d, node: '复测', next: '调光', end: '2026-12-31', follow: '2026-12-26' };
  assert.throws(() => ui.lifeLog(p, { ...f, t: '完成', d, lifeAction: 'advance' }), /新节点/);
  const row = append(p, 'advance', { ...f, due: '2026-12-28' });
  assert.equal(first.due, row.nodeDone);
  assert.equal(row.start, d);
  assert.notEqual(row.due, row.nodeDone);
  assert.equal(row.end, f.end);
  const keep = append(p, 'keep', { next: '继续测试' });
  assert.equal(keep.due, row.due);
  assert.equal(keep.end, row.end);
  assert.equal(keep.nodeDone, undefined);
  assert.throws(() => ui.lifeProjectLog(p, { ...initial, end: '2027-01-02' }), /改期原因/);
});
test('follow-ups survive pause, risk is explicit, and new dates stay distinct from the target', () => {
  const p = fresh();
  const mode = () => ui.lifeDefault(p, undefined, ui.lifeOptions(p, false));
  assert.equal(mode(), 'advance');
  const f = { follow: '2026-12-27', next: '催办' };
  append(p, 'wait', { ...f, dependency: '客户' });
  assert.equal(mode(), 'wait');
  append(p, 'pause', f);
  assert.equal(mode(), 'pause');
  const later = { next: '调光', due: '2027-01-02', reason: '缺料' };
  assert.throws(() => ui.lifeLog(p, { lifeAction: 'delay', t: '等配件', d, ...later }), /延期风险/);
  const row = append(p, 'delay', { ...later, risk: 'yes' });
  assert.equal(row.end, initial.end);
  assert.equal(row.follow, '');
  const proposed = ui.lifeProjectLog(p, {
    owner: p.owner,
    goal: p.goal,
    end: '2027-01-05',
    reason: '同意调整',
  });
  assert.equal(proposed.due, row.due);
  assert.equal(proposed.action, 'plan');
  assert.equal(proposed.reason, '同意调整');
});
test('acceptance and reopen require explicit outcomes and do not leak old dates or proof', () => {
  const p = fresh();
  const submit = () =>
    append(p, 'review', { nodeDone: d, due: '2026-12-28', reviewer: '李工', confirm: 'yes' });
  submit();
  append(p, 'chase', { next: '反馈', follow: '2026-12-26' });
  append(p, 'reject', { node: '整改', due: '2026-12-29', next: '修正' });
  submit();
  const accepted = { reviewer: '李工', actual: d };
  assert.throws(() => ui.lifeLog(p, { lifeAction: 'pass', d, t: '通过', ...accepted }), /确认/);
  const closed = append(p, 'pass', { ...accepted, confirm: 'yes' });
  assert.equal(closed.s, 2);
  assert.equal(closed.next + closed.follow + closed.due, '');
  assert.throws(() => ui.lifeLog(p, { lifeAction: 'keep', t: '追加进展', d }), /操作权限/);
  const open = append(p, 'reopen', {
    node: '补充测试',
    due: '2026-12-28',
    end: '2027-01-02',
    next: '复测',
  });
  assert.equal(open.actual, '');
  assert.equal(closed.actual, d);
  const note = ui.lifeLog(
    { ...p, team: true },
    { t: '协作', d, proof: 'private', lifeAction: 'stop', end: '2027-01-20' },
    true,
  );
  assert.equal(note.proof, '');
  assert.equal(note.end, open.end);
  assert.equal(note.action, undefined);
  assert.equal(note.s, 0);
  const stopped = append(p, 'stop', { confirm: 'yes', actual: d });
  assert.equal(stopped.phase, 'stopped');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (file) => readFileSync(new URL('../cloud/ui/' + file + '.js', import.meta.url), 'utf8');
const orbit = read('orbit');
function section(start, end) {
  const from = orbit.indexOf(start),
    to = orbit.indexOf(end, from);
  assert.ok(from >= 0 && to > from, start);
  return orbit.slice(from, to);
}
const source = [
  read('workspace-tools'),
  read('lifecycle-detail'),
  section('const status = [', 'const empty ='),
  section('function lifeDateList(', 'function todoHTML('),
  section('function reportRows(', 'function weekly('),
  section('function lifeDropAction(', "document.addEventListener('drop'"),
  '({taskMatches,lifeDates,lifeStatus,lifeDateList,lifeDateFlags,reportRows,lifeDropAction,taskMaintenance})',
].join('\n');
function ui(rows = [], week = '2026-12-21', en = false) {
  return runInNewContext(source, {
    L: (a, b) => (en ? b : a),
    E: (t) => String(t),
    week,
    scoped: () => rows,
    today: () => '2026-12-25',
    mon: () => '2026-12-21',
    short: (d) => d,
    add: (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10),
    days: (a, b) => (Date.parse(a) - Date.parse(b)) / 86400000,
    canUse: () => false,
    mine: () => false,
    roleOf: () => 3,
    proofs: false,
    B: (action) => action,
    who: () => 'A',
  });
}
const row = {
  s: 0,
  d: '2026-12-20',
  node: '图纸确认',
  due: '2026-12-24',
  end: '2026-12-31',
  next: '提交图纸',
};
const project = (...logs) => ({ id: 'x', name: '样机', logs });

test('follow-up, milestone and project dates retain their own urgency, including on pause', () => {
  const { taskMatches: match, lifeDates, lifeDateList } = ui();
  const paused = { ...row, s: 3, follow: '2026-12-25' };
  const p = project(paused);
  assert.equal(
    lifeDates(paused)
      .map((x) => x.kind)
      .join(','),
    'due,follow,end',
  );
  for (const key of ['today', 'checkIn', 'week', 'due', 'overdue', 'lateNode', 'live'])
    assert.ok(match(p, key), key);
  assert.equal(match(p, 'lateProject'), false);
  assert.match(lifeDateList(paused), /复查 .*今天.*节点 .*逾期.*计划结束/);
  assert.equal(match(project({ ...paused, end: '2026-12-23' }), 'lateProject'), true);
  assert.equal(match(project({ ...paused, follow: '2027-01-02' }), 'risk'), true);
  assert.ok(match(project({ s: 1, due: '' }), 'missing'));
  assert.ok(match(project({ s: 0, due: row.due }), 'missing'));
  assert.equal(match(project({ ...row, phase: 'review' }), '0'), false);
  assert.equal(match(project({ ...row, phase: 'review' }), 'review'), true);
});

test('closure and stopping are distinct, exit pending dates and unlock archiving', () => {
  const { taskMatches: match, taskMaintenance, lifeStatus, lifeDates, lifeDateList } = ui();
  assert.equal(taskMaintenance(project(row)), '');
  for (const phase of ['', 'stopped']) {
    const l = { ...row, s: 2, phase },
      p = project(l);
    assert.equal(lifeDates(l).length, 0);
    assert.equal(lifeStatus(l), phase ? '已终止' : '已结项');
    assert.ok(match(p, phase || '2'));
    assert.equal(match(p, '2'), !phase);
    assert.match(lifeDateList(l), /未记/);
    assert.match(taskMaintenance(p), /archive:x/);
    for (const key of ['live', 'due', 'overdue', 'missing', 'risk', 'checkIn'])
      assert.equal(match(p, key), false);
  }
  assert.match(taskMaintenance({ ...project(row), archived: true }), /archive:x/);
  assert.equal(ui([], undefined, true).lifeStatus({ ...row, phase: 'review' }), 'In review');
});

test('weekly report uses the last plan for that week and retains it after a later archive', () => {
  const closed = {
    ...row,
    d: '2026-12-24',
    s: 2,
    actual: '2026-12-23',
    action: 'pass',
    t: '试装合格',
    proof: 'private',
    next: '',
  };
  const p = { ...project(row, closed), archived: true };
  const previous = ui([p], '2026-12-14').reportRows();
  assert.match(JSON.stringify(previous.at(-1)), /提交图纸.*2026-12-24.*2026-12-31/);
  assert.doesNotMatch(JSON.stringify(previous), /已结项|试装合格|逾期/);
  const current = ui([p]).reportRows();
  assert.match(JSON.stringify(current), /已结项.*试装合格.*实际结束 2026-12-23/);
  assert.doesNotMatch(JSON.stringify(current), /private/);
  assert.equal(current.at(-1)[1].length, 0);
});

test('a completed milestone hands its date to history instead of the next action', () => {
  const next = {
    ...row,
    d: '2026-12-25',
    action: 'advance',
    nodeDone: '2026-12-24',
    t: '签字完成',
    node: '试装',
    next: '安排样机试装',
    due: '2026-12-28',
    follow: '2026-12-26',
  };
  const p = project(row, next);
  const { reportRows, taskMatches } = ui([p]);
  const report = reportRows();
  assert.match(JSON.stringify(report[2]), /图纸确认 2026-12-24/);
  assert.match(
    JSON.stringify(report.at(-1)),
    /安排样机试装.*跟进 2026-12-26.*节点 2026-12-28.*计划结束 2026-12-31/,
  );
  assert.doesNotMatch(JSON.stringify(report.at(-1)), /2026-12-24/);
  assert.equal(taskMatches(p, 'overdue'), false);
});

test('board drops open the proper form instead of bypassing acceptance', () => {
  const { lifeDropAction: drop } = ui();
  const review = { ...row, phase: 'review' };
  assert.equal(drop(row, '2'), 'review');
  assert.equal(drop(review, '2'), 'pass');
  assert.equal(drop(review, '0'), 'reject');
  assert.equal(drop(review, '1'), '');
  assert.equal(drop({ ...row, s: 2 }, '0'), 'reopen');
  assert.equal(drop({ ...row, s: 2 }, '1'), '');
});

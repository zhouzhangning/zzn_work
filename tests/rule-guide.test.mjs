import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDevRule } from '../cloud/dev-rules.mjs';
import { resolve, guidance, ticket, compatible } from '../cloud/ui/rule-guide.mjs';

const personal = { mode: 'fix', agent: 'codex', domain: '', note: '个人偏好' };
const project = { mode: 'ui', agent: 'claude', domain: 'cad', note: '项目专用约定' };
const fixed = { mode: 'feature', agent: 'gemini', domain: 'research', note: '任务补充' };
const task = {
  id: 'a'.repeat(32), revision: 7, projectId: 'p1', devRule: fixed,
  title: '私有标题', criteria: '私有条件', proof: '私有证据', device: '现场机',
  runId: 'b'.repeat(32), history: [{ patch: { progress: '工作记录' } }],
};

test('rule precedence is task, matching project, personal, then read-only defaults', () => {
  const entries = [{ projectId: '', ...personal }, { projectId: task.projectId, ...project }];
  assert.deepEqual(resolve(entries, 'p1', fixed), { source: 'task', rule: fixed });
  assert.deepEqual(resolve(entries, 'p1', null), { source: 'project', rule: project });
  for (const id of ['other', ''])
    assert.deepEqual(resolve(entries, id), { source: 'personal', rule: personal });
  assert.deepEqual(resolve(entries.slice(1), 'other'), {
    source: 'base', rule: { mode: 'explain', agent: 'codex', domain: '', note: '' },
  });
});

test('both languages select the same task, tool and domain sources without duplicate rules', () => {
  const base = ['zzn-skill', 'AGENTS.md', 'README-AI.md'];
  for (const mode of ['explain', 'ui', 'fix', 'feature', 'release']) {
    const expected = new Set(base);
    if (mode !== 'explain') expected.add('engineering-standard');
    if (mode === 'ui') expected.add('DESIGN.md');
    if (mode === 'release') expected.add('docs/release-checklist.md');
    if (['feature', 'release'].includes(mode)) expected.add('docs/ai-approval-rules.md');
    for (const en of [false, true]) {
      const rule = normalizeDevRule({ ...personal, mode });
      const { purpose, sources } = guidance(rule, en);
      assert.match(purpose, en ? /[a-z]/i : /\p{Script=Han}/u);
      assert.deepEqual(new Set(sources.map(([name]) => name)), expected);
      assert.equal(sources.length, expected.size);
      assert.ok(sources.every(([, text]) => typeof text === 'string' && text.trim()));
    }
  }
  for (const [rule, file, skill] of [
    [project, 'CLAUDE.md', 'cad-skill'], [fixed, 'GEMINI.md', 'research-agent'],
    [{ ...personal, domain: 'dce' }, 'AGENTS.md', 'dce-generation'],
    [{ ...personal, domain: 'paper' }, 'AGENTS.md', 'paper-research'],
  ]) {
    const names = guidance(normalizeDevRule(rule)).sources.map(([name]) => name);
    assert.equal(names.filter(name => name === file).length, 1);
    assert.equal(names.filter(name => name === skill).length, 1);
  }
});

test('portable work file contains exactly the six local bridge fields and no private text', () => {
  assert.deepEqual(ticket(task, fixed), {
    schema: 'orbit-work/v1', taskId: task.id, revision: 7, mode: 'feature', agent: 'gemini', domain: 'research',
  });
});

test('handoff receipt matches the current task and optional Git version, including failures for history', () => {
  const result = {
    ...ticket(task, fixed), schema: 'orbit-check/v1', commit: 'c'.repeat(40),
    workspace: 'd'.repeat(64), rules: 'e'.repeat(64), scope: 'visual',
    passed: true, checkedAt: '2026-01-10T01:02:03Z',
  };
  for (const scope of ['manual', 'visual', 'review', 'python', 'node']) {
    assert.equal(compatible({ ...result, scope }, task, fixed, result.commit), true);
    assert.equal(compatible({ ...result, scope, passed: false }, task, fixed), true);
  }
  assert.equal(compatible({ ...result, commit: '1'.repeat(64), checkedAt: '2024-02-29T23:59:59.999Z' }, task, fixed), true);
  assert.equal(compatible(result, task, fixed, '2'.repeat(40)), false);
  assert.equal(compatible(null, task, fixed), false);
  for (const change of [
    { schema: 'orbit-work/v1' }, { taskId: 'f'.repeat(32) }, { revision: task.revision - 1 },
    { mode: 'ui' }, { agent: 'codex' }, { domain: '' }, { scope: 'other' }, { passed: 'true' },
    { commit: 'c'.repeat(39) }, { workspace: 'd'.repeat(40) }, { rules: 'z'.repeat(64) },
    { checkedAt: '2026-02-30T01:02:03Z' }, { checkedAt: 'yesterday' }, { path: 'D:/private' },
  ]) assert.equal(compatible({ ...result, ...change }, task, fixed), false, JSON.stringify(change));
});

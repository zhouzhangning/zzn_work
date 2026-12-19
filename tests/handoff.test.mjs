import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';
import { buildHandoffZip } from '../cloud/skill-package.mjs';

const script = fileURLToPath(new URL('../integrations/orbit-handoff/scripts/handoff.mjs', import.meta.url));

test('Handoff download is a reproducible ZIP of only approved LF-normalized skill files', () => {
  const files = ['SKILL.md', 'agents/openai.yaml', 'references/usage.md', 'scripts/handoff.mjs', 'scripts/check_rules.py'];
  const archive = buildHandoffZip();
  assert.ok(Buffer.isBuffer(archive));
  assert.deepEqual(buildHandoffZip(), archive);
  const end = archive.length - 22;
  assert.equal(archive.readUInt32LE(end), 0x06054b50);
  assert.equal(archive.readUInt16LE(end + 10), files.length);
  const directory = archive.readUInt32LE(end + 16);
  assert.equal(directory + archive.readUInt32LE(end + 12), end);
  let central = directory, local = 0;
  for (const file of files) {
    const path = '.agents/skills/orbit-handoff/' + file;
    const expected = readFileSync(new URL('../integrations/orbit-handoff/' + file, import.meta.url), 'utf8')
      .replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    assert.equal(archive.readUInt32LE(central), 0x02014b50);
    assert.equal(archive.readUInt32LE(central + 42), local);
    assert.equal(archive.readUInt32LE(local), 0x04034b50);
    assert.equal(archive.readUInt16LE(local + 6), 0x0800);
    assert.equal(archive.readUInt16LE(local + 8), 0);
    assert.deepEqual(archive.subarray(central + 6, central + 32), archive.subarray(local + 4, local + 30));
    const size = archive.readUInt32LE(local + 18);
    const length = archive.readUInt16LE(local + 26);
    assert.equal(archive.toString('utf8', central + 46, central + 46 + length), path);
    assert.equal(archive.toString('utf8', local + 30, local + 30 + length), path);
    const start = local + 30 + length;
    const bytes = archive.subarray(start, start + size);
    assert.equal(bytes.toString('utf8'), expected);
    assert.equal(archive.readUInt32LE(local + 14), crc32(bytes));
    local = start + size;
    central += 46 + length;
  }
  assert.equal(local, directory);
  assert.equal(central, end);
});

function machines(t) {
  const base = realpathSync(tmpdir());
  const root = mkdtempSync(join(base, 'orbit-handoff-'));
  t.after(() => {
    const real = realpathSync(root);
    assert.equal(dirname(real), base);
    assert.match(basename(real), /^orbit-handoff-[A-Za-z0-9]+$/);
    rmSync(real, { recursive: true, force: true, maxRetries: 3 });
  });
  // Never touch a real remote, user Git configuration, credentials or hooks.
  const env = { ...process.env, GIT_CONFIG_GLOBAL: join(root, 'empty.config'),
    GIT_CONFIG_NOSYSTEM: '1', GIT_ALLOW_PROTOCOL: 'file', GIT_TERMINAL_PROMPT: '0' };
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Orbit Test',
    '-c', 'user.email=orbit@example.invalid', '-c', 'core.hooksPath=' + join(root, 'no-hooks'),
    ...args], { cwd, env, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const run = (cwd, args, { input, code = 0 } = {}) => {
    const p = spawnSync(process.execPath, [script, ...args], { cwd, env, input,
      encoding: 'utf8', windowsHide: true, timeout: 30_000 });
    assert.ifError(p.error);
    assert.equal(p.status, code, JSON.stringify({ out: p.stdout, err: p.stderr }));
    assert.equal(code === 2 ? p.stdout : p.stderr, '');
    return JSON.parse(code === 2 ? p.stderr : p.stdout);
  };
  const snapshot = (cwd, ...flags) => run(cwd, ['snapshot', ...flags]);
  const verify = (cwd, target, code = 0, ...flags) =>
    run(cwd, ['verify', '-', ...flags], { input: JSON.stringify(target), code });
  const origin = join(root, 'local origin');
  const a = join(root, 'office');
  const b = join(root, 'home');
  git(root, 'init', '--initial-branch=main', origin);
  writeFileSync(join(origin, 'data.txt'), 'initial\n');
  git(origin, 'add', 'data.txt');
  git(origin, 'commit', '-m', 'fixture');
  for (const path of [a, b]) git(root, 'clone', '--no-local', origin, path);
  return { git, env, snapshot, run, verify, origin, a, b, root };
}

test('Handoff checks the local origin on request, reads a task JSON file and leaves the index untouched', t => {
  const { a, b, root, env, run, snapshot, git } = machines(t);
  const index = join(a, '.git', 'index');
  const original = readFileSync(index);
  const offline = snapshot(a);
  assert.equal(offline.remote, 'unknown');
  const target = snapshot(a, '--online');
  assert.deepEqual(readFileSync(index), original);
  assert.equal(target.schema, 'orbit-handoff/v1');
  assert.equal(target.branch, 'main');
  assert.equal(target.commit, git(a, 'rev-parse', 'HEAD'));
  assert.match(target.repo, /^sha256:[a-f0-9]{64}$/);
  assert.equal(target.remote, 'verified');
  assert.equal(JSON.stringify(target).includes('local origin'), false);
  const file = join(root, '任务 card.json');
  writeFileSync(file, '\uFEFF' + JSON.stringify({ handoff: target, directory: '/ignored', command: 'ignored' }));
  env.ORBIT_HANDOFF_MAP = join(root, 'local-map.json');
  writeFileSync(env.ORBIT_HANDOFF_MAP, JSON.stringify({ 住宅: b }));
  const check = run(root, ['verify', file, '--project', '住宅', '--online']);
  assert.deepEqual([check.gitReady, check.relation, check.blockers], [true, 'same', []]);
  assert.equal(check.local.repo, target.repo);
  assert.equal(check.local.remote, 'verified');
  assert.ok(run(root, ['snapshot', '--project', 'missing'], { code: 2 }).error);
});

test('Handoff refuses to confirm work with unpublished commits, source drafts or a dirty destination', t => {
  const { a, b, snapshot, git, verify } = machines(t);
  const clean = snapshot(a);
  git(a, 'commit', '--allow-empty', '-m', 'private commit');
  const unpublished = snapshot(a, '--online');
  assert.equal(unpublished.remote, 'missing');
  assert.equal(verify(b, unpublished, 1).relation, 'missing');
  writeFileSync(join(a, 'data.txt'), 'modified');
  writeFileSync(join(a, 'draft with private name.md'), 'private text');
  writeFileSync(join(a, 'staged.txt'), 'staged data');
  git(a, 'add', 'staged.txt');
  const local = snapshot(a);
  assert.deepEqual([local.staged, local.modified, local.untracked, local.conflicts], [1, 1, 1, 0]);
  assert.doesNotMatch(JSON.stringify(local), /private|draft|data\.txt|staged\.txt/);
  const report = verify(b, local, 1);
  assert.equal(report.gitReady, false);
  assert.equal(report.blockers.length, 2);
  assert.equal(verify(b, { ...clean, untracked: 1 }, 1).gitReady, false);
  writeFileSync(join(b, 'data.txt'), 'do not overwrite');
  assert.equal(verify(b, clean, 1).gitReady, false);
  assert.equal(readFileSync(join(b, 'data.txt'), 'utf8'), 'do not overwrite');
});

test('Handoff distinguishes ahead, behind, diverged, branch mismatch and detached HEAD', t => {
  const { a, b, snapshot, git, verify } = machines(t);
  const initial = snapshot(a);
  git(a, 'commit', '--allow-empty', '-m', 'office change');
  assert.equal(verify(a, initial, 1).relation, 'ahead');
  git(b, 'fetch', a, 'main');
  const office = snapshot(a);
  assert.equal(verify(b, office, 1).relation, 'behind');
  git(b, 'commit', '--allow-empty', '-m', 'home change');
  assert.equal(verify(b, office, 1).relation, 'diverged');
  git(a, 'switch', '-c', 'fix/example');
  assert.equal(snapshot(a, '--online').remote, 'missing');
  const wrongBranch = verify(a, office, 1);
  assert.equal(wrongBranch.relation, 'same');
  assert.equal(wrongBranch.gitReady, false);
  git(a, 'switch', '--detach');
  assert.equal(snapshot(a).branch, '');
  assert.equal(verify(a, office, 1).gitReady, false);
});

test('Handoff strips origin credentials and rejects mismatched repositories and malformed data', t => {
  const { a, b, snapshot, git, verify, run } = machines(t);
  git(a, 'remote', 'set-url', 'origin', 'https://user:private@example.invalid/owner/repo.git?key=secret');
  const same = snapshot(a);
  assert.doesNotMatch(JSON.stringify(same), /private|example\.invalid|secret|user:/);
  assert.equal(verify(b, same, 1).gitReady, false);
  git(b, 'remote', 'set-url', 'origin', 'git@example.invalid:owner/repo.git');
  assert.equal(verify(b, same).gitReady, true);
  for (const bad of [{ commit: '--help' }, { branch: 'x;echo' }, { staged: -1 }, { command: 'ignored' },
    { repo: 'my-url' }, { commit: [same.commit] }, { checkedAt: 'yesterday' }, { remote: 'ok' }]) {
    assert.ok(verify(b, { ...same, ...bad }, 2).error);
  }
  const error = run(b, ['verify', '-'], { input: 'secret invalid text', code: 2 });
  assert.doesNotMatch(JSON.stringify(error), /secret|invalid text/);
  git(b, 'remote', 'remove', 'origin');
  assert.equal(snapshot(b).repo, '');
  assert.equal(verify(b, same, 1).gitReady, false);
});

test('Handoff preserves unresolved merges and reports conflicts without listing files', t => {
  const { a, b, git, snapshot, verify } = machines(t);
  const clean = snapshot(b);
  git(a, 'switch', '-c', 'another');
  writeFileSync(join(a, 'data.txt'), 'other\n');
  git(a, 'commit', '-am', 'other');
  git(a, 'switch', 'main');
  writeFileSync(join(a, 'data.txt'), 'local\n');
  git(a, 'commit', '-am', 'local');
  assert.throws(() => git(a, 'merge', 'another'), { status: 1 });
  const before = readFileSync(join(a, 'data.txt'));
  const report = verify(a, clean, 1);
  assert.equal(report.local.conflicts, 1);
  assert.equal(report.gitReady, false);
  assert.doesNotMatch(JSON.stringify(report), /data\.txt/);
  assert.deepEqual(readFileSync(join(a, 'data.txt')), before);
});

test('Rules bridge exports only current per-scope results and prioritizes unresolved failures', async t => {
  const { DatabaseSync } = await import('node:sqlite');
  const { a, root, env } = machines(t);
  const python = process.platform === 'win32' ? 'python' : 'python3';
  const bridge = join(dirname(script), 'check_rules.py');
  const task = { schema: 'orbit-work/v1', taskId: 'f'.repeat(32), revision: 3, mode: 'ui', agent: 'claude', domain: 'paper' };
  const file = join(root, '工作.json');
  const fixture = join(root, '守则');
  const api = join(fixture, 'apps', 'desktop', 'terse_personal');
  mkdirSync(api, { recursive: true });
  writeFileSync(join(api, '__init__.py'), '__version__ = "0.10.0"');
  writeFileSync(join(api, 'paths.py'), 'from pathlib import Path\ndef data_dir(): return Path(__file__).parent');
  // Simulate just the desktop API. Test real SQLite selection, validation and time conversion.
  writeFileSync(join(api, 'work_order.py'), `
from types import SimpleNamespace
class Receipts:
    def __init__(self, path): self.path = path
def make_plan(project, mode, agent, domain, task):
    assert project.name == 'office'
    assert (mode, agent, domain) == ('改界面', 'Claude Code', 'paper-research')
    return SimpleNamespace(key=task, revision='a'*40, version='b'*64, rule_version='c'*64)
`);
  const run = (expected, raw = JSON.stringify(task)) => {
    writeFileSync(file, raw);
    const result = spawnSync(python, ['-I', '-B', bridge, file, '--project', a, '--rules', fixture],
      { env, encoding: 'utf8', windowsHide: true, timeout: 10_000 });
    assert.ifError(result.error);
    assert.equal(result.status, expected, result.stderr);
    assert.equal(expected === 2 ? result.stdout : result.stderr, '');
    assert.doesNotMatch(result.stdout + result.stderr, /sensitive|office|work-checks\.sqlite3|Traceback/);
    if (expected !== 2) return JSON.parse(result.stdout);
  };
  const path = join(api, 'work-checks.sqlite3');
  run(2);
  assert.throws(() => readFileSync(path), { code: 'ENOENT' });
  const db = new DatabaseSync(path);
  try {
    db.exec('CREATE TABLE receipts(id INTEGER PRIMARY KEY,task,workspace,revision,rules,scope,ok,stamp)');
    const add = (scope, ok, workspace = 'b', rules = 'c') =>
      db.prepare('INSERT INTO receipts VALUES(NULL,?,?,?,?,?,?,?)').run(task.taskId + '@3', workspace.repeat(64),
        'a'.repeat(40), rules.repeat(64), scope, ok, '2026-12-20T11:00:00+08:00');
    add('Node 测试', 1);
    add('Node 测试', 0);
    add('人工界面检查', 1);
    const expected = { ...task, schema: 'orbit-check/v1', commit: 'a'.repeat(40), workspace: 'b'.repeat(64),
      rules: 'c'.repeat(64), checkedAt: '2026-12-20T03:00:00Z' };
    assert.deepEqual(run(1), { ...expected, scope: 'node', passed: false });
    add('Node 测试', 1);
    assert.deepEqual(run(0), { ...expected, scope: 'node', passed: true });
    add('Node 测试', 1, 'd');
    const current = readFileSync(path);
    assert.deepEqual(run(0), { ...expected, scope: 'visual', passed: true });
    for (const patch of [{ taskId: '0'.repeat(32) }, { taskId: 'sensitive' }, { revision: true }, { revision: 4 },
      { mode: 'bogus' }, { domain: [] }, { agent: 'placeholder' }, { command: 'sensitive' }]) {
      run(2, JSON.stringify({ ...task, ...patch }));
    }
    run(2, '{"revision":1,' + JSON.stringify(task).slice(1));
    assert.deepEqual(readFileSync(path), current);
    add('人工界面检查', 1, 'b', 'd');
    run(2);
  } finally {
    db.close();
  }
});

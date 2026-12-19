#!/usr/bin/env node
// Standalone Node CLI. Keep all paths, raw Git output and remote URLs local.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readSync, statSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const schema = 'orbit-handoff/v1';
const hashPattern = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
const branchPattern = /^[\p{L}\p{N}\p{M}_./+@#-]{0,200}$/u;
const counts = ['staged', 'modified', 'untracked', 'conflicts'];
const usage = 'node handoff.mjs snapshot | verify <JSON 文件或 -> [--online] [--project 本机别名]';

class ReportError extends Error {}
function ensure(ok, message) {
  if (!ok) throw new ReportError(message);
}

function readJSON(file) {
  const max = 128 * 1024;
  if (file !== '-') {
    const info = statSync(file);
    ensure(info.isFile() && info.size <= max, '请使用小于 128 KiB 的单条交接 JSON 或本机映射文件。');
  }
  let bytes;
  if (file === '-') {
    const buffer = Buffer.alloc(max + 1);
    let size = 0;
    while (size <= max) {
      const count = readSync(0, buffer, size, buffer.length - size, null);
      if (!count) break;
      size += count;
    }
    bytes = buffer.subarray(0, size);
  } else bytes = readFileSync(file);
  ensure(bytes.length <= max, '输入过大。请仅提供单条交接。');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  return JSON.parse(text);
}

function targetFrom(file) {
  const value = readJSON(file);
  const data = value?.handoff ?? value;
  const allowed = ['schema', 'repo', 'branch', 'commit', 'remote', ...counts, 'checkedAt'];
  const valid = data?.schema === schema &&
    Object.keys(data).every(key => allowed.includes(key)) &&
    typeof data.repo === 'string' && /^(?:sha256:[a-f0-9]{64})?$/.test(data.repo) &&
    typeof data.branch === 'string' && branchPattern.test(data.branch) &&
    typeof data.commit === 'string' && hashPattern.test(data.commit) &&
    ['verified', 'missing', 'unknown'].includes(data.remote) &&
    counts.every(k => Number.isSafeInteger(data[k]) && data[k] >= 0) &&
    typeof data.checkedAt === 'string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/.test(data.checkedAt) &&
    Number.isFinite(Date.parse(data.checkedAt)) &&
    new Date(data.checkedAt).toISOString().slice(0, 19) === data.checkedAt.slice(0, 19);
  ensure(valid, '交接格式无效。请提供 orbit-handoff/v1 快照或含 handoff 对象的任务卡。');
  return data;
}

// The operator chooses the alias. Never look it up from the task or the snapshot.
function projectDirectory(alias) {
  const file = process.env.ORBIT_HANDOFF_MAP;
  ensure(file && isAbsolute(file), '请把 ORBIT_HANDOFF_MAP 设为本机映射文件的绝对路径。');
  const map = readJSON(file);
  ensure(map && Object.hasOwn(map, alias) && typeof map[alias] === 'string' &&
    isAbsolute(map[alias]) && statSync(map[alias]).isDirectory(), '本机别名或项目目录不可用。');
  return map[alias];
}

function parseArgs([mode, ...args]) {
  ensure(mode === 'snapshot' || mode === 'verify', usage);
  const file = mode === 'verify' ? args.shift() : null;
  if (mode === 'verify') ensure(file && !file.startsWith('--'), usage);
  let online = false;
  let alias;
  while (args.length) {
    const flag = args.shift();
    if (flag === '--online' && !online) online = true;
    else if (flag === '--project' && !alias) {
      alias = args.shift();
      ensure(alias && /^[\p{L}\p{N}_.-]{1,80}$/u.test(alias) && !alias.startsWith('-'), usage);
    } else throw new ReportError(usage);
  }
  return { online, cwd: alias ? projectDirectory(alias) : process.cwd(), target: file ? targetFrom(file) : null };
}

function gitClient(cwd) {
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1',
    GIT_NO_REPLACE_OBJECTS: '1', GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'Never' };
  // Prevent an enclosing hook's inherited Git context from overriding the selected worktree.
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE',
    'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES']) delete env[key];
  return (...args) => {
    const result = spawnSync('git', ['-c', 'core.fsmonitor=false', ...args], {
      cwd, env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, windowsHide: true,
      timeout: 15_000, stdio: ['ignore', 'pipe', 'pipe'], shell: false
    });
    ensure(result.error?.code !== 'EPERM' && result.error?.code !== 'EACCES',
      '当前环境不允许调用 Git。请在本机终端核对。');
    return { code: result.status, out: result.stdout?.trimEnd() ?? '' };
  };
}

function originIdentity(raw, cwd) {
  if (!raw || /[\0\r\n]/.test(raw)) return null;
  let key;
  try {
    if (/^(?:https?|ssh|git):\/\//i.test(raw)) {
      const u = new URL(raw);
      key = 'net:' + u.host.toLowerCase() + u.pathname.replace(/\/+$/, '').replace(/\.git$/, '');
    } else if (/^file:\/\//i.test(raw) || isAbsolute(raw) || !raw.includes(':')) {
      const path = resolve(cwd, /^file:\/\//i.test(raw) ? fileURLToPath(raw) : raw);
      key = 'dir:' + (process.platform === 'win32' ? path.toLowerCase() : path);
    } else {
      const scp = /^(?:[^@/]+@)?([\w.-]+):\/?([^:/][^?#]*)$/.exec(raw);
      if (!scp) return null;
      key = 'net:' + scp[1].toLowerCase() + '/' + scp[2].replace(/\/+$/, '').replace(/\.git$/, '');
    }
  } catch { return null; }
  return 'sha256:' + createHash('sha256').update(key).digest('hex');
}

function checkRemote(git, branch, commit) {
  // Only the current local branch is queried. The handoff cannot supply a URL, ref or Git option.
  const ref = 'refs/heads/' + branch;
  const result = git('-c', 'protocol.allow=never', '-c', 'protocol.file.allow=always',
    '-c', 'protocol.https.allow=always', '-c', 'protocol.ssh.allow=always',
    'ls-remote', '--exit-code', '--refs', 'origin', ref);
  if (result.code === 2) return 'missing';
  if (result.code !== 0) return 'unknown';
  const row = result.out.split('\n').find(line => line.endsWith('\t' + ref));
  const tip = row?.split('\t')[0];
  if (!tip || !hashPattern.test(tip)) return 'unknown';
  if (tip === commit) return 'verified';
  if (git('merge-base', '--is-ancestor', tip, commit).code === 0) return 'missing';
  return 'unknown'; // A different or newer tip does not prove the branch lost our commit.
}

function snapshot(git, cwd, online) {
  const dir = git('rev-parse', '--absolute-git-dir');
  ensure(dir.code === 0, '无法识别项目。请确认本机已安装 Git，当前目录是可信的 Git 工作区。');
  const readStatus = () => git('status', '--porcelain=v2', '--branch', '-z', '--no-renames',
    '--untracked-files=all', '--ignore-submodules=none', '--no-ahead-behind');
  const status = readStatus();
  ensure(status.code === 0, 'Git 状态读取失败或数据过大。请先在本机检查工作区。');
  const data = { schema, repo: '', branch: '', commit: '', remote: 'unknown',
    staged: 0, modified: 0, untracked: 0, conflicts: 0 };
  for (const line of status.out.split('\0')) {
    if (line.startsWith('# branch.oid ')) data.commit = line.slice(13);
    else if (line.startsWith('# branch.head ')) data.branch = line.slice(14);
    else if (line.startsWith('? ')) data.untracked++;
    else if (line.startsWith('u ')) data.conflicts++;
    else if (line.startsWith('1 ')) {
      if (line[2] !== '.') data.staged++;
      if (line[3] !== '.') data.modified++;
    } else ensure(!line || line.startsWith('# '), '无法识别工作区状态。请手工核对。');
  }
  ensure(hashPattern.test(data.commit), '当前仓库尚无可核对的提交。请先保存项目版本。');
  if (data.branch === '(detached)') data.branch = '';
  ensure(branchPattern.test(data.branch), '分支名不适合自动交接，请手工核对并隐去敏感内容。');
  if (!data.conflicts && ['MERGE_HEAD', 'REVERT_HEAD', 'CHERRY_PICK_HEAD', 'rebase-apply', 'rebase-merge', 'sequencer']
    .some(name => existsSync(join(dir.out, name)))) {
    throw new ReportError('Git 操作尚未结束。请在本机核对后重试。');
  }
  const origin = git('remote', 'get-url', 'origin');
  if (origin.code === 0) {
    const root = git('rev-parse', '--show-toplevel');
    data.repo = originIdentity(origin.out, root.code === 0 ? root.out : cwd) ?? '';
  }
  if (online && data.repo && data.branch) {
    data.remote = checkRemote(git, data.branch, data.commit);
    // A remote query can take seconds while another worktree process is still running.
    const after = readStatus();
    ensure(after.code === 0 && status.out === after.out && git('remote', 'get-url', 'origin').out === origin.out,
      '远端核对期间工作区或仓库来源发生变化，请等本机操作暂停后重新生成快照。');
  }
  return { ...data, checkedAt: new Date().toISOString() };
}

function relation(git, target, local) {
  if (target === local) return 'same';
  if (target.length !== local.length || git('cat-file', '-t', target).out !== 'commit') return 'missing';
  if (git('merge-base', '--is-ancestor', target, local).code === 0) return 'ahead';
  if (git('merge-base', '--is-ancestor', local, target).code === 0) return 'behind';
  return git('merge-base', target, local).code === 0 ? 'diverged' : 'unknown';
}

function verify(git, target, local, online) {
  const blockers = [];
  const warnings = [];
  if (!target.repo || !local.repo) blockers.push('仓库来源不明，请手工核对');
  else if (target.repo !== local.repo) blockers.push('本机仓库与交接来源不符');
  if (!target.branch || !local.branch) blockers.push('分支不明或 HEAD 已分离');
  else if (target.branch !== local.branch) blockers.push('当前分支与交接不符');
  if (counts.some(k => target[k])) blockers.push('原电脑仍有未交接的改动或冲突');
  if (counts.some(k => local[k])) blockers.push('本机存在未保存改动或冲突，请先保留');
  const state = relation(git, target.commit, local.commit);
  const causes = {
    missing: '本机缺少目标提交', ahead: '本机已前进，需核对新增改动',
    behind: '本机尚未切换至目标版本', diverged: '两个版本已经分叉', unknown: '无法确认提交关系'
  };
  if (state !== 'same') blockers.push(causes[state]);
  if (target.remote !== 'verified') warnings.push('交接时未确认目标提交与远端分支头一致');
  if (online && local.remote !== 'verified') blockers.push('当前远端分支头与本机未确认一致');
  if (!online) warnings.push('本次只核对本机副本，未查询远端');
  warnings.push('依赖、忽略文件、外部数据和现场设备需单独核对');
  return { schema: 'orbit-verify/v1', gitReady: !blockers.length, relation: state, blockers, warnings, local };
}

try {
  const { cwd, online, target } = parseArgs(process.argv.slice(2));
  const git = gitClient(cwd);
  const local = snapshot(git, cwd, online);
  const report = target ? verify(git, target, local, online) : local;
  console.log(JSON.stringify(report));
  if (target && !report.gitReady) process.exitCode = 1;
} catch (error) {
  const message = error instanceof ReportError ? error.message : '请核对本机映射文件、工作目录或交接文件的格式和访问权限。';
  console.error(JSON.stringify({ error: message }));
  process.exitCode = 2;
}

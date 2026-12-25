import { Problem, requireThat } from './team.mjs';
import { scheduleFields, validateWorkspace } from './validate.mjs';
import { normalizeDevRule } from './dev-rules.mjs';

const utf8 = new TextEncoder();
const token = () => crypto.randomUUID().replaceAll('-', '');
const id = (value) => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
const ref = (value) => typeof value === 'string' && /^[a-z0-9]{1,60}$/.test(value);
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const fields = {
  projectId: 60, toolId: 60, title: 140, criteria: 2000, environment: 2000,
  progress: 4000, next: 2000, artifact: 2000, proof: 2000, blocker: 2000,
};
const editable = [...Object.keys(fields), 'handoff', 'devRule'];
const report = ['progress', 'next', 'artifact', 'proof', 'blocker', 'handoff'];
const open = ['ready', 'waiting', 'decision', 'active'];
const targets = ['ready', 'waiting', 'decision', 'review'];
const checkState = (ok) => requireThat(ok, 409, '任务状态已变化，请刷新后核对。');

function shape(x, keys) {
  requireThat(record(x) && Object.keys(x).every((name) => keys.includes(name)));
}
function value(x, limit, required = false) {
  requireThat(typeof x === 'string' && x.length <= limit && !x.includes('\0'));
  requireThat(!required || x.trim().length > 0, 422, '请填写必填内容。');
  return x.trim();
}
function timestamp(x) {
  requireThat(typeof x === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/.test(x)
    && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0, 19) === x.slice(0, 19));
}
function evidence(x) {
  if (x === null) return null;
  const counts = ['staged', 'modified', 'untracked', 'conflicts'];
  shape(x, ['schema', 'repo', 'branch', 'commit', 'remote', ...counts, 'checkedAt']);
  requireThat(x.schema === 'orbit-handoff/v1');
  requireThat(x.repo === '' || (typeof x.repo === 'string' && /^sha256:[a-f0-9]{64}$/.test(x.repo)));
  requireThat(typeof x.branch === 'string' && /^[\p{L}\p{N}\p{M}_./+@#-]{0,200}$/u.test(x.branch));
  requireThat(typeof x.commit === 'string' && /^([a-f0-9]{40}|[a-f0-9]{64})$/.test(x.commit));
  requireThat(['verified', 'missing', 'unknown'].includes(x.remote));
  for (const key of counts) requireThat(Number.isSafeInteger(x[key]) && x[key] >= 0);
  timestamp(x.checkedAt);
  return x;
}
function patch(x, allowed) {
  shape(x, allowed);
  const result = {};
  for (const [key, v] of Object.entries(x)) {
    if (key === 'handoff') result[key] = evidence(v);
    else if (key === 'devRule') result[key] = v === null ? null : normalizeDevRule(v);
    else result[key] = value(v, fields[key]);
  }
  return result;
}

// A local result is user-supplied evidence, not an attestation by the server.
// Pin the effective rule when a task previously followed its project defaults.
function reportPatch(data, before, late = false) {
  requireThat(record(data));
  const { check, devRule, ...rest } = data;
  const result = patch(rest, report);
  if (check == null) {
    requireThat(devRule === undefined);
    if (check === null) result.check = null;
    return result;
  }
  shape(check, ['schema', 'taskId', 'revision', 'mode', 'agent', 'domain', 'commit',
    'workspace', 'rules', 'scope', 'passed', 'checkedAt']);
  requireThat(check.schema === 'orbit-check/v1' && check.taskId === before.id);
  requireThat(Number.isSafeInteger(check.revision) && check.revision > 0 &&
    (late ? check.revision <= before.revision : check.revision === before.revision));
  requireThat(typeof check.commit === 'string' && /^([a-f0-9]{40}|[a-f0-9]{64})$/.test(check.commit));
  for (const hash of [check.workspace, check.rules])
    requireThat(typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash));
  requireThat(['manual', 'visual', 'review', 'python', 'node'].includes(check.scope));
  requireThat(typeof check.passed === 'boolean');
  timestamp(check.checkedAt);
  const { mode, agent, domain } = check;
  if (devRule !== undefined) {
    result.devRule = normalizeDevRule(devRule);
    requireThat(late || !before.devRule || same(result.devRule, before.devRule));
  }
  // Another device may already have changed the rule on a late report.
  const rule = result.devRule ?? (late ? normalizeDevRule({ mode, agent, domain, note: '' }) : before.devRule);
  requireThat(rule && mode === rule.mode && agent === rule.agent && domain === rule.domain,
    422, '请核对检查所用的开发守则。');
  const git = 'handoff' in result ? result.handoff : (late ? null : before.handoff);
  requireThat(!git || check.commit === git.commit, 422, '检查与 Git 快照的版本不同。');
  return { ...result, check };
}
function emptyCard(taskId) {
  return {
    id: taskId, revision: 0, state: 'ready', archived: false, device: '', runId: '',
    updatedAt: '', publishedAt: '', handoff: null,
    ...Object.fromEntries(Object.keys(fields).map((key) => [key, ''])),
  };
}

// The same transitions reconstruct an exported card. A file cannot silently
// replace the current outcome or insert unvalidated data into its history.
function advance(before, x, at, newRun, replay = false) {
  const { op } = x;
  const task = { ...before, revision: before.revision + 1, updatedAt: at };
  const event = { op, at, device: before.device, runId: before.runId };
  checkState(op === 'unarchive' ? before.archived : !before.archived);
  if (['create', 'edit', 'handoff', 'return'].includes(op)) {
    const changes = op === 'handoff' ? reportPatch(x.patch, before)
      : patch(x.patch, op === 'return' ? ['next'] : editable);
    if (op === 'return') requireThat(changes.next);
    if (op === 'edit') requireThat(Object.keys(changes).length);
    Object.assign(task, changes);
    // Older event streams retained proof when criteria changed. Persist an
    // explicit clearing patch for new edits so both generations replay exactly.
    const scopeChanged = task.criteria !== before.criteria || task.projectId !== before.projectId;
    if (!replay && scopeChanged && before.proof && !('proof' in changes))
      task.proof = changes.proof = '';
    const replaced = task.artifact !== before.artifact || task.handoff?.commit !== before.handoff?.commit
      || task.handoff?.repo !== before.handoff?.repo || task.toolId !== before.toolId;
    const stale = before.check && (scopeChanged || !same(task.handoff, before.handoff) || !task.check);
    if (replaced || stale || changes.check || !same(task.devRule ?? null, before.devRule ?? null)) {
      task.proof = changes.proof || '';
      if (before.check && !changes.check) task.check = null;
    }
    event.patch = changes;
  }
  switch (op) {
    case 'create':
      checkState(!before.revision);
      break;
    case 'edit':
      checkState(open.includes(before.state));
      if (before.state === 'active') checkState(x.runId === before.runId);
      break;
    case 'relink':
      checkState(['review', 'done'].includes(before.state) && !before.publishedAt);
      event.patch = patch(x.patch, ['projectId']);
      task.projectId = event.patch.projectId;
      checkState(before.projectId !== task.projectId);
      break;
    case 'claim':
    case 'transfer':
      checkState(before.state === (op === 'claim' ? 'ready' : 'active'));
      requireThat(id(newRun));
      task.state = 'active';
      task.blocker = '';
      task.device = event.device = value(x.device, 64, true);
      task.runId = event.runId = newRun;
      if (task.check) {
        task.check = null;
        task.proof = '';
      }
      break;
    case 'handoff':
      checkState(before.state === 'active' && x.runId === before.runId);
      requireThat(targets.includes(x.target));
      task.runId = '';
      task.state = event.target = x.target;
      if (task.state === 'ready' || task.state === 'review') task.blocker = '';
      break;
    case 'resume':
      checkState(['decision', 'waiting'].includes(before.state));
      task.state = 'ready';
      task.blocker = '';
      break;
    case 'accept':
    case 'return':
      checkState(before.state === 'review');
      task.state = op === 'accept' ? 'done' : 'ready';
      task.blocker = '';
      if (op === 'return') {
        task.proof = '';
        if (task.check) task.check = null;
      }
      break;
    case 'publish':
      checkState(before.state === 'done' && !before.publishedAt);
      event.summary = value(x.summary, 2000, true);
      task.publishedAt = at;
      break;
    case 'archive':
    case 'unarchive':
      checkState(before.state !== 'active');
      task.archived = op === 'archive';
      break;
    case 'recover':
      checkState(before.state === 'active');
      task.runId = '';
      task.state = 'decision';
      task.blocker = '由备份恢复，请核对原电脑是否仍在执行，再决定是否继续。';
      break;
    default:
      throw new Problem(422, '不支持的任务操作。');
  }
  requireThat(ref(task.projectId) && (!task.toolId || ref(task.toolId)));
  requireThat(task.title && task.criteria, 422, '请填写任务名称与验收条件。');
  if (open.includes(task.state)) requireThat(task.next, 422, '请填写下一步。');
  if (task.state === 'waiting' || task.state === 'decision')
    requireThat(task.blocker, 422, '请填写正在等待或需要决定的事项。');
  if (task.state === 'review') {
    requireThat(!task.check || task.check.passed, 422, '本次检查未通过，请先修复再提交验收。');
    requireThat(task.artifact && task.proof, 422, '请提供成果位置和验收证据。');
  }
  event.revision = task.revision;
  event.state = task.state;
  return { task, event };
}

function lateReport(task, x, device, at) {
  requireThat(targets.includes(x.target));
  return {
    op: 'late', at, device, runId: x.runId, patch: reportPatch(x.patch, task, true),
    target: x.target, revision: task.revision, state: task.state,
  };
}

// Backups can be re-formatted. Compare the normalized records independently of key order.
function same(a, b) {
  if (a === b) return true;
  if (!record(a) || !record(b) || Object.keys(a).length !== Object.keys(b).length) return false;
  return Object.keys(a).every((k) => Object.hasOwn(b, k) && same(a[k], b[k]));
}
function validateBackup(item) {
  requireThat(record(item) && id(item.id) && Array.isArray(item.history) && item.history.length);
  const { history, ...snapshot } = item;
  const runs = new Map();
  let card = emptyCard(item.id);
  for (const x of history) {
    requireThat(record(x) && (card.revision > 0 || x.op === 'create'));
    timestamp(x.at);
    if (x.op === 'late') {
      requireThat(runs.has(x.runId) && x.runId !== card.runId);
      requireThat(same(lateReport(card, x, runs.get(x.runId), x.at), x));
    } else {
      const { task, event } = advance(card, x, x.at, x.runId, true);
      requireThat(same(event, x));
      if (x.op === 'claim' || x.op === 'transfer') {
        requireThat(!runs.has(x.runId));
        runs.set(x.runId, x.device);
      }
      card = task;
    }
  }
  requireThat(same(card, snapshot));
  return card;
}

export class TaskStore {
  constructor(space, maxSize) {
    this.space = space;
    this.maxSize = maxSize;
    this.db = (sql, ...params) => space.sql.exec(sql, ...params);
    this.db('CREATE TABLE IF NOT EXISTS task_cards (id TEXT PRIMARY KEY, changed INTEGER, data TEXT NOT NULL)');
    this.db('CREATE TABLE IF NOT EXISTS task_events (n INTEGER PRIMARY KEY, card TEXT, run TEXT, data TEXT NOT NULL)');
    this.db('CREATE INDEX IF NOT EXISTS task_history ON task_events(card, n)');
    this.db('CREATE INDEX IF NOT EXISTS task_runs ON task_events(card, run) WHERE run IS NOT NULL');
    this.db('CREATE TABLE IF NOT EXISTS task_receipts (request TEXT PRIMARY KEY, digest TEXT, result TEXT NOT NULL)');
  }

  latest() {
    return this.db('SELECT revision, size FROM versions ORDER BY revision DESC LIMIT 1').toArray()[0];
  }
  card(key) {
    requireThat(id(key));
    const row = this.db('SELECT data FROM task_cards WHERE id=?', key).toArray()[0];
    requireThat(row, 404, '任务不存在。');
    return JSON.parse(row.data);
  }
  history(key) {
    const rows = this.db('SELECT data FROM task_events WHERE card=? ORDER BY n', key);
    return Array.from(rows, (row) => JSON.parse(row.data));
  }
  revision() {
    return this.db('SELECT max(n) AS n FROM task_events').one().n ?? 0;
  }
  backup(query, account) {
    const format = 'orbit-tasks-1';
    const revision = this.revision();
    if (query.get('export') === 'manifest') {
      // Estimate each serialized card including the inserted history field and
      // separators, in UTF-8 bytes. This scan runs only on explicit backup.
      const cards = this.db(
        'SELECT c.id, length(CAST(c.data AS BLOB)) + 16 + ' +
        '(SELECT coalesce(sum(length(CAST(e.data AS BLOB)) + 1), 0) ' +
        ' FROM task_events e WHERE e.card=c.id) AS size ' +
        'FROM task_cards c ORDER BY c.changed',
      ).toArray();
      return { format, account, revision, cards };
    }
    if (query.has('revision'))
      requireThat(query.get('revision') === String(revision), 409, '任务已更新，请重新导出。');
    const keys = query.has('ids') ? query.get('ids').split(',')
      : query.has('id') ? [query.get('id')] : [];
    requireThat(keys.length <= 64 && keys.every(id) && new Set(keys).size === keys.length);
    const slots = keys.map(() => '?').join(',');
    const cards = 'SELECT data FROM task_cards' + (slots ? ' WHERE id IN (' + slots + ')' : '');
    const events = 'SELECT card, data FROM task_events' + (slots ? ' WHERE card IN (' + slots + ')' : '');
    const index = new Map();
    const tasks = [];
    for (const row of this.db(cards + ' ORDER BY changed', ...keys)) {
      const task = JSON.parse(row.data);
      task.history = [];
      index.set(task.id, task.history);
      tasks.push(task);
    }
    requireThat(!keys.length || keys.length === tasks.length, 404, '任务不存在。');
    for (const row of this.db(events + ' ORDER BY n', ...keys))
      index.get(row.card).push(JSON.parse(row.data));
    return { format, account, tasks };
  }
  view(query, account) {
    if (query.has('export')) {
      requireThat(['manifest', '1'].includes(query.get('export')));
      return this.backup(query, account);
    }
    if (query.has('id')) {
      const task = this.card(query.get('id'));
      task.history = this.history(task.id);
      return { task };
    }
    const workspaceRevision = this.latest()?.revision ?? 0;
    const revision = this.revision();
    if (query.get('since') === String(revision)) return { revision, workspaceRevision, unchanged: true };
    const tasks = Array.from(this.db('SELECT data FROM task_cards ORDER BY changed DESC'), (row) => JSON.parse(row.data));
    return { revision, workspaceRevision, tasks };
  }

  append(key, event) {
    // Only assignment events populate run. Late reports must refer to a real
    // previous assignment for this particular card.
    const run = event.op === 'claim' || event.op === 'transfer' ? event.runId : null;
    return this.db('INSERT INTO task_events(card,run,data) VALUES(?,?,?) RETURNING n',
      key, run, JSON.stringify(event)).one().n;
  }
  write(task, n) {
    this.db('INSERT INTO task_cards(id,changed,data) VALUES(?,?,?) ' +
      'ON CONFLICT(id) DO UPDATE SET changed=excluded.changed, data=excluded.data',
      task.id, n, JSON.stringify(task));
  }
  restore(backup, account, at) {
    shape(backup, ['format', 'account', 'tasks']);
    requireThat(backup.format === 'orbit-tasks-1' && Array.isArray(backup.tasks));
    requireThat(backup.account === account, 403, '只能恢复当前账号导出的任务。');
    const seen = new Set();
    let imported = 0;
    for (const item of backup.tasks) {
      let task;
      try {
        task = validateBackup(item);
      } catch {
        throw new Problem(422, '任务备份与历史不符，已保留原数据。');
      }
      requireThat(!seen.has(task.id));
      seen.add(task.id);
      if (this.db('SELECT id FROM task_cards WHERE id=?', task.id).toArray().length) continue;
      let n;
      for (const event of item.history) n = this.append(task.id, event);
      // Restoring a file cannot resume a process on another computer.
      if (task.state === 'active') {
        const recovery = advance(task, { op: 'recover' }, at);
        task = recovery.task;
        n = this.append(task.id, recovery.event);
      }
      this.write(task, n);
      imported++;
    }
    return { imported, skipped: backup.tasks.length - imported };
  }

  project(task, event, expectedRevision, previousProject) {
    const row = this.latest();
    const publishing = event.op === 'publish';
    if (publishing)
      requireThat(expectedRevision === (row?.revision ?? 0), 409, '个人项目有更新，请刷新后核对摘要。');
    // Repeated claims against the same revision should not re-read a large
    // project document. A successful save or snapshot restore changes its revision.
    let doc;
    if (row && (publishing || this.projectIndex?.revision !== row.revision)) {
      doc = JSON.parse(new TextDecoder().decode(this.space.read(row)));
      this.projectIndex = { revision: row.revision, ids: new Set(doc.projects.map((p) => p.id)) };
    }
    requireThat(row && this.projectIndex.ids.has(task.projectId),
      422, '未找到个人项目，请先保存项目或重新关联。');
    if (event.op === 'relink')
      requireThat(!this.projectIndex.ids.has(previousProject), 409, '原项目仍存在，不能移动已提交验收的任务。');
    if (!publishing) return;

    // Even a workspace restored ahead of its older card backup can identify
    // this exact publication. Do not copy private task data into a report.
    requireThat(!doc.projects.some((p) => p.logs.some((entry) => entry.sourceTask === task.id)),
      409, '该任务已在项目中记录过进展。');
    const project = doc.projects.find((p) => p.id === task.projectId);
    const prior = project.logs.at(-1);
    const { s, node, next, start, due, d } = prior;
    const day = new Date(Date.parse(event.at) + 8 * 3600000).toISOString().slice(0, 10);
    requireThat(day >= d, 409, '项目最后一条进展为未来日期，请核对日期。');
    const entry = { d: day, s, start, due, next, node, t: event.summary, proof: '', sourceTask: task.id };
    for (const key of scheduleFields) if (prior[key]) entry[key] = prior[key];
    project.logs.push(entry);
    validateWorkspace(doc);
    const bytes = utf8.encode(JSON.stringify(doc));
    requireThat(bytes.length <= this.maxSize, 413, '项目数据超出容量，尚未记录进展。');
    this.space.write(row.revision + 1, bytes);
    return row.revision + 1;
  }

  change(x, account) {
    const at = new Date().toISOString();
    if (x.op === 'import') return this.restore(x.backup, account, at);
    const creating = x.op === 'create';
    requireThat(x.op !== 'recover');
    const before = creating ? emptyCard(token()) : this.card(x.id);
    if (x.op === 'handoff' && id(x.runId) && x.runId !== before.runId) {
      const run = this.db('SELECT data FROM task_events WHERE card=? AND run=? LIMIT 1',
        before.id, x.runId).toArray()[0];
      checkState(run && Number.isSafeInteger(x.revision) && x.revision <= before.revision);
      const assignment = JSON.parse(run.data);
      checkState(x.revision >= assignment.revision);
      if (x.patch?.check) requireThat(x.patch.check.revision === x.revision);
      this.append(before.id, lateReport(before, x, assignment.device, at));
      return { id: before.id, late: true };
    }
    if (!creating) checkState(x.revision === before.revision);
    if (x.op === 'transfer' && x.runId !== undefined) checkState(x.runId === before.runId);
    const assigning = x.op === 'claim' || x.op === 'transfer';
    const { task, event } = advance(before, x, at, assigning ? token() : undefined);
    const result = { id: task.id };
    if (assigning) result.assignedRun = task.runId;
    if (x.op === 'publish') result.workspaceRevision = this.project(task, event, x.workspaceRevision);
    else if (creating || task.projectId !== before.projectId || assigning)
      this.project(task, event, undefined, before.projectId);
    this.write(task, this.append(task.id, event));
    return result;
  }

  execute(x, account, digest) {
    const previous = this.db('SELECT digest, result FROM task_receipts WHERE request=?', x.requestId).toArray()[0];
    let receipt;
    if (previous) {
      requireThat(previous.digest === digest, 409, '请求编号已用于另一操作，请重新核对。');
      receipt = { ...JSON.parse(previous.result), replayed: true };
    } else {
      receipt = this.change(x, account);
      this.db('INSERT INTO task_receipts(request,digest,result) VALUES(?,?,?)',
        x.requestId, digest, JSON.stringify(receipt));
    }
    if (!receipt.id) return receipt;
    const { id, assignedRun, ...result } = receipt;
    const task = this.card(id);
    // A retry must never give a previous claimant the next computer's run.
    if (assignedRun) checkState(assignedRun === task.runId);
    return { ...result, task };
  }

  async fetch(request, query, readDocument) {
    try {
      // The worker already checked this value against the authenticated user,
      // then chose a private workspace by that session (never by a request id).
      const account = request.headers.get('X-Orbit-Account');
      requireThat(account, 401);
      if (request.method === 'GET') return Response.json(this.view(query, account));
      requireThat(request.method === 'POST', 405);
      requireThat(request.headers.get('Content-Type')?.split(';')[0].trim() === 'application/json', 415);
      const bytes = await readDocument(request);
      requireThat(bytes, 413, '文件过大。');
      let x;
      try {
        x = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      } catch {
        throw new Problem(400, '请检查 JSON 格式。');
      }
      shape(x, ['op', 'requestId', 'id', 'revision', 'patch', 'device', 'runId', 'target',
        'summary', 'workspaceRevision', 'backup']);
      requireThat(typeof x.requestId === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(x.requestId));
      const mask=request.headers.get('X-Orbit-Rights');
      if (x.op === 'publish') requireThat(mask?.[10]==='1' && mask[1]==='2',403,'没有写入项目进展的权限。');
      if (['create','relink','import'].includes(x.op)) requireThat(mask?.[1]!=='0',403,'需要项目查看权限。');
      requireThat(x.op === 'import' || bytes.length <= 128 * 1024, 413);
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      const digest = Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, '0')).join('');
      // Nothing yields from deduplication and compare through history, snapshot
      // and receipt. Concurrent claims for the same revision cannot both win.
      const result = this.space.ctx.storage.transactionSync(() => this.execute(x, account, digest));
      return Response.json(result,{headers:{'X-Orbit-Operation':x.op}});
    } catch (e) {
      if (e instanceof Problem) return Response.json({ error: e.message }, { status: e.status });
      throw e;
    }
  }
}

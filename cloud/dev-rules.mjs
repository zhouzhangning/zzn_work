import { digest } from './dingtalk.mjs';
import { Problem, requireThat } from './team.mjs';

const format = 'orbit-dev-rules-1';
const limit = 1024 * 1024;
const fields = ['mode', 'agent', 'domain', 'note'];
const secrets = /(?:api[_ -]?key|access[_ -]?key|token|secret|password|passwd|authorization|密码|密钥|令牌|口令)["']?\s*[:=：]\s*\S|\bbearer\s+\S|-----BEGIN [\w ]*PRIVATE KEY-----|\b(?:sk-|github_pat_|gh[pousr]_|xox[baprs]-)[\w-]{8,}|https?:\/\/[^/\s@]+:[^/\s@]+@/i;

function shape(value, keys) {
  requireThat(value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k)));
}

function checkProjectId(id) {
  requireThat(typeof id === 'string' && /^[a-z0-9]{0,60}$/.test(id));
}

// Both task snapshots and account defaults accept only the same small, portable subset.
export function normalizeDevRule(data) {
  shape(data, fields);
  const { mode, agent, domain, note } = data;
  requireThat(['explain', 'ui', 'fix', 'feature', 'release'].includes(mode));
  requireThat(['codex', 'claude', 'gemini'].includes(agent));
  requireThat(['', 'cad', 'dce', 'paper', 'research'].includes(domain));
  requireThat(typeof note === 'string' && note.length <= 1200 && !note.includes('\0'));
  const paths = /file:\/\/|(?<![a-z])[a-z]:[\\/]|(?:~|%userprofile%)[\\/]|\\\\\S|(?:^|[\s"'`(（=：])\/\S|\/(?:home|users|root|var|tmp|etc|opt|mnt|usr|private|volumes)\//i;
  requireThat(!secrets.test(note) && !paths.test(note.replace(/https?:\/\/[^\s]+/gi, '')),
    422, '请移除凭据和本机绝对路径。');
  return { mode, agent, domain, note: note.trim() };
}

function entry(row) {
  shape(row, ['projectId', ...fields]);
  const { projectId, ...rule } = row;
  checkProjectId(projectId);
  return { projectId, ...normalizeDevRule(rule) };
}

const categoryKey = name => name.normalize('NFKC').toLowerCase();
function categories(items) {
  requireThat(Array.isArray(items) && items.length <= 60, 422, '最多保存 60 个分类。');
  const ids = new Set(), names = new Set();
  return items.map(item => {
    shape(item, ['id', 'name', 'text']);
    const { id, text } = item;
    requireThat(typeof id === 'string' && /^(ui|architecture|automation|security|script|[0-9a-f]{32})$/.test(id));
    requireThat(typeof item.name === 'string' && !/[\0\r\n]/.test(item.name));
    const name = item.name.trim(), key = categoryKey(name);
    requireThat(name && name.length <= 36, 422, '请填写不超过 36 字的分类名称。');
    requireThat(!ids.has(id) && !names.has(key), 422, '分类编号或名称重复。');
    requireThat(typeof text === 'string' && text.trim() && text.length <= 12000 && !text.includes('\0'),
      422, '规则正文不能为空或超过 12000 字。');
    // Keep examples, indentation and line breaks intact for direct copying.
    requireThat(!secrets.test(name) && !secrets.test(text), 422, '请移除规则中的凭据。');
    ids.add(id);
    names.add(key);
    return { id, name, text };
  });
}

export class DevRules {
  constructor(space) {
    this.space = space;
    this.db = (sql, ...params) => space.sql.exec(sql, ...params);
    // Keep the private catalog outside project, task and weekly-report documents.
    this.db('CREATE TABLE IF NOT EXISTS dev_rules (id INTEGER PRIMARY KEY, revision INTEGER, entries TEXT)');
    this.db('CREATE TABLE IF NOT EXISTS dev_categories (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
    this.db('CREATE TABLE IF NOT EXISTS dev_receipts (request TEXT PRIMARY KEY, digest TEXT, imported INTEGER)');
  }

  view(account) {
    const row = this.db('SELECT revision, entries, (SELECT data FROM dev_categories WHERE id=1) AS catalog ' +
      'FROM dev_rules WHERE id=1').toArray()[0];
    return { format, account, revision: row?.revision ?? 0, entries: row ? JSON.parse(row.entries) : [],
      categories: row?.catalog ? JSON.parse(row.catalog) : null };
  }

  projects() {
    const row = this.space.list()[0];
    if (!row) return new Set();
    const doc = JSON.parse(new TextDecoder().decode(this.space.read(row)));
    return new Set(doc.projects.map(project => project.id));
  }

  change(account, x, hash) {
    const previous = this.db('SELECT digest, imported FROM dev_receipts WHERE request=?', x.requestId).toArray()[0];
    const view = this.view(account);
    if (previous) {
      requireThat(previous.digest === hash, 409, '请求编号已用于另一操作。');
      return { ...view, replayed: true, ...(previous.imported == null ? {} : { imported: previous.imported }) };
    }
    requireThat(view.revision === x.revision, 409, '守则已在其他设备更新，请核对最新内容。');
    const rules = new Map(view.entries.map(r => [r.projectId, r]));
    const previousCategories = view.categories;
    let imported = null;
    if (x.op === 'categories') {
      view.categories = categories(x.categories);
    } else if (x.op === 'clear') {
      // A removed project may still have a rule which its owner wants to clear.
      checkProjectId(x.projectId);
      rules.delete(x.projectId);
    } else if (x.op === 'save') {
      const rule = entry(x.entry);
      requireThat(!rule.projectId || this.projects().has(rule.projectId), 422, '请先保存对应的个人项目。');
      rules.set(rule.projectId, rule);
    } else {
      shape(x.backup, ['format', 'account', 'revision', 'entries',
        ...(x.backup?.categories === undefined ? [] : ['categories'])]);
      const backup = x.backup;
      requireThat(backup.format === format && Number.isSafeInteger(backup.revision) && backup.revision >= 0
        && Array.isArray(backup.entries));
      requireThat(backup.account === account, 403, '只能恢复当前账号的个人守则。');
      const projects = this.projects();
      const seen = new Set();
      imported = 0;
      for (const raw of backup.entries) {
        const rule = entry(raw);
        requireThat(!seen.has(rule.projectId));
        seen.add(rule.projectId);
        if (rules.has(rule.projectId) || (rule.projectId && !projects.has(rule.projectId))) continue;
        rules.set(rule.projectId, rule);
        imported++;
      }
      if (backup.categories != null) {
        const current = view.categories ?? [];
        const extra = categories(backup.categories).filter(item => !current.some(old =>
          old.id === item.id || categoryKey(old.name) === categoryKey(item.name)));
        requireThat(current.length + extra.length <= 60, 422, '合并后超过 60 个分类。');
        view.categories = current.concat(extra);
        imported += extra.length;
      }
    }
    view.entries = [...rules.values()];
    view.revision++;
    requireThat(new TextEncoder().encode(JSON.stringify(view)).length <= limit, 413, '个人守则超出容量。');
    if (previousCategories !== view.categories)
      this.db('INSERT OR REPLACE INTO dev_categories VALUES(1,?)', JSON.stringify(view.categories));
    this.db('INSERT OR REPLACE INTO dev_rules VALUES(1,?,?)', view.revision, JSON.stringify(view.entries));
    this.db('INSERT INTO dev_receipts VALUES(?,?,?)', x.requestId, hash, imported);
    if (imported != null) view.imported = imported;
    return view;
  }

  async fetch(request, readDocument) {
    try {
      const account = request.headers.get('X-Orbit-Account');
      requireThat(account, 401);
      if (request.method === 'GET') return Response.json(this.view(account));
      requireThat(request.method === 'POST', 405);
      requireThat(request.headers.get('Content-Type')?.split(';')[0].trim() === 'application/json', 415);
      const bytes = await readDocument(request, 2 * limit);
      requireThat(bytes, 413);
      let x, raw;
      try {
        raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        x = JSON.parse(raw);
      } catch {
        throw new Problem(400, '请检查 JSON 格式。');
      }
      requireThat(['save', 'clear', 'import', 'categories'].includes(x?.op));
      const key = { save: 'entry', clear: 'projectId', import: 'backup', categories: 'categories' }[x.op];
      shape(x, ['op', 'revision', 'requestId', key]);
      requireThat(Number.isSafeInteger(x.revision) && x.revision >= 0);
      requireThat(typeof x.requestId === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(x.requestId));
      const hash = await digest(raw);
      const result = this.space.ctx.storage.transactionSync(() => this.change(account, x, hash));
      return Response.json(result,{headers:{'X-Orbit-Operation':x.op}});
    } catch (err) {
      if (err instanceof Problem) return Response.json({ error: err.message }, { status: err.status });
      throw err;
    }
  }
}

// Runs in one dedicated object, independent of versioned workspace documents.
const day = 86400000;
const maxGroups = 150;
const maxSamples = 5;
const groupId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const lengths = { product: 64, version: 43, code: 64, message: 320, module: 64, detail: 2048 };
const toolId = /^[a-z0-9]{1,60}$/;
const pageSize = 8;
const required = ['product', 'version', 'code', 'message'];
const rejected = (status, error) => ({ ok: false, status, error });

// Reject recognizable credentials rather than saving partial credentials in a sample.
const credential =
  /(?:authorization|cookie|password|passwd|pwd|secret|(?:api|access)[_-]?key|(?:access[_-]?|refresh[_-]?)?token|密码|密钥)["']?\s*[:=]\s*\S|(?:bearer|basic)\s+[a-z0-9._+/=-]{6,}|-----BEGIN [^\r\n]*PRIVATE KEY-----|(?:gh[pousr]_|github_pat_|sk-)[a-z0-9_-]{16,}/i;
function clean(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const result = { module: '', detail: '' };
  for (const [key, raw] of Object.entries(body)) {
    if (!Object.hasOwn(lengths, key) || typeof raw !== 'string' || raw.length > lengths[key]) return null;
    if (credential.test(raw) || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(raw))
      return null;
    const value = raw.trim().replace(/\r\n?/g, '\n');
    if (key === 'message' || key === 'detail') {
      const text = value.replace(/(?:[a-z]:)?[\\/]+(?:users|home|documents and settings)[\\/]+[^\\/\r\n]+/gi, '~');
      result[key] = key === 'message' ? text.replace(/\s+/g, ' ') : text;
    } else {
      if (!/^[\p{L}\p{M}\p{N} ._#+():-]*$/u.test(value)) return null;
      result[key] = value;
    }
  }
  return required.every((key) => result[key]) ? result : null;
}

export class Reports {
  constructor(ctx) {
    this.storage = ctx.storage;
    this.run = (sql, ...args) => this.storage.sql.exec(sql, ...args);
    this.run('CREATE TABLE IF NOT EXISTS report_limits (k TEXT PRIMARY KEY, bucket INTEGER, n INTEGER)');
    this.run('CREATE TABLE IF NOT EXISTS reports (' +
      'seq INTEGER PRIMARY KEY, id TEXT, product TEXT, version TEXT, code TEXT, module TEXT, ' +
      'message TEXT, detail TEXT, count INTEGER, firstAt INTEGER, lastAt INTEGER, legacy INTEGER NOT NULL DEFAULT 1, ' +
      'UNIQUE(product,version,code,module))');
    // V1 retained only the latest sample. Its count cannot reconstruct any older events.
    const columns = this.run('PRAGMA table_info(reports)').toArray().map(col => col.name);
    if (!columns.includes('legacy'))
      this.run('ALTER TABLE reports ADD COLUMN legacy INTEGER NOT NULL DEFAULT 1');
    if (!columns.includes('resolved'))
      this.run('ALTER TABLE reports ADD COLUMN resolved INTEGER NOT NULL DEFAULT 0');
    // Explicit owner choices survive both library renames and expiry of individual samples.
    this.run('CREATE TABLE IF NOT EXISTS report_bindings (product TEXT PRIMARY KEY, tool TEXT NOT NULL) WITHOUT ROWID');
    this.run('CREATE INDEX IF NOT EXISTS report_expiry ON reports(lastAt)');
    this.run('CREATE UNIQUE INDEX IF NOT EXISTS report_ids ON reports(id)');
    // Keep the newest sample in reports, and only earlier samples in report_history.
    this.run('CREATE TABLE IF NOT EXISTS report_history (' +
      'id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE, seq INTEGER NOT NULL, ' +
      'at INTEGER NOT NULL, message TEXT NOT NULL, detail TEXT NOT NULL, legacy INTEGER NOT NULL, ' +
      'PRIMARY KEY(id,seq)) WITHOUT ROWID');
    this.run('CREATE INDEX IF NOT EXISTS report_history_expiry ON report_history(at)');
  }

  prune(cutoff) {
    this.run('DELETE FROM report_history WHERE at<=?', cutoff);
    this.run('DELETE FROM reports WHERE lastAt<=?', cutoff);
  }

  catalog(cutoff) {
    return this.run(
      'SELECT r.product,b.tool,COUNT(*) AS groups,SUM(r.count) AS count,MAX(r.lastAt) AS lastAt ' +
      'FROM reports r LEFT JOIN report_bindings b ON r.product=b.product WHERE r.lastAt>? ' +
      'GROUP BY r.product,b.tool ORDER BY lastAt DESC,r.product LIMIT ?', cutoff, maxGroups,
    ).toArray();
  }

  bind({ product, tool, previous }, cutoff) {
    if (typeof product !== 'string' || !product || product.length > 64 ||
        [tool, previous].some(id => typeof id !== 'string' || (id !== '' && !toolId.test(id))))
      return rejected(400, '请核对工具和上报标识。');
    const current = this.run('SELECT tool FROM report_bindings WHERE product=?', product).toArray()[0]?.tool || '';
    if (current !== previous) return rejected(409, '关联已变化，请刷新后再试。');
    if (!tool) this.run('DELETE FROM report_bindings WHERE product=?', product);
    else {
      if (!this.run('SELECT 1 FROM reports WHERE product=? AND lastAt>? LIMIT 1', product, cutoff).toArray().length)
        return rejected(409, '该项目已过期，请刷新后再试。');
      if (!current && this.run('SELECT count(*) AS total FROM report_bindings').one().total >= 500)
        return rejected(422, '最多保留 500 个历史标识，请移除不再使用的关联。');
      this.run('INSERT OR REPLACE INTO report_bindings(product,tool) VALUES(?,?)', product, tool);
    }
    return { ok: true, value: { product, tool } };
  }

  setStatus({ id, seq, resolved }, cutoff) {
    if (typeof id !== 'string' || !groupId.test(id) || !Number.isSafeInteger(seq) || typeof resolved !== 'boolean')
      return rejected(400, '请核对问题状态。');
    // Never close a recurrence that arrived after this tab read the issue.
    const rows = this.run('UPDATE reports SET resolved=? WHERE id=? AND seq=? AND lastAt>? RETURNING id',
      +resolved, id, seq, cutoff).toArray();
    return rows.length ? { ok: true, value: { id, resolved } } : rejected(409, '问题已有新上报或已过期，请刷新后再试。');
  }

  page(x, cutoff) {
    const { product = '', mode = 'groups', state = 'all', sort = 'last', asc = false,
      page = 0, q = '', matches = [], focus = '', quick = false } = x;
    if (typeof product !== 'string' || product.length > 64 || typeof q !== 'string' || q.length > 160 ||
        !['groups', 'events'].includes(mode) || !['all','open','resolved'].includes(state) ||
        !['last','count'].includes(sort) || typeof asc !== 'boolean' || typeof quick !== 'boolean' ||
        !Number.isSafeInteger(page) || page < 0 || page > maxGroups * maxSamples ||
        !Array.isArray(matches) || matches.length > 150 || matches.some(k => typeof k !== 'string' || !toolId.test(k)) ||
        typeof focus !== 'string' || (focus && !groupId.test(focus))) return rejected(400, '请核对筛选条件。');

    // Read page, catalog and optional detail inside one transaction. Each event carries its
    // own group metadata. A second query never has to join against stale browser records.
    const args = [cutoff];
    let condition = 'r.lastAt>?';
    if (product) { condition += ' AND r.product=?'; args.push(product); }
    if (state !== 'all') { condition += ' AND r.resolved=?'; args.push(+(state === 'resolved')); }
    const details = 'r.id,r.product,r.version,r.module,r.code,r.count,r.firstAt,r.lastAt,r.resolved,r.seq';
    let stream = 'SELECT ' + details + ',r.message,r.lastAt AS at,r.seq AS sample FROM reports r WHERE ' + condition;
    if (mode === 'events') {
      stream += ' UNION ALL SELECT ' + details + ',h.message,h.at,h.seq AS sample FROM reports r ' +
        'JOIN report_history h ON h.id=r.id WHERE ' + condition + ' AND h.at>?';
      args.push(...args, cutoff);
    }
    let from = ' FROM (' + stream + ') s LEFT JOIN report_bindings b ON s.product=b.product';
    if (q) {
      from += " WHERE instr(lower(s.message||char(10)||s.code||char(10)||s.version||char(10)||s.module||char(10)||s.product),lower(?))";
      args.push(q);
      if (matches.length) {
        from += ' OR coalesce(b.tool,s.product) IN (SELECT value FROM json_each(?))';
        args.push(JSON.stringify(matches));
      }
    }
    const total = this.run('SELECT count(*) AS total' + from, ...args).one().total;
    const limit = quick ? 4 : pageSize;
    const index = Math.min(page, Math.max(0, Math.ceil(total / limit) - 1));
    const direction = asc ? ' ASC' : ' DESC';
    const order = (sort === 'count' ? 's.count' + direction + ',' : '') + 's.at' + direction + ',s.sample' + direction;
    const items = this.run('SELECT s.*,b.tool' + from + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?',
      ...args, limit, index * limit).toArray();
    const value = { items, page: index, total, limit };
    if (!quick) value.products = this.catalog(cutoff);
    if (focus) {
      value.group = this.run('SELECT ' + details + ',r.message FROM reports r WHERE r.id=? AND r.lastAt>?',
        focus, cutoff).toArray()[0] || null;
      value.samples = value.group ? this.samples(focus, cutoff) : [];
    }
    return { ok: true, value };
  }

  samples(id, cutoff) {
    const fields = id ? ',detail' : '';
    const filter = id ? ' AND id=?' : '';
    const args = id ? [cutoff, id] : [cutoff];
    return this.run(
      'SELECT id,seq,lastAt AS at,message,legacy' + fields + ' FROM reports WHERE lastAt>?' + filter +
      ' UNION ALL SELECT id,seq,at,message,legacy' + fields + ' FROM report_history WHERE at>?' + filter +
      ' ORDER BY at DESC,seq DESC LIMIT ?', ...args, ...args, id ? maxSamples : maxGroups * maxSamples,
    ).toArray().map(({ seq, legacy, ...event }) => ({
      ...event, eventId: event.id + ':' + seq, legacy: !!legacy,
    }));
  }

  execute(op, x = {}) {
    return this.storage.transactionSync(() => {
      const now = Date.now();
      const cutoff = now - 30 * day;
      const minute = Math.floor(now / 60000);
      const today = Math.floor((now + 8 * 3600000) / day);
      if (op === 'page') return this.page(x, cutoff);
      if (op === 'bind') return this.bind(x, cutoff);
      if (op === 'status') return this.setStatus(x, cutoff);
      if (op === 'catalog') return { ok: true, value: { items: this.catalog(cutoff) } };
      if (op === 'products') {
        const items = this.run(
          'SELECT product,COUNT(*) AS groups,SUM(count) AS count,MAX(lastAt) AS lastAt ' +
          'FROM reports WHERE lastAt>? GROUP BY product ORDER BY lastAt DESC LIMIT ?', cutoff, maxGroups,
        ).toArray();
        return { ok: true, value: { items } };
      }
      if (op === 'list' || op === 'summary') {
        // Only the original API requires detail. The UI fetches one timeline on demand.
        const fields = op === 'list' ? ',detail' : '';
        const items = this.run(
          'SELECT id,product,version,code,module,message,count,firstAt,lastAt' + fields + ' ' +
          'FROM reports WHERE lastAt>? ORDER BY lastAt DESC,seq DESC LIMIT ?', cutoff, maxGroups,
        ).toArray();
        return { ok: true, value: { items } };
      }
      if (op === 'events' || op === 'history') {
        const byId = op === 'history';
        if (byId && (typeof x?.id !== 'string' || !groupId.test(x.id)))
          return rejected(400, '问题报告编号无效。');
        const items = this.samples(byId ? x.id.toLowerCase() : '', cutoff);
        return { ok: true, value: { items } };
      }
      if (op === 'prune') {
        this.prune(cutoff);
        this.run("DELETE FROM report_limits WHERE k!='day' AND bucket!=?", minute);
        return { ok: true, value: {} };
      }
      if (op !== 'submit') return rejected(404, '未知的报告操作。');
      if (typeof x?.body?.version === 'string' && x.body.version.length > lengths.version)
        return rejected(422, 'version 最多 43 个字符。');
      const report = clean(x?.body);
      if (!report) return rejected(422, '请检查报告字段、长度及内容，请勿包含密码或密钥。');
      if (typeof x.source !== 'string' || !/^[a-z0-9_-]{1,64}$/i.test(x.source))
        return rejected(400, '缺少有效的来源标识。');

      // Only successful submissions consume quota. At most 60 anonymous source rows per minute.
      const source = 's:' + x.source;
      const usage = new Map(
        this.run("SELECT k,bucket,n FROM report_limits WHERE k IN ('day','minute',?)", source)
          .toArray().map((row) => [row.k, row]),
      );
      const used = (key, bucket) => usage.get(key)?.bucket === bucket ? usage.get(key).n : 0;
      const daily = used('day', today), total = used('minute', minute), local = used(source, minute);
      if (daily >= 1000 || total >= 60 || local >= 20)
        return rejected(429, '报告上报已达到限额，请稍后再试。');
      if (!total) this.run("DELETE FROM report_limits WHERE k!='day' AND bucket!=?", minute);
      this.run(
        "INSERT OR REPLACE INTO report_limits VALUES ('day',?,?),('minute',?,?),(?,?,?)",
        today, daily + 1, minute, total + 1, source, minute, local + 1,
      );

      const { product, version, code, module, message, detail } = report;
      this.prune(cutoff);
      this.run(
        'INSERT INTO report_history(id,seq,at,message,detail,legacy) ' +
        'SELECT id,seq,lastAt,message,detail,legacy FROM reports WHERE product=? AND version=? AND code=? AND module=?',
        product, version, code, module,
      );
      // A fresh sequence keeps even same-millisecond updates in receipt order.
      const value = this.run(
        'INSERT INTO reports (id,product,version,code,module,message,detail,count,firstAt,lastAt,legacy) ' +
        'VALUES(?,?,?,?,?,?,?,1,?,?,0) ON CONFLICT(product,version,code,module) DO UPDATE SET ' +
        'seq=excluded.seq, message=excluded.message, detail=excluded.detail, legacy=0, resolved=0, ' +
        'count=reports.count+1, lastAt=excluded.lastAt RETURNING id,count',
        crypto.randomUUID(), product, version, code, module, message, detail, now, now,
      ).one();
      if (value.count > maxSamples)
        this.run(
          'DELETE FROM report_history WHERE id=? AND seq<=(SELECT seq FROM report_history ' +
          'WHERE id=? ORDER BY seq DESC LIMIT 1 OFFSET ?)', value.id, value.id, maxSamples - 1,
        );
      this.run('DELETE FROM reports WHERE seq <= (SELECT seq FROM reports ORDER BY seq DESC LIMIT 1 OFFSET ?)', maxGroups);
      return { ok: true, value };
    });
  }
}

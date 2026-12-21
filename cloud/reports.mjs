// Runs in one dedicated object, independent of versioned workspace documents.
const day = 86400000;
const maxGroups = 150;
const maxSamples = 5;
const groupId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const lengths = { product: 64, version: 32, code: 64, message: 320, module: 64, detail: 2048 };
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
    if (!this.run('PRAGMA table_info(reports)').toArray().some((col) => col.name === 'legacy'))
      this.run('ALTER TABLE reports ADD COLUMN legacy INTEGER NOT NULL DEFAULT 1');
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

  execute(op, x = {}) {
    return this.storage.transactionSync(() => {
      const now = Date.now();
      const cutoff = now - 30 * day;
      const minute = Math.floor(now / 60000);
      const today = Math.floor((now + 8 * 3600000) / day);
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
        const fields = byId ? ',detail' : '';
        const filter = byId ? ' AND id=?' : '';
        const args = byId ? [cutoff, x.id.toLowerCase()] : [cutoff];
        const items = this.run(
          'SELECT id,seq,lastAt AS at,message,legacy' + fields + ' FROM reports WHERE lastAt>?' + filter +
          ' UNION ALL SELECT id,seq,at,message,legacy' + fields + ' FROM report_history WHERE at>?' + filter +
          ' ORDER BY at DESC,seq DESC LIMIT ?', ...args, ...args, byId ? maxSamples : maxGroups * maxSamples,
        ).toArray().map(({ seq, legacy, ...event }) => ({
          ...event, eventId: event.id + ':' + seq, legacy: !!legacy,
        }));
        return { ok: true, value: { items } };
      }
      if (op === 'prune') {
        this.prune(cutoff);
        this.run("DELETE FROM report_limits WHERE k!='day' AND bucket!=?", minute);
        return { ok: true, value: {} };
      }
      if (op !== 'submit') return rejected(404, '未知的报告操作。');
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
        'seq=excluded.seq, message=excluded.message, detail=excluded.detail, legacy=0, ' +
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

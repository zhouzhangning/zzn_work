import zlib from 'node:zlib';

const partSize = 1024 * 1024;
const snapshotName = /^orbit-\d{8}-\d{6}-\d{3}-r\d+\.json$/;

function stamp(revision) {
  // Snapshots and daily retention both use Beijing time.
  const local = new Date(Date.now() + 8 * 3600000).toISOString();
  return 'orbit-' + local.slice(0, 23).replace(/[-:]/g, '').replace(/[T.]/g, '-') +
    '-r' + revision + '.json';
}

// Legacy parts contain UTF-8 JSON. No valid UTF-8 sequence contains the gzip
// magic bytes, even when a part boundary falls within a multibyte character.
const packed = bytes => bytes[0] === 0x1f && bytes[1] === 0x8b;

export class Snapshots {
  constructor(sql) {
    this.sql = sql;
    sql.exec('CREATE TABLE IF NOT EXISTS versions (revision INTEGER PRIMARY KEY, file TEXT UNIQUE, size INTEGER NOT NULL)');
    sql.exec('CREATE TABLE IF NOT EXISTS parts (revision INTEGER, part INTEGER, data BLOB NOT NULL, PRIMARY KEY(revision, part))');
  }

  list() {
    return this.sql.exec('SELECT revision, file, size FROM versions ORDER BY revision DESC').toArray();
  }

  latest() {
    return this.sql.exec('SELECT revision, size FROM versions ORDER BY revision DESC LIMIT 1').toArray()[0];
  }

  find(file) {
    if (!snapshotName.test(file)) return;
    return this.sql.exec('SELECT revision, size FROM versions WHERE file = ?', file).toArray()[0];
  }

  usage() {
    const latest = this.latest();
    const { versions, rawBytes } = this.sql.exec(
      'SELECT COUNT(*) AS versions, COALESCE(SUM(size), 0) AS rawBytes FROM versions',
    ).one();
    // BLOB payload only. SQLite length(BLOB) does not transfer document bodies into JS.
    const { storedBytes } = this.sql.exec('SELECT COALESCE(SUM(length(data)), 0) AS storedBytes FROM parts').one();
    return { revision: latest?.revision ?? 0, bytes: latest?.size ?? 0, versions, rawBytes, storedBytes };
  }

  read(row) {
    const bytes = new Uint8Array(row.size);
    let offset = 0;
    const chunks = this.sql.exec('SELECT part, data FROM parts WHERE revision = ? ORDER BY part', row.revision);
    for (const { part, data } of chunks) {
      const size = Math.min(partSize, row.size - offset);
      if (size <= 0 || part * partSize !== offset) throw new Error('Invalid snapshot part order');
      const stored = new Uint8Array(data);
      const chunk = packed(stored) ? zlib.gunzipSync(stored, { maxOutputLength: size }) : stored;
      if (chunk.byteLength !== size) throw new Error('Invalid snapshot part size');
      bytes.set(chunk, offset);
      offset += size;
    }
    if (offset !== row.size) throw new Error('Incomplete snapshot');
    return bytes;
  }

  // Keep the latest version directly readable. Compact just the superseded
  // version in the same transaction as the write. No startup rewrite, no chain
  // of dependencies between snapshots, and no change to the original schema.
  archive(row) {
    for (let part = 0; part * partSize < row.size; part++) {
      const size = Math.min(partSize, row.size - part * partSize);
      if (size < 256) continue;
      const existing = this.sql.exec(
        'SELECT data FROM parts WHERE revision = ? AND part = ?', row.revision, part,
      ).toArray()[0];
      // A damaged current version must not prevent restoring a healthy backup.
      // Reads still check every part and never return an incomplete document.
      if (!existing) continue;
      const source = new Uint8Array(existing.data);
      if (packed(source) || source.byteLength !== size) continue;
      let compressed;
      try {
        compressed = zlib.gzipSync(source, { level: 1 });
      } catch {
        // Compression is optional. Leave the remaining raw parts untouched.
        // Database errors outside this block still abort the entire save.
        return;
      }
      if (compressed.byteLength >= size) continue;
      this.sql.exec('UPDATE parts SET data = ? WHERE revision = ? AND part = ?',
        Uint8Array.from(compressed).buffer, row.revision, part);
    }
  }

  write(revision, bytes) {
    const previous = this.latest();
    if (previous) this.archive(previous);
    this.sql.exec('INSERT INTO versions VALUES (?, ?, ?)', revision, stamp(revision), bytes.length);
    for (let start = 0; start < bytes.length; start += partSize) {
      this.sql.exec('INSERT INTO parts VALUES (?, ?, ?)', revision, start / partSize,
        bytes.slice(start, start + partSize).buffer);
    }
    const days = new Set();
    for (const [i, row] of this.list().entries()) {
      const day = row.file.slice(6, 14);
      const keepDay = !days.has(day) && days.size < 30;
      days.add(day);
      if (i < 30 || keepDay) continue;
      this.sql.exec('DELETE FROM parts WHERE revision = ?', row.revision);
      this.sql.exec('DELETE FROM versions WHERE revision = ?', row.revision);
    }
  }
}

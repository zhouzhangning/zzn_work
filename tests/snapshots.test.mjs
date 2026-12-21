import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import zlib from 'node:zlib';
import { Snapshots } from '../cloud/snapshots.mjs';

const text = new TextEncoder();
const mib = 1024 * 1024;
const beijingDay = 86400000;

function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  let at = Date.parse('2026-01-01T23:10:00+08:00');
  t.mock.method(Date, 'now', () => at);
  const sql = {
    exec(statement, ...params) {
      const rows = db.prepare(statement).all(...params.map(v => v instanceof ArrayBuffer ? new Uint8Array(v) : v));
      return Object.assign(rows, {
        toArray: () => Array.from(rows),
        one() { assert.equal(rows.length, 1); return rows[0]; },
      });
    },
  };
  const tx = fn => {
    db.exec('BEGIN');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };
  return { db, sql, tx, nextDay() { at += beijingDay; } };
}

test('a pre-upgrade snapshot remains readable after compaction, rollback, and restart', t => {
  const { db, sql, tx } = fixture(t);
  db.exec('CREATE TABLE versions (revision INTEGER PRIMARY KEY, file TEXT UNIQUE, size INTEGER NOT NULL);' +
    'CREATE TABLE parts (revision INTEGER, part INTEGER, data BLOB NOT NULL, PRIMARY KEY(revision,part));');
  const file = 'orbit-20260101-101010-000-r1.json';
  const old = text.encode(JSON.stringify({ notes: '资料'.repeat(390000) }));
  db.prepare('INSERT INTO versions VALUES (?,?,?)').run(1, file, old.length);
  for (let i = 0; i < old.length; i += mib)
    db.prepare('INSERT INTO parts VALUES (?,?,?)').run(1, i / mib, old.slice(i, i + mib));
  const store = new Snapshots(sql);
  assert.deepEqual(store.read(store.latest()), old);
  assert.equal(store.usage().storedBytes, old.length);
  const current = text.encode(JSON.stringify({ notes: 'new'.repeat(5000) }));
  assert.throws(() => tx(() => {
    store.write(2, current);
    throw Error('cancel');
  }), /cancel/);
  assert.equal(store.usage().storedBytes, old.length);
  assert.equal(store.list().length, 1);
  tx(() => store.write(2, current));
  const cold = new Snapshots(sql);
  assert.deepEqual(cold.read(cold.find(file)), old);
  const usage = cold.usage();
  assert.equal(usage.revision, 2);
  assert.equal(usage.bytes, current.length);
  assert.equal(usage.rawBytes, old.length + current.length);
  assert.equal(usage.versions, 2);
  assert.ok(usage.storedBytes < usage.rawBytes / 10);
  assert.deepEqual(db.prepare('SELECT data FROM parts WHERE revision=2').get().data, current);
  const restored = cold.read(cold.find(file));
  tx(() => cold.write(3, restored));
  assert.deepEqual(cold.read(cold.latest()), old);
  assert.deepEqual(cold.read(cold.list()[1]), current);
  db.exec('DELETE FROM parts WHERE revision=1 AND part=1');
  assert.throws(() => cold.read(cold.find(file)), /Invalid snapshot part order/);
  assert.deepEqual(cold.read(cold.latest()), old);
});

test('small parts stay raw and the daily plus recent retention policy keeps independent recovery points', t => {
  const { sql, tx, nextDay } = fixture(t);
  const store = new Snapshots(sql);
  assert.deepEqual(store.usage(), { revision: 0, bytes: 0, storedBytes: 0, rawBytes: 0, versions: 0 });
  const payload = i => text.encode(JSON.stringify({ i, value: i % 2 ? 'x' : '测'.repeat(2000) }));
  for (let i = 1; i <= 59; i++) {
    tx(() => store.write(i, payload(i)));
    if (i < 30) nextDay();
  }
  assert.equal(store.usage().versions, 59);
  const oldest = store.list().at(-1);
  nextDay();
  tx(() => store.write(60, payload(60)));
  assert.equal(store.find(oldest.file), undefined);
  const files = store.list();
  assert.equal(files.length, 58);
  assert.equal(files.at(-1).revision, 2);
  assert.equal(files[29].revision, 31);
  for (const row of files) assert.deepEqual(store.read(row), payload(row.revision));
  assert.equal(store.usage().versions, files.length);
  assert.equal(sql.exec('SELECT COUNT(*) AS n FROM parts').one().n, files.length);
});

test('a missing part in the latest snapshot does not prevent restoring a healthy earlier one', t => {
  const { db, sql, tx } = fixture(t);
  const store = new Snapshots(sql);
  const good = text.encode(JSON.stringify({ notes: '资料'.repeat(2000) }));
  tx(() => store.write(1, good));
  tx(() => store.write(2, text.encode(JSON.stringify({ notes: '测试'.repeat(2000) }))));
  db.exec('DELETE FROM parts WHERE revision=2 AND part=0');
  assert.throws(() => store.read(store.latest()), /Incomplete snapshot/);
  const bytes = store.read(store.list()[1]);
  tx(() => store.write(3, bytes));
  assert.deepEqual(store.read(store.latest()), good);
  assert.equal(store.latest().revision, 3);
  assert.throws(() => store.read(store.list()[1]), /Incomplete snapshot/);
});

test('a failed compression keeps raw parts readable, while a database error still aborts the save', t => {
  const { db, sql, tx } = fixture(t);
  const store = new Snapshots(sql);
  const first = text.encode(JSON.stringify({ notes: 'a'.repeat(mib * 2) }));
  const second = text.encode(JSON.stringify({ notes: 'b'.repeat(1000) }));
  tx(() => store.write(1, first));
  const compress = zlib.gzipSync;
  let calls = 0;
  const stub = t.mock.method(zlib, 'gzipSync', (...args) => {
    if (++calls === 2) throw Error('compression unavailable');
    return compress(...args);
  });
  tx(() => store.write(2, second));
  stub.mock.restore();
  assert.equal(calls, 2);
  assert.ok(store.usage().storedBytes < store.usage().rawBytes);
  assert.deepEqual(store.read(store.list()[1]), first);
  assert.deepEqual(store.read(store.latest()), second);
  db.exec("CREATE TRIGGER problem BEFORE UPDATE ON parts BEGIN SELECT RAISE(ABORT, 'write failed'); END");
  assert.throws(() => tx(() => store.write(3, first)), /write failed/);
  assert.equal(store.latest().revision, 2);
  assert.deepEqual(store.read(store.latest()), second);
});

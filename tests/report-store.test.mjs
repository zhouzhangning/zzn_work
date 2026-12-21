import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Reports } from '../cloud/reports.mjs';

function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  let now = Date.parse('2026-01-01T23:00:00+08:00');
  t.mock.method(Date, 'now', () => now);
  const storage = {
    sql: {
      exec(sql, ...args) {
        const rows = db.prepare(sql).all(...args);
        return { toArray: () => rows, one: () => rows[0] };
      },
    },
    transactionSync(fn) {
      db.exec('BEGIN');
      try {
        const value = fn();
        db.exec('COMMIT');
        return value;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };
  const store = new Reports({ storage });
  const submit = (code, source = 'one', message = '相机超时') =>
    store.execute('submit', { source, body: { product: 'Vision', version: '1.0', code, message } });
  return {
    db, submit, store,
    advance: (ms) => { now += ms; },
    list: () => store.execute('list').value.items,
  };
}

test('report quotas bound sources, reject without writing and reset at Beijing midnight', (t) => {
  const { db, submit, advance, list } = fixture(t);
  const writes = () => db.prepare('SELECT total_changes() AS n').get().n;
  function limited(source) {
    const before = writes();
    assert.equal(submit('TIMEOUT', source).status, 429);
    assert.equal(writes(), before);
  }
  for (let i = 0; i < 20; i++) assert.ok(submit('TIMEOUT').ok);
  limited('one');
  for (let i = 0; i < 40; i++) assert.ok(submit('TIMEOUT', 'other' + i).ok);
  limited('fresh');
  for (let i = 0; i < 940; i++) {
    if (i % 20 === 0) advance(60000);
    assert.ok(submit('TIMEOUT').ok);
  }
  advance(60000);
  limited('fresh');
  assert.equal(list()[0].count, 1000);
  advance(12 * 60000);
  assert.equal(submit('TIMEOUT').value.count, 1001);
  assert.equal(db.prepare('SELECT count(*) AS n FROM report_limits').get().n, 3);
});

test('latest sample wins ties, only the 150 most recent groups survive, and 30-day data is pruned', (t) => {
  const { db, store, submit, advance, list } = fixture(t);
  const first = submit('ERR0').value;
  for (let i = 1; i < 150; i++) {
    if (i % 20 === 0) advance(60000);
    assert.ok(submit('ERR' + i).ok);
  }
  assert.equal(submit('ERR0', 'one', '新的样本').value.id, first.id);
  assert.ok(submit('ERR150').ok);
  const rows = list();
  assert.equal(rows.length, 150);
  assert.deepEqual(rows.slice(0, 3).map((r) => r.code), ['ERR150', 'ERR0', 'ERR149']);
  assert.equal(rows[1].message, '新的样本');
  assert.equal(rows[1].count, 2);
  assert.equal(rows[1].lastAt - rows[1].firstAt, 7 * 60000);
  assert.ok(!rows.some((r) => r.code === 'ERR1'));
  advance(30 * 86400000 - 1);
  assert.ok(list().length > 0);
  advance(1);
  assert.deepEqual(list(), []);
  assert.ok(store.execute('prune').ok);
  assert.equal(db.prepare('SELECT count(*) AS n FROM reports').get().n, 0);
});

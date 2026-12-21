import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Reports } from '../cloud/reports.mjs';

function fixture(t, seed) {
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
  seed?.(db, now);
  const store = new Reports({ storage });
  const submit = (code, source = 'one', message = '相机超时') =>
    store.execute('submit', { source, body: { product: 'Vision', version: '1.0', code, message } });
  return {
    db, submit, store, storage,
    advance: (ms) => { now += ms; },
    list: () => store.execute('list').value.items,
    events: () => store.execute('events').value.items,
    history: (id) => store.execute('history', { id }).value.items,
  };
}

test('upgrading an old group preserves its sole known sample, ID and lifetime count across restarts', (t) => {
  const id = crypto.randomUUID();
  const { store, storage, submit, list, events, history } = fixture(t, (db, now) => {
    db.exec('CREATE TABLE reports (' +
      'seq INTEGER PRIMARY KEY, id TEXT, product TEXT, version TEXT, code TEXT, module TEXT, ' +
      'message TEXT, detail TEXT, count INTEGER, firstAt INTEGER, lastAt INTEGER, ' +
      'UNIQUE(product,version,code,module))');
    db.prepare('INSERT INTO reports VALUES(?,?,?,?,?,?,?,?,?,?,?)')
      .run(18, id, 'Vision', '1.0', 'ERR', '', '旧样本', '旧详情', 18, now - 9000, now - 10);
  });
  const [legacy] = history(id);
  assert.deepEqual(history(id), [{
    id, eventId: legacy.eventId, at: Date.now() - 10, message: '旧样本', detail: '旧详情', legacy: true,
  }]);
  assert.equal(events().length, 1);
  assert.deepEqual({ ...submit('ERR').value }, { id, count: 19 });
  assert.equal(list()[0].firstAt, Date.now() - 9000);
  assert.ok(!('legacy' in list()[0]));
  const [latest, old] = history(id);
  assert.equal(latest.legacy, false);
  assert.deepEqual(old, legacy);
  assert.deepEqual(new Reports({ storage }).execute('history', { id }).value.items, [latest, legacy]);
  assert.deepEqual(history(id.toUpperCase()), history(id));
  assert.deepEqual(history(crypto.randomUUID()), []);
  for (const invalid of ['', undefined, null, 0, ['id'], 'invalid', id + ' '])
    assert.equal(store.execute('history', { id: invalid }).status, 400);
});

test('same-millisecond submissions keep stable distinct IDs and newest-first ordering across groups', (t) => {
  const { submit, list, events, history } = fixture(t);
  const { id } = submit('A', 'one', 'A1').value;
  submit('B', 'one', 'B1');
  submit('A', 'one', 'A2');
  const second = history(id)[0];
  for (let n = 3; n <= 6; n++) submit('A', 'one', 'A' + n);
  const feed = events();
  assert.equal(list()[0].count, 6);
  assert.deepEqual(feed.map((e) => e.message), ['A6', 'A5', 'A4', 'A3', 'A2', 'B1']);
  assert.equal(new Set(feed.map((e) => e.eventId)).size, 6);
  assert.ok(feed.every((e) => !('detail' in e) && e.at === Date.now() && e.legacy === false));
  assert.deepEqual(history(id), feed.slice(0, 5).map((e) => ({ ...e, detail: '' })));
  assert.deepEqual(history(id).at(-1), second);
});

test('a page sees newly arrived issues, latest counts, retained samples and pagination together', t => {
  const {store, submit, advance} = fixture(t);
  const page = opts => store.execute('page',opts).value;
  const {id} = submit('A','one','first').value;
  assert.equal(page({}).total,1);
  for (let i=0;i<8;i++) submit('B'+i);
  for (let i=0;i<5;i++) submit('A','one','latest'+i);
  const {items,group,samples,products,total} = page({mode:'events',focus:id,product:'Vision'});
  assert.equal(total,13);
  assert.equal(items.length,8);
  assert.equal(items[0].count,6);
  assert.equal(group.count,6);
  assert.equal(samples.length,5);
  assert.equal(products[0].groups,9);
  assert.equal(products[0].count,14);
  assert.equal(items[5].code,'B7');
  assert.equal(items[0].message,samples[0].message);
  assert.equal(items[0].id+':'+items[0].sample,samples[0].eventId);
  assert.ok(items.every(row=>!('detail' in row)));
  assert.equal(page({mode:'events',page:1}).items.length,5);
  assert.equal(page({mode:'events',q:'LATEST'}).total,5);
  assert.equal(page({q:'LATEST'}).total,1);
  assert.equal(page({product:'Other'}).total,0);
  assert.equal(page({q:'%'}).total,0);
  assert.equal(page({quick:true,q:'vision'}).items.length,4);
  assert.equal(page({sort:'count',asc:true,page:10}).items[0].id,id);
  advance(30*86400000);
  assert.equal(page({focus:id}).group,null);
  assert.deepEqual(page({focus:id}).samples,[]);
  assert.equal(page({mode:'events'}).total,0);
  for (const body of [{q:1},{q:'a'.repeat(161)},{state:'closed'},{focus:'bad'},{page:-1},{sort:'seq'},{matches:[1]}])
    assert.equal(store.execute('page',body).status,400);
});

test('resolving a recurrence requires reading its new sequence, even at the same millisecond', t => {
  const {store,submit} = fixture(t);
  const {id} = submit('A').value;
  const page = state => store.execute('page',{state,focus:id}).value;
  const resolve = {id,seq:page('open').group.seq,resolved:true};
  assert.equal(store.execute('status',resolve).ok,true);
  assert.equal(page('resolved').total,1);
  assert.equal(page('open').total,0);
  assert.equal(store.execute('status',{...resolve,resolved:false}).ok,true);
  assert.equal(page('open').total,1);
  store.execute('status',resolve);
  submit('A');
  assert.equal(store.execute('status',resolve).status,409);
  assert.equal(page('open').group.resolved,0);
  assert.equal(page('resolved').total,0);
  assert.equal(store.execute('status',{...resolve,resolved:1}).status,400);
});

test('historical tool bindings are explicit, durable and reject stale reassignments', t => {
  const {store,storage,submit} = fixture(t);
  submit('A');
  const bind = {product:'Vision',tool:'t1',previous:''};
  const find = (matches,s=store) => s.execute('page',{q:'renamed',matches}).value;
  assert.equal(find(['t1']).total,0);
  assert.equal(store.execute('bind',bind).ok,true);
  assert.equal(find(['t1'],new Reports({storage})).total,1);
  assert.equal(store.execute('bind',{...bind,tool:'t2'}).status,409);
  assert.equal(find(['t2']).total,0);
  assert.equal(store.execute('catalog').value.items[0].tool,'t1');
  assert.equal(store.execute('bind',{...bind,previous:'t1',tool:''}).ok,true);
  assert.equal(find(['t1']).total,0);
  assert.equal(store.execute('bind',{...bind,tool:'a:b'}).status,400);
});

test('report version accepts the tool library limit including build suffixes', t => {
  const {store} = fixture(t);
  const send = version => store.execute('submit',{source:'a',body:{product:'A',version,code:'B',message:'C'}});
  for (const version of ['1'.repeat(32),'1'.repeat(33),'1'.repeat(43),'2026.12.21-rc.1+build.ef291013e2b5'])
    assert.equal(send(version).ok,true);
  const rejected = send('1'.repeat(44));
  assert.equal(rejected.status,422);
  assert.match(rejected.error,/version.*43/);
});

test('a failed update rolls back the archived sample, group and quota together', (t) => {
  const { db, submit, events, list } = fixture(t);
  submit('A');
  const before = events();
  db.exec("CREATE TRIGGER fail BEFORE UPDATE ON reports BEGIN SELECT RAISE(ABORT,'failure'); END");
  assert.throws(() => submit('A'), /failure/);
  assert.deepEqual(events(), before);
  assert.equal(list()[0].count, 1);
  assert.equal(db.prepare("SELECT n FROM report_limits WHERE k='day'").get().n, 1);
});

test('individual samples expire at 30 days while a recently updated group keeps its lifetime count', (t) => {
  const { db, store, submit, advance, list, events, history } = fixture(t);
  const { id } = submit('A').value;
  advance(29 * 86400000);
  submit('A', 'one', '新样本');
  advance(86400000 - 1);
  assert.equal(history(id).length, 2);
  advance(1);
  assert.deepEqual(events().map((e) => e.message), ['新样本']);
  assert.equal(history(id).length, 1);
  assert.ok(store.execute('prune').ok);
  assert.equal(db.prepare('SELECT count(*) AS n FROM report_history').get().n, 0);
  assert.equal(list()[0].count, 2);
  advance(29 * 86400000);
  assert.deepEqual(history(id), []);
  const next = submit('A').value;
  assert.notEqual(next.id, id);
  assert.equal(next.count, 1);
});

test('150 groups store at most 750 real samples, with no orphan history after eviction', (t) => {
  const { db, submit, advance, events, history } = fixture(t);
  let oldest;
  for (let i = 0; i < 150; i++) {
    for (let n = 0; n < 6; n++) {
      const result = submit('ERR' + i);
      assert.ok(result.ok);
      oldest ??= result.value.id;
    }
    advance(60000);
  }
  assert.equal(events().length, 750);
  assert.equal(db.prepare('SELECT count(*) AS n FROM report_history').get().n, 600);
  assert.ok(submit('NEXT').ok);
  assert.deepEqual(history(oldest), []);
  assert.equal(events().length, 746);
  assert.equal(db.prepare('SELECT count(*) AS n FROM report_history').get().n, 596);
});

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

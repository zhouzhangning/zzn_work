import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier !== 'cloudflare:workers') return next(specifier, context);
    const stub = 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(stub) };
  },
});
const { OrbitReader } = await import('../cloud/reader.mjs');
hook.deregister();

function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const storage = {
    sql: {
      exec(query, ...params) {
        const values = params.map((v) => v instanceof ArrayBuffer ? new Uint8Array(v) : v);
        const rows = db.prepare(query).all(...values);
        return { toArray: () => rows, [Symbol.iterator]: () => rows.values() };
      },
    },
    transactionSync(action) {
      db.exec('BEGIN');
      try {
        const result = action();
        db.exec('COMMIT');
        return result;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
  const open = () => new OrbitReader({ storage }, {});
  const reader = open();
  reader.put('uid', 'owner');
  return { open, reader };
}

const state = {
  read: [], saved: [], later: [], less: [], pins: [], follow: [], custom: [], req: {}, notes: {},
  cols: [0, 1, 2, 3, 4, 5],
  prefs: { section: 'all', topic: '', layout: 'list', source: '', type: '', who: '', q: '', view: '' },
};
const feed = (i, settings) => ({
  info: { id: 's' + i, name: '订阅' + i, url: 'https://example.com/' + i },
  settings: { topic: 1, keywords: '', freq: '每日', ...settings },
});
const full = () => Array.from({ length: 50 }, (_, i) => feed(i));
const id = (i) => 'i' + String(i).padStart(32, '0');
const items = (n) => Array.from({ length: n }, (_, i) => ({
  id: id(i), title: '文章' + i, orig: '文章' + i, url: 'https://example.com/story/' + i,
  published: Date.now() - i,
}));

test('stopping keeps a slot, removal frees it and retains only referenced articles', async (t) => {
  const { reader } = fixture(t);
  reader.save({ version: 0, state, updates: full() });
  reader.write('s0', items(6));
  reader.save({ version: 1, state, updates: [feed(0, { stopped: true })] });
  assert.throws(() => reader.save({ version: 2, state, updates: [feed(50)] }), { status: 422 });
  const marked = {
    ...state, saved: [id(0)], later: [id(1)], pins: [id(2)],
    notes: { [id(3)]: '保留笔记' }, req: { [id(4)]: 'news' + id(4) },
    prefs: { ...state.prefs, source: 's0|s1' },
  };
  reader.save({ version: 2, state: marked, updates: [feed(50), feed(0, { gone: true })] });
  const view = reader.view();
  assert.equal(view.sources.s0, undefined);
  assert.equal(view.state.prefs.source, 's1');
  assert.equal(view.state.notes[id(3)], '保留笔记');
  assert.equal(view.state.req[id(4)], 'news' + id(4));
  assert.deepEqual(view.blocks.map((item) => item.id), items(5).map((item) => item.id));
  assert.equal(view.list.find((entry) => entry.id === view.blocks[0].paths[0][0]).name, '订阅0');
  const request = (uid) => reader.fetch(new Request('https://test/api/reader?usage=1', {
    headers: { 'X-Reader-Uid': uid },
  }));
  assert.equal((await request('other')).status, 403);
  const usage = await (await request('owner')).json();
  assert.ok(usage.bytes > 0);
  assert.deepEqual(usage, { sources: 50, limit: 50, articles: 5, bytes: usage.bytes });
  assert.equal(reader.save({ version: 3, state }).contentChanged, true);
  assert.deepEqual(reader.read('@retired'), []);
  assert.deepEqual(reader.view().blocks, []);
});

test('discovery skips both matching IDs and matching titles from retired sources', async (t) => {
  const { reader } = fixture(t);
  const marked = { ...state, saved: [id(0)] };
  reader.save({ version: 0, state: marked, updates: [feed(0)] });
  reader.write('s0', items(1));
  reader.save({ version: 1, state: marked, updates: [feed(0, { gone: true })] });
  const now = Date.now();
  reader.put('discover-limit', { fetches: Array(30).fill(now), times: {} });
  const cache = items(3);
  cache[0].title = 'same ID';
  cache[1].title = ' 文章0 ';
  reader.write('@pool', cache.map((item) => ({
    at: now, feed: 'bair', item: { ...item, paths: [['bair', item.url]] },
  })));
  assert.deepEqual((await reader.discover()).items.map((item) => item.id), [id(2)]);
  assert.deepEqual((await reader.discover()).items, []);
});

test('existing cleared feeds at capacity migrate once without losing annotations', (t) => {
  const { reader, open } = fixture(t);
  reader.save({ version: 0, state: { ...state, notes: { [id(0)]: '旧笔记' } }, updates: full() });
  reader.write('s0', items(2));
  for (const source of reader.sources()) {
    source.settings.gone = true;
    reader.saveFeed(source);
  }
  const upgraded = open();
  assert.equal(upgraded.usage().sources, 0);
  assert.equal(upgraded.view().blocks.length, 1);
  const version = upgraded.view().version;
  assert.equal(open().view().version, version);
  upgraded.save({ version, state: upgraded.view().state, updates: [feed(51)] });
  assert.equal(upgraded.view().state.notes[id(0)], '旧笔记');
  assert.equal(upgraded.usage().sources, 1);
});

test('state-only polls omit all articles and a concurrent feed refresh still reaches the writer', (t) => {
  const { reader } = fixture(t);
  reader.save({ version: 0, state, updates: [feed(0)] });
  reader.write('s0', items(400));
  const first = reader.view();
  const poll = (version) => reader.view(String(first.seq), String(first.feedSeq), String(version));
  const saved = reader.save({ version: first.version, state: { ...state, read: [id(0)] } });
  assert.equal(poll(saved.version).same, true);
  const delta = poll(first.version);
  assert.equal(delta.stateOnly, true);
  assert.deepEqual(delta.state.read, [id(0)]);
  assert.equal(delta.blocks, undefined);
  assert.equal(reader.view(String(first.seq)).blocks.length, 400);
  reader.write('s0', items(401));
  reader.tick();
  const next = reader.save({ version: saved.version, state });
  assert.equal(poll(next.version).blocks.length, 401);
});

test('read-only details show the saved note without controls or local progress writes', (t) => {
  const { reader } = fixture(t);
  reader.save({ version: 0, state: { ...state, notes: { [id(0)]: '私人记录' } }, updates: [feed(0)] });
  reader.write('s0', items(1));
  const source = readFileSync(new URL('../cloud/ui/reader.js', import.meta.url), 'utf8')
    .replace(/    bar,\r?\n    view,/, '    details, hydrate, S, bar, view,');
  const target = { addEventListener() {} };
  let writable = false, html = '';
  const note = {};
  const create = runInNewContext(source + '\ncreateReader', {
    window: target, document: target, dialog: target, icons: {}, labels: {}, navicons: {},
    L: String, E: String, ReaderPolicy: {}, canUse: (_, level) => level !== 2 || writable,
    picture: () => '', modal: (_, body, footer) => { html = body + footer; }, $: () => note,
    URL, structuredClone, render() {}, clearTimeout() {}, setTimeout() {}, actor: 'owner',
  });
  const ui = create({ catalog: [], tags: ['A', 'B'] }, {});
  ui.hydrate(reader.view());
  ui.details(ui.S().blocks[0]);
  assert.match(html, /仅查看/);
  assert.match(html, /私人记录/);
  assert.doesNotMatch(html, /textarea|标为未读|收藏/);
  assert.match(ui.status(), /仅查看/);
  assert.equal(ui.S().read.length, 0);
  writable = true;
  ui.details(ui.S().blocks[0]);
  assert.match(html, /textarea/);
  note.oninput({ target: { value: '新记录' } });
  assert.equal(ui.S().notes[id(0)], '新记录');
  assert.equal(ui.S().read.length, 1);
});

import { discoveryTitle, sections, interests, shuffle, sample, keyTitle } from './reader-policy.mjs';
import { DurableObject } from 'cloudflare:workers';
import {
  allowed,
  backoff,
  catalog,
  fetchFeed,
  hour,
  localDate,
  normalize,
  periods,
  publicUrl,
  tags,
} from './feed.mjs';
import { Problem, requireThat } from './team.mjs';
const encode = new TextEncoder();
const listById = new Map(catalog.map((s) => [s.id, s]));
const sourceKey = (k) =>
  typeof k === 'string' && /^[a-z][a-zA-Z0-9]{0,48}$/.test(k) && !Object.hasOwn(Object.prototype, k);
const itemKey = (k) => typeof k === 'string' && /^i[\da-f]{32}$/.test(k);
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function str(value, max = 150) {
  requireThat(typeof value === 'string' && value.length <= max);
  return value.trim();
}
function ids(a, test, max = 10500) {
  requireThat(Array.isArray(a) && a.length <= max && a.every(test));
  return [...new Set(a)];
}
function order(a) {
  const v = ids(a, (x) => Number.isInteger(x) && tags[x], 6);
  requireThat(v.length === 6);
  return v;
}
function rule(x) {
  requireThat(obj(x) && sections.includes(x.section) && ['digest', 'list', 'cols'].includes(x.layout));
  requireThat(x.source === '' || (typeof x.source === 'string' && x.source.split('|').every(sourceKey)));
  requireThat(x.topic === '' || (typeof x.topic === 'string' && /^[0-5]$/.test(x.topic)));
  return {
    section: x.section,
    layout: x.layout,
    source: str(x.source, 3000),
    topic: x.topic,
    type: str(x.type, 30),
    who: str(x.who, 100),
    time: [1, 7, 30].includes(x.time) ? x.time : 0,
    q: str(x.q, 250),
    sort: x.sort === 'rank' ? 'rank' : 'time',
    unread: !!x.unread,
    count: [3, 6, 9].includes(x.count) ? x.count : 3,
    showTags: x.showTags !== false,
    showChannels: x.showChannels !== false,
    view: str(x.view, 50),
  };
}
function cleanState(x) {
  requireThat(obj(x) && obj(x.notes) && obj(x.req) && Array.isArray(x.custom) && x.custom.length <= 40);
  const a = {
    read: ids(x.read, itemKey),
    unreadIds: ids(x.unreadIds || [], itemKey),
    saved: ids(x.saved, itemKey, 1500),
    later: ids(x.later ?? [], itemKey, 1500),
    interests: str(x.interests ?? interests, 250),
    collapse: x.collapse !== false,
    calendar: x.calendar === true,
    layouts: {},
    positions: {},

    less: ids(x.less, itemKey),
    pins: ids(x.pins, itemKey, 100),
    follow: ids(x.follow, (v) => typeof v === 'string' && v.length <= 100, 300),
    allAuthors: !!x.allAuthors,
    notes: {},
    req: {},
    prefs: rule(x.prefs),
    cols: order(x.cols),
    custom: x.custom.map((c) => {
      requireThat(obj(c) && /^[a-z\d]{5,40}$/.test(c.id));
      return { id: str(c.id, 40), name: str(c.name, 22), cols: order(c.cols), q: rule(c.q) };
    }),
  };
  for (const k of sections) {
    const layout = x.layouts?.[k];
    if (['digest', 'list', 'cols'].includes(layout)) a.layouts[k] = layout;
  }
  for (const k of [...sections, ...a.custom.map((c) => c.id)])
    if (itemKey(x.positions?.[k])) a.positions[k] = x.positions[k];
  for (const [k, v] of Object.entries(x.notes)) {
    requireThat(itemKey(k));
    if (v) a.notes[k] = str(v, 4000);
  }
  for (const [k, v] of Object.entries(x.req)) {
    requireThat(itemKey(k) && /^[a-z\d]{1,60}$/.test(v));
    a.req[k] = str(v, 60);
  }
  requireThat(
    encode.encode(JSON.stringify(a)).length <= 600000,
    413,
    '阅读状态过大，请先导出记录并精简笔记。',
  );
  return a;
}
const emptyFeed = () => ({
  checked: 0,
  success: 0,
  error: '',
  failures: 0,
  etag: '',
  modified: '',
  next: 0,
});
function definition(k, data, c, prior, env) {
  requireThat(sourceKey(k) && obj(data) && obj(c) && k === data.id);
  const preset = listById.get(k);
  const url = preset?.url || prior?.url || publicUrl(data.url);
  const local = prior?.local ?? (!preset && data.type === 'XML');
  requireThat(
    (url || local) && (!prior || local || prior.url === data.url),
    422,
    '请使用公开的 HTTPS 地址。',
  );
  requireThat(Number.isInteger(c.topic) && tags[c.topic] && Object.hasOwn(periods, c.freq));
  const name = str(data.name, 80);
  requireThat(name);
  const paused = !!(c.paused || c.stopped || c.gone);
  const source = preset || {
    id: k,
    type: local ? 'XML' : url.endsWith('.atom') ? 'Atom' : 'RSS',
    sub: '自定义来源',
    color: '#6050d8',
    tip: local ? '本地文件只导入一次。' : '仅抓取允许清单中的公开订阅。',
  };
  const wait = !local && !allowed(url, env);
  const a = {
    ...source,
    url: local ? '本地 XML 文件' : url,
    local,
    name,
    topic: c.topic,
    settings: {
      topic: c.topic,
      keywords: str(c.keywords, 240),
      freq: local ? '手动' : c.freq,
      hide: !!(c.hide || c.stopped || c.gone),
      paused,
      stopped: !!c.stopped,
      gone: !!c.gone,
      beforeHide: !!c.beforeHide,
      wait,
    },
  };
  return a;
}
function initialFeed(s, env) {
  const c = { topic: s.topic, keywords: '', freq: '每 2 小时' };
  return { ...definition(s.id, s, c, null, env), ...emptyFeed(), next: Date.now() };
}
function protectedIds(p) {
  return new Set([
    ...(p?.saved || []),
    ...(p?.later || []),
    ...(p?.pins || []),
    ...Object.keys(p?.notes || {}),
    ...Object.keys(p?.req || {}),
  ]);
}
function merged(feeds) {
  const all = new Map();
  for (const { source: s, items } of feeds) {
    for (const x of items) {
      const k = s.id,
        found = all.get(x.id);
      if (found) {
        found.paths.push([k, x.url]);
        if (/[\u4E00-\u9fff]/.test(x.title) && !/[\u4E00-\u9fff]/.test(found.title))
          found.title = x.title;
        if (!found.desc && x.desc) found.desc = x.desc;
        if (!found.author && x.author) found.author = x.author;
        if (!found.topics.includes(s.topic)) found.topics.push(s.topic);
        continue;
      }
      const time = x.published ? localDate(x.published) : '时间未知';
      const topics = [s.topic];
      const words = x.orig + ' ' + x.title;
      if (/robot|具身|机器人|视觉质检|人形/i.test(words)) topics.push(3);
      if (/arxiv|research|评估|论文|研究/i.test(words)) topics.push(2);
      if (/github|copilot|agent|codex|\bSDK\b|代码|开发|智能体/i.test(words)) topics.push(1);
      all.set(x.id, {
        id: x.id,
        time,
        historical: !!x.historical,
        published: x.published,
        paths: [[k, x.url]],
        topics: [...new Set(topics)],
        title: x.title,
        orig: x.orig,
        kind: x.kind,
        author: x.author,
        desc: x.desc,
        guid: x.guid,
      });
    }
  }
  return [...all.values()].sort((a, b) => b.published - a.published);
}
function keep(items, old, p, now = Date.now()) {
  const protect = protectedIds(p),
    m = new Map();
  const history = new Map(old.map((x) => [x.id, x.historical]));
  for (const x of [...items, ...old])
    if (!m.has(x.id)) m.set(x.id, { ...x, historical: history.get(x.id) ?? x.historical });
  let n = 0;
  return [...m.values()]
    .sort((a, b) => b.published - a.published)
    .filter((x) => {
      if (protect.has(x.id)) return true;
      if (n >= 160 || (n >= 5 && x.published <= now - 90 * 24 * hour)) return false;
      n++;
      return true;
    });
}
export class OrbitReader extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.run = (q, ...a) => ctx.storage.sql.exec(q, ...a);
    this.run('CREATE TABLE IF NOT EXISTS reader(k TEXT PRIMARY KEY,v TEXT NOT NULL)');
    this.run('CREATE TABLE IF NOT EXISTS feed(id TEXT PRIMARY KEY,source TEXT NOT NULL)');
    this.run('CREATE TABLE IF NOT EXISTS articles(id TEXT,part INTEGER,data BLOB,PRIMARY KEY(id,part))');
    // Old clients kept cleared feeds in the live table, consuming the quota forever.
    const retired = this.sources().filter((s) => s.settings.gone === true);
    if (retired.length) ctx.storage.transactionSync(() => {
      const state = this.get('user');
      this.archive(retired, state);
      if (state) this.put('user', state);
      this.put('version', this.get('version', 0) + 1);
      this.tick();
    });
  }
  get(k, fallback = null) {
    const row = this.run('SELECT v FROM reader WHERE k=?', k).toArray()[0];
    return row ? JSON.parse(row.v) : fallback;
  }
  put(k, v) {
    this.run('INSERT OR REPLACE INTO reader VALUES(?,?)', k, JSON.stringify(v));
  }
  saveFeed(s) {
    this.run(
      'INSERT INTO feed VALUES(?,?) ON CONFLICT(id) DO UPDATE SET source=excluded.source',
      s.id,
      JSON.stringify(s),
    );
  }
  sources() {
    return this.run('SELECT source FROM feed ORDER BY rowid')
      .toArray()
      .map((x) => JSON.parse(x.source))
      .sort((a, b) => Number(['best', 'lp'].includes(a.id)) - Number(['best', 'lp'].includes(b.id)));
  }
  read(k) {
    const decoder = new TextDecoder();
    let text = '';
    for (const r of this.run('SELECT data FROM articles WHERE id=? ORDER BY part', k))
      text += decoder.decode(r.data, { stream: true });
    return text ? JSON.parse(text + decoder.decode()) : [];
  }
  write(k, x) {
    this.run('DELETE FROM articles WHERE id=?', k);
    const bytes = encode.encode(JSON.stringify(x));
    for (let i = 0; i < bytes.length; i += 380000)
      this.run('INSERT INTO articles VALUES(?,?,?)', k, i, bytes.slice(i, i + 380000).buffer);
  }
  // A removed source keeps only the attribution of still-referenced articles.
  // Its settings, endpoint and unreferenced history no longer occupy storage.
  archive(removed, state) {
    const keep = protectedIds(state);
    const previous = this.read('@retired');
    const retained = [];
    const known = new Set();
    const append = (source, items) => {
      const rows = items.filter((item) => keep.has(item.id) && !known.has(item.id));
      if (!rows.length) return;
      for (const item of rows) known.add(item.id);
      retained.push({ source, items: rows });
    };
    for (const { source, items } of previous) append(source, items);
    if (!removed.length && previous.every((entry, i) => entry.items.length === retained[i]?.items.length))
      return false;
    const keys = new Set(removed.map((s) => s.id));
    for (const { id, topic, name, color } of removed) {
      append({ topic, name, color }, this.read(id));
      this.run('DELETE FROM articles WHERE id=?', id);
      this.run('DELETE FROM feed WHERE id=?', id);
    }
    if (state && keys.size)
      for (const rule of [state.prefs, ...(state.custom || []).map((x) => x.q)])
        if (rule?.source) rule.source = rule.source.split('|').filter((id) => !keys.has(id)).join('|');
    if (retained.length) this.write('@retired', retained);
    else this.run('DELETE FROM articles WHERE id=?', '@retired');
    return true;
  }
  usage() {
    const sources = this.sources();
    const ids = new Set();
    const count = (items) => { for (const item of items) ids.add(item.id); };
    for (const source of sources) count(this.read(source.id));
    for (const group of this.read('@retired')) count(group.items);
    count(this.read('@discover'));
    const { bytes } = this.run(`
      SELECT COALESCE((SELECT SUM(length(data)) FROM articles), 0)
           + COALESCE((SELECT SUM(length(CAST(source AS BLOB))) FROM feed), 0)
           + COALESCE((SELECT SUM(length(CAST(v AS BLOB))) FROM reader), 0) AS bytes
    `).toArray()[0];
    return { sources: sources.length, articles: ids.size, bytes, limit: 50 };
  }
  tick(content = true) {
    const seq = this.get('seq', 0) + 1;
    this.put('seq', seq);
    if (content) this.put('feedSeq', seq);
  }
  view(since, feed, stateVersion) {
    const seq = this.get('seq', 0),
      version = this.get('version', 0);
    if (String(seq) === since) return { seq, same: true };
    const feedSeq = this.get('feedSeq', 0);
    if (String(feedSeq) === feed) {
      if (String(version) === stateVersion) return { seq, same: true };
      return { seq, version, feedSeq, stateOnly: true, initialized: !!this.get('uid'), state: this.get('user') };
    }
    const records = this.sources(),
      sources = {},
      list = [];
    const blocks = merged(
      records.map((s) => {
        const { settings, etag, modified, next, failures, success, checked, error, lastNew, ...info } =
          s;
        list.push(info);
        sources[s.id] = { ...settings, error, failures, success, checked, next, lastNew: lastNew || 0 };
        return { source: s, items: this.read(s.id) };
      }),
    );
    const known = new Set(blocks.map((t) => t.id));
    for (const { source, items } of this.read('@retired')) {
      const unique = items.filter((item) => !known.has(item.id));
      if (!unique.length) continue;
      const info = { ...source, id: '@retired' + list.length, retired: true };
      list.push(info);
      for (const item of merged([{ source: info, items: unique }])) {
        known.add(item.id);
        blocks.push({ ...item, retired: true });
      }
    }
    for (const item of this.read('@discover')) if (!known.has(item.id)) blocks.push(item);
    return {
      seq,
      feedSeq,
      version,
      initialized: !!this.get('uid'),
      list,
      sources,
      blocks,
      state: this.get('user'),
      now: Date.now(),
    };
  }

  // Explicit opt-in only. Adding a bundle never changes existing feed choices.
  async addBundle(x) {
    const ids = { robot: ['ieee', 'nvidia', 'arxivRo'], people: ['fb', 'pod'] };
    requireThat(typeof x.name === 'string' && Object.hasOwn(ids, x.name));
    const added = this.ctx.storage.transactionSync(() => {
      const existing = new Set(this.sources().map((s) => s.id));
      const missing = ids[x.name].filter((id) => !existing.has(id));
      requireThat(existing.size + missing.length <= 50, 422, '这些订阅会超过 50 个来源的上限。');
      for (const k of missing) {
        const s = initialFeed(listById.get(k), this.env);
        s.settings.hide = true;
        s.settings.freq = '每日';
        this.saveFeed(s);
      }
      if (missing.length) this.tick();
      return missing.length;
    });
    if (added) await this.schedule();
    return { added };
  }
  // Recommendations are isolated from subscription storage. Only trusted
  // directory IDs can trigger a request, never a URL supplied by the client.
  async discover() {
    const now = Date.now(),
      used = new Set(this.sources().map((s) => s.id));
    const choices = shuffle(catalog.filter((s) => !used.has(s.id)));
    if (!choices.length)
      return { items: [], reason: '已订阅或停用目录中的全部来源，可检查订阅更新或随机回顾。' };
    const { fetches, times } = this.get('discover-limit', { fetches: [], times: {} });
    const recent = fetches.filter((t) => t > now - hour);
    const available = choices.filter((s) => !(times[s.id] > now - 15 * 60000));
    const focused = available.find((s) =>
      [
        'bair',
        'arxivAi',
        'arxivRo',
        'techcrunch',
        'ieee',
        'github',
        'nvidia',
        'hf',
        'deepmind',
        'claude',
        'openai',
        'gh',
      ].includes(s.id),
    );
    if (focused) available.unshift(...available.splice(available.indexOf(focused), 1));
    const fetchable = available.slice(0, Math.min(2, Math.max(0, 30 - recent.length)));
    for (const s of fetchable) {
      recent.push(now);
      times[s.id] = now;
    }
    if (fetchable.length) this.put('discover-limit', { fetches: recent, times });
    const results = await Promise.all(
      fetchable.map(async (s) => {
        try {
          return { s, items: (await fetchFeed(s, this.env)).items };
        } catch {
          return null;
        }
      }),
    );
    return this.ctx.storage.transactionSync(() => {
      const sources = this.sources(),
        newIds = new Set(sources.map((s) => s.id));
      const cache = this.read('@pool').filter((t) => !newIds.has(t.feed) && t.at > now - 6 * hour);
      const candidates = [];
      for (const result of results) {
        if (!result || newIds.has(result.s.id)) continue;
        const { s, items } = result;
        for (const item of merged([{ source: s, items }])) {
          const title = discoveryTitle(item);
          if (title) candidates.push({ ...item, title, explore: true, historical: false });
        }
      }
      const prior = this.read('@discover');
      const ban = new Set(prior.map(keyTitle));
      const bannedIds = new Set(prior.map((t) => t.id));
      const exclude = (items) => {
        for (const t of items) {
          ban.add(keyTitle(t));
          bannedIds.add(t.id);
        }
      };
      for (const source of sources) exclude(this.read(source.id));
      for (const group of this.read('@retired')) exclude(group.items);
      const pool = new Map();
      for (const item of [...candidates, ...cache.map((t) => t.item)]) {
        if (
          !bannedIds.has(item.id) &&
          !ban.has(keyTitle(item)) &&
          item.published <= Date.now() &&
          !pool.has(item.id)
        )
          pool.set(item.id, item);
      }
      const draw = sample([...pool.values()]);
      const protectedKeys = protectedIds(this.get('user'));
      if (draw.length) {
        let n = 0;
        this.write(
          '@discover',
          [...draw, ...prior].filter((t) => protectedKeys.has(t.id) || n++ < 240),
        );
        this.tick();
      }
      const fetched = new Set(candidates.map((t) => t.id));
      const dates = new Map(cache.map((t) => [t.item.id, t.at]));
      for (const item of draw) pool.delete(item.id);
      this.write(
        '@pool',
        [...pool.values()].slice(0, 300).map((item) => ({
          item,
          feed: item.paths[0][0],
          at: fetched.has(item.id) ? now : dates.get(item.id),
        })),
      );
      return {
        items: draw,
        live: draw.some((t) => fetched.has(t.id)),
        reason: draw.length
          ? ''
          : fetchable.length && results.every((t) => !t)
            ? '本次来源暂时不可用，可以重试或随机回顾。'
            : fetchable.length
              ? '本次没有找到新文章，可以再换一批。'
              : '当前已看完可用的随机内容，请稍后再试或随机回顾。',
      };
    });
  }

  scheduled(s) {
    return !s.local && !s.settings.paused && !s.settings.wait && s.next > 0;
  }
  async schedule() {
    const next = this.sources()
      .filter((s) => this.scheduled(s))
      .sort((a, b) => a.next - b.next)[0];
    if (next) await this.ctx.storage.setAlarm(Math.max(next.next, Date.now() + 450));
    else await this.ctx.storage.deleteAlarm();
  }
  async preview(x) {
    const url = publicUrl(x.url),
      s = catalog.find((t) => t.url === url) || { id: 'custom', url };
    requireThat(allowed(url, this.env), 422, '该来源尚未通过校验。');
    const now = Date.now(),
      history = this.get('previews', []).filter((t) => t > now - hour);
    requireThat(history.length < 50, 429, '预览次数过多，请稍后再试。');
    this.put('previews', [...history, now]);
    const result = await fetchFeed(s, this.env);
    const ticket = crypto.randomUUID();
    this.put('preview', { ticket, url, time: now, items: result.items.slice(0, 5) });
    return {
      ticket,
      items: result.items
        .slice(0, 5)
        .map((t) => ({ title: t.title, time: t.published ? localDate(t.published) : '时间未知' })),
    };
  }

  save(x, local) {
    const version = this.get('version', 0);
    requireThat(version === x.version, 409, '其他设备已更新信息中心。请刷新后核对。');
    const priorState = this.get('user');
    // Keep V2-only fields when an older open tab saves its V1 state.
    const state = cleanState(obj(x.state) && priorState ? { ...priorState, ...x.state } : x.state);
    const updates = x.updates || [];
    requireThat(Array.isArray(updates) && updates.length <= 50);
    const table = new Map(updates.length ? this.sources().map((s) => [s.id, s]) : []);
    const removals = [];
    // Free slots before processing additions, even when replacing a source at the cap.
    for (const change of updates) {
      requireThat(obj(change) && obj(change.info) && obj(change.settings));
      requireThat(change.settings.gone == null || typeof change.settings.gone === 'boolean');
      if (!change.settings.gone) continue;
      const k = change.info.id;
      requireThat(sourceKey(k));
      if (table.has(k)) removals.push(table.get(k));
      table.delete(k);
    }
    const keep = protectedIds(state);
    const prune = [...protectedIds(priorState)].some((id) => !keep.has(id));
    const archived = (removals.length || prune) && this.archive(removals, state);
    this.put('user', state);
    for (const change of updates) {
      if (change.settings.gone) continue;
      const k = change.info.id,
        prior = table.get(k);
      const info = definition(k, change.info, change.settings, prior, this.env);
      const s = { ...(prior || emptyFeed()), ...info },
        cfg = s.settings;
      requireThat(
        ![...table.values()].some((v) => v.id !== k && !s.local && v.url === s.url),
        409,
        '该地址已订阅，请调整已有来源。',
      );
      requireThat(!catalog.some((t) => t.url === s.url && t.id !== k));
      requireThat(prior || table.size < 50, 422, '每个账号最多管理 50 个来源。');
      if (s.local && !prior) {
        requireThat(local?.length && x.local.id === k);
        this.write(k, local);
        s.checked = s.success = Date.now();
      } else if (!s.local && !cfg.wait && !cfg.paused) {
        if (!prior || prior.settings.paused || prior.settings.wait || prior.settings.freq !== cfg.freq) {
          s.next = Date.now();
          if (!prior && change.ticket) {
            const preview = this.get('preview');
            if (
              preview &&
              preview.ticket === change.ticket &&
              preview.time > Date.now() - 600000 &&
              preview.url === s.url
            ) {
              this.write(k, preview.items);
              s.success = preview.time;
            }
          }
        }
      } else s.next = 0;
      if (!prior) {
        const discovered = this.read('@discover');
        const protectedSet = protectedIds(state);
        const rest = discovered.filter((t) => t.paths[0][0] !== s.id || protectedSet.has(t.id));
        if (discovered.length !== rest.length) this.write('@discover', rest);
      }
      this.saveFeed(s);
      table.set(k, s);
    }
    this.put('version', version + 1);
    const contentChanged = updates.length > 0 || archived;
    this.tick(contentChanged);
    return { version: version + 1, contentChanged };
  }
  async fetch(request) {
    try {
      const uid = request.headers.get('X-Reader-Uid');
      requireThat(uid && (!this.get('uid') || this.get('uid') === uid), 403);
      if (request.method === 'GET') {
        const q = new URL(request.url).searchParams;
        if (q.get('usage') === '1') return Response.json(this.usage());
        return Response.json(this.view(q.get('since'), q.get('feed'), q.get('version')));
      }
      requireThat(request.method === 'POST', 405);
      requireThat(
        Number(request.headers.get('Content-Length')) > 0 &&
          Number(request.headers.get('Content-Length')) <= 850000,
        413,
        '内容超过保存上限。请先导出并精简内容。',
      );
      requireThat(request.headers.get('Content-Type')?.split(';')[0] === 'application/json', 400);
      const x = await request.json().catch(() => null);
      requireThat(obj(x), 400);
      const reply = data => Response.json(data,{headers:{'X-Orbit-Operation':x.op}});
      if (x.op === 'setup') {
        if (!this.get('uid')) {
          this.ctx.storage.transactionSync(() => {
            this.put('uid', uid);
            if (x.starters !== false)
              for (const source of catalog.slice(0, 8)) this.saveFeed(initialFeed(source, this.env));
            this.tick();
          });
        }
        await this.schedule();
        return reply(this.view(null));
      }
      requireThat(this.get('uid'), 409, '请先启用信息中心。');
      if (x.op === 'bundle') return reply(await this.addBundle(x));
      if (x.op === 'discover') return reply(await this.discover());
      if (x.op === 'preview') return reply(await this.preview(x));
      if (x.op === 'sync') {
        const now = Date.now();
        let queued = 0;
        this.ctx.storage.transactionSync(() => {
          for (const row of this.sources()) {
            if (
              (x.id && row.id !== x.id) ||
              row.settings.paused ||
              row.settings.wait ||
              row.local ||
              row.checked > now - 60000
            )
              continue;
            row.next = now;
            this.saveFeed(row);
            queued++;
          }
          if (queued) this.tick();
        });
        await this.schedule();
        return reply({ queued });
      }
      requireThat(x.op === 'save', 400);
      let imported = null;
      if (x.local) {
        requireThat(
          obj(x.local) &&
            Array.isArray(x.local.items) &&
            x.local.items.length <= 50 &&
            x.local.items.every(obj),
        );
        imported = await normalize(
          x.local.items.map((t) => ({ title: t.title, url: t.url, date: t.date })),
          'import',
        );
      }
      const result = this.ctx.storage.transactionSync(() => this.save(x, imported));
      if (x.updates?.length) await this.schedule();
      return reply(result);
    } catch (e) {
      if (e instanceof Problem) return Response.json({ error: e.message }, { status: e.status });
      throw e;
    }
  }
  // One feed per alarm. Never hold a transaction while waiting on the publisher.
  async alarm() {
    const uid = this.get('uid');
    if (!uid) return;
    if (uid !== 'u0') {
      const access = await this.env.SPACES.getByName('org-v2').organization('readerEnabled', { uid });
      if (!access.ok || !access.value.active) {
        await this.ctx.storage.setAlarm(Date.now() + 6 * hour);
        return;
      }
    }
    const s = this.sources()
      .filter((t) => this.scheduled(t) && t.next <= Date.now())
      .sort((a, b) => a.next - b.next)[0];
    if (s) {
      const start = Date.now();
      // A future alarm also allows recovery if a parser is interrupted.
      await this.ctx.storage.setAlarm(start + 15 * 60000);
      let result,
        error = '';
      try {
        result = await fetchFeed(s, this.env, s);
      } catch (e) {
        error = e instanceof Problem ? e.message : '读取失败，稍后重试。';
      }
      this.ctx.storage.transactionSync(() => {
        const live = this.sources().find((t) => t.id === s.id);
        if (!live || !this.scheduled(live) || live.url !== s.url || live.next > start) return;
        const now = Date.now();
        live.checked = now;
        live.error = error;
        const freq = periods[live.settings.freq];
        if (error) {
          live.failures++;
          live.next = freq ? now + backoff(live.failures) : 0;
        } else {
          if (!result.unchanged) {
            const old = this.read(s.id);
            const items = keep(result.items, old, this.get('user'), now);
            const ids = new Set(old.map((t) => t.id));
            if (items.some((t) => !ids.has(t.id))) live.lastNew = now;
            if (JSON.stringify(items) !== JSON.stringify(old)) this.write(s.id, items);
            live.modified = result.modified;
            live.etag = result.etag;
          }
          live.success = now;
          live.failures = 0;
          live.next = freq ? now + freq : 0;
        }
        this.saveFeed(live);
        this.tick();
      });
    }
    await this.schedule();
  }
}

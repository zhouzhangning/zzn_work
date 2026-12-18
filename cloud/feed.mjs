import { SaxesParser } from 'saxes';
import directory from './reader-catalog.json' with { type: 'json' };
import { Problem, requireThat } from './team.mjs';
export const { catalog, tags } = directory;
export const hour = 3600000;
const minute = 60000,
  maxSize = 3 * 1024 * 1024;
const cap = (s, n) =>
  String(s ?? '')
    .replace(/[\x00-\x1F\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
const plain = (s, n) =>
  cap(
    String(s ?? '')
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<[^>]{0,512}>/g, ' ')
      .replace(
        /&(amp|gt|lt|quot|apos|nbsp|#8217|#039);/gi,
        (_, k) =>
          ({ amp: '&', gt: '>', lt: '<', quot: '"', apos: "'", nbsp: ' ', '#8217': '’', '#039': "'" })[
            k
          ] || ' ',
      ),
    n,
  );
export function publicUrl(input) {
  try {
    if (typeof input !== 'string' || input.length > 1500) return '';
    const u = new URL(input);
    if (
      u.protocol !== 'https:' ||
      u.port ||
      u.username ||
      u.password ||
      !u.hostname.includes('.') ||
      !/[a-z]{2,}$/i.test(u.hostname) ||
      /(^|\.)(localhost|internal|home|local|test|invalid|lan|intranet|arpa)$/i.test(u.hostname)
    )
      return '';
    u.hash = '';
    return u.href;
  } catch {
    return '';
  }
}
// The object never fetches arbitrary imported links or follows unverified redirects.
export function allowed(url, env = {}) {
  const target = publicUrl(url);
  if (!target) return false;
  return (
    catalog.some((s) => s.url === target) ||
    /^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/releases\.atom$/.test(target) ||
    String(env.READER_URLS || '')
      .split(/\s+/)
      .some((a) => a === target)
  );
}
function canonical(url) {
  const u = new URL(url);
  if (['blog.github.com', 'github.blog'].includes(u.hostname))
    u.pathname = u.pathname.replace(/\/$/, '');
  for (const k of [...u.searchParams.keys()])
    if (/^(utm_\w+|fbclid|gclid)$/i.test(k)) u.searchParams.delete(k);
  if (/^(www\.)?arxiv.org$/.test(u.hostname) && u.pathname.startsWith('/abs/'))
    return 'paper:' + u.pathname.slice(5).replace(/v\d+$/, '');
  const tweet = /^\/[^/]+\/status\/(\d+)/.exec(u.pathname);
  if (tweet && /^(www\.)?(x|twitter)\.com$/.test(u.hostname)) return 'post:' + tweet[1];
  return u.href;
}
export function localDate(stamp) {
  return new Date(stamp + 8 * hour).toISOString().slice(0, 16).replace('T', ' ');
}
function identity(l) {
  return l.kind === '播客' ? 'pod:' + l.author + '|' + l.guid : canonical(l.url);
}
async function itemId(l) {
  const code = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity(l)));
  return (
    'i' + Array.from(new Uint8Array(code).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
  );
}
export async function normalize(input, source, now = Date.now()) {
  const rows = new Map();
  for (const x of input) {
    const url = publicUrl(x.url),
      orig = plain(x.title, 340);
    if (!orig || !url) continue;
    let published = Date.parse(x.date);
    if (!Number.isFinite(published) || published < 0) published = 0;
    if (published > now + 2 * 24 * hour) continue;
    const author = cap(x.author, 100),
      guid = cap(x.guid, 220);
    const kind =
      source === 'pod' || source === 'fb'
        ? source === 'pod'
          ? '播客'
          : '人物'
        : source.startsWith('arxiv') || url.startsWith('https://arxiv.org/abs/')
          ? '论文'
          : source === 'github' || url.includes('/releases/tag/')
            ? '版本'
            : ['gh', 'claudelog', 'openai'].includes(source)
              ? '公告'
              : ['lp', 'best'].includes(source)
                ? '精选'
                : '文章';
    if (kind === '播客' && (!guid || !author)) continue;
    const title =
      orig.includes(' / ') && /[\u3400-\u9fff]/.test(orig.split(' / ')[0]) ? orig.split(' / ')[0] : orig;
    const desc = plain(x.desc, 340);
    const item = {
      url,
      title,
      orig,
      kind,
      published,
      historical: !published || published < now - 24 * hour,
      author,
      guid: kind === '播客' || kind === '人物' ? guid : '',
      desc: desc === orig ? '' : desc,
    };
    const key = identity(item);
    if (!rows.has(key) || rows.get(key).published < published) rows.set(key, item);
  }
  const results = Array.from(rows.values())
    .sort((a, b) => b.published - a.published)
    .slice(0, 100);
  for (const l of results) l.id = await itemId(l);
  return results;
}
export function parseXml(body) {
  requireThat(
    typeof body === 'string' && body.length <= maxSize && !/<!DOCTYPE|<!ENTITY/i.test(body),
    422,
    '不支持此 XML 声明或文件过大。',
  );
  const xml = new SaxesParser({ xmlns: false }),
    result = [],
    stack = [];
  let root = '',
    row,
    field = '',
    text = '',
    level = 0;
  const add = (s) => {
    if (field && text.length < 2400) text += s.slice(0, 2400 - text.length);
  };
  xml.on('text', add);
  xml.on('cdata', add);
  xml.on('opentag', (tag) => {
    let n = tag.name.toLowerCase().split(':').at(-1);
    stack.push(n);
    if (stack.length === 1) root = n;
    requireThat(stack.length < 52, 422, 'XML 层级过深。');
    if (!row && ['item', 'entry'].includes(n) && stack.length < 5) {
      row = {};
      level = stack.length;
      return;
    }
    if (!row || stack.length !== level + 1) return;
    if (n === 'link') {
      const { href, rel } = tag.attributes;
      if (href && (!rel || rel === 'alternate')) row.link = href;
      if (href) return;
    }
    if (
      [
        'title',
        'link',
        'guid',
        'pubdate',
        'updated',
        'published',
        'date',
        'description',
        'summary',
        'encoded',
        'content',
      ].includes(n)
    ) {
      field = n;
      text = '';
    }
  });
  xml.on('closetag', () => {
    if (row && stack.length === level + 1 && field) {
      if (!row[field]) row[field] = text.trim();
      field = '';
      text = '';
    }
    if (row && stack.length === level) {
      if (result.length < 2500)
        result.push({
          title: row.title,
          url: row.link || row.guid,
          date: row.published || row.pubdate || row.date || row.updated,
          desc: row.description || row.summary || row.content || row.encoded,
        });
      row = null;
    }
    stack.pop();
  });
  try {
    xml.write(body.replace(/^\uFEFF/, '')).close();
  } catch {
    throw new Problem(422, '订阅格式错误，请确认返回的是完整的 RSS 或 Atom。');
  }
  requireThat(['feed', 'rss', 'rdf'].includes(root), 422, '该地址没有返回 RSS 或 Atom。');
  return result;
}
function parsePeople(id, body) {
  let doc;
  try {
    doc = JSON.parse(body);
  } catch {
    throw new Problem(422, '人物来源格式发生变化。');
  }
  if (id === 'fb' && Array.isArray(doc?.x))
    return doc.x
      .slice(0, 100)
      .flatMap((p) =>
        (Array.isArray(p.tweets) ? p.tweets : [])
          .slice(0, 10)
          .map((t) => ({
            author: p.name || p.handle,
            url: t.url,
            title: t.text,
            date: t.createdAt,
            guid: t.id,
          })),
      );
  if (id === 'pod' && Array.isArray(doc?.podcasts))
    return doc.podcasts
      .slice(0, 120)
      .map((t) => ({ author: t.name, url: t.url, title: t.title, date: t.publishedAt, guid: t.guid }));
  throw new Problem(422, '上游内容结构发生变化。');
}
async function readBody(r) {
  const reader = r.body.getReader(),
    decoder = new TextDecoder();
  let total = 0,
    body = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      requireThat(total <= maxSize, 413, '订阅文件超过 3 MiB。');
      body += decoder.decode(value, { stream: true });
    }
    return body + decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
  }
}
export async function fetchFeed(s, env, old = {}, send = fetch) {
  requireThat(allowed(s.url, env), 422, '该地址尚未加入允许清单。可导入本地 XML 文件。');
  const headers = {
    Accept:
      'application/rss+xml, application/atom+xml, application/xml, application/json, text/xml, */*;q=0.5',
    'User-Agent': 'OrbitFeedReader/1.0 (+https://zznw.pages.dev)',
  };
  if (old.etag) headers['If-None-Match'] = old.etag;
  if (old.modified) headers['If-Modified-Since'] = old.modified;
  const signal = AbortSignal.timeout(9500);
  try {
    const target =
      s.url === 'https://github.blog/changelog/feed/'
        ? 'https://blog.github.com/changelog/feed/'
        : s.url;
    const response = await send(target, { method: 'GET', headers, redirect: 'manual', signal });
    if (response.status === 304 && old.success) return { unchanged: true };
    requireThat(
      response.status === 200 && response.body,
      502,
      '上游返回 HTTP ' + response.status + '，将保留旧内容。',
    );
    const body = await readBody(response);
    const data = ['pod', 'fb'].includes(s.id) ? parsePeople(s.id, body) : parseXml(body);
    const items = await normalize(data, s.id);
    requireThat(items.length, 422, '本次无有效条目，保留上一次内容。');
    return {
      items,
      etag: cap(response.headers.get('etag'), 350),
      modified: cap(response.headers.get('last-modified'), 80),
    };
  } catch (e) {
    if (e instanceof Problem) throw e;
    throw new Problem(502, signal.aborted ? '上游响应超时。' : '暂时无法读取该来源。');
  }
}
export const periods = {
  每小时: hour,
  '每 2 小时': 2 * hour,
  '每 6 小时': 6 * hour,
  每日: 24 * hour,
  手动: 0,
};
export function backoff(failures) {
  return [15 * minute, hour, 6 * hour][Math.min(2, failures - 1)];
}

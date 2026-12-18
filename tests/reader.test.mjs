import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  allowed,
  catalog,
  fetchFeed,
  hour,
  normalize,
  parseXml,
  publicUrl,
  backoff,
  localDate,
} from '../cloud/feed.mjs';

const now = Date.parse('2026-12-18T20:30:00Z');
const item = { title: 'Example', url: 'https://example.com/a', date: new Date(now).toISOString() };

test('only the verified directory, scoped release feeds and configured URLs are fetched', async () => {
  assert.equal(catalog.length, 20);
  for (const s of catalog) assert.ok(allowed(s.url), s.id);
  for (const url of [
    'https://localhost/a',
    'https://127.0.0.1',
    'file:///test',
    'http://example.com',
    'https://reader:private@example.com/',
    'https://[::1]/',
    'https://example.com:3000/feed',
    'https://abc.internal/',
  ])
    assert.equal(publicUrl(url), '');
  for (const url of [
    'https://example.com/feed',
    'https://github.com/user/repo/releases.atom?target=other',
    'https://github.com/user/repo/issues.atom',
    'https://github.com.example.com/repo/releases.atom',
  ])
    assert.equal(allowed(url), false);
  assert.ok(allowed('https://github.com/username/repo/releases.atom'));
  assert.ok(allowed('https://example.com/feed', { READER_URLS: 'https://example.com/feed' }));
  let requested = false;
  await assert.rejects(
    fetchFeed({ url: 'https://example.com/feed' }, {}, {}, () => {
      requested = true;
    }),
    /允许清单/,
  );
  assert.equal(requested, false);
});
test('RSS, Atom, HTML summaries, canonical URLs, invalid dates and Beijing day boundaries', async () => {
  const rss = parseXml(
    `<rss><channel><item><title>新文章 / Original</title><description><![CDATA[<b>summary</b>]]></description><pubDate>Fri, 18 Dec 2026 18:00:00 GMT</pubDate><link>https://example.com/a?utm_source=tag</link></item></channel></rss>`,
  );
  const atom = parseXml(
    `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Original</title><link rel="self" href="https://example.com/feed"/><link href="https://example.com/a"/><published>2026-12-18T17:00:00Z</published></entry></feed>`,
  );
  const rows = await normalize(
    [...rss, ...atom, { title: 'unsafe', url: 'javascript:void()' }],
    'custom',
    now,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, '新文章');
  assert.equal(rows[0].desc, 'summary');
  assert.equal(rows[0].historical, false);
  assert.equal(localDate(rows[0].published), '2026-12-19 02:00');
  assert.equal((await normalize([item], 'any', now + 25 * hour))[0].historical, true);
  const variants = await normalize(
    ['1', '2'].map((v) => ({ ...item, url: 'https://arxiv.org/abs/1234.01234v' + v })),
    'arxivAi',
    now,
  );
  assert.equal(variants.length, 1);
  const pods = await normalize(
    ['1', '2'].map((guid) => ({ ...item, guid, author: 'A' })),
    'pod',
    now,
  );
  assert.equal(pods.length, 2);
  for (const t of ['<feed>', '<html/>', '<!DOCTYPE rss><rss/>', '<rss>' + '<a>'.repeat(52)])
    assert.throws(() => parseXml(t));
});
test('conditional refresh, redirects, empty results and backoff protect prior content', async () => {
  const old = { etag: '"test"', success: 1 };
  const github = catalog.find((s) => s.id === 'gh');
  const result = await fetchFeed(github, {}, old, async (url, options) => {
    assert.equal(url, 'https://blog.github.com/changelog/feed/');
    assert.equal(options.headers['If-None-Match'], old.etag);
    assert.equal(options.redirect, 'manual');
    return new Response(null, { status: 304 });
  });
  assert.ok(result.unchanged);
  await assert.rejects(
    fetchFeed(github, {}, old, async () => new Response('<rss/>')),
    /无有效/,
  );
  await assert.rejects(
    fetchFeed(github, {}, old, async () => new Response('', { status: 301 })),
    /301/,
  );
  assert.deepEqual([1, 2, 3, 4].map(backoff), [hour / 4, hour, 6 * hour, 6 * hour]);
});

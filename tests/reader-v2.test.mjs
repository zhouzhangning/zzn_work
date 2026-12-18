import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  discoveryTitle,
  groupStories,
  sample,
  rank,
  calendarRank,
  keyTitle,
  headline,
  hit,
  keywords,
  interests,
} from '../cloud/reader-policy.mjs';

const hour = 3600000,
  now = Date.parse('2026-12-19T00:42:00+08:00');
const article = (i, key = 'gh', hours = 1, title = 'Item ' + i) => ({
  id: i,
  title,
  paths: [[key, 'https://example.com/' + i]],
  published: now - hours * hour,
});
const offer = (t) => ({ item: t, key: t.paths[0][0], pin: false, match: hit(t, keywords(interests)) });
test('calendar fallback retains old daily limits and respects Beijing midnight', () => {
  const pool = Array.from({ length: 20 }, (_, i) => offer(article(i, 's' + (i % 5), 2)));
  assert.equal(calendarRank(pool, now).length, 12);
  assert.equal(
    calendarRank(
      pool.map((x) => ({ ...x, key: 'one' })),
      now,
    ).length,
    3,
  );
  pool.push(offer(article(41, 'yes', 0.5)), offer(article(42, 'wait', -0.01)));
  assert.deepEqual(
    calendarRank(pool, now).map((t) => t.id),
    [41],
  );
});
test('rolling picks stay useful at midnight, respect quotas and omit future or stale entries', () => {
  const pool = Array.from({ length: 8 }, (_, i) => article(i, 'k' + i, i + 2))
    .concat([
      article(30, 'k9', -0.8),
      article(31, 'robot', 32, 'Robotics and vision'),
      article(32, 'agent', 30, 'MCP for workflows'),
      article(33, 'gone', 172, 'robot control'),
      article(34, 'yet', -48, 'Copilot'),
    ])
    .map(offer);
  const a = rank(pool, now);
  assert.deepEqual(
    a.map((t) => t.id),
    [0, 1, 2, 3, 4, 5, 31, 32],
  );
  const b = rank(pool, now + hour);
  assert.equal(b.length, 8);
  assert.equal(b[0].id, 30);
  assert.equal(rank([offer(article(1, 'k', 0.5))], now).length, 1);
  assert.deepEqual(rank([], now), []);
});
test('aggregation, repeated titles, Copilot and channel count do not dominate', () => {
  const rows = [
    article(0, 'gh', 1, 'Copilot API'),
    article(1, 'lp', 2, 'Copilot API'),
    article(2, 'claude', 3, 'Copilot tools'),
    article(3, 'hf', 1, 'Copilot test'),
    article(4, 'best', 1),
    article(5, 'best', 3),
    article(6, 'bair', 1),
    article(7, 'bair', 2),
    article(8, 'bair', 3),
  ];
  const result = rank(rows.map(offer), now);
  assert.equal(result.filter((t) => headline(t).includes('copilot')).length, 2);
  assert.equal(result.filter((t) => t.paths[0][0] === 'best').length, 1);
  assert.equal(result.filter((t) => t.paths[0][0] === 'bair').length, 2);
  const once = article(10, 'k', 2);
  once.paths.push(['lp', 'https://example.com']);
  assert.equal(rank([offer(once), offer(article(11, 'z', 1))], now)[0].id, 11);
});
test('random reading rotates sources, excludes shown titles and never duplicates a batch', () => {
  const pool = Array.from({ length: 30 }, (_, i) => article(i, 's' + (i % 4)));
  pool.push(article(39, 'extra'));
  pool.push(article(40, 'extra', 1, 'ITEM  1'));
  const a = sample(pool, new Set(), () => 0.6);
  assert.equal(a.length, 6);
  assert.equal(new Set(a.slice(0, 5).map((t) => t.paths[0][0])).size, 5);
  const seen = new Set(a.map(keyTitle));
  const b = sample(pool, seen, () => 0.6);
  assert.equal(b.length, 6);
  assert.ok(b.every((t) => !seen.has(keyTitle(t))));
  assert.deepEqual(sample(a, seen), []);
  assert.equal(sample([pool[1], pool.at(-1)]).length, 1);
  assert.equal(sample([pool[0]]).length, 1);
});
test('similar headings fold without sharing article state and unrelated numbers stay independent', () => {
  const a = article(1, 'a', 2, 'Alpha update'),
    b = article(2, 'other', 12, '  ALPHA  UPDATE ');
  const c = article(3, 'a', 1, '发布 270 条新消息，最高 1 亿，研究领域'),
    d = article(4, 'a', 1, '发布 270 条新消息，最高 1 亿，工程领域'),
    e = article(5, 'b', 1, '发布 270 条新消息，最高 1 亿，新闻领域'),
    f = article(6, 'a', 2, '发布 270 条新消息，最高 1 亿，计算领域');
  const { kept, groups } = groupStories([a, b, c, d, e, f]);
  assert.deepEqual(kept, [a, c, e, f]);
  assert.deepEqual(groups.get(c.id), [c, d]);
  assert.deepEqual(groups.get(a.id), [a, b]);
});

test('directory discovery removes link-only posts, prerelease noise and unrelated headlines', () => {
  assert.equal(discoveryTitle(article(1, 'github', 0, 'rust-v1.1-alpha.4')), '');
  assert.equal(discoveryTitle(article(1, 'github', 0, '1.12.0')), '1.12.0');
  assert.equal(discoveryTitle(article(2, 'fb', 0, 'Watch on YouTube: https://example.com/foo')), '');
  assert.equal(
    discoveryTitle(article(3, 'fb', 0, 'Robot control https://example.com/post')),
    'Robot control',
  );
  assert.equal(discoveryTitle(article(4, 'xiaohu', 0, '足球赛季')), '');
});

// Shared by the Worker, the browser bundle and the reader regression tests.
export const interests = 'Copilot, Codex, MCP, Claude Code, 评估, 评测, evalua, benchmark';
export const sections = ['picks', 'all', 'later', 'saved', 'people'];
export const batchSize = 6;
const hour = 3600000;
export function headline(t) {
  return (t.title + ' ' + (t.orig || '')).toLowerCase();
}
export function keyTitle(t) {
  return t.title.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}
export function keywords(text) {
  return String(text ?? '')
    .split(/[,，、]/)
    .map((x) => x.trim())
    .filter(Boolean);
}
export function hit(t, terms) {
  const text = headline(t);
  return terms.find((x) => text.includes(x.toLowerCase())) || '';
}
// Calendar mode retains the former 12-item limit. Apply filters before capping.
export function calendarRank(pool, now) {
  const midnight = Math.floor((now + 8 * hour) / (24 * hour)) * 24 * hour - 8 * hour;
  const eligible = pool.filter((x) => x.item.published <= now);
  const today = eligible.filter((x) => x.item.published >= midnight);
  const score = (x) =>
    100 * Number(!!x.pin) + 10 * Number(!!x.match) + 2 * Number(x.item.paths.length > 1);
  const list = (today.length ? today : eligible).sort(
    (a, b) => score(b) - score(a) || b.item.published - a.item.published,
  );
  const counts = new Map(),
    taken = new Set(),
    out = [];
  for (let round = 0; round < 3; round++) {
    for (const { item, key } of list) {
      const count = counts.get(key) || 0;
      if (taken.has(item.id) || count > round) continue;
      taken.add(item.id);
      counts.set(key, count + 1);
      out.push(item);
      if (out.length === 12) return out;
    }
  }
  return out;
}
export function rank(pool, now) {
  const chosen = [],
    counts = new Map(),
    used = new Set();
  let copilot = 0;
  const take = (x) => {
    const { item, key } = x;
    const n = counts.get(key) || 0;
    if (n >= (x.aggregate ? 1 : 2) || used.has(x.title) || (x.copilot && copilot >= 2)) return false;
    used.add(x.title);
    counts.set(key, n + 1);
    if (x.copilot) copilot++;
    chosen.push(item);
    return true;
  };
  const list = pool
    .filter((x) => x.item.published > now - 7 * 24 * hour && x.item.published <= now)
    .map((x) => ({
      ...x,
      title: keyTitle(x.item),
      aggregate: ['lp', 'best'].includes(x.key),
      copilot: headline(x.item).includes('copilot'),
    }));
  const recent = list
    .filter((x) => x.item.published > now - 24 * hour)
    .sort(
      (a, b) =>
        Number(b.pin) - Number(a.pin) ||
        Number(!!b.match) - Number(!!a.match) ||
        Number(a.aggregate) - Number(b.aggregate) ||
        b.item.published - a.item.published,
    );
  for (const round of [0, 1]) {
    for (const x of recent) {
      if (chosen.length === 6) break;
      if (round || !counts.has(x.key)) take(x);
    }
  }
  const older = list
    .filter((x) => x.item.published <= now - 24 * hour)
    .sort((a, b) => Number(b.pin) - Number(a.pin) || b.item.published - a.item.published);
  for (const qualifies of [
    (x) => /robot|机器人|具身|视觉质检/i.test(headline(x.item)),
    (x) => x.pin || x.match,
  ]) {
    older.find((x) => qualifies(x) && take(x));
  }
  return chosen;
}
// Fisher-Yates with an injectable RNG for deterministic tests.
export function shuffle(input, rng = Math.random) {
  const values = [...input];
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}
export function sample(items, skip = new Set(), rng = Math.random) {
  const groups = new Map(),
    used = new Set(skip),
    picked = [];
  for (const t of shuffle(items, rng)) {
    const k = t.paths[0][0],
      name = keyTitle(t);
    if (used.has(name)) continue;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  const order = shuffle(groups.values(), rng);
  for (let n = 0; n < batchSize; n++) {
    for (const group of order) {
      while (group.length) {
        const t = group.pop(),
          name = keyTitle(t);
        if (used.has(name)) continue;
        used.add(name);
        picked.push(t);
        break;
      }
      if (picked.length === batchSize) return picked;
    }
  }
  return picked;
}
// Never merge IDs or read state. Similar events must also agree on the source,
// a narrow publication window and two distinct numeric anchors.
function anchors(t) {
  const tokens = [...new Set(keyTitle(t).match(/\d+(?:\.\d+)?/g) || [])];
  if (tokens.length < 2 || !t.published) return '';
  return t.paths[0][0] + '|' + tokens.sort().join(',');
}
function grams(s) {
  const chars = s.replace(/[^\p{Letter}\p{Number}]/gu, '').slice(0, 300);
  const set = new Set();
  for (let i = 0; i < chars.length - 1; i++) set.add(chars.slice(i, i + 2));
  return set;
}
function similar(a, b) {
  if (Math.abs(a.published - b.published) > 10 * 60000) return false;
  const aa = grams(keyTitle(a)),
    bb = grams(keyTitle(b));
  let count = 0;
  for (const k of aa) if (bb.has(k)) count++;
  return count >= 6 && count / Math.min(aa.size, bb.size) >= 0.32;
}
export function groupStories(rows) {
  const byTitle = new Map(),
    byEvent = new Map(),
    groups = new Map(),
    kept = [];
  for (const t of rows) {
    const name = keyTitle(t),
      key = anchors(t);
    const prior = byTitle.get(name) || (key && byEvent.get(key)?.find((r) => similar(r, t)));
    if (prior) {
      if (!groups.has(prior.id)) groups.set(prior.id, [prior]);
      groups.get(prior.id).push(t);
      byTitle.set(name, prior);
    } else {
      kept.push(t);
      byTitle.set(name, t);
      if (key) {
        const bucket = byEvent.get(key) || [];
        bucket.unshift(t);
        byEvent.set(key, bucket.slice(0, 8));
      }
    }
  }
  return { kept, groups };
}

export function discoveryTitle(t) {
  const source = t.paths[0][0];
  const title = t.title
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!title || /^watch (on )?(you ?tube|video)\b/i.test(title)) return '';
  if (source === 'github' && /(alpha|beta|preview|canary|[.-]rc\d)/i.test(title)) return '';
  if (source === 'fb' || source === 'xiaohu') {
    if (
      !/(软件|开源|模型|具身|开发|芯片|云端|服务器|显卡|机器人|编程|算力|智能体|推理|自动化|工具|视觉|大语言|人工智能|OpenAI|GPT|Claude|Codex|DeepMind|agent|github|robot|gemini|\bAI\b|\bLLM\b|inference|workflow|coding|developer|research|software)/i.test(
        title,
      )
    )
      return '';
  }
  return title;
}

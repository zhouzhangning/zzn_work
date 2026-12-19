// Infer topics from the current wording, never from a preset's original ID.
const topics = [
  '前端 网站 网页 界面 页面 样式 ui ux web website frontend front-end html css react vue',
  '架构 系统设计 模块化 architecture architectural',
  '脚本 自动脚本 script scripts scripting python py shell bash powershell ps1',
  '自动化 工控 机械 设备 plc automation',
  '安全 攻击 防护 风险 security attack',
  '设计 design',
].map(group => group.split(' '));
topics[0].push('front end');
const chinese = topics.flat().filter(word => /^\p{Script=Han}/u.test(word))
  .sort((a, b) => b.length - a.length);
const split = new RegExp('(' + chinese.join('|') + ')', 'g');
const fold = s => s.normalize('NFKC').toLowerCase();
function synonyms(term) {
  if (term === '设计' || term === 'design')
    return ['设计', 'design', '网站', '网页', '界面', 'ui', 'ux', '自动化', 'automation'];
  return topics.find(group => group.includes(term)) || [];
}

// Short English terms such as UI should not match the middle of "build".
function visible(source, normalized, term) {
  const short = /^[a-z]{1,3}$/.test(term);
  for (let i = normalized.indexOf(term); i !== -1; i = normalized.indexOf(term, i + 1)) {
    if (!short || !/[a-z]/.test(normalized.charAt(i - 1) + normalized.charAt(i + term.length)))
      return source.slice(i, i + term.length);
  }
  return '';
}

export function rankRules(rows, query) {
  const words = fold(query).trim().replace(/\bfront[\s-]+end\b/g, 'frontend')
    .replace(split, ' $1 ').split(/[\s,，。;；、/|+-]+/).filter(Boolean);
  const terms = [...new Set(words)].map(word => [word, synonyms(word)]);
  if (!terms.length) return rows.map(item => ({ item, reason: 'name', match: '' }));
  const results = [];
  for (const item of rows) {
    const name = fold(item.name), text = fold(item.text);
    const hits = { name: [], alias: [], text: [] };
    for (const [term, aliases] of terms) {
      let match = visible(item.name, name, term);
      if (match) { hits.name.push(match); continue; }
      for (const alias of aliases) if ((match = visible(item.name, name, alias))) break;
      if (match) { hits.alias.push(match); continue; }
      match = visible(item.text, text, term);
      if (match) hits.text.push(match);
    }
    const names = hits.name.length, aliases = hits.alias.length;
    const count = names + aliases + hits.text.length;
    if (!count) continue;
    const reason = names ? 'name' : aliases ? 'alias' : 'text';
    results.push({ count, names, aliases, result: { item, reason, match: hits[reason][0] } });
  }
  return results.sort((a, b) => b.count - a.count || b.names - a.names || b.aliases - a.aliases)
    .map(hit => hit.result);
}

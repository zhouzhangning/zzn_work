import { rankRules } from './rule-search.mjs';

const maxLevels = 8;

// Input is the validated account list. Keep tree metadata out of saved records.
export function ruleTree(items) {
  const children = new Map(), rows = [], byId = new Map(), heights = new Map();
  for (const item of items) {
    const parent = item.parentId || '';
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(item);
  }
  // A stable sort leaves both folders and rules in their saved order.
  for (const siblings of children.values()) {
    siblings.sort((a, b) => Number(b.folder === true) - Number(a.folder === true));
  }

  function visit(item, parent) {
    const ancestors = parent ? [...parent.ancestors, parent.item.id] : [];
    const path = parent ? parent.path + ' / ' + item.name : item.name;
    const entries = children.get(item.id) || [];
    const row = { item, depth: ancestors.length, path, ancestors, count: entries.length };
    rows.push(row);
    byId.set(item.id, row);

    let height = 1;
    for (const child of entries) height = Math.max(height, 1 + visit(child, row));
    heights.set(item.id, height);
    return height;
  }
  for (const root of children.get('') || []) visit(root);

  function parents(id) {
    // Depth is zero-based, while height includes the moving record itself.
    const height = heights.get(id) || 1;
    return rows.filter(row => row.item.id !== id && !row.ancestors.includes(id)
      && row.depth + 1 + height <= maxLevels);
  }

  const index = rows.map(({ item, path }) => ({ item, name: path, text: item.text }));
  function search(query = '') {
    return rankRules(index, query).map(({ item: row, reason, match }) => ({ item: row.item, reason, match }));
  }
  return { rows, byId, parents, search };
}

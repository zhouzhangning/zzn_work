import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleTree } from '../cloud/rule-tree.mjs';
import * as RuleGuide from '../cloud/ui/rule-guide.mjs';

const folder = (id, name, parentId = '') => ({ id, name, parentId, folder: true, text: '' });
const rule = (id, name, text, parentId) => ({ id, name, text, ...(parentId ? { parentId } : {}) });
const ids = rows => rows.map(({ item }) => item.id);

test('RuleGuide exposes the tree and preserves flat books, empty books and original entries', () => {
  assert.equal(RuleGuide.ruleTree, ruleTree);
  const empty = ruleTree([]);
  assert.deepEqual(empty.rows, []);
  assert.equal(empty.byId.size, 0);
  assert.deepEqual(empty.parents('new'), []);
  assert.deepEqual(empty.search('前端'), []);
  const items = Object.freeze([
    Object.freeze(rule('z', '部署', '保留回滚版本')),
    Object.freeze(rule('a', '页面', '核对手机布局')),
  ]);
  const tree = ruleTree(items);
  assert.deepEqual(tree.rows, items.map(item => ({
    item, depth: 0, path: item.name, ancestors: [], count: 0,
  })));
  assert.deepEqual(tree.search(''), RuleGuide.rankRules(items, ''));
  assert.deepEqual(tree.search('前端'), RuleGuide.rankRules(items, '前端'));
  assert.deepEqual(ids(tree.parents('z')), ['a']);
});

test('stable preorder handles children before parents, folder priority and ordinary rule parents', () => {
  const items = Object.freeze([
    rule('mobile', '检查清单', '窄屏布局', 'design'),
    rule('deploy', '部署', '保留回滚版本'),
    rule('design', '原型', '查看间距', 'ui'),
    folder('style', '样式', 'ui'),
    folder('ui', '界面'),
    rule('forms', '表单', '操作反馈', 'ui'),
    folder('color', '配色', 'ui'),
    folder('other', '工具'),
    rule('otherList', '检查清单', '批量改名', 'other'),
  ].map(Object.freeze));
  const original = structuredClone(items);
  const tree = ruleTree(items);
  assert.deepEqual(ids(tree.rows), ['ui','style','color','design','mobile','forms','other','otherList','deploy']);
  assert.equal(tree.byId.get('ui').count, 4);
  assert.equal(tree.byId.get('design').count, 1);
  assert.deepEqual(tree.byId.get('mobile'), {
    item: items[0], depth: 2, path: '界面 / 原型 / 检查清单', ancestors: ['ui','design'], count: 0,
  });
  for (const row of tree.rows) {
    assert.equal(tree.byId.get(row.item.id), row);
    assert.equal(row.item, items.find(item => item.id === row.item.id));
  }
  assert.deepEqual(ids(tree.parents('ui')), ['other','otherList','deploy']);
  assert.deepEqual(ids(tree.parents('design')), ['ui','style','color','forms','other','otherList','deploy']);
  assert.deepEqual(tree.parents('new'), tree.rows);
  assert.deepEqual(ids(tree.search('　 ')), ids(tree.rows));
  assert.deepEqual(items, original);
});

test('parent choices account for the deepest descendant on every branch and the eighth level', () => {
  const chain = Array.from({ length: 8 }, (_, i) => folder('d'+i, '层'+i, i ? 'd'+(i-1) : ''));
  const tree = ruleTree([...chain, folder('move', '移动'), rule('a','甲','甲项','move'),
    rule('b','乙','乙项','a'), rule('c','丙','丙项','move')]);
  assert.equal(tree.byId.get('d7').depth, 7);
  assert.deepEqual(ids(tree.parents('move')), ['d0','d1','d2','d3','d4']);
  assert.deepEqual(tree.parents('d0'), []);
  assert.ok(ids(tree.parents('new')).includes('d6'));
  assert.ok(!ids(tree.parents('new')).includes('d7'));
  assert.ok(!ids(tree.parents('a')).includes('b'));
  assert.ok(tree.parents('a').every(row => tree.byId.get(row.item.id) === row));
});

test('search combines ancestor paths, aliases, own titles and bodies without returning a synthetic item', () => {
  const items = [
    folder('ui', '网站'),
    rule('buttons', '操作区', '保留右侧间距', 'ui'),
    folder('ops', '运维'),
    rule('other', '操作区', '管理日志', 'ops'),
  ];
  const { search } = ruleTree(items);
  const first = search('前端 操作区 间距')[0];
  assert.equal(first.item, items[1]);
  assert.equal(first.item.name, '操作区');
  assert.equal(first.reason, 'name');
  assert.equal(first.match, '操作区');
  assert.deepEqual(search('前端'), [items[0], items[1]].map(item => ({ item, reason: 'alias', match: '网站' })));
  assert.deepEqual(search('间距'), [{ item: items[1], reason: 'text', match: '间距' }]);
  assert.equal(search('运维 / 操作区')[0].item, items[3]);
  assert.deepEqual(search('不存在的词'), []);
});

test('all 500 entries remain reachable across fresh trees after a rename', () => {
  const items = [folder('root','旧分类'), ...Array.from({length:499}, (_,i) => rule('r'+i,'条目'+i,'正文','root'))];
  const before = ruleTree(items);
  const after = ruleTree([{...items[0],name:'新分类'},...items.slice(1)]);
  assert.equal(before.byId.size, 500);
  assert.equal(before.search('旧分类').length, 500);
  assert.equal(after.search('旧分类').length, 0);
  assert.equal(after.byId.get('r498').path,'新分类 / 条目498');
  assert.equal(after.byId.get('root').count,499);
});

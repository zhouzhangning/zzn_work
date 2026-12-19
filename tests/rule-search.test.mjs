import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankRules } from '../cloud/rule-search.mjs';

const row = (id, name, text = '') => ({ id, name, text });
const starters = [
  row('ui', '网站 UI', '适配手机，保留原配色。'),
  row('automation', '自动化设计', '核对设备接口。'),
  row('architecture', '系统架构', '划分职责。'),
  row('script', '脚本类', '先预演，后执行。'),
  row('security', '攻击类', '只做安全复核。'),
];
const ids = (q, rows = starters) => rankRules(rows, q).map(({ item }) => item.id);

test('empty search keeps the original order, ordinary misses return no results', () => {
  assert.deepEqual(rankRules(starters, '　 '), starters.map(item => ({ item, reason: 'name', match: '' })));
  assert.deepEqual(ids('无人机'), []);
  assert.deepEqual(ids('前端', []), []);
  assert.deepEqual(ids('ui', [row('a', 'Build tools', 'guide')]), []);
});

test('bilingual queries use visible matches, synonyms and mixed-width compound words', () => {
  assert.deepEqual(rankRules(starters, '前端'), [{ item: starters[0], reason: 'alias', match: '网站' }]);
  assert.deepEqual(rankRules(starters, '手机'), [{ item: starters[0], reason: 'text', match: '手机' }]);
  assert.deepEqual(rankRules(starters, 'ｕｉ'), [{ item: starters[0], reason: 'name', match: 'UI' }]);
  assert.deepEqual(ids('设计'), ['automation', 'ui']);
  assert.deepEqual(ids('前端架构'), ['architecture', 'ui']);
  assert.deepEqual(ids('前端 架构　脚本 设计'), ['ui', 'automation', 'architecture', 'script']);
  assert.deepEqual(ids('front-end   Architecture'), ['ui', 'architecture']);
  assert.deepEqual(ids('前端', [row('a', 'Front-end'), row('b', 'Front End')]), ['a', 'b']);
  assert.deepEqual(ids('PyThOn'), ['script']);
  assert.deepEqual(ids('脚本', [row('a', 'PowerShell'), row('b', 'Scripts')]), ['a', 'b']);
});

test('term coverage outranks single hits, then title, topic, body, and insertion order', () => {
  const list = [
    row('body', '移动端', '前端检查'),
    row('topic', '网页'),
    row('named', '前端规范'),
    row('other', '前端开发'),
    row('multi', '个人开发', '前端开发和架构复核'),
    row('ui', '差旅报销', '保存发票'),
  ];
  assert.deepEqual(ids('前端 前端 架构', list), ['multi', 'named', 'other', 'topic', 'body']);
  assert.deepEqual(ids('差旅', list), ['ui']);
  assert.ok(!ids('网页', list).includes('ui'));
  assert.deepEqual(list.map(r => r.id), ['body', 'topic', 'named', 'other', 'multi', 'ui']);
});

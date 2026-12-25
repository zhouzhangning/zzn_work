// Optional browser test. Build web assets first and make Playwright available on NODE_PATH.
// The local Worker receives a random key and a fresh in-memory database on each run.
import { createTestHarness } from 'wrangler';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { signForm } from './signin.mjs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const key = randomBytes(32).toString('base64url');
const server = createTestHarness({
  workers: [{ configPath: 'wrangler.jsonc', secrets: { ORBIT_KEY: key } }],
});
let browser, page;
try {
  const { url } = await server.listen();
  const origin = url.origin;
  assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
  browser = await chromium.launch({
    executablePath: process.env.ORBIT_CHROME || undefined,
    headless: true,
  });
  page = await browser.newPage({
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    viewport: { width: 1320, height: 930 },
  });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log('Page error:', e.message);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) console.log('Response:', r.status(), new URL(r.url()).pathname);
  });
  await page.route('**/*', (r) =>
    new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
  );
  const response = await server.fetch('/session', {
    method: 'POST',
    headers: { Origin: origin },
    body: await signForm(key),
    redirect: 'manual',
  });
  assert.equal(response.status, 303, 'isolated admin login');
  const [name, value] = response.headers.get('set-cookie').split(';')[0].split('=');
  await page.context().addCookies([{ name, value, url: origin, httpOnly: true, sameSite: 'Strict' }]);

  const api = async (path, options = {}) => {
    const r = await page.request.fetch(origin + '/api/' + path, {
      ...options,
      headers: { Origin: origin, 'X-Orbit': 'personal-v1', ...options.headers },
    });
    assert.ok(r.ok(), path + ' ' + r.status());
    return r.json();
  };
  const workspace = async () => (await api('workspace')).workspace;
  const click = (a) =>
    page
      .locator('[data-a="' + a + '"]:visible')
      .first()
      .click();
  const action = (a) => page.locator('[data-life="' + a + '"]').click();
  const field = (k) => page.locator('#f [name="' + k + '"]');
  const fill = (k, v) => field(k).fill(v);
  const save = () => page.locator('#f [type=submit]').click();
  const drawer = () => page.waitForSelector('dialog[open].drawer');
  const close = () => click('close');
  const text = () => page.locator('body').innerText();

  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
  const day = (n) => new Date(Date.parse(today) + n * 86400000).toISOString().slice(0, 10);
  const prev = await api('workspace');
  const legacy = {
    id: 'oldtask',
    name: '旧任务验证',
    goal: '确认样机',
    owner: '测试员',
    c: 1,
    links: '',
    logs: [
      {
        s: 0,
        d: day(-2),
        start: day(-5),
        due: day(-1),
        node: '图纸确认',
        t: '准备装配',
        next: '试装',
        proof: '',
      },
    ],
  };
  await api('workspace', {
    method: 'PUT',
    headers: { 'X-Revision': String(prev.revision) },
    data: { version: 2, projects: [legacy], requests: [] },
  });
  await page.goto(origin + '/#tasks');
  await page.waitForSelector('[data-a=new]');
  console.log('Isolated cloud task list loaded');
  await click('new');
  await fill('name', '样件验证');
  await fill('owner', '项目负责人');
  await fill('node', '首轮检测');
  await fill('due', today);
  await fill('end', day(6));
  await fill('next', '检测样件');
  await fill('goal', '客户签字确认');
  await save();
  await drawer();
  const rootId = (await workspace()).projects.find((x) => x.name === '样件验证').id;
  const current = async () => (await workspace()).projects.find((x) => x.id === rootId).logs.at(-1);
  const log = async (a, t) => {
    await click('log:' + rootId);
    await action(a);
    await fill('t', t);
  };
  await log('advance', '首轮检测通过');
  await fill('node', '复测');
  await fill('next', '补光复测');
  await fill('due', day(3));
  await fill('follow', day(1));
  await fill('proof', 'private-result');
  await save();
  await drawer();
  assert.equal((await current()).due, day(3));
  assert.equal((await current()).nodeDone, today);
  await page.reload();
  await click('detail:' + rootId);
  await drawer();
  assert.ok((await text()).includes(day(3)));
  console.log('Create, advance, save and refresh passed');
  const panelFits = async () => {
    const measurements = await page.locator('dialog').evaluate((el) => [el.scrollWidth, el.clientWidth]);
    assert.ok(measurements[0] <= measurements[1] + 1, 'dialog fits: ' + measurements);
  };
  await log('delay', '补测');
  await fill('reason', '等待治具');
  await fill('due', day(7));
  assert.equal(await field('risk').isVisible(), true);
  await save();
  await page.waitForSelector('#error:not(:empty)');
  await field('risk').check();
  await save();
  await drawer();
  assert.equal((await current()).end, day(6));
  await click('edit:' + rootId);
  await fill('end', day(9));
  await fill('reason', '客户确认新交期');
  await save();
  await drawer();
  assert.equal((await current()).end, day(9));
  await log('wait', '等客户确认');
  await fill('dependency', '客户工艺员');
  await fill('next', '致电工艺员');
  await fill('follow', today);
  await save();
  await drawer();
  assert.equal((await current()).s, 1);
  await log('pause', '未收到确认件');
  await fill('next', '电话跟进');
  await fill('follow', day(1));
  await save();
  await drawer();
  assert.equal((await current()).s, 3);
  await page.setViewportSize({ width: 375, height: 800 });
  await click('log:' + rootId);
  await panelFits();
  assert.equal(await field('lifeAction').inputValue(), 'pause');
  await action('keep');
  await fill('t', '已恢复');
  await fill('next', '整理检测报告');
  await save();
  await drawer();
  await panelFits();
  await page.setViewportSize({ width: 1320, height: 920 });
  const review = async () => {
    await log('review', '交付报告');
    await fill('reviewer', '客户质量部');
    await fill('due', day(8));
    await field('confirm').check();
    await save();
    await drawer();
    assert.equal((await current()).phase, 'review');
  };
  await review();
  await log('reject', '需修正图纸');
  await fill('node', '整改复测');
  await fill('next', '安排复验');
  await fill('due', day(6));
  await save();
  await drawer();
  await review();
  await log('pass', '签收完成');
  await field('confirm').check();
  await save();
  await drawer();
  assert.equal((await current()).actual, today);
  assert.equal((await current()).next, '');

  page.on('dialog', (d) => d.accept());
  await click('archive:' + rootId);
  await page.waitForSelector('dialog[open]', { state: 'hidden' });
  await page.selectOption('#pf', 'archived');
  await click('detail:' + rootId);
  await click('archive:' + rootId);
  await page.waitForSelector('dialog[open]', { state: 'hidden' });
  await click('detail:' + rootId);
  await click('log:' + rootId);
  await fill('t', '补充试验');
  await fill('node', '补充验证');
  await fill('due', day(3));
  await fill('end', day(12));
  await fill('next', '准备样品');
  await save();
  await drawer();
  assert.equal((await current()).action, 'reopen');
  console.log(
    'Risk, adjustment, wait/pause, mobile resume, review, reject, acceptance, archive, reopen passed',
  );
  await close();
  await click('page:3');
  assert.doesNotMatch(await text(), /private-result/);
  assert.match(await text(), /补充试验/);
  await click('page:1');
  await page.selectOption('#pf', 'missing');
  await click('detail:oldtask');
  await click('log:oldtask');
  await action('advance');
  await fill('t', '图纸已经确认');
  await fill('nodeDone', day(-1));
  await fill('node', '样机试装');
  await fill('next', '协调装配');
  await fill('due', day(2));
  await fill('end', day(5));
  await save();
  await drawer();
  await close();
  const old = (await workspace()).projects.find((p) => p.id === 'oldtask');
  assert.equal(old.logs[0].due, day(-1));
  assert.equal(old.logs[1].nodeDone, day(-1));
  assert.equal(old.logs.at(-1).end, day(5));
  console.log('Legacy completion, deadline, report and privacy passed');
  await click('page:1');
  await click('new');
  await page.selectOption('#projectKind', 'team');
  await fill('name', '团队验收样例');
  await fill('owner', '项目负责人');
  await fill('node', '图纸确认');
  await fill('due', today);
  await fill('end', day(8));
  await fill('next', '接收图纸');
  await fill('goal', '图纸签字');
  await save();
  await drawer();
  const tlog = async () => page.locator('dialog [data-a^="log:"]').click();
  await tlog();
  await action('advance');
  await fill('t', '图纸已确认');
  await fill('node', '试验');
  await fill('next', '复测');
  await fill('due', day(4));
  await fill('follow', day(2));
  await save();
  await drawer();
  await close();
  await page.reload();
  await page.waitForSelector('[data-a=new]');
  const teamScope = page.locator('[data-a="scope:2"]:visible').first();
  if (await teamScope.count()) await teamScope.click();
  await page.locator('button.tableitem').filter({ hasText: '团队验收样例' }).click();
  await drawer();
  assert.match(await text(), /图纸已确认/);
  await tlog();
  await action('review');
  await fill('t', '提交验收');
  await fill('reviewer', '客户');
  await fill('due', day(7));
  await field('confirm').check();
  await save();
  await drawer();
  await tlog();
  await action('pass');
  await fill('t', '客户通过');
  await field('confirm').check();
  await save();
  await drawer();
  assert.match(await text(), /实际结项/);
  await close();
  await click('page:0');
  await page.waitForSelector('[data-a=new]');
  await click('theme');
  await page.setViewportSize({ width: 390, height: 840 });
  assert.equal(
    await page.evaluate(() => document.body.scrollWidth <= document.documentElement.clientWidth + 1),
    true,
  );
  await page.setViewportSize({ width: 1240, height: 850 });
  await click('page:1');
  await click('scope:1');
  await click('lang');
  await page.waitForSelector('html[lang=en]');
  await click('detail:' + rootId);
  await click('log:' + rootId);
  await action('stop');
  await fill('t', 'Stop this test project');
  await field('confirm').check();
  await save();
  await drawer();
  assert.equal((await current()).phase, 'stopped');
  await panelFits();
  console.log('Team creation, handoff to next milestone, refresh and acceptance passed');
  assert.deepEqual(errors, []);
  console.log('PASS');
} catch (e) {
  if (page) {
    console.log((await page.locator('body').innerText()).slice(-950));
  }
  throw e;
} finally {
  await browser?.close();
  await server.close();
}

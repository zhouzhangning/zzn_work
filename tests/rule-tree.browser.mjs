// Optional end-to-end check with npm run build:web and Playwright available on NODE_PATH.
// All requests stay on an isolated local Worker. No production accounts or files are used.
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
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log('Page error:', e.message);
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
  const click = (a) =>
    page
      .locator('[data-a="' + a + '"]:visible')
      .first()
      .click();
  const field = (k) => page.locator('#f [name="' + k + '"]');
  const save = () => page.locator('#f [type=submit]').click();
  const drawer = () => page.waitForSelector('dialog[open].drawer');
  const close = () => click('close');
  const text = () => page.locator('body').innerText();

  const rules = page.locator('#rbRows');
  const pick = (text) => rules.locator('.rb-row').filter({ hasText: text }).first().click();
  const nameField = page.locator('#rbName'),
    body = page.locator('#rbText');
  const done = async (label, content) => {
    await nameField.fill(label);
    if (content !== undefined) await body.fill(content);
    await click('rule:save');
    await page.waitForFunction(() => document.getElementById('rbStatus')?.textContent === '已同步');
  };
  const addChild = (type = 'new') => page.locator('.rb-add [data-a^="rule:' + type + ':"]').click();
  const goto = async () => {
    await page.goto(origin + '/#rules');
    await nameField.waitFor();
  };

  const getBook = async () => api('dev-rules', { headers: { 'X-Orbit-Account': 'u0' } });
  const parent = page.locator('#rbParent');
  const path = '网站 UI / 移动端 / 表单检查';
  const sample = '\n保留格线\n  第二行\n';
  await goto();
  const original = await body.inputValue();
  await addChild('folder');
  await done('移动端');
  await addChild();
  await done('表单检查', sample);
  await click('rule:folder');
  await done('Skill');
  await addChild();
  await done('表单检查', '技能说明');
  await click('rule:new');
  assert.equal(await parent.locator('option:checked').innerText(), 'Skill');
  await done('代码检查', '检查依赖');
  const saved = await getBook();
  assert.equal(saved.categories.length, 10);
  assert.equal(saved.categories.find((row) => row.id === 'ui').text, original);
  assert.equal(saved.categories.filter((row) => row.name === '表单检查').length, 2);
  await page.reload();
  await nameField.waitFor();
  const at = (path) => rules.getByTitle(path, { exact: true });
  await click('rule:collapse');
  assert.equal(await at(path).count(), 0);
  await page.locator('#rbFilter').fill('移动端 格线');
  assert.match(await rules.innerText(), /网站 UI \/ 移动端 \/ 表单检查/);
  assert.equal(await body.inputValue(), sample);
  await at(path).click();
  assert.equal(await page.locator('#rbFilter').inputValue(), '');
  assert.equal(await body.inputValue(), sample);
  assert.equal(await at(path).getAttribute('aria-pressed'), 'true');
  await click('rule:toggle:ui');
  assert.equal(await at(path).count(), 0);
  await click('rule:expand');
  assert.ok(await at(path).isVisible());
  await click('rule:settings');
  await drawer();
  const template = field('drTemplate');
  const opts = await template.locator('option').allTextContents();
  assert.ok(opts.includes(path) && opts.includes('Skill / 表单检查'));
  assert.ok(!opts.includes('Skill') && !opts.includes('网站 UI / 移动端'));
  await template.selectOption({ label: path });
  assert.equal(await field('drNote').inputValue(), sample);
  await close();
  await click('rule:collapse');
  await page.keyboard.press('Control+k');
  await page.locator('#query').fill('技能说明');
  await page.locator('#hits [data-a^="rule:open:"]').filter({ hasText: 'Skill / 表单检查' }).click();
  assert.equal(await body.inputValue(), '技能说明');
  assert.ok(await at('Skill / 表单检查').isVisible());
  await click('rule:expand');
  await pick('移动端');
  assert.equal(await page.locator('[data-a="rule:delete"]').count(), 0);
  assert.ok(!(await parent.locator('option').allTextContents()).includes(path));
  await parent.selectOption({ label: 'Skill' });
  await nameField.fill('终端预览');
  await page.keyboard.press('Control+s');
  const moved = 'Skill / 终端预览 / 表单检查';
  await at(moved).waitFor();
  await at(moved).click();
  assert.equal(await body.inputValue(), sample);
  await parent.selectOption({ label: 'Skill' });
  await click('rule:save');
  assert.match(await text(), /同一分类下已有/);
  assert.equal((await getBook()).revision, saved.revision + 1);
  await click('rule:cancel');
  await body.fill('字'.repeat(12001));
  assert.equal((await body.inputValue()).length, 12001);
  assert.ok(await page.locator('#rbSave').isDisabled());
  await body.fill('还没保存的草稿');
  await page.locator('#rbFilter').fill('检查依赖');
  assert.equal(await body.inputValue(), '还没保存的草稿');
  page.once('dialog', (diag) => diag.dismiss());
  await pick('代码检查');
  assert.equal(await body.inputValue(), '还没保存的草稿');
  await page.locator('#rbFilter').fill('');
  await click('rule:cancel');
  const backup = await getBook();
  page.once('dialog', (diag) => diag.accept());
  await click('rule:delete');
  await at(moved).waitFor({ state: 'detached' });
  assert.equal((await getBook()).categories.length, 9);
  await click('data');
  await click('task:rulesImport');
  await page
    .locator('#drFile')
    .setInputFiles({
      name: 'book.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    });
  await save();
  await at(moved).click();
  assert.equal(await body.inputValue(), sample);
  assert.equal((await getBook()).categories.length, 10);
  // Simulate a second device saving before this editor submits its own changes.
  const latest = await getBook();
  await body.fill('设备甲的草稿');
  const request = {
    op: 'categories',
    requestId: crypto.randomUUID(),
    revision: latest.revision,
    categories: latest.categories.map((item) =>
      item.id === 'ui' ? { ...item, name: 'UI 规范' } : item,
    ),
  };
  await api('dev-rules', { method: 'POST', headers: { 'X-Orbit-Account': 'u0' }, data: request });
  const conflict = page.waitForResponse(
    (r) => r.url().endsWith('/api/dev-rules') && r.request().method() === 'POST',
  );
  await click('rule:save');
  assert.equal((await conflict).status(), 409);
  await page.locator('.rb-page [role=alert]').waitFor();
  assert.equal(await body.inputValue(), '设备甲的草稿');
  page.once('dialog', (diag) => diag.accept());
  await click('rule:reload');
  await at('UI 规范').waitFor();
  assert.equal(await body.inputValue(), sample);
  await click('theme');
  await page.setViewportSize({ width: 390, height: 844 });
  const fits = async () =>
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= document.documentElement.clientWidth + 1),
    );
  await fits();
  await click('lang');
  await page.waitForSelector('html[lang=en]');
  await at(moved).click();
  assert.equal(await body.inputValue(), sample);
  await page.setViewportSize({ width: 320, height: 760 });
  await fits();
  await page.setViewportSize({ width: 1180, height: 820 });
  await fits();
  console.log(
    'Rule tree, moves, local search and Ctrl+K, task template, restore, conflict and layouts passed',
  );
  assert.deepEqual(errors, []);
  console.log('PASS');
} catch (e) {
  if (page) console.log((await page.locator('body').innerText()).slice(-950));
  throw e;
} finally {
  await browser?.close();
  await server.close();
}

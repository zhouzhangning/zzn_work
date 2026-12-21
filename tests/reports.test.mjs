import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createTestHarness } from 'wrangler';
import { signForm } from './signin.mjs';

const endpoint = '/ingest/v1/reports';
const report = { product: '检测工具', version: '1.0', code: 'CAM_TIMEOUT', message: '相机采集超时' };
const random = () => randomBytes(32).toString('hex');
async function app(t, token) {
  const key = random();
  const secrets = { ORBIT_KEY: key };
  if (token) secrets.ORBIT_REPORT_TOKEN = token;
  const server = createTestHarness({ workers: [{ configPath: 'wrangler.jsonc', secrets }] });
  t.after(() => server.close());
  const { url } = await server.listen();
  const post = (body, headers = {}) => server.fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json; charset=UTF-8', ...headers },
    body: typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body),
  });
  const login = async () => {
    const res = await server.fetch('/session', {
      method: 'POST', redirect: 'manual', headers: { Origin: url.origin }, body: await signForm(key),
    });
    assert.equal(res.status, 303);
    const Cookie = res.headers.get('set-cookie').split(';')[0];
    return (path = '', headers = {}) => server.fetch('/api/reports' + path, {
      method: path ? 'POST' : 'GET',
      headers: { Cookie, Origin: url.origin, 'X-Orbit': 'personal-v1', 'X-Orbit-Account': 'u0', ...headers },
      ...(path && { body: '{}' }),
    });
  };
  return { server, post, login, key };
}

test('upload key only permits bounded JSON submissions, inbox and credential require owner session', async t => {
  const token = random();
  const { post, server, login, key } = await app(t, token);
  assert.equal((await server.fetch(endpoint)).status, 405);
  assert.equal((await post(report, { Authorization: '' })).status, 401);
  assert.equal((await post(report, { Authorization: 'Bearer ' + key })).status, 401);
  for (const path of ['/api/reports', '/api/reports/key']) {
    assert.equal((await server.fetch(path, { headers: { Authorization: 'Bearer ' + token } })).status, 401);
  }
  assert.equal((await post(report, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post('{')).status, 400);
  assert.equal((await post(Uint8Array.of(0xff))).status, 400);
  assert.equal((await post('中'.repeat(2731))).status, 413);
  for (const body of [{}, [], { ...report, message: 1 }, { ...report, detail: 'password=example' },
    { ...report, detail: 'x'.repeat(2049) }, { ...report, unexpected: true }])
    assert.equal((await post(body)).status, 422);

  const owner = await login();
  assert.equal((await owner('', { 'X-Orbit-Account': 'u1' })).status, 401);
  assert.equal((await owner('/key', { Origin: 'https://example.org' })).status, 403);
  assert.deepEqual(await (await owner()).json(), { configured: true, items: [] });
  const credential = await owner('/key');
  assert.match(credential.headers.get('cache-control'), /no-store/);
  assert.equal((await credential.json()).key === token, true);
  const json = JSON.stringify(report);
  const upload = await post(json + ' '.repeat(8192 - Buffer.byteLength(json)));
  assert.equal(upload.status, 200);
  assert.deepEqual(await upload.json(), { ok: true });
  assert.equal((await post({ ...report, message: '再次超时', detail: '/home/person/app/main.js' })).status, 200);
  const result = await (await owner()).json();
  assert.equal(JSON.stringify(result).includes(token), false);
  assert.equal(result.items.length, 1);
  const [row] = result.items;
  assert.equal(row.count, 2);
  assert.equal(row.message, '再次超时');
  assert.equal(row.detail, '~/app/main.js');
  assert.equal(row.product, report.product);
  assert.ok(row.firstAt <= row.lastAt);
});

test('missing upload key disables ingestion without blocking existing workspace login', async t => {
  const { post, login } = await app(t);
  assert.equal((await post(report)).status, 503);
  const owner = await login();
  assert.equal((await owner('/key')).status, 503);
  assert.deepEqual(await (await owner()).json(), { configured: false, items: [] });
});

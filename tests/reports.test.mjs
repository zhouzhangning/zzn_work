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
    return (path = '', headers = {}, method = path === '/key' ? 'POST' : 'GET', body = {}) => server.fetch('/api/reports' + path, {
      method,
      headers: { Cookie, Origin: url.origin, 'X-Orbit': 'personal-v1', 'X-Orbit-Account': 'u0', ...headers },
      ...(method === 'POST' && { body: JSON.stringify(body) }),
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
  const unknown = '?id=' + crypto.randomUUID();
  for (const path of ['', '/key','/bind','/page','/status','?view=catalog', '?view=products', '?view=summary', '?view=events', unknown]) {
    assert.equal((await server.fetch('/api/reports' + path, { headers: { Authorization: 'Bearer ' + token } })).status, 401);
  }
  assert.equal((await post(report, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post('{')).status, 400);
  assert.equal((await post(Uint8Array.of(0xff))).status, 400);
  assert.equal((await post('中'.repeat(2731))).status, 413);
  for (const body of [{}, [], { ...report, message: 1 }, { ...report, detail: 'password=example' },
    { ...report, detail: 'x'.repeat(2049) }, { ...report, unexpected: true }])
    assert.equal((await post(body)).status, 422);

  const owner = await login();
  for (const path of ['', '?view=products', '?view=summary', '?view=events', unknown]) {
    assert.equal((await owner(path, { 'X-Orbit-Account': 'u1' })).status, 401);
    assert.equal((await owner(path, { 'X-Orbit': '' })).status, 403);
    assert.equal((await owner(path, {}, 'POST')).status, 405);
  }
  for (const query of ['?id=', '?id=bad', '?id=123&view=events', '?view=all', '?extra=1',
    '?view=events&view=events', unknown + '&id=bad', '?id=' + 'a'.repeat(200)])
    assert.equal((await owner(query)).status, 400, query);
  assert.equal((await owner('/key', { Origin: 'https://example.org' })).status, 403);
  assert.deepEqual(await (await owner()).json(), { configured: true, items: [] });
  assert.deepEqual(await (await owner(unknown)).json(), { items: [] });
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
  const { detail, ...summary } = row;
  assert.deepEqual(await (await owner('?view=summary')).json(), { configured: true, items: [summary] });
  assert.deepEqual(await (await owner('?view=products')).json(), {
    items: [{ product: report.product, groups: 1, count: 2, lastAt: row.lastAt }],
  });
  const feed = await owner('?view=events');
  assert.match(feed.headers.get('cache-control'), /no-store/);
  const { items } = await feed.json();
  assert.equal(items.length, 2);
  assert.equal(typeof items[0].eventId, 'string');
  assert.notEqual(items[0].eventId, items[1].eventId);
  assert.deepEqual(items, [
    { id: row.id, eventId: items[0].eventId, at: row.lastAt, message: row.message, legacy: false },
    { id: row.id, eventId: items[1].eventId, at: row.firstAt, message: report.message, legacy: false },
  ]);
  const history = await owner('?id=' + row.id);
  assert.match(history.headers.get('cache-control'), /no-store/);
  assert.deepEqual(await history.json(), {
    items: [{ ...items[0], detail: row.detail }, { ...items[1], detail: '' }],
  });
  const request = (path,body,headers={}) => owner(path,{'Content-Type':'application/json',...headers},'POST',body);
  for (const path of ['/page','/bind','/status']) {
    assert.equal((await owner(path)).status,405);
    assert.equal((await request(path,{}, {'X-Orbit-Account':'u1'})).status,401);
    assert.equal((await request(path,{}, {Origin:'https://example.org'})).status,403);
  }
  const page = await (await request('/page',{mode:'events',focus:row.id})).json();
  assert.equal(page.total,2);
  assert.equal(page.configured,true);
  assert.equal(page.group.count,2);
  assert.equal(page.samples[0].eventId,items[0].eventId);
  assert.equal((await request('/status',{id:row.id,seq:page.group.seq,resolved:true})).status,200);
  assert.equal((await request('/bind',{product:row.product,previous:'',tool:'a1'})).status,200);
  assert.equal((await (await owner('?view=catalog')).json()).items[0].tool,'a1');
  const resolved = await (await request('/page',{q:'new name',matches:['a1'],state:'resolved'})).json();
  assert.equal(resolved.total,1);
  assert.equal(resolved.items[0].id,row.id);
});

test('missing upload key disables ingestion without blocking existing workspace login', async t => {
  const { post, login } = await app(t);
  assert.equal((await post(report)).status, 503);
  const owner = await login();
  assert.equal((await owner('/key')).status, 503);
  assert.deepEqual(await (await owner()).json(), { configured: false, items: [] });
  assert.deepEqual(await (await owner('?view=events')).json(), { items: [] });
});

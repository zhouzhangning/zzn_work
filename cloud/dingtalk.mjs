import { Problem, requireThat } from './team.mjs';

export function configuration(env) {
  if (!env.DING_CONFIG) return null;
  try {
    const c = JSON.parse(env.DING_CONFIG);
    if (![c.appKey, c.secret, c.corpId, c.owner].every((x) => typeof x === 'string' && x.trim()))
      return null;
    if (!/^\d{1,16}$/.test(String(c.root || 1))) return null;
    return { ...c, root: String(c.root || 1), org: String(c.org || '我的组织').slice(0, 80) };
  } catch {
    return null;
  }
}
export const callback = '/auth/dingtalk/callback';
export function authorize(c, origin, state) {
  const u = new URL('https://login.dingtalk.com/oauth2/auth');
  u.search = new URLSearchParams({
    redirect_uri: origin + callback,
    response_type: 'code',
    client_id: c.appKey,
    scope: 'openid',
    state,
    prompt: 'consent',
    corpId: c.corpId,
  }).toString();
  return u.href;
}
async function json(url, data, headers = {}) {
  try {
    const response = await fetch(url, {
      method: data ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: data ? JSON.stringify(data) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    const doc = await response.json();
    if (!response.ok || doc.errcode) throw new Error();
    return doc;
  } catch {
    throw new Problem(502, '钉钉接口暂不可用，请检查应用凭据、通讯录权限和网络访问范围。');
  }
}
const modern = (path, data, headers) => json('https://api.dingtalk.com/v1.0/' + path, data, headers);
async function legacy(token, path, data) {
  const doc = await json(
    'https://oapi.dingtalk.com/topapi/' + path + '?access_token=' + encodeURIComponent(token),
    data,
  );
  requireThat(doc.errcode === 0 && doc.result != null, 502, '钉钉未返回完整结果。');
  return doc.result;
}
export async function appToken(c) {
  const { accessToken } = await modern('oauth2/accessToken', { appKey: c.appKey, appSecret: c.secret });
  requireThat(accessToken, 502, '无法取得企业授权。');
  return accessToken;
}
export async function identify(c, code) {
  const { accessToken } = await modern('oauth2/userAccessToken', {
    clientId: c.appKey,
    clientSecret: c.secret,
    code,
    grantType: 'authorization_code',
  });
  requireThat(accessToken, 403);
  const { unionId } = await modern('contact/users/me', null, {
    'x-acs-dingtalk-access-token': accessToken,
  });
  requireThat(typeof unionId === 'string' && unionId, 403);
  const token = await appToken(c);
  const { userid } = await legacy(token, 'user/getbyunionid', { unionid: unionId });
  requireThat(userid, 403, '该身份不属于本企业。');
  const m = await legacy(token, 'v2/user/get', { userid, language: 'zh_CN' });
  requireThat(
    m.userid === userid && m.unionid === unionId && m.active !== false,
    403,
    '未能确认在职的企业身份。',
  );
  return {
    external: userid,
    union: unionId,
    name: String(m.name || '成员').slice(0, 100),
    corp: c.corpId,
    groups: (m.dept_id_list || []).map(String),
  };
}
export function beginSync(c) {
  return {
    org: c.org,
    created: Date.now(),
    queue: [{ id: c.root, stage: 'children', cursor: 0 }],
    depts: [{ name: c.root === '1' ? '公司总部' : '授权部门', external: c.root, parent: '' }],
    users: [],
  };
}
// Work on a private staging copy across alarms. Never publish a partial page.
export async function advance(job, token, call = legacy) {
  const people = new Map(job.users.map((u) => [u.external, u]));
  const known = new Set(job.depts.map((d) => d.external));
  for (let n = 0; n < 15 && job.queue.length; n++) {
    const q = job.queue[0],
      dept_id = Number(q.id);
    requireThat(Number.isSafeInteger(dept_id), 422);
    if (q.stage === 'children') {
      const children = await call(token, 'v2/department/listsub', { dept_id, language: 'zh_CN' });
      requireThat(Array.isArray(children), 502);
      for (const d of children) {
        const id = String(d.dept_id);
        requireThat(
          /^\d+$/.test(id) && !known.has(id) && d.name && String(d.parent_id) === q.id,
          502,
          '部门层级不完整。',
        );
        known.add(id);
        job.depts.push({ external: id, parent: q.id, name: String(d.name).slice(0, 100) });
        job.queue.push({ id, stage: 'children', cursor: 0 });
      }
      q.stage = 'members';
    } else {
      const page = await call(token, 'v2/user/list', {
        dept_id,
        cursor: q.cursor,
        size: 100,
        contain_access_limit: false,
        language: 'zh_CN',
      });
      requireThat(
        Array.isArray(page.list) && typeof page.has_more === 'boolean',
        502,
        '成员分页不完整。',
      );
      for (const m of page.list) {
        requireThat(m.userid && m.name, 502);
        let u = people.get(m.userid);
        if (!u) {
          u = {
            external: m.userid,
            name: String(m.name).slice(0, 100),
            post: String(m.title || '成员').slice(0, 80),
            union: m.unionid || '',
            inactive: m.active === false,
            groups: [],
          };
          people.set(m.userid, u);
          job.users.push(u);
        }
        if (!u.groups.includes(q.id)) u.groups.push(q.id);
      }
      if (!page.has_more) job.queue.shift();
      else {
        requireThat(
          Number.isSafeInteger(page.next_cursor) && page.next_cursor > q.cursor,
          502,
          '通讯录分页未完成。',
        );
        q.cursor = page.next_cursor;
      }
    }
  }
  return !job.queue.length;
}
const enc = new TextEncoder(),
  dec = new TextDecoder('utf-8', { fatal: true });
const bytes = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
export async function digest(s, algorithm = 'SHA-256') {
  return Array.from(new Uint8Array(await crypto.subtle.digest(algorithm, enc.encode(s))), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}
const signature = (c, nonce, stamp, value) =>
  digest([c.token, nonce, stamp, value].sort().join(''), 'SHA-1');
async function aes(c) {
  const raw = bytes(c.aesKey + '=');
  requireThat(raw.length === 32, 403);
  const key = await crypto.subtle.importKey('raw', raw, 'AES-CBC', false, ['encrypt', 'decrypt']);
  return { key, mode: { name: 'AES-CBC', iv: raw.slice(0, 16) } };
}
// DingTalk pads to 32 bytes. Web Crypto adds its own 16-byte block.
export async function seal(c, message) {
  const { key, mode } = await aes(c),
    msg = enc.encode(message),
    target = enc.encode(c.appKey);
  const size = 20 + msg.length + target.length,
    pad = 32 - (size % 32);
  const body = new Uint8Array(size + pad);
  crypto.getRandomValues(body.subarray(0, 16));
  new DataView(body.buffer).setUint32(16, msg.length);
  body.set(msg, 20);
  body.set(target, 20 + msg.length);
  body.fill(pad, size);
  const cipher = new Uint8Array(await crypto.subtle.encrypt(mode, key, body)).slice(0, -16);
  const encrypt = btoa(String.fromCharCode(...cipher)),
    timeStamp = String(Date.now()),
    nonce = crypto.randomUUID().replaceAll('-', '');
  return { encrypt, timeStamp, nonce, msg_signature: await signature(c, nonce, timeStamp, encrypt) };
}
export async function verifyEvent(c, params, encrypted) {
  const stamp = params.get('timestamp') || params.get('timeStamp'),
    nonce = params.get('nonce');
  const mac = params.get('signature') || params.get('msg_signature');
  requireThat(
    c.token &&
      c.aesKey &&
      nonce &&
      stamp &&
      mac &&
      typeof encrypted === 'string' &&
      encrypted.length < 100000,
    403,
  );
  requireThat(
    /^\d{10}(\d{3})?$/.test(stamp) &&
      Math.abs(Date.now() - Number(stamp) * (stamp.length === 10 ? 1000 : 1)) < 300000,
    403,
  );
  requireThat(mac === (await signature(c, nonce, stamp, encrypted)), 403);
  const { key, mode } = await aes(c),
    cipher = bytes(encrypted);
  requireThat(cipher.length >= 32 && cipher.length % 32 === 0, 403);
  const lastBlock = await crypto.subtle.encrypt(
    { ...mode, iv: cipher.slice(-16) },
    key,
    new Uint8Array(),
  );
  const buf = new Uint8Array(cipher.length + 16);
  buf.set(cipher);
  buf.set(new Uint8Array(lastBlock), cipher.length);
  const raw = new Uint8Array(await crypto.subtle.decrypt(mode, key, buf)),
    n = raw.at(-1);
  requireThat(n >= 1 && n <= 32 && raw.slice(-n).every((x) => x === n), 403);
  const end = 20 + new DataView(raw.buffer).getUint32(16);
  requireThat(end <= raw.length - n && dec.decode(raw.slice(end, -n)) === c.appKey, 403);
  const event = JSON.parse(dec.decode(raw.slice(20, end)));
  if (event.EventType !== 'check_url') requireThat(event.CorpId === c.corpId, 403);
  return event;
}

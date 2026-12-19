import { callback, authorize, configuration, digest, identify, seal, verifyEvent } from './dingtalk.mjs';
import { Problem } from './team.mjs';
import loginPage from './login.html';
export { OrbitSpace } from './storage.mjs';
export { OrbitReader } from './reader.mjs';

const lifetime = 30 * 86400;
const encoder = new TextEncoder();
const routes = new Map([
  ['GET /api/workspace', 'workspace'],
  ['PUT /api/workspace', 'workspace'],
  ['GET /api/tasks', 'workspace'],
  ['POST /api/tasks', 'workspace'],
  ['GET /api/dev-rules', 'workspace'],
  ['POST /api/dev-rules', 'workspace'],
  ['GET /api/backups', 'workspace'],
  ['POST /api/restore', 'workspace'],
  ['GET /api/library', 'library'],
  ['PUT /api/library', 'library'],
  ['GET /api/library/backups', 'library'],
  ['POST /api/library/restore', 'library'],
]);

function login(status = 200, message = '', info = {}) {
  const entry =
    info.bound && info.configured ? '<a href="/auth/dingtalk/start">钉钉扫码或授权登录</a>' : '';
  const page = info.bound
    ? loginPage
        .replace(/<form[\s\S]*?<\/form>/, '')
        .replace('登录个人工作台', '登录工作台')
        .replace(
          '在电脑和手机上查看项目、需求和代码工具库。',
          info.configured ? '使用已开通的企业钉钉账号登录。' : '请联系部署管理员恢复企业配置。',
        )
    : loginPage;

  return new Response(page.replace('{{message}}', message).replace('{{ding}}', entry), {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function locked(status) {
  return Response.json({ status }, { status });
}

async function equalKeys(a, b) {
  const digest = (s) => crypto.subtle.digest('SHA-256', encoder.encode(s));
  return crypto.subtle.timingSafeEqual(await digest(a), await digest(b));
}

// The login key never travels back to the client. Rotating it invalidates all sessions.
async function signature(key, host, unsigned) {
  const hmac = await crypto.subtle.importKey(
    'raw',
    encoder.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const bytes = await crypto.subtle.sign(
    'HMAC',
    hmac,
    encoder.encode('orbit-v1|' + host + '|' + unsigned),
  );
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
}

async function valid(request, name, key, host) {
  const cookie = (request.headers.get('Cookie') || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(name + '='));
  const token = cookie?.slice(name.length + 1);
  if (!token || !/^\d{13}\.[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(token)) return false;
  const [expires, nonce, mac] = token.split('.');
  if (Number(expires) <= Date.now()) return false;
  const expected = await signature(key, host, expires + '.' + nonce);
  return crypto.subtle.timingSafeEqual(encoder.encode(mac), encoder.encode(expected));
}

const hub = (env) => env.SPACES.getByName('org-v2');
async function org(env, op, args = {}) {
  const response = await hub(env).organization(op, args);
  if (!response.ok) throw new Problem(response.status, response.error);
  return response.value;
}
function cookie(request, name) {
  return (
    request.headers
      .get('Cookie')
      ?.split(';')
      .map((t) => t.trim())
      .find((t) => t.startsWith(name + '='))
      ?.slice(name.length + 1) || ''
  );
}
function redirect(location, set) {
  const h = new Headers({ Location: location });
  for (const cookie of set) h.append('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers: h });
}
async function payload(request, limit) {
  const n = Number(request.headers.get('Content-Length'));
  if (
    !n ||
    n > limit ||
    request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json'
  )
    throw new Problem(400, '请求格式错误。');
  try {
    return await request.json();
  } catch {
    throw new Problem(400, '内容必须为 JSON。');
  }
}
async function events(request, env, url, c) {
  if (!c?.token || !c?.aesKey || request.method !== 'POST') return locked(404);
  try {
    const data = await payload(request, 130000);
    const event = await verifyEvent(c, url.searchParams, data.encrypt);
    if (event.EventType !== 'check_url') {
      const ids = event.UserId || event.UserIdList || event.userId || event.userid || [];
      await org(env, 'event', {
        id: await digest(event.eventId || data.encrypt),
        leave: event.EventType === 'user_leave_org',
        ids: Array.isArray(ids) ? ids : [ids],
      });
    }
    return Response.json(await seal(c, 'success'));
  } catch {
    return locked(403);
  }
}
async function handle(request, env) {
  const url = new URL(request.url),
    path = url.pathname,
    method = request.method;
  const local = url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname);
  if (!local && url.origin !== 'https://zznw.pages.dev') return locked(403);
  const name = local ? 'orbit_local' : '__Host-orbit',
    flow = local ? 'orbit_flow' : '__Host-orbit-flow';
  const flags = '; Path=/; HttpOnly; SameSite=Strict' + (local ? '' : '; Secure');
  const oauthFlags = flags.replace('Strict', 'Lax');
  const origin = request.headers.get('Origin'),
    c = configuration(env);
  if (path === '/auth/dingtalk/events') return events(request, env, url, c);
  if ((origin || (method !== 'GET' && method !== 'HEAD')) && origin !== url.origin) return locked(403);
  // A form POST or OAuth redirect drops the fragment. Remember only known workspace tabs.
  if (path === '/login-route.js' && method === 'GET') {
    return new Response(`try {
      if (['#tasks','#library','#reader','#rules'].includes(location.hash))
        sessionStorage.setItem('orbit.afterLogin',location.hash);
      else if (location.pathname === '/') sessionStorage.removeItem('orbit.afterLogin');
    } catch {}`, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
  }
  const key = env.ORBIT_KEY;
  if (typeof key !== 'string' || key.trim().length < 24 || (!local && key.startsWith('local-only-'))) {
    return path.startsWith('/api/') ? locked(503) : login(503, '尚未配置个人登录码。');
  }
  const value = cookie(request, name);
  const token = {
    owner: value ? await valid(request, name, key, url.host) : false,
    hash: value ? await digest(value) : '',
  };
  const authorizeKey = async () => {
    const { success } = await env.LOGIN_LIMIT.limit({
      key: request.headers.get('CF-Connecting-IP') || 'local',
    });
    if (!success) throw new Problem(429, '尝试次数过多，请稍后再试。');
    if (
      request.headers.get('Content-Type')?.split(';')[0] !== 'application/x-www-form-urlencoded' ||
      !request.headers.has('Content-Length') ||
      Number(request.headers.get('Content-Length')) > 1024
    )
      throw new Problem(400, '登录请求无效。');
    const supplied = new URLSearchParams(await request.text()).get('key')?.trim() || '';
    return equalKeys(supplied, key);
  };
  const issue = (raw, seconds) => name + '=' + raw + '; Max-Age=' + seconds + flags;
  if (path === '/session' && method === 'POST') {
    const info = await org(env, 'info');
    if (info.bound) return login(403, '已改用钉钉登录。', info);
    if (!(await authorizeKey())) return login(401, '登录码有误，请重新输入。', info);
    const unsigned = Date.now() + lifetime * 1000 + '.' + crypto.randomUUID();
    return redirect('/', [issue(unsigned + '.' + (await signature(key, url.host, unsigned)), lifetime)]);
  }
  if (path === '/session' && method === 'DELETE') {
    if (value) await org(env, 'logout', { token });
    return new Response(null, { status: 204, headers: { 'Set-Cookie': issue('', 0) } });
  }
  if (
    (path === '/auth/dingtalk/start' && method === 'GET') ||
    (path === '/auth/dingtalk/bind' && method === 'POST')
  ) {
    if (!c) return locked(404);
    const bind = method === 'POST';
    if (bind && !(await authorizeKey())) return login(401, '登录码不正确，未绑定。');
    const { success } = await env.LOGIN_LIMIT.limit({
      key: 'ding:' + (request.headers.get('CF-Connecting-IP') || 'local'),
    });
    if (!success) return locked(429);
    const state = crypto.randomUUID();
    await org(env, 'start', { token, bind, state: await digest(state) });
    return redirect(authorize(c, url.origin, state), [
      flow + '=' + state + '; Max-Age=300' + oauthFlags,
    ]);
  }
  if (path === callback && method === 'GET') {
    const info = await org(env, 'info');
    try {
      const state = url.searchParams.get('state'),
        code = url.searchParams.get('authCode') || url.searchParams.get('code');
      if (
        !c ||
        !code ||
        !state ||
        state !== cookie(request, flow) ||
        state.length !== 36 ||
        code.length > 2048
      )
        throw new Problem(403, '登录请求无效或授权已取消。');
      const { bind } = await org(env, 'consume', { state: await digest(state) });
      const identity = await identify(c, code),
        raw = crypto.randomUUID() + crypto.randomUUID();
      await org(env, 'sign', { identity, hash: await digest(raw), bind });
      return redirect('/', [
        name + '=' + raw + '; Max-Age=604800' + oauthFlags,
        flow + '=; Max-Age=0' + oauthFlags,
      ]);
    } catch (err) {
      return login(403, err instanceof Problem ? err.message : '授权未完成，请重试。', info);
    }
  }
  if (path.startsWith('/api/') && !value) return locked(401);
  if (path.startsWith('/api/') && request.headers.get('X-Orbit') !== 'personal-v1') return locked(403);
  const expected = request.headers.get('X-Orbit-Account');
  if (path === '/api/team' && method === 'GET') {
    const view = await org(env, 'view', { token });
    return expected && expected !== view.uid ? locked(401) : Response.json(view);
  }
  const { uid } = value ? await org(env, 'session', { token }) : {};
  if (!uid) {
    if (method === 'GET' && ['/', '/index.html', '/session'].includes(path))
      return login(200, '', await org(env, 'info'));
    return locked(401);
  }
  if (path.startsWith('/api/')) {
    if (expected && expected !== uid) return locked(401);
    // A tab left open across account changes must never read the next user's private data.
    if ((path === '/api/tasks' || path === '/api/dev-rules') && expected !== uid) return locked(401);
    if (path === '/api/reader') {
      if (expected !== uid) return locked(401);
      const headers = new Headers(request.headers);
      headers.set('X-Reader-Uid', uid);
      headers.delete('Cookie');
      return env.READERS.getByName('reader-v1:' + uid).fetch(new Request(request, { headers }));
    }
    if (path === '/api/team/history' && method === 'GET') {
      return Response.json(
        await org(env, 'history', {
          token,
          pid: url.searchParams.get('pid'),
          rev: Number(url.searchParams.get('rev')),
        }),
      );
    }
    if (path === '/api/dingtalk/sync' && method === 'POST')
      return Response.json(await org(env, 'sync', { token }));
    if (method === 'POST' && ['/api/team/project', '/api/team/manage'].includes(path)) {
      const body = await payload(request, 256000);
      return Response.json(await org(env, path.split('/').at(-1), { token, body }));
    }
    const kind = routes.get(method + ' ' + path);
    if (!kind) return locked(404);
    const destination = uid === 'u0' ? kind : 'member-v2:' + uid + ':' + kind;
    return env.SPACES.getByName(destination).fetch(request);
  }
  if (method !== 'GET' && method !== 'HEAD') return locked(405);
  if (path === '/session') return Response.redirect(url.origin + '/', 303);
  const asset = await env.ASSETS.fetch(request);
  if (asset.headers.get('Content-Type')?.startsWith('text/html')) {
    return new HTMLRewriter()
      .on('html', {
        element(el) {
          el.setAttribute('data-cloud', 'true');
        },
      })
      .transform(asset);
  }
  return asset;
}

export default {
  async scheduled(event, env, ctx) {
    if (configuration(env)) ctx.waitUntil(org(env, 'cron'));
  },
  async fetch(request, env) {
    let result;
    try {
      result = await handle(request, env);
    } catch (e) {
      result =
        e instanceof Problem
          ? Response.json({ status: e.status, error: e.message }, { status: e.status })
          : locked(500);
    }
    const response = new Response(result.body, result);
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'same-origin');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://login.dingtalk.com; connect-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:",
    );
    return response;
  },
};

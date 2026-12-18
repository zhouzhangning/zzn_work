import loginPage from './login.html';
export { OrbitSpace } from './storage.mjs';

const lifetime = 30 * 86400;
const encoder = new TextEncoder();
const routes = new Map([
  ['GET /api/workspace', 'workspace'], ['PUT /api/workspace', 'workspace'],
  ['GET /api/backups', 'workspace'], ['POST /api/restore', 'workspace'],
  ['GET /api/library', 'library'], ['PUT /api/library', 'library'],
  ['GET /api/library/backups', 'library'], ['POST /api/library/restore', 'library']
]);

function login(status = 200, message = '') {
  return new Response(loginPage.replace('{{message}}', message), {
    status, headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}

function locked(status) { return Response.json({ status }, { status }); }

async function equalKeys(a, b) {
  const digest = s => crypto.subtle.digest('SHA-256', encoder.encode(s));
  return crypto.subtle.timingSafeEqual(await digest(a), await digest(b));
}

// The login key never travels back to the client. Rotating it invalidates all sessions.
async function signature(key, host, unsigned) {
  const hmac = await crypto.subtle.importKey('raw', encoder.encode(key),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = await crypto.subtle.sign('HMAC', hmac, encoder.encode('orbit-v1|' + host + '|' + unsigned));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
}

async function valid(request, name, key, host) {
  const cookie = (request.headers.get('Cookie') || '').split(';')
    .map(part => part.trim()).find(part => part.startsWith(name + '='));
  const token = cookie?.slice(name.length + 1);
  if (!token || !/^\d{13}\.[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(token)) return false;
  const [expires, nonce, mac] = token.split('.');
  if (Number(expires) <= Date.now()) return false;
  const expected = await signature(key, host, expires + '.' + nonce);
  return crypto.subtle.timingSafeEqual(encoder.encode(mac), encoder.encode(expected));
}

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname, method = request.method;
  const local = url.protocol === 'http:' && ['127.0.0.1','localhost'].includes(url.hostname);
  if (!local && url.protocol !== 'https:') return locked(403);
  const name = local ? 'orbit_local' : '__Host-orbit';
  const flags = '; Path=/; HttpOnly; SameSite=Strict' + (local ? '' : '; Secure');
  const origin = request.headers.get('Origin');
  if ((origin || method !== 'GET' && method !== 'HEAD') && origin !== url.origin) return locked(403);

  const key = env.ORBIT_KEY;
  if (typeof key !== 'string' || key.trim().length < 24 || (!local && key.startsWith('local-only-'))) {
    return path.startsWith('/api/') ? locked(503) : login(503, '尚未配置个人登录码。');
  }

  if (path === '/session' && method === 'POST') {
    const { success } = await env.LOGIN_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' });
    if (!success) return login(429, '尝试次数过多，请稍后再试。');
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/x-www-form-urlencoded'
      || !request.headers.has('Content-Length') || Number(request.headers.get('Content-Length')) > 1024) return locked(400);
    const supplied = new URLSearchParams(await request.text()).get('key')?.trim() || '';
    if (!await equalKeys(supplied, key)) return login(401, '登录码有误，请重新输入。');
    const unsigned = (Date.now() + lifetime * 1000) + '.' + crypto.randomUUID();
    const token = unsigned + '.' + await signature(key, url.host, unsigned);
    return new Response(null, { status: 303, headers: {
      Location: '/', 'Set-Cookie': name + '=' + token + '; Max-Age=' + lifetime + flags
    } });
  }
  if (path === '/session' && method === 'DELETE') {
    return new Response(null, { status: 204, headers: {
      'Set-Cookie': name + '=; Max-Age=0' + flags
    } });
  }

  if (!await valid(request, name, key, url.host)) {
    if (method === 'GET' && ['/', '/index.html', '/session'].includes(path)) return login();
    return locked(401);
  }

  if (path.startsWith('/api/')) {
    if (request.headers.get('X-Orbit') !== 'personal-v1') return locked(403);
    const kind = routes.get(method + ' ' + path);
    if (!kind) return locked(404);
    return env.SPACES.getByName(kind).fetch(request);
  }

  if (method !== 'GET' && method !== 'HEAD') return locked(405);
  if (path === '/session') return Response.redirect(url.origin + '/', 303);
  const asset = await env.ASSETS.fetch(request);
  if (asset.headers.get('Content-Type')?.startsWith('text/html')) {
    return new HTMLRewriter().on('html', {
      element(el) { el.setAttribute('data-cloud', 'true'); }
    }).transform(asset);
  }
  return asset;
}

export default {
  async fetch(request, env) {
    let result;
    try { result = await handle(request, env); }
    catch { result = locked(500); }
    const response = new Response(result.body, result);
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'same-origin');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set('Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; connect-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:");
    return response;
  }
};

import { callback, authorize, configuration, digest, identify, seal, verifyEvent } from './dingtalk.mjs';
import { Problem } from './team.mjs';
import { challenge, verifyChallenge, mac } from './challenge.mjs';
import loginPage from './login.html';
export { OrbitSpace } from './storage.mjs';
export { OrbitReader } from './reader.mjs';

const lifetime = 7 * 86400;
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

async function login(key, status, message, info, change = false, result = {}) {
  const signup = !!result.register && info.open;
  const normal = !info.bound && !info.setup && !change && status !== 503;
  const links =
    normal && (signup || info.open || result.notice)
      ? '<div class="footlinks">' +
        (signup || result.notice
          ? '<a class="secondary" href="/">返回登录</a>'
          : '还没有账号？ <a class="secondary" href="/register">申请注册</a>') +
        '</div>'
      : '';
  const entry =
    info.bound && info.configured ? '<a href="/auth/dingtalk/start">钉钉扫码或授权登录</a>' : '';
  const prompt = signup
    ? '管理员审核通过后，才能使用获准的功能和任务。'
    : result.notice
      ? result.amend
        ? '补充申请说明后，再次输入密码和验证码提交。'
        : '使用本人账号登录可查询审核结果。'
      : info.bound
        ? info.configured
          ? '请使用已开通的企业钉钉账号。'
          : '请联系管理员恢复企业配置。'
        : info.setup
          ? '请用一次性凭证设置账号，原有任务和数据会保留。'
          : change
            ? '临时密码仅用于本次设置。'
            : '登录后继续查看任务和信息中心。';
  let page = loginPage
    .replace('{{class}}', signup ? 'signup' : '')
    .replace('{{links}}', links)
    .replace('{{action}}', signup ? '/register' : '/session')
    .replace(
      '{{title}}',
      result.notice ||
        (signup ? '申请注册' : info.setup ? '设置管理员' : change ? '设置新密码' : '登录个人工作台'),
    )
    .replace('{{prompt}}', prompt)
    .replace('{{ding}}', entry);
  if (signup && result.fields) {
    // Preserve only public application fields after a validation error.
    const clean = (text) =>
      (text || '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll('{', '&#123;');
    for (const field of ['name', 'company', 'username']) {
      page = page.replace(
        'name="' + field + '"',
        () => 'name="' + field + '" value="' + clean(result.fields[field]) + '"',
      );
    }
    page = page.replace('</textarea>', () => clean(result.fields.note) + '</textarea>');
    if (['查看项目', '项目协作', '个人工作'].includes(result.fields.intent))
      page = page.replace('<option value="' + result.fields.intent + '"', '<option selected value="' + result.fields.intent + '"');
  }
  if (result.notice) page = page.replace('<p role="alert">', '<p role="status" class="notice">');
  if (!signup) page = page.replace(/<!--register-->[\s\S]*?<!--endregister-->/, '');
  if (!result.amend) page = page.replace(/<!--amend-->[\s\S]*?<!--endamend-->/, '');
  if (result.amend)
    page = page.replace('id="username"', 'id="username" readonly value="' + result.login + '"');
  if (info.bound || status === 503) page = page.replace(/<form[\s\S]*?<\/form>/, '');
  else {
    const c = await challenge(key);
    page = page
      .replace('{{nonce}}', c.nonce)
      .replace('{{image}}', c.image)
      .replace(
        '{{submit}}',
        signup
          ? '提交注册申请'
          : result.amend
            ? '重新提交审核'
            : info.setup
              ? '设置并登录'
              : change
                ? '更新密码并登录'
                : '登录',
      )
      .replace('{{name}}', info.setup ? '管理员账号' : '账号')
      .replace('{{password}}', signup || info.setup ? '设置密码' : change ? '临时密码' : '密码')
      .replace('{{auto}}', signup || info.setup ? 'new-password' : 'current-password');
    if (!info.setup) page = page.replace(/<!--setup-->[\s\S]*?<!--endsetup-->/, '');
    if (!change) page = page.replace(/<!--change-->[\s\S]*?<!--endchange-->/, '');
    if (!(signup || info.setup || change))
      page = page.replace(/<!--confirm-->[\s\S]*?<!--endconfirm-->/, '');
  }
  page = page.replace('{{message}}', () =>
    message.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
  );
  return new Response(page, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

function locked(status) {
  return Response.json({ status }, { status });
}

async function equalKeys(a, b) {
  const digest = (s) => crypto.subtle.digest('SHA-256', encoder.encode(s));
  return crypto.subtle.timingSafeEqual(await digest(a), await digest(b));
}

const hub = (env) => env.SPACES.getByName('org-v2');
async function org(env, op, args = {}) {
  const response = await hub(env).organization(op, args);
  if (!response.ok) throw new Problem(response.status, response.error);
  return response.value;
}

// One bounded inbox, never a new object for each client-supplied product name.
async function reports(env, op, args = {}) {
  const result = await env.SPACES.getByName('reports-v1:u0').reports(op, args);
  if (!result.ok) throw new Problem(result.status, result.error);
  return result.value;
}
function reportKey(env) {
  const key = env.ORBIT_REPORT_TOKEN;
  return typeof key === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(key) && key !== env.ORBIT_KEY
    ? key : '';
}
async function ingest(request, env, url) {
  if (request.method !== 'POST') return locked(405);
  if (url.search) return locked(400);
  const key = reportKey(env);
  if (!key) return locked(503);
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await env.REPORT_LIMIT.limit({ key: ip })).success) return locked(429);
  const auth = request.headers.get('Authorization') || '';
  if (auth.length > 140 || !auth.startsWith('Bearer ') || !(await equalKeys(auth.slice(7), key)))
    return locked(401);

  const mime = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  if (mime !== 'application/json' || request.headers.has('Content-Encoding')) return locked(415);
  const limit = 8192;
  if (Number(request.headers.get('Content-Length')) > limit) return locked(413);
  // Limit actual bytes as well as declared size, including streaming clients.
  const bytes = new Uint8Array(limit);
  let size = 0;
  for await (const chunk of request.body || []) {
    if (size + chunk.byteLength > limit) return locked(413);
    bytes.set(chunk, size);
    size += chunk.byteLength;
  }
  let body;
  try {
    body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)));
  } catch {
    return locked(400);
  }
  const source = (await mac(env.ORBIT_KEY, 'reports|' + ip)).slice(0, 16);
  await reports(env, 'submit', { body, source });
  // A write-only client gets neither existing counts nor report data.
  return Response.json({ ok: true });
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
async function handle(request, env, trace) {
  const url = new URL(request.url),
    path = url.pathname,
    method = request.method;
  const local = url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname);
  if (!local && url.origin !== 'https://zznw.pages.dev') return locked(403);
  // Native products have no browser Origin or login cookie. Do not relax the
  // existing session/CSRF checks for any workspace route.
  if (path === '/ingest/v1/reports') {
    if (!env.ORBIT_KEY || (!local && env.ORBIT_KEY.startsWith('local-only-'))) return locked(503);
    return ingest(request, env, url);
  }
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
    return new Response(
      `try {
      if (['#tasks','#library','#reports','#reader','#rules'].includes(location.hash))
        sessionStorage.setItem('orbit.afterLogin',location.hash);
      else if (location.pathname === '/') sessionStorage.removeItem('orbit.afterLogin');
    } catch {}
    const refresh=document.getElementById('refresh');
    if(refresh) refresh.onclick=async()=>{
      refresh.disabled=true;
      try {
        const response=await fetch('/captcha',{cache:'no-store'});
        if(!response.ok) throw Error();
        const c=await response.json();
        document.getElementById('nonce').value=c.nonce;
        document.getElementById('picture').src=c.image;
        document.getElementById('captcha').value='';
        document.getElementById('captcha').focus();
      } catch {document.querySelector('[role=alert]').textContent='暂时无法获取验证码，请稍后重试。';}
      finally {refresh.disabled=false;}
    };`,
      { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } },
    );
  }
  const key = env.ORBIT_KEY;
  if (typeof key !== 'string' || key.trim().length < 24 || (!local && key.startsWith('local-only-'))) {
    return path.startsWith('/api/') ? locked(503) : login('', 503, '服务尚未配置，请联系管理员。', {});
  }
  const value = cookie(request, name);
  const token = { hash: value ? await digest(value) : '' };
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (path === '/captcha' && method === 'GET') {
    if (!(await env.LOGIN_LIMIT.limit({ key: 'image:' + ip })).success) return locked(429);
    return Response.json(await challenge(key));
  }
  const source = async () => (await mac(key, 'origin|' + ip)).slice(0, 12);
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
  const register = path === '/register';
  if (register && method === 'GET') {
    const info = await org(env, 'info');
    return info.open ? login(key, 200, '', info, false, { register: true }) : redirect('/', []);
  }
  if ((path === '/session' || register) && method === 'POST') {
    const src = await source();
    if (!(await env.LOGIN_LIMIT.limit({ key: ip })).success) {
      await org(env, 'limited', { src });
      return login(key, 429, '请求过多，请稍后再试。', await org(env, 'info'));
    }
    if (
      request.headers.get('Content-Type')?.split(';')[0] !== 'application/x-www-form-urlencoded' ||
      !request.headers.has('Content-Length') ||
      Number(request.headers.get('Content-Length')) > 8192
    )
      return locked(400);
    const form = new URLSearchParams(await request.text());
    const raw = crypto.randomUUID() + crypto.randomUUID();
    const result = await org(env, 'login', {
      src,
      register,
      hash: await digest(raw),
      proof: await verifyChallenge(key, form),
      body: Object.fromEntries(
        [
          'username',
          'password',
          'setup',
          'confirm',
          'next',
          'name',
          'company',
          'intent',
          'note',
          'amend',
        ].map((k) => [k, form.get(k) || '']),
      ),
    });
    if (result.code !== 200)
      return login(key, result.code, result.error, await org(env, 'info'), result.change, {
        ...result,
        register: register && result.code !== 202,
        fields: register
          ? Object.fromEntries(
              ['name', 'company', 'intent', 'note', 'username'].map((k) => [k, form.get(k)]),
            )
          : null,
      });
    return redirect('/', [issue(raw, lifetime)]);
  }
  if (path === '/session' && method === 'DELETE') {
    if (value) await org(env, 'logout', { token, src: await source() });
    return new Response(null, { status: 204, headers: { 'Set-Cookie': issue('', 0) } });
  }
  if (
    (path === '/auth/dingtalk/start' && method === 'GET') ||
    (path === '/auth/dingtalk/bind' && method === 'POST')
  ) {
    if (!c) return locked(404);
    const bind = method === 'POST';
    if (bind && !(await authorizeKey()))
      return login(key, 401, '登录码不正确，未绑定。', await org(env, 'info'));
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
      return login(key, 403, err instanceof Problem ? err.message : '授权未完成，请重试。', info);
    }
  }
  if (path.startsWith('/api/') && !value) return locked(401);
  if (path.startsWith('/api/') && request.headers.get('X-Orbit') !== 'personal-v1') return locked(403);
  const expected = request.headers.get('X-Orbit-Account');
  if (path === '/api/team' && method === 'GET') {
    const view = await org(env, 'view', { token, since: url.searchParams.get('since') });
    return expected && expected !== view.uid ? locked(401) : Response.json(view);
  }
  const { uid, rights } = value ? await org(env, 'session', { token }) : {};
  if (!uid) {
    if (method === 'GET' && ['/', '/index.html', '/session'].includes(path))
      return login(key, 200, '', await org(env, 'info'));
    return locked(401);
  }
  if (path.startsWith('/api/')) {
    if (expected && expected !== uid) return locked(401);
    // A tab left open across account changes must never read the next user's private data.
    if ((path === '/api/tasks' || path === '/api/dev-rules') && expected !== uid) return locked(401);
    const tracked =
      method !== 'GET' ||
      path.endsWith('/backups') ||
      path === '/api/team/history' ||
      url.searchParams.has('export') ||
      path === '/api/access' ||
      path === '/api/reports' ||
      path === '/api/journal';
    if (tracked || (method === 'GET' && rights.plan !== -1)) {
      trace.uid = uid;
      trace.denialsOnly = !tracked;
      trace.src = await source();
      trace.method = method;
      trace.path = path;
      if (method === 'GET' && url.searchParams.get('export') === '1') trace.verb = 'export';
    }
    if (path === '/api/reports' || path.startsWith('/api/reports/')) {
      if (expected !== uid) return locked(401);
      if (uid !== 'u0') return locked(403);
      const key = reportKey(env);
      if (path === '/api/reports/key') {
        if (method !== 'POST') return locked(405);
        return key ? Response.json({ key }) : locked(503);
      }
      if (path !== '/api/reports') {
        const op = path.slice('/api/reports/'.length);
        if (!['page','status','bind'].includes(op)) return locked(404);
        if (method !== 'POST') return locked(405);
        if (url.search) return locked(400);
        trace.path = '/api/reports';
        trace.verb = op === 'page' ? 'preview' : op === 'bind' ? 'relink' : 'edit';
        const body = await payload(request, op === 'page' ? 12288 : 1024);
        if (!body || typeof body !== 'object' || Array.isArray(body)) return locked(400);
        const result = await reports(env, op, body);
        return Response.json(op === 'page' ? { ...result, configured: !!key } : result);
      }
      if (method !== 'GET') return locked(405);
      if (url.search) {
        if (url.search.length > 128 || [...url.searchParams].length !== 1) return locked(400);
        const params = url.searchParams;
        if (params.get('view') === 'catalog') return Response.json(await reports(env, 'catalog'));
        if (params.get('view') === 'products') return Response.json(await reports(env, 'products'));
        if (params.get('view') === 'summary') {
          const { items } = await reports(env, 'summary');
          return Response.json({ items, configured: !!key });
        }
        if (params.get('view') === 'events') return Response.json(await reports(env, 'events'));
        if (params.has('id')) return Response.json(await reports(env, 'history', { id: params.get('id') }));
        return locked(400);
      }
      const { items } = await reports(env, 'list');
      return Response.json({ items, configured: !!key });
    }
    if (path === '/api/access' && ['GET', 'POST'].includes(method)) {
      if (expected !== uid) return locked(401);
      if (uid !== 'u0') return locked(403);
      const body = method === 'POST' ? await payload(request, 64000) : undefined;
      if (method === 'POST' && !body?.action) return locked(400);
      return Response.json(await org(env, 'access', { token, body, src: trace.src }));
    }
    if (path === '/api/accounts' && method === 'POST') {
      if (expected !== uid) return locked(401);
      if (!(await env.LOGIN_LIMIT.limit({ key: 'account:' + ip })).success) return locked(429);
      const body = await payload(request, 4096);
      const result = await org(env, 'accounts', { body, token, src: trace.src });
      if (result.error)
        return Response.json(
          { error: result.error },
          { status: result.code === 401 ? 403 : result.code },
        );
      return Response.json(result, { headers: result.logout ? { 'Set-Cookie': issue('', 0) } : {} });
    }
    if (path === '/api/journal' && method === 'GET') {
      if (expected !== uid) return locked(401);
      const get = (k) => url.searchParams.get(k);
      return Response.json(
        await org(env, 'journal', {
          token,
          category: get('category'),
          q: get('q'),
          before: get('before'),
          day: get('day'),
        }),
      );
    }
    // Override external claims before calling private document stores.
    const need = method === 'GET' ? 1 : 2;
    const module = {
      '/api/reader': 6,
      '/api/tasks': 7,
      '/api/dev-rules': 8,
      '/api/library': 4,
      '/api/library/backups': 4,
      '/api/library/restore': 4,
    }[path];
    if (uid !== 'u0' && url.searchParams.has('usage') && ['/api/workspace','/api/library'].includes(path)) return locked(403);
    if (module && Number(rights.m[module]) < need) return locked(403);
    if (url.searchParams.has('export') && rights.extra[0] !== '1') return locked(403);
    if (
      ['/api/backups', '/api/restore', '/api/library/backups', '/api/library/restore'].includes(path) &&
      uid !== 'u0'
    )
      return locked(403);
    if (path === '/api/workspace' && Math.max(+rights.m[1], +rights.m[2]) < need) return locked(403);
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
      return Response.json(await org(env, path.split('/').at(-1), { token, body, src: trace.src }));
    }
    const kind = routes.get(method + ' ' + path);
    if (!kind) return locked(404);
    const destination = uid === 'u0' ? kind : 'member-v2:' + uid + ':' + kind;
    const headers = new Headers(request.headers);
    headers.delete('Cookie');
    headers.set('X-Orbit-Rights', rights.m + rights.extra);
    return env.SPACES.getByName(destination).fetch(new Request(request, { headers }));
  }
  if (method !== 'GET' && method !== 'HEAD') return locked(405);
  if (path === '/session') return Response.redirect(url.origin + '/', 303);
  if (path === '/orbit-handoff.zip' && (rights.m[7] === '0' || rights.extra[0] !== '1'))
    return locked(403);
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
    ctx.waitUntil(org(env, 'cron'));
    // Reuse the existing half-hour trigger. Prune even if uploads stop.
    if (new Date(event.scheduledTime).getUTCHours() === 0 && new Date(event.scheduledTime).getUTCMinutes() === 0)
      ctx.waitUntil(reports(env, 'prune'));
  },
  async fetch(request, env, ctx) {
    const trace = {};
    let result;
    try {
      result = await handle(request, env, trace);
    } catch (e) {
      if (
        request.method === 'POST' &&
        ['/session', '/register'].includes(new URL(request.url).pathname)
      ) {
        // Never log the request, the form, the session, or raw exception details.
        console.error('account_session_failed', e instanceof Problem ? e.status : 500);
        result = new Response(
          '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
            '<title>登录暂未完成 · Orbit</title><main style="margin:12vh auto;max-width:26em;padding:24px;font:16px/1.7 system-ui">' +
            '<h1>登录暂未完成</h1><p>服务暂时不可用，请返回首页查看账号状态，稍后再试。</p>' +
            '<a href="/">返回工作台首页</a></main></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
        );
      } else {
        result =
          e instanceof Problem
            ? Response.json({ status: e.status, error: e.message }, { status: e.status })
            : locked(500);
      }
    }
    if (
      trace.uid &&
      (!result.ok ||
        (!trace.denialsOnly &&
          !['/api/team/project', '/api/team/manage', '/api/accounts', '/api/access'].includes(
            trace.path,
          )))
    ) {
      trace.verb = result.headers.get('X-Orbit-Operation') || trace.verb;
      const revision = result.headers.get('X-Orbit-Saved');
      if (revision && /^\d+$/.test(revision)) trace.revision = revision;
      ctx.waitUntil(org(env, 'activity', { ...trace, code: result.status }));
    }
    const response = new Response(result.body, result);
    response.headers.delete('X-Orbit-Operation');
    response.headers.delete('X-Orbit-Saved');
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

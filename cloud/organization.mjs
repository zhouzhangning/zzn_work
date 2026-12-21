import {
  OWNER,
  Problem,
  requireThat,
  initial,
  user,
  access,
  changeProject,
  manage,
  teamView,
  reconcile,
} from './team.mjs';
import { advance, beginSync, appToken, configuration } from './dingtalk.mjs';
import { Registration } from './registration.mjs';
import { expired, policy, rightsOf } from './permissions.mjs';
import { Accounts } from './accounts.mjs';
import { Journal, activity } from './journal.mjs';

const minute = 60000;
const utf8 = new TextEncoder();
const time = () => new Date(Date.now() + 8 * 60 * minute).toISOString().slice(0, 16).replace('T', ' ');
const now = () => Date.now();
const secureSession = 7 * 86400000;
export class Organization {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.c = configuration(env);
    this.run = (q, ...args) => ctx.storage.sql.exec(q, ...args);
    this.run('CREATE TABLE IF NOT EXISTS chunks (k TEXT, i INTEGER, v BLOB, PRIMARY KEY(k,i))');
    this.run(
      'CREATE TABLE IF NOT EXISTS tickets (k TEXT PRIMARY KEY, uid TEXT, expires INTEGER, payload TEXT)',
    );
    this.run('CREATE INDEX IF NOT EXISTS expiry ON tickets(expires)');
    this.run(
      'CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, actor TEXT, action TEXT, subject TEXT, desc TEXT, time TEXT)',
    );
    this.journal = new Journal(this.run);
    this.accounts = new Accounts(this);
    this.registration = new Registration(this);
  }
  read(k) {
    const dec = new TextDecoder();
    let data = '';
    for (const row of this.run('SELECT v FROM chunks WHERE k=? ORDER BY i', k))
      data += dec.decode(row.v, { stream: true });
    return data ? JSON.parse(data + dec.decode()) : null;
  }
  write(k, v) {
    this.run('DELETE FROM chunks WHERE k=?', k);
    if (!v) return;
    const bytes = utf8.encode(JSON.stringify(v));
    for (let i = 0; i < bytes.length; i += 512000)
      this.run('INSERT INTO chunks VALUES (?,?,?)', k, i, bytes.slice(i, i + 512000).buffer);
  }
  get state() {
    return this.read('directory') || initial();
  }
  save(s) {
    s.version++;
    this.write('directory', s);
  }
  audit(actor, action, subject, desc = '', extra = {}) {
    this.journal.add({ actor, action, subject, desc, ...extra });
  }
  ticket(k, uid, ttl, payload = '') {
    this.run('DELETE FROM tickets WHERE expires<=?', now());
    this.run('INSERT OR REPLACE INTO tickets VALUES (?,?,?,?)', k, uid, now() + ttl, payload);
  }
  take(k, consume = false) {
    const item = this.run('SELECT * FROM tickets WHERE k=? AND expires>?', k, now()).toArray()[0];
    if (item && consume) this.run('DELETE FROM tickets WHERE k=?', k);
    return item;
  }
  revoke(id) {
    this.run('DELETE FROM tickets WHERE uid=?', id);
  }
  auth(s, token) {
    if (!s.bound && s.passwords && token?.hash) {
      const session = this.take('pwd:' + token.hash);
      const u = session && user(s, session.uid);
      if (
        !u ||
        expired(u) ||
        u.status !== 'active' ||
        u.left ||
        u.missing ||
        now() - Number(session.payload) > 1440 * minute
      )
        return null;
      if (now() - Number(session.payload) > 10 * minute)
        this.run('UPDATE tickets SET payload=? WHERE k=?', String(now()), session.k);
      return u.id;
    }
    if (
      !s.bound ||
      !this.c ||
      s.bound.corp !== this.c.corpId ||
      s.bound.owner !== this.c.owner ||
      s.bound.app !== this.c.appKey
    )
      return null;
    const t = this.take('session:' + token?.hash);
    if (!t || now() - Number(t.payload) > 24 * 60 * minute) return null;
    const u = user(s, t.uid);
    if (
      !u ||
      expired(u) ||
      u.status !== 'active' ||
      u.left ||
      u.missing ||
      (u.id !== OWNER && (!s.checked || now() - s.checked > 90 * minute))
    )
      return null;
    if (now() - Number(t.payload) > 10 * minute)
      this.run('UPDATE tickets SET payload=? WHERE k=?', String(now()), t.k);
    return t.uid;
  }
  start(s) {
    requireThat(
      this.c &&
        s.bound &&
        s.bound.corp === this.c.corpId &&
        s.bound.app === this.c.appKey &&
        s.bound.owner === this.c.owner,
      409,
      '请先绑定管理员钉钉身份。',
    );
    s.job = crypto.randomUUID();
    this.write('job', beginSync(this.c));
    s.problem = '';
    this.save(s);
  }
  sign(s, { identity, bind, hash }) {
    const c = this.c;
    requireThat(c && identity.corp === c.corpId && identity.external && identity.union, 403);
    if (bind) {
      requireThat(!s.passwords || s.users.length === 1, 409, '已有独立成员，不能直接切换为企业登录。');
      requireThat(!s.bound && identity.external === c.owner, 403, '请使用预先指定的管理员钉钉账号。');
      s.bound = { owner: c.owner, corp: c.corpId, app: c.appKey };
      Object.assign(user(s, OWNER), {
        external: c.owner,
        union: identity.union,
        login: c.owner,
        name: identity.name,
      });
      s.depts[0].name = c.org;
      this.start(s);
      this.audit(identity.name, '绑定', '唯一管理员', '原登录码与已有个人会话已关闭');
    }
    requireThat(
      s.bound && s.bound.corp === c.corpId && s.bound.owner === c.owner && s.bound.app === c.appKey,
      403,
    );
    const u = s.users.find((u) => u.external === identity.external && !u.left);
    requireThat(
      u && (!u.union || u.union === identity.union) && !u.missing,
      403,
      '身份不在已核验的通讯录范围内。',
    );
    requireThat(
      u.status === 'active' && !expired(u),
      403,
      u.status === 'pending' ? '请联系管理员开通账号。' : '该账号已停用。',
    );
    if (u.id !== OWNER) {
      requireThat(
        s.checked && now() - s.checked <= 90 * minute,
        403,
        '通讯录需要重新核对，请联系管理员。',
      );
      const groups = s.depts.filter((d) => identity.groups.includes(d.external)).map((d) => d.id);
      requireThat(
        groups.length && groups.length === u.depts.length && groups.every((d) => u.depts.includes(d)),
        403,
        '部门发生变化，请同步后重试。',
      );
    }
    if (!u.union) {
      u.union = identity.union;
      this.save(s);
    }
    this.ticket('session:' + hash, u.id, secureSession, String(now()));
    this.audit(u.name, '登录', '钉钉授权');
    return { schedule: bind };
  }
  command(op, x = {}) {
    const s = this.state;
    if (op === 'info')
      return {
        open: !!s.passwords && !s.bound && (s.registration || policy).open,
        bound: !!s.bound,
        configured: !!this.c,
        setup: !s.bound && !s.passwords,
      };
    if (op === 'login') return this.accounts.login(s, x);
    if (op === 'limited') return this.accounts.fail(x.src, 429, '请稍后再试。', '请求限速');
    if (op === 'activity') {
      const item = activity(s, x);
      if (item) this.journal.add(item);
      return {};
    }
    if (op === 'cron') {
      this.registration.prune();
      this.journal.prune();
      this.run('DELETE FROM tickets WHERE expires<=?', now());
    }
    if (op === 'readerEnabled') {
      const member = user(s, x.uid);
      if (!member || expired(member) || rightsOf(member).m[6] !== '2') return { active: false };
      if (!s.bound && s.passwords)
        return { active: !!member && member.status === 'active' && !member.missing && !member.left };
      return {
        active: !!(
          member &&
          member.status === 'active' &&
          !member.left &&
          !member.missing &&
          this.c &&
          s.bound?.corp === this.c.corpId &&
          s.bound?.owner === this.c.owner &&
          s.bound?.app === this.c.appKey &&
          s.checked &&
          now() - s.checked <= 90 * minute
        ),
      };
    }
    if (op === 'session') {
      const uid = this.auth(s, x.token);
      return uid ? { uid, rights: rightsOf(user(s, uid)) } : { uid: null };
    }
    if (op === 'logout') {
      const who = this.auth(s, x.token);
      if (x.token?.hash) {
        this.take('session:' + x.token.hash, true);
        this.take('pwd:' + x.token.hash, true);
      }
      if (who) this.audit(user(s, who).name, '退出', '当前设备', '', { uid: who, src: x.src });
      return {};
    }
    if (op === 'start') {
      if (x.bind)
        requireThat(!s.passwords || s.users.length === 1, 409, '已有独立成员，不能直接切换为企业登录。');
      requireThat(this.c && (x.bind ? !s.bound && this.auth(s, x.token) === OWNER : !!s.bound), 403);
      this.ticket('oauth:' + x.state, 'oauth', 5 * minute, x.bind ? 'bind' : 'member');
      return {};
    }
    if (op === 'consume') {
      const t = this.take('oauth:' + x.state, true);
      requireThat(t, 403, '授权请求已过期，请重新登录。');
      return { bind: t.payload === 'bind' };
    }
    if (op === 'sign') return this.sign(s, x);
    if (op === 'cron' || op === 'event') {
      if (!this.c || !s.bound) return {};
      if (op === 'event') {
        if (this.take('event:' + x.id)) return {};
        this.ticket('event:' + x.id, 'event', 24 * 60 * minute);
        if (x.leave) {
          for (const external of x.ids) {
            const u = s.users.find((u) => u.external === external && !u.left);
            if (!u) continue;
            this.revoke(u.id);
            u.left = true;
            u.status = 'disabled';
            u.depts = [];
            s.grants = s.grants.filter((g) => g.id !== u.id);
            this.audit('钉钉', '离职停用', u.name, '会话与个人授权已撤销，历史署名保留');
          }
        }
      }
      if (op === 'cron' && s.job && now() - (this.read('job')?.created || 0) < 20 * minute)
        return { schedule: true };
      this.start(s);
      return { schedule: true };
    }
    const uid = this.auth(s, x.token);
    requireThat(uid, 401, '会话已失效，请重新登录。');
    const actor = user(s, uid).name;
    if (op === 'access') return this.registration.admin(s, uid, x);
    if (op === 'accounts') return this.accounts.manage(s, uid, x);
    if (op === 'journal') return this.journal.page(uid, x);
    if (op === 'history') {
      requireThat(uid === OWNER, 403);
      requireThat(
        s.projects.some((p) => p.id === x.pid),
        404,
      );
      const prefix = 'history:' + x.pid + ':';
      const revisions = this.run('SELECT k FROM chunks WHERE i=0 AND k GLOB ?', prefix + '*')
        .toArray()
        .map(({ k }) => Number(k.slice(prefix.length)))
        .sort((a, b) => b - a);
      const latest = this.read('project:' + x.pid);
      requireThat(!x.rev || x.rev === latest.rev || revisions.includes(x.rev), 404);
      const record = x.rev && x.rev !== latest.rev ? this.read(prefix + x.rev) : latest;
      return { revisions, latest: latest.rev, record };
    }
    if (op === 'sync') {
      requireThat(uid === OWNER, 403);
      if (!s.job) this.start(s);
      return { schedule: true };
    }
    if (op === 'manage' || op === 'project') {
      const body = x.body;
      requireThat(body && typeof body.requestId === 'string' && /^[a-f0-9-]{36}$/.test(body.requestId));
      const id = 'op:' + uid + ':' + body.requestId;
      if (!this.take(id)) {
        if (op === 'manage') {
          requireThat(uid === OWNER, 403);
          if ((s.bound && !s.checked) || (s.checked && now() - s.checked > 90 * minute))
            s.partial = true;
          const { details, revoke } = manage(s, uid, body);
          for (const target of revoke) this.revoke(target);
          details.forEach((detail, i) =>
            this.audit(
              actor,
              body.kind === 'grant' ? '授权' : '账号',
              body.kind === 'grant' ? '团队项目' : '组织成员',
              detail,
              { uid, src: x.src, object: body.changes[i].id, deferTrim: true },
            ),
          );
          this.journal.trim(0);
        } else {
          requireThat(typeof body.pid === 'string' && /^tp[a-z0-9]{10,52}$/.test(body.pid));
          const old = this.read('project:' + body.pid);
          const prefix = 'history:' + body.pid + ':';
          if (body.kind === 'restore') {
            requireThat(uid === OWNER, 403);
            requireThat(Number.isInteger(body.source) && body.source > 0);
          }
          const p = changeProject(
            s,
            uid,
            body,
            old,
            body.kind === 'restore' ? this.read(prefix + body.source) : null,
          );
          p.savedAt = time();
          if (old) {
            this.write(prefix + old.rev, old);
            if (old.rev > 30) this.write(prefix + (old.rev - 30), null);
          }
          this.write('project:' + p.id, p);
          const labels = {
            create: '创建任务',
            edit: '编辑任务',
            archive: body.archived ? '归档任务' : '取消归档',
            log: '记录进展',
            correct: '更正进展',
            reply: '回复',
            restore: '恢复任务',
          };
          this.audit(
            actor,
            labels[body.kind],
            p.name,
            '任务版本 ' +
              p.rev +
              (body.kind === 'restore'
                ? ' · 根据版本 ' + body.source + ' 恢复，保留后续进展和讨论'
                : ''),
            { uid, src: x.src, object: p.id },
          );
        }
        this.ticket(id, 'mutation', 24 * 60 * minute);
        this.save(s);
      }
    }
    requireThat(['manage', 'project', 'view'].includes(op), 404);
    if (op === 'view' && String(s.version) === x.since) {
      const reviewCount = uid === OWNER && s.passwords && !s.bound ? this.registration.count() : undefined;
      return { same: true, uid, version: s.version, reviewCount };
    }
    const view = teamView(s, uid, (id) => this.read('project:' + id), [], this.c);
    if (uid === OWNER && view.s.passwords) {
      view.s.reviewCount = this.registration.count();
      view.s.registration = s.registration || policy;
    }
    return view;
  }
  async execute(op, x) {
    try {
      const value = this.ctx.storage.transactionSync(() => this.command(op, x));
      if (value.schedule) await this.ctx.storage.setAlarm(now() + 500);
      return { ok: true, value };
    } catch (err) {
      if (err instanceof Problem) return { ok: false, status: err.status, error: err.message };
      throw err;
    }
  }
  async alarm() {
    const key = this.state.job;
    if (!key) return;
    try {
      requireThat(this.c, 409, '缺少钉钉应用配置。');
      const job = this.read('job');
      requireThat(job && now() - job.created < 20 * minute, 409, '同步已超时，请重试。');
      const done = await advance(job, await appToken(this.c));
      const more = this.ctx.storage.transactionSync(() => {
        const s = this.state;
        if (s.job !== key) return false;
        if (!done) {
          this.write('job', job);
          return true;
        }
        const old = new Map(s.users.map((u) => [u.id, u.depts.join(',')]));
        const revoke = reconcile(s, job);
        for (const uid of revoke) this.revoke(uid);
        for (const u of s.users) {
          if (old.has(u.id) && old.get(u.id) !== u.depts.join(',')) {
            this.audit('钉钉', '部门变更', u.name, '已重算部门授权，请核对个人例外。');
          }
        }
        s.job = null;
        this.write('job', null);
        this.save(s);
        this.audit(
          '钉钉',
          '核对完成',
          s.depts[0].name,
          job.depts.length + ' 个部门 · ' + job.users.length + ' 位成员',
        );
        return false;
      });
      if (more) await this.ctx.storage.setAlarm(now() + 1000);
    } catch (err) {
      this.ctx.storage.transactionSync(() => {
        const s = this.state;
        if (s.job !== key) return;
        s.job = null;
        s.partial = true;
        s.problem = err instanceof Problem ? err.message : '通讯录同步失败，请稍后重试。';
        this.write('job', null);
        this.save(s);
        this.audit('钉钉', '同步异常', s.depts[0].name, s.problem);
      });
    }
  }
}

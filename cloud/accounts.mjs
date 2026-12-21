import { pbkdf2Sync, randomBytes, timingSafeEqual, createHash, scryptSync } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { OWNER, ROOT, user, requireThat, newId } from './team.mjs';

import { expired } from './permissions.mjs';

const minute = 60000;
const username = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : '');
const validName = (v) => /^[a-z0-9][a-z0-9._-]{2,31}$/.test(v);
const equal = (a, b) => {
  const hash = (x) => createHash('sha256').update(x).digest();
  return timingSafeEqual(hash(a), hash(b));
};
// Local workerd permits PBKDF2 counts that the deployed runtime rejects.
// s1 identifies this fixed parameter set. Never infer costs from client input.
const prefix = 's1$';
const hash = (password, salt) => scryptSync(password, salt, 32, { N: 16384, r: 8, p: 5 });
const eligible = (u) => u && !u.left && !u.missing && u.status === 'active';
const invalid = '账号或密码不正确，或账号暂不可用。';
function validPassword(password, name) {
  return (
    typeof password === 'string' &&
    Array.from(password.trim()).length >= 5 &&
    password.length <= 128 &&
    password.toLowerCase() !== name
  );
}

export class Accounts {
  constructor(org) {
    this.org = org;
    this.run = org.run;
    this.run(
      'CREATE TABLE IF NOT EXISTS credentials (uid TEXT PRIMARY KEY, login TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, verifier TEXT NOT NULL, temporary INTEGER NOT NULL)',
    );
  }
  find(name) {
    return this.run('SELECT * FROM credentials WHERE login=?', name).toArray()[0];
  }
  encode(password) {
    const salt = randomBytes(16).toString('hex');
    const verifier = prefix + hash(password, salt).toString('hex');
    return { salt, verifier };
  }
  save(u, password, temporary = false) {
    const { salt, verifier } = this.encode(password);
    this.run(
      'INSERT OR REPLACE INTO credentials VALUES(?,?,?,?,?)',
      u.id,
      u.login,
      salt,
      verifier,
      temporary ? Date.now() + 86400000 : 0,
    );
    this.org.revoke(u.id);
    this.run('DELETE FROM tickets WHERE k=?', 'try:' + u.login);
  }
  check(record, password) {
    const saved = record?.verifier || '';
    // Only the previous local runtime could create an untagged credential.
    if (/^[a-f0-9]{64}$/.test(saved)) {
      const prior = pbkdf2Sync(password, record.salt, 600000, 32, 'sha256');
      return timingSafeEqual(prior, Buffer.from(saved, 'hex'));
    }
    const actual = hash(password, record?.salt || '0'.repeat(32));
    const valid = saved.startsWith(prefix) && /^[a-f0-9]{64}$/.test(saved.slice(prefix.length));
    const expected = valid ? Buffer.from(saved.slice(prefix.length), 'hex') : Buffer.alloc(32);
    return timingSafeEqual(actual, expected) && valid;
  }
  consume({ id, correct } = {}) {
    if (!id || this.org.take('proof:' + id)) return false;
    this.org.ticket('proof:' + id, 'proof', 3 * minute);
    return correct;
  }
  // A failed attempt returns normally so the transaction retains the used
  // challenge, the throttle counter and the audit event even when access fails.
  fail(src, code, error, action, subject = '登录', uid = '') {
    this.org.journal.add({ src, code, action, subject, uid, actor: uid || '访客' });
    return { code, error };
  }
  blocked(name) {
    return Number(this.org.take('try:' + name)?.payload || 0) >= 5;
  }
  attempt(name, src, uid = '') {
    const n = Number(this.org.take('try:' + name)?.payload || 0) + 1;
    this.org.ticket('try:' + name, 'throttle', 15 * minute, String(n));
    return this.fail(
      src,
      n >= 5 ? 429 : 401,
      n >= 5 ? '尝试过多，请在 15 分钟后再试。' : invalid,
      n >= 5 ? '账号冷却' : '认证失败',
      '账号密码',
      uid,
    );
  }
  login(s, x) {
    const { src, proof, body: b, hash: session } = x;
    if (s.bound) return this.fail(src, 403, '已改用钉钉登录。', '拒绝密码登录');
    if (!this.consume(proof)) return this.fail(src, 400, '验证码不正确或已失效，请重试。', '验证码失败');
    const name = username(b.username);
    const setup = !s.passwords;
    const limit = setup ? '#setup:' + src : validName(name) ? name : '#bad';
    if (this.blocked(limit)) return this.fail(src, 429, '尝试过多，请在 15 分钟后再试。', '账号冷却');
    if (x.register) {
      return this.org.registration.submit(
        s,
        name,
        x,
        validName(name) && validPassword(b.password, name) && b.password === b.confirm,
      );
    }
    let u;
    if (setup) {
      const target = this.org.env.ORBIT_SETUP_SHA256;
      const secretOk =
        target !== undefined
          ? /^[a-f0-9]{64}$/.test(target) &&
            equal(
              createHash('sha256')
                .update(b.setup || '')
                .digest('hex'),
              target,
            )
          : equal(b.setup || '', this.org.env.ORBIT_KEY);
      if (!secretOk) {
        const denied = this.attempt(limit, src);
        if (denied.code === 401) denied.error = '设置凭证不正确，请检查后重试。';
        return denied;
      }
      if (
        !validName(name) ||
        !validPassword(b.password, name) ||
        b.password !== b.confirm ||
        b.password === b.setup
      )
        return {
          code: 422,
          error: '请检查账号格式。密码需 5 至 128 位，两次输入须一致，不能与账号或设置凭证相同。',
        };
      u = user(s, OWNER);
      u.login = name;
      s.passwords = true;
      this.save(u, b.password);
      this.org.save(s);
      this.org.audit(u.name, '初始化管理员', name, '旧登录入口已关闭', { uid: u.id, src });
    } else {
      const record = this.find(name);
      const application = !record && this.org.registration.find(name);
      if (application) {
        if (!this.check(application, b.password || '')) return this.attempt(limit, src);
        return this.org.registration.status(s, application, x);
      }
      u = record && user(s, record.uid);
      if (
        !this.check(record, b.password || '') ||
        !eligible(u) ||
        (record.temporary && record.temporary < Date.now())
      )
        return this.attempt(limit, src, record?.uid);
      if (expired(u))
        return this.fail(src, 403, '账号已到期，请联系管理员续期。', '账号到期', name, u.id);
      if (record.temporary) {
        if (!b.next)
          return { code: 428, change: true, error: '请再次输入临时密码，并设置自己的新密码。' };
        if (!validPassword(b.next, name) || b.next !== b.confirm || b.next === b.password)
          return {
            code: 422,
            change: true,
            error: '新密码需 5 至 128 位，不能与账号或临时密码相同，两次输入须一致。',
          };
        this.save(u, b.next);
        this.org.audit(u.name, '首次改密', name, '临时密码已失效', { uid: u.id, src });
      }
    }
    this.run('DELETE FROM tickets WHERE k=?', 'try:' + limit);
    this.org.ticket('pwd:' + session, u.id, 7 * 86400000, String(Date.now()));
    this.run(
      "DELETE FROM tickets WHERE uid=? AND k GLOB 'pwd:*' AND k NOT IN (SELECT k FROM tickets WHERE uid=? AND k GLOB 'pwd:*' ORDER BY expires DESC,rowid DESC LIMIT 10)",
      u.id,
      u.id,
    );
    this.org.audit(u.name, '登录', u.login, '账号密码', { uid: u.id, src });
    return { code: 200 };
  }
  manage(s, uid, { body: b, src }) {
    requireThat(!s.bound && s.passwords && b && ['change', 'create', 'reset'].includes(b.action), 403);
    const me = user(s, uid);
    const own = b.action === 'change';
    requireThat(own || uid === OWNER, 403);
    requireThat(typeof b.current === 'string' && b.current.length <= 128);
    if (this.blocked(me.login))
      return this.fail(src, 429, '请在 15 分钟后重试。', '账号冷却', '改密', uid);
    if (!this.check(this.find(me.login), b.current)) return this.attempt(me.login, src, uid);
    let u = me;
    if (b.action === 'create') {
      const login = username(b.login);
      requireThat(
        validName(login) && typeof b.name === 'string' && b.name.trim() && b.name.length <= 36,
        422,
        '检查账号及姓名格式。',
      );
      requireThat(
        s.users.length < 500 && !this.find(login) && !this.org.registration.find(login),
        409,
        '该账号已使用或人数达到上限。',
      );
      u = {
        id: newId('u'),
        name: b.name.trim(),
        login,
        post: '成员',
        status: 'active',
        color: 1 + (s.users.length % 7),
        depts: [ROOT],
      };
      s.users.push(u);
    } else if (!own) {
      u = user(s, b.id);
      requireThat(u && u.id !== OWNER && !u.external && !!this.find(u.login), 403);
    }
    requireThat(
      validPassword(b.password, u.login) && b.password === b.confirm && b.password !== b.current,
      422,
      '密码需 5 至 128 位，不能与账号或当前密码相同，两次输入须一致。',
    );
    this.save(u, b.password, !own);
    this.org.save(s);
    this.org.audit(
      me.name,
      own ? '修改密码' : b.action === 'create' ? '创建账号' : '重置密码',
      u.login,
      own ? '所有设备已退出' : '临时密码 24 小时有效，首次登录须改密',
      { uid, src, object: u.id },
    );
    return { ok: true, logout: own };
  }
}

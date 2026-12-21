import { OWNER, user, newId, requireThat, manage } from './team.mjs';
import { policy, durations, describe, rightsOf, expired, validRights } from './permissions.mjs';

const day = 86400000;
const clean = (x, n) =>
  typeof x === 'string' && x.length <= n
    ? x.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, ' ').trim()
    : '';
const intents = ['查看项目', '项目协作', '个人工作'];
export class Registration {
  constructor(org) {
    this.org = org;
    this.run = org.run;
    this.run(`CREATE TABLE IF NOT EXISTS applications (
      login TEXT PRIMARY KEY, id TEXT UNIQUE, name TEXT, company TEXT, intent TEXT, note TEXT,
      status TEXT, reply TEXT, submitted INTEGER, expires INTEGER, salt TEXT, verifier TEXT, src TEXT)`);
  }
  prune() {
    this.run('DELETE FROM applications WHERE expires<=?', Date.now());
  }
  count() {
    return this.run(
      "SELECT count(*) AS n FROM applications WHERE status='pending' AND expires>?",
      Date.now(),
    ).one().n;
  }
  find(login) {
    return this.run(
      'SELECT * FROM applications WHERE login=? AND expires>?',
      login,
      Date.now(),
    ).toArray()[0];
  }
  submit(s, login, x, eligible) {
    const { body: b, src } = x,
      cfg = s.registration || policy;
    const reject = (code, msg) => this.org.accounts.fail(src, code, msg, '注册未完成', '公开注册');
    if (!s.passwords || s.bound || !cfg.open) return reject(403, '暂未开放注册。');
    const name = clean(b.name, 36),
      company = clean(b.company, 48),
      note = clean(b.note, 160);
    if (!eligible || !name || !note || !intents.includes(b.intent))
      return reject(
        422,
        '请检查姓名、申请说明和账号。密码需 5 至 128 位，两次输入一致且不能与账号相同。',
      );
    this.prune();
    const counts = this.run(
      'SELECT count(*) AS n, count(CASE WHEN src=? AND submitted>? THEN 1 END) AS recent FROM applications',
      src,
      Date.now() - 3600000,
    ).one();
    if (counts.n >= 200 || counts.recent >= 5 || s.users.length >= 500)
      return reject(429, '申请暂时达到上限，请稍后重试或联系管理员。');
    if (this.org.accounts.find(login) || this.find(login))
      return reject(409, '此账号暂不可用。如已申请，请返回登录查询。');
    const id = newId('a'),
      { salt, verifier } = this.org.accounts.encode(b.password);
    this.run(
      'INSERT INTO applications VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
      login,
      id,
      name,
      company,
      b.intent,
      note,
      'pending',
      '',
      Date.now(),
      Date.now() + cfg.retention * day,
      salt,
      verifier,
      src,
    );
    this.org.audit('访客', '提交注册申请', login, '等待审核', { src, object: id, cat: 1 });
    return {
      code: 202,
      notice: '申请已提交',
      error: '请等待管理员审核。使用该账号登录可查看结果，通过后才能进入工作台。',
    };
  }
  status(s, row, x) {
    const { body, src } = x,
      login = row.login;
    this.run('DELETE FROM tickets WHERE k=?', 'try:' + login);
    if (row.status === 'rejected') return { code: 403, notice: '申请未通过', error: row.reply };
    if (row.status === 'returned') {
      const note = clean(body.amend, 160);
      if (!note) return { code: 202, notice: '待补充资料', error: row.reply, amend: true, login };
      // Change the review id on resubmission. A stale review must never approve a new revision.
      const id = newId('a');
      this.run(
        "UPDATE applications SET id=?,note=?,status='pending',reply='',submitted=?,expires=? WHERE login=?",
        id,
        note,
        Date.now(),
        Date.now() + (s.registration || policy).retention * day,
        login,
      );
      this.org.audit('申请人', '补充注册资料', login, '重新提交审核', { src, object: id, cat: 1 });
    }
    return { code: 202, notice: '等待管理员审核', error: '审核通过后即可登录。请勿重复申请。' };
  }
  list(s) {
    const rows = this.run(
      'SELECT id,login,name,company,intent,note,status,reply,submitted,expires FROM applications WHERE expires>? ORDER BY submitted DESC',
      Date.now(),
    ).toArray();
    return { rows, config: s.registration || policy, version: s.version };
  }
  admin(s, uid, { body: b, src }) {
    requireThat(uid === OWNER, 403);
    if (!b) return this.list(s);
    requireThat(b.version === s.version, 409, '人员或权限已变化，请刷新核对。');
    const audit = (action, subject, desc, object) =>
      this.org.audit(user(s, uid).name, action, subject, desc, { uid, src, object });
    const local = s.passwords && !s.bound;
    if (b.action === 'settings') {
      const { open, plan, days, retention } = b;
      requireThat(
        local &&
          typeof open === 'boolean' &&
          [0, 1, 2].includes(plan) &&
          durations.includes(days) &&
          [7, 14, 30].includes(retention),
      );
      s.registration = { open, plan, days, retention };
      audit(
        '注册设置',
        open ? '开放申请' : '关闭申请',
        '模板 ' +
          ['访客', '协作', '个人'][plan] +
          ' · ' +
          (days ? days + ' 天' : '长期') +
          ' · 申请保留 ' +
          retention +
          ' 天',
        'registration',
      );
      this.org.save(s);
      return { ok: true };
    }
    requireThat(typeof b.id === 'string');
    const edit = b.action === 'rights';
    const row =
      !edit &&
      local &&
      this.run(
        "SELECT * FROM applications WHERE id=? AND status='pending' AND expires>?",
        b.id,
        Date.now(),
      ).toArray()[0];
    requireThat(edit || row, 409, '此申请已处理或已到期，请刷新。');
    if (['returned', 'rejected'].includes(b.action)) {
      const reply = clean(b.reply, 120);
      requireThat(reply, 422, '请填写给申请人的留言。');
      this.run(
        'UPDATE applications SET status=?,reply=?,expires=? WHERE id=?',
        b.action,
        reply,
        Date.now() + (s.registration || policy).retention * day,
        row.id,
      );
      audit(b.action === 'returned' ? '退回补充' : '驳回注册', row.login, '已告知申请人', row.id);
      return { ok: true };
    }
    requireThat((edit || b.action === 'approve') && validRights(b.rights));
    let u;
    if (!edit) {
      requireThat(
        s.users.length < 500 && !this.org.accounts.find(row.login),
        409,
        '账号不可用或已达到成员上限。',
      );
      u = {
        id: newId('u'),
        name: row.name,
        login: row.login,
        post: row.company || '公开注册',
        publicSignup: true,
        status: 'active',
        depts: [],
        color: 1 + (s.users.length % 7),
      };
      this.run('INSERT INTO credentials VALUES(?,?,?,?,0)', u.id, u.login, row.salt, row.verifier);
      this.run('DELETE FROM applications WHERE id=?', row.id);
      this.run('DELETE FROM tickets WHERE k=?', 'try:' + u.login);
      s.users.push(u);
    } else {
      u = user(s, b.id);
      requireThat(u && !u.left && u.id !== OWNER, 403);
    }
    const { plan, days } = b.rights;
    const before = edit ? rightsOf(u) : null;
    // Older clients can submit a retired card grant. Preserve at most existing
    // archive access. Never grant card access or publishing to a new account.
    const archive = before && before.m[7] !== '0' && b.rights.m[7] !== '0' ? '1' : '0';
    const m = b.rights.m.slice(0, 7) + archive + b.rights.m[8];
    const extra = b.rights.extra[0] + '0' + b.rights.extra[2];
    const until = !days
      ? 0
      : before?.days === days && !expired(u)
        ? before.until
        : Date.now() + days * day;
    u.rights = { m, plan, days, extra, until };
    const details = describe(u.rights, before);
    requireThat(Array.isArray(b.changes) && b.changes.length <= 500);
    if (b.changes.length) {
      const seen = new Set();
      const changes = b.changes.map((c) => {
        requireThat(c && typeof c.p === 'string' && !seen.has(c.p));
        seen.add(c.p);
        return { id: u.id, p: c.p, level: c.level };
      });
      if (s.bound)
        requireThat(
          !s.partial && s.checked && Date.now() - s.checked <= 5400000,
          409,
          '请先同步通讯录。',
        );
      const result = manage(s, uid, { version: s.version, kind: 'grant', changes });
      result.details.forEach((d) => audit('授权', u.login, d, u.id));
    }
    this.org.revoke(u.id);
    this.org.save(s);
    audit(
      edit ? '调整功能权限' : '审核开通',
      u.login,
      details.slice(0, 5).join('，') || '更新授权',
      u.id,
    );
    for (let i = 5; i < details.length; i += 5)
      audit('权限明细', u.login, details.slice(i, i + 5).join('，'), u.id);
    return { ok: true, id: u.id };
  }
}

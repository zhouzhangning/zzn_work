import { requireThat, OWNER, user } from './team.mjs';

export const limits = [
  { rows: 3000, days: 90 }, // identity, grants, restore
  { rows: 2000, days: 30 }, // activity
  { rows: 600, days: 7 }, // rejected requests never displace privileged changes
];
const stamp = (ms) => new Date(ms + 28800000).toISOString().slice(0, 19).replace('T', ' ');
const short = (s, length) =>
  String(s || '')
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .slice(0, length);
const actions = new Set(['创建项目', '编辑项目', '记录进展', '更正进展', '回复', '核对完成']);

export class Journal {
  constructor(run) {
    this.run = run;
    // Additive migration. The previous release can still read and append its five columns.
    const old = new Set(
      run('PRAGMA table_info(audit)')
        .toArray()
        .map((x) => x.name),
    );
    for (const [name, type] of Object.entries({
      cat: 'INTEGER DEFAULT 0',
      uid: 'TEXT',
      src: 'TEXT',
      code: 'INTEGER DEFAULT 200',
      total: 'INTEGER DEFAULT 1',
      object: 'TEXT',
    })) {
      if (!old.has(name)) run('ALTER TABLE audit ADD COLUMN ' + name + ' ' + type);
    }
    run('CREATE INDEX IF NOT EXISTS journal_order ON audit(cat,id)');
  }

  prune() {
    for (const [cat, limit] of limits.entries()) {
      this.run(
        'DELETE FROM audit WHERE cat=? AND time<?',
        cat,
        stamp(Date.now() - limit.days * 86400000),
      );
      this.trim(cat);
    }
  }
  trim(cat) {
    this.run(
      'DELETE FROM audit WHERE cat=? AND id <= (SELECT id FROM audit WHERE cat=? ORDER BY id DESC LIMIT 1 OFFSET ?)',
      cat,
      cat,
      limits[cat].rows,
    );
  }
  add({ actor, action, subject, desc, uid, src, code = 200, object, cat, group, deferTrim }) {
    cat ??= code >= 400 ? 2 : actions.has(action) ? 1 : 0;
    const fields = [
      cat,
      short(uid, 36),
      short(action, 28),
      short(subject, 90),
      short(src, 16),
      code,
      short(object, 54),
    ];
    const now = Date.now();
    // Merge only identical, low-value events in a fixed five-minute window.
    if (group || cat === 2) {
      const last = this.run(
        `SELECT id FROM audit WHERE cat=? AND uid=? AND action=? AND subject=? AND src=? AND code=? AND object=?
        AND time>=? ORDER BY id DESC LIMIT 1`,
        ...fields,
        stamp(now - (now % 300000)),
      ).toArray()[0];
      if (last) {
        this.run(
          'UPDATE audit SET total=total+1,time=?,desc=? WHERE id=?',
          stamp(now),
          short(desc, 112),
          last.id,
        );
        return;
      }
    }
    this.run(
      'INSERT INTO audit(cat,uid,action,subject,src,code,object,actor,desc,time) VALUES(?,?,?,?,?,?,?,?,?,?)',
      ...fields,
      short(actor, 48),
      short(desc, cat === 0 ? 384 : 112),
      stamp(now),
    );
    if (!deferTrim) this.trim(cat);
  }

  page(uid, { category, before, q, day }) {
    requireThat(uid === OWNER, 403);
    const cond = ['id < ?'],
      args = [Number(before) || Number.MAX_SAFE_INTEGER];
    requireThat(Number.isSafeInteger(args[0]) && args[0] > 0 && (!day || /^\d{4}-\d\d-\d\d$/.test(day)));
    if (['0', '1', '2'].includes(category)) {
      cond.push('cat=?');
      args.push(Number(category));
    }
    if (day) {
      cond.push('substr(time,1,10)=?');
      args.push(day);
    }
    if (q) {
      cond.push(
        "instr(lower(actor||' '||action||' '||subject||' '||desc||' '||ifnull(uid,'')||' '||ifnull(src,'')||' '||ifnull(object,'')),lower(?))>0",
      );
      args.push(q.trim().slice(0, 60));
    }
    const rows = this.run(
      'SELECT * FROM audit WHERE ' + cond.join(' AND ') + ' ORDER BY id DESC LIMIT 41',
      ...args,
    ).toArray();
    const counts = this.run('SELECT cat,count(*) AS n FROM audit GROUP BY cat').toArray();
    return { rows: rows.slice(0, 40), more: rows.length > 40, limits, counts };
  }
}

// Only named operations are allowed into the journal. Never forward request bodies or URLs.
const modules = {
  '/api/workspace': '个人任务',
  '/api/restore': '个人任务恢复',
  '/api/library': '工具库',
  '/api/library/restore': '工具库恢复',
  '/api/tasks': '历史任务卡',
  '/api/dev-rules': '开发规则',
  '/api/reader': '信息中心',
  '/api/team/history': '任务历史',
  '/api/backups': '任务备份',
  '/api/library/backups': '工具库备份',
  '/api/team/project': '团队任务',
  '/api/team/manage': '成员与授权',
  '/api/dingtalk/sync': '通讯录',
  '/api/accounts': '账号管理',
  '/api/access': '注册与功能权限',
  '/api/reports': '查看问题报告',
  '/api/reports/key': '获取上报凭证',
  '/api/journal': '日志查询',
};
const verbs = {
  save: '保存',
  create: '新建',
  edit: '编辑',
  archive: '归档',
  unarchive: '取消归档',
  handoff: '交接',
  transfer: '转交',
  claim: '接手',
  accept: '验收',
  return: '退回',
  publish: '发布',
  relink: '调整关联',
  import: '导入',
  clear: '清空',
  categories: '分类调整',
  sync: '同步',
  bundle: '添加来源',
  setup: '初始化',
  discover: '发现',
  preview: '预览',
  restore: '恢复',
  export: '导出',
  recover: '恢复',
  late: '补交',
  submit: '提交',
  cancel: '取消',
};
export function activity(s, { uid, src, path, method, verb, code, revision }) {
  if (!Object.hasOwn(modules, path)) return;
  const action = Object.hasOwn(verbs, verb)
    ? verbs[verb]
    : method === 'GET'
      ? '查看'
      : path.endsWith('restore')
        ? '恢复'
        : method === 'PUT'
          ? '保存'
          : '提交';
  const special = ['恢复', '导出', '导入', '清空'].includes(action) || path.endsWith('/history');
  return {
    uid,
    actor: user(s, uid)?.name || '未登录',
    src,
    subject: modules[path],
    action,
    code,
    desc: revision ? '最新版本 ' + revision : '',
    cat: code >= 400 ? 2 : special ? 0 : 1,
    group: !special && ['保存', '查看', '预览'].includes(action),
  };
}

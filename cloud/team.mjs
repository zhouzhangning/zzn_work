import { capped, expired, rightsOf } from './permissions.mjs';
import { eventFields, hasLifecycle, scheduleFields, validateWorkspace } from './validate.mjs';

export const OWNER = 'u0',
  ROOT = 'all';
export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function requireThat(ok, status = 422, message = '请检查提交内容。') {
  if (!ok) throw new Problem(status, message);
}
export const initial = () => ({
  version: 0,
  users: [
    {
      id: OWNER,
      name: 'zzn',
      login: 'zzn',
      depts: [ROOT],
      status: 'active',
      color: 0,
      post: '唯一管理员',
    },
  ],
  depts: [{ id: ROOT, name: '我的组织', parent: null }],
  grants: [],
  projects: [],
  synced: false,
  partial: false,
});
export const user = (s, id) => s.users.find((u) => u.id === id);
const dept = (s, id) => s.depts.find((d) => d.id === id);
const active = (u) => u?.status === 'active' && !u.left && !u.missing;
function under(s, d, id, deep) {
  for (let i = 0; d && i < s.depts.length; i++) {
    if (d === id) return true;
    if (!deep) break;
    d = dept(s, d)?.parent;
  }
  return false;
}
export function access(s, uid, pid) {
  const u = user(s, uid);
  if (!active(u) || expired(u) || !s.projects.some((p) => p.id === pid)) return { level: 0 };
  if (uid === OWNER) return { level: 4, via: '唯一管理员' };
  const rules = s.grants.filter((g) => g.p === pid);
  const direct = rules.find((g) => g.id === uid);
  if (direct) return { level: capped(u, direct.level), via: '个人授权' };
  if (u.publicSignup) return { level: 0 };
  const team = rules
    .filter((g) => dept(s, g.id) && u.depts.some((d) => under(s, d, g.id, g.deep)))
    .sort((a, b) => b.level - a.level)[0];
  return team ? { level: capped(u, team.level), via: dept(s, team.id).name + ' · 继承' } : { level: 0 };
}
const text = (v, max = 4096) => {
  requireThat(typeof v === 'string' && v.length <= max);
  return v.trim();
};
const str = (v, max) => {
  const a = text(v, max);
  requireThat(a);
  return a;
};
const dateNow = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
function plan(l, withEvent = false) {
  requireThat(l && typeof l === 'object');
  const a = {
    s: l.s,
    start: text(l.start, 10),
    due: text(l.due, 10),
    next: text(l.next),
    node: text(l.node, 200),
  };
  for (const key of withEvent ? [...scheduleFields, ...eventFields] : scheduleFields) {
    if (key in l) {
      const value = text(l[key]);
      if (value) a[key] = value;
    }
  }
  requireThat(!a.start || !a.due || a.due >= a.start);
  requireThat(a.s !== 1 || a.next);
  return a;
}
const baseInfo = (v) => ({
  name: str(v.name, 90),
  goal: text(v.goal, 16000),
  owner: text(v.owner || '', 65),
  c: v.c,
});
function entry(l, uid, body, planData, prior) {
  const d = text(l.d, 10);
  requireThat(d <= dateNow() && (!prior || d >= prior.d), 409, '记录日期已过期，请刷新后重试。');
  return { ...planData, d, t: body, author: uid, proof: '', replies: [], id: crypto.randomUUID() };
}
export function changeProject(s, uid, op, old, snapshot = null) {
  const { kind, pid, rev, index } = op;
  requireThat(/^tp[a-z0-9]{10,52}$/.test(pid) && typeof pid === 'string');
  const level = access(s, uid, pid).level;
  let project;
  if (kind === 'create') {
    requireThat(uid === OWNER, 403);
    requireThat(!old && !s.projects.some((p) => p.id === pid), 409);
    project = {
      ...baseInfo(op.info),
      id: pid,
      links: '',
      team: true,
      logs: [entry(op.log, uid, '', plan(op.log, true))],
    };
  } else {
    requireThat(old && level >= 2, 403, '你没有此项目的写入权限。');
    const prior = old.logs.at(-1);
    project = structuredClone(old);
    const l = project.logs[index];
    if (kind === 'reply') {
      requireThat(l?.t && l.id === op.entryId, 409);
      l.replies.push({ u: uid, body: str(op.body, 500), at: Date.now() });
    } else if (kind === 'log') {
      // A collaborator's note always follows the latest schedule. A transition
      // describes one particular version, even when its dates are unchanged.
      requireThat(!old.archived && (level >= 3 || prior.s !== 2), 409, '项目已结束或归档，请刷新后核对。');
      const current = plan(prior);
      const details = level >= 3 ? plan(op.log, true) : current;
      if (level >= 3) {
        const unchanged = !details.action && JSON.stringify(details) === JSON.stringify(current);
        if (rev !== old.rev) requireThat(unchanged, 409, '进度已变更，请刷新再提交。');
        if (hasLifecycle(prior) && !details.action)
          requireThat(unchanged, 422, '更改排期或状态时请选择对应的进展操作。');
      }
      project.logs.push(entry(op.log, uid, str(op.log.t, 16000), details, prior));
    } else {
      requireThat(rev === old.rev, 409, '另一位成员已更新，请刷新后再修改。');
      if (kind === 'archive') {
        requireThat(level >= 3, 403);
        requireThat(typeof op.archived === 'boolean');
        if (op.archived) project.archived = true;
        else delete project.archived;
      } else if (kind === 'restore') {
        requireThat(uid === OWNER, 403);
        requireThat(
          snapshot && snapshot.id === pid && snapshot.rev === op.source && snapshot.rev < rev,
          404,
          '历史版本不存在。',
        );
        Object.assign(project, baseInfo(snapshot));
        // A restore never discards new entries or any discussion.
        snapshot.logs.forEach((v, i) => {
          const l = project.logs[i];
          requireThat(l?.id === v.id, 409);
          if (l.t !== v.t || l.next !== v.next)
            Object.assign(l, { t: v.t, next: v.next, editedBy: uid, editedAt: Date.now() });
        });
        const d = dateNow();
        const restored = entry({ d }, uid, '', plan(snapshot.logs.at(-1)), prior);
        restored.restoredFrom = op.source;
        project.logs.push(restored);
        if (restored.s !== 2) delete project.archived;
      } else if (kind === 'edit') {
        requireThat(level >= 3, 403);
        Object.assign(project, baseInfo(op.info));
        if (op.log) {
          const details = plan({ ...plan(prior), ...op.log, s: prior.s }, true);
          requireThat(!details.action || details.action === 'plan');
          if (!details.action && hasLifecycle(prior)) details.action = 'plan';
          project.logs.push(entry(op.log, uid, '', details, prior));
        }
      } else if (kind === 'correct') {
        requireThat(l?.t && l.id === op.entryId && Number.isInteger(index), 409);
        requireThat(level >= 3 || l.author === uid, 403);
        l.t = str(op.body, 16000);
        l.editedBy = uid;
        l.editedAt = Date.now();
        if (level >= 3) {
          l.next = text(op.next);
          requireThat(l.s !== 1 || l.next);
        }
      } else throw new Problem(400, '未知项目操作。');
    }
  }
  project.rev = (old?.rev || 0) + 1;
  try {
    validateWorkspace({ version: 2, projects: [project], requests: [] });
  } catch {
    throw new Problem(422, '请检查项目内容和日期。');
  }
  requireThat(JSON.stringify(project).length <= 1000000, 413, '团队项目已达到容量限制。');
  const meta = {
    id: pid,
    name: project.name,
    color: project.c,
    icon: ['book', 'scan', 'file', 'layers', 'file', 'layers', 'file'][project.c],
  };
  if (!old) s.projects.unshift(meta);
  else
    Object.assign(
      s.projects.find((p) => p.id === pid),
      meta,
    );
  return project;
}
export function manage(s, uid, op) {
  requireThat(uid === OWNER, 403, '只有组织管理员可以修改授权。');
  requireThat(s.version === op.version, 409, '人员或权限已发生变化，请刷新核对。');
  const revoke = [],
    summary = [];
  requireThat(Array.isArray(op.changes) && op.changes.length > 0 && op.changes.length <= 500);
  for (const c of op.changes) {
    const u = user(s, c.id),
      d = dept(s, c.id);
    requireThat(c.id !== OWNER && !!(u || d) && !u?.left);
    if (op.kind === 'grant') {
      requireThat(s.synced || (s.passwords && !s.bound), 409, '请先完成组织设置。');
      const p = s.projects.find((p) => p.id === c.p);
      requireThat(p && (u ? [-1, 0, 1, 2, 3] : [-1, 1, 2]).includes(c.level));
      if (s.partial) requireThat(c.level === 0 || (d && c.level === -1), 409, '需先完成通讯录核对。');
      const prev = s.grants.find((g) => g.id === c.id && g.p === c.p);
      const labels = ['禁止', '只读', '协作者', '负责人'];
      const previous = prev ? labels[prev.level] + (prev.deep ? '（含下级）' : '') : '未设置';
      s.grants = s.grants.filter((g) => g.id !== c.id || g.p !== c.p);
      if (c.level >= 0)
        s.grants.push({ p: c.p, id: c.id, level: c.level, deep: !!d && c.deep === true });
      summary.push(
        p.name +
          ' / ' +
          (u || d).name +
          ' · ' +
          previous +
          ' → ' +
          (c.level === -1 ? '移除' : labels[c.level]) +
          (d && c.deep ? '（含下级）' : ''),
      );
    } else {
      requireThat(op.kind === 'status' && u && ['active', 'disabled'].includes(c.status));
      if (c.status === 'active')
        requireThat(
          !s.partial && !u.missing && (u.depts.length || u.publicSignup),
          409,
          '该成员需要重新同步。',
        );
      const previous = { active: '已开通', disabled: '已停用', pending: '待激活' }[u.status];
      u.status = c.status;
      revoke.push(u.id);
      summary.push(u.name + ' · ' + previous + ' → ' + (c.status === 'active' ? '已开通' : '已停用'));
    }
  }
  return { revoke, details: summary };
}
export function teamView(s, uid, read, events, config) {
  const admin = uid === OWNER;
  const visible = s.projects.filter((p) => access(s, uid, p.id).level);
  const names = new Set([uid]);
  const teams = visible.map(({ id }) => {
    const data = read(id);
    const members = s.users.flatMap((u) => {
      const { level } = access(s, u.id, id);
      if (level) names.add(u.id);
      return level ? [{ id: u.id, level }] : [];
    });
    for (const l of data.logs) {
      names.add(l.author);
      for (const r of l.replies) names.add(r.u);
    }
    return { ...data, members, access: access(s, uid, id) };
  });
  const users = s.users
    .filter((u) => admin || names.has(u.id))
    .map((u) => {
      const { id, name, post, color, status, left, missing, depts, login } = u;
      return admin
        ? {
            id,
            name,
            post,
            color,
            status,
            left,
            missing,
            depts,
            login,
            publicSignup: u.publicSignup,
            rights: u.rights,
          }
        : { id, name, color };
    });
  const safe = admin
    ? {
        users,
        projects: s.projects,
        depts: s.depts,
        grants: s.grants,
        version: s.version,
        events,
        configured: !!config,
        bound: !!s.bound,
        partial: s.partial,
        synced: s.synced,
        checked: s.checked,
        org: s.depts[0].name,
        syncing: !!s.job,
        eventsEnabled: !!config?.token,
        problem: s.problem || '',
      }
    : { users, projects: visible, grants: [], depts: [] };
  safe.rights = rightsOf(user(s, uid));
  safe.passwords = !!s.passwords && !s.bound;
  return { admin, uid, s: safe, teams, version: s.version };
}
export function newId(prefix) {
  return prefix + crypto.randomUUID().replaceAll('-', '');
}
export function reconcile(s, job) {
  const next = [{ id: ROOT, name: job.org, parent: null }];
  const byDing = new Map(s.depts.filter((x) => x.external).map((d) => [d.external, d.id]));
  for (const d of job.depts) if (!byDing.has(d.external)) byDing.set(d.external, newId('d'));
  for (const d of job.depts)
    next.push({
      id: byDing.get(d.external),
      name: d.name,
      external: d.external,
      parent: byDing.get(d.parent) || ROOT,
    });
  const seen = new Set(),
    revoke = [];
  for (const m of job.users) {
    let u = s.users.find((u) => u.external === m.external && !u.left);
    if (m.external === s.bound.owner) u = user(s, OWNER);
    if (u?.union && m.union && u.union !== m.union)
      throw new Problem(409, '成员标识发生变化，需核实账号。');
    if (!u) {
      u = { id: newId('u'), color: 1 + (s.users.length % 7), status: 'pending' };
      s.users.push(u);
    }
    const groups = [...new Set(m.groups.map((d) => byDing.get(d)).filter(Boolean))];
    requireThat(groups.length, 409);
    Object.assign(u, {
      name: m.name,
      post: m.post,
      login: m.external,
      external: m.external,
      union: m.union || u.union,
      depts: groups,
      missing: false,
    });
    if (m.inactive && u.id !== OWNER) {
      u.status = 'disabled';
      revoke.push(u.id);
    }
    seen.add(u.id);
  }
  requireThat(seen.has(OWNER), 409, '未在同步范围中找到管理员，请检查部门范围。');
  for (const u of s.users)
    if (!seen.has(u.id) && !u.left) {
      u.missing = true;
      u.status = 'disabled';
      u.depts = [];
      revoke.push(u.id);
    }
  s.depts = next;
  s.grants = s.grants.filter((g) => user(s, g.id) || dept(s, g.id));
  s.checked = Date.now();
  s.synced = true;
  s.partial = false;
  s.problem = '';
  return revoke;
}

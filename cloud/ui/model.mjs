import { capped, expired } from '../permissions.mjs';
export const root = 'all';
export const OWNER = 'u0';
export const roleList = ['禁止访问', '只读', '协作者', '负责人', '管理员'];
export const roleNotes = [
  '无法查看项目和动态',
  '可查看项目进度和共享记录',
  '可追加进展，修改自己的记录',
  '可管理项目内容和全部进展',
  '可管理组织、授权、审计与恢复',
];
export const statusText = { active: '已启用', pending: '待激活', disabled: '已停用' };
export const person = (s, id) => s.users.find((u) => u.id === id);
export const dept = (s, id) => s.depts.find((d) => d.id === id);
export const project = (s, id) => s.projects.find((p) => p.id === id);
export const target = (s, id) => person(s, id) || dept(s, id);
export const titleOf = (s, id) => target(s, id)?.name || '—';
export function isUnder(s, child, parent) {
  let d = dept(s, child);
  for (let n = 0; d && n < s.depts.length; n++) {
    if (d.id === parent) return true;
    d = dept(s, d.parent);
  }
  return false;
}
export const belongs = (s, u, d, deep = true) =>
  u.depts.some((id) => (deep ? isUnder(s, id, d) : id === d));
export const names = (s, u) =>
  u.publicSignup ? '独立账号' : u.depts.map((d) => dept(s, d)?.name).join('、');
export function access(s, uid, pid) {
  const user = person(s, uid);
  if (
    !user ||
    !project(s, pid) ||
    user.status !== 'active' ||
    user.left ||
    user.missing ||
    expired(user)
  )
    return { level: 0, via: '账号未启用', sources: [] };
  if (uid === OWNER) return { level: 4, via: '唯一管理员', sources: [] };
  const rules = s.grants.filter((g) => g.p === pid);
  const direct = rules.find((g) => g.id === uid);
  const team = rules
    .filter((g) => dept(s, g.id) && belongs(s, user, g.id, g.deep))
    .sort((a, b) => b.level - a.level);
  const effective = direct || (!user.publicSignup && team[0]);
  const final = capped(user, effective?.level || 0);
  return {
    level: final,
    via:
      final < (effective?.level || 0)
        ? '受功能权限限制'
        : direct
          ? direct.level === 0
            ? '个人禁止'
            : '个人授权'
          : team.length
            ? titleOf(s, team[0].id) + ' · 继承'
            : '未授权',
    sources: direct ? [direct, ...team] : team,
  };
}
export const visible = (s, uid) => s.projects.filter((p) => access(s, uid, p.id).level > 0);
export const staff = (s, p) => s.users.filter((u) => access(s, u.id, p).level > 0);
export function delta(s, after) {
  const changes = [];
  for (const u of s.users)
    for (const p of s.projects) {
      const before = access(s, u.id, p.id).level,
        next = access(after, u.id, p.id).level;
      if (before !== next) changes.push({ u, p, before, next });
    }
  return changes;
}
export function setGrant(s, g) {
  if (g.id === OWNER || !target(s, g.id) || !project(s, g.p)) return s;
  const member = person(s, g.id);
  const allowed = member ? [-1, 0, 1, 2, 3] : [-1, 1, 2];
  if (member?.left || !allowed.includes(g.level)) return s;
  const grants = s.grants.filter((a) => a.p !== g.p || a.id !== g.id);
  if (g.level >= 0) grants.push(g);
  return { ...s, grants };
}

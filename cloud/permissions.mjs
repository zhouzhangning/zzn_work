// Stable indices match the workspace router. 5 is reserved for the owner.
export const features = [
  [0, '工作台', '查看允许范围内的概览', '使用快捷操作'],
  [1, '我的项目', '查看个人项目和授权的团队项目', '维护个人项目，团队操作按项目角色'],
  [7, '我的任务', '查看个人任务', '创建、跟进和验收任务'],
  [2, '需求池', '查看个人需求', '记录与更新需求'],
  [3, '工作周报', '查看可见项目的周报', '复制周报，导出另需授权'],
  [8, 'AI 开发守则', '查看基础守则和个人约定', '维护自己的开发约定'],
  [6, '信息中心', '阅读已订阅的信息', '管理订阅、同步和收藏'],
  [4, '代码工具库', '查看自己的工具与版本', '登记工具并维护版本'],
];
export const levels = ['关闭', '查看', '使用'];
export const options = ['导出数据', '任务写入项目进展', '发布工具版本'];
export const plans = [
  ['外部访客', '指定项目只读', '110000000'],
  ['项目协作', '跟进项目和任务', '220100021'],
  ['个人工作台', '个人项目与需求', '222200221'],
];
export const durations = [7, 30, 90, 365, 0];
export const policy = { open: true, plan: 0, days: 30, retention: 7 };
export const legacy = { m: '222220222', extra: '111', plan: -1, until: 0, days: 0 };
export const expired = (u) => !!u?.rights?.until && u.rights.until <= Date.now();
export const rightsOf = (u) => (u?.id === 'u0' ? legacy : u?.rights || legacy);
export const level = (r, index) => Number(r.m[index]);
export function possible(m, i) {
  return [true, m[1] === '2' && m[7] === '2', m[4] === '2'][i];
}
export function capped(u, value) {
  if (!u || expired(u) || u.status !== 'active' || u.left || u.missing) return 0;
  if (u.id === 'u0') return value;
  const cap = level(rightsOf(u), 1);
  return Math.min(value, cap === 2 ? 3 : cap);
}
export function validRights(r) {
  return (
    r &&
    typeof r.m === 'string' &&
    /^[012]{5}0[012]{3}$/.test(r.m) &&
    /[12]/.test(r.m) &&
    typeof r.extra === 'string' &&
    /^[01]{3}$/.test(r.extra) &&
    options.every((_, i) => r.extra[i] === '0' || possible(r.m, i)) &&
    [-1, 0, 1, 2].includes(r.plan) &&
    durations.includes(r.days)
  );
}
export function describe(r, prior) {
  const result = [];
  for (const [i, label] of features) {
    const was = prior?.m[i] || '0';
    if (was !== r.m[i]) result.push(label + ' ' + levels[was] + '→' + levels[r.m[i]]);
  }
  options.forEach((label, i) => {
    if ((prior?.extra[i] || '0') !== r.extra[i])
      result.push(label + (r.extra[i] === '1' ? '开启' : '关闭'));
  });
  if (prior?.days !== r.days || prior?.until !== r.until) result.push(r.days ? r.days + ' 天' : '长期');
  return result;
}

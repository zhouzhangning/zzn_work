// Stable wire indices: 5 is owner-only. Retired card slots m[7] and extra[1]
// must never be mapped to the renamed task workspace or to a new action.
export const features = [
  [0, '工作台', '查看允许范围内的概览', '使用快捷操作'],
  [1, '我的任务', '查看个人任务和授权的团队任务', '维护个人任务，团队操作按任务角色'],
  [2, '需求池', '查看个人需求', '记录与更新需求'],
  [3, '工作周报', '查看可见任务的周报', '复制周报，导出另需授权'],
  [8, 'AI 开发守则', '查看基础守则和个人约定', '维护自己的开发约定'],
  [6, '信息中心', '阅读已订阅的信息', '管理订阅、同步和收藏'],
  [4, '工具库中心', '查看自己的工具与版本', '登记工具并维护版本'],
];
export const levels = ['关闭', '查看', '使用'];
export const options = [
  [0, '导出数据', '只导出可见数据'],
  [2, '发布工具版本', '需允许使用工具库中心，包含版本验证与交付'],
];
export const enabledOptions = (r) =>
  options.filter(([i]) => r.extra[i] === '1').map(([, label]) => label);
export const plans = [
  ['外部访客', '指定任务只读', '110000000'],
  ['任务协作', '跟进团队任务', '220100001'],
  ['个人工作台', '个人任务与需求', '222200201'],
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
    features.some(([i]) => r.m[i] !== '0') &&
    typeof r.extra === 'string' &&
    /^[01]{3}$/.test(r.extra) &&
    [...r.extra].every((flag, i) => flag === '0' || possible(r.m, i)) &&
    [-1, 0, 1, 2].includes(r.plan) &&
    durations.includes(r.days)
  );
}
export function describe(r, prior, audit = true) {
  const result = [];
  // Record changes from older clients in the audit trail without offering the retired controls.
  for (const [i, label] of audit ? [...features, [7, '旧任务卡']] : features) {
    const was = prior?.m[i] || '0';
    if (was !== r.m[i]) result.push(label + ' ' + levels[was] + '→' + levels[r.m[i]]);
  }
  for (const [i, label] of audit ? [...options, [1, '旧任务卡写入进展']] : options) {
    if ((prior?.extra[i] || '0') !== r.extra[i])
      result.push(label + (r.extra[i] === '1' ? '开启' : '关闭'));
  }
  if (prior?.days !== r.days || prior?.until !== r.until) result.push(r.days ? r.days + ' 天' : '长期');
  return result;
}

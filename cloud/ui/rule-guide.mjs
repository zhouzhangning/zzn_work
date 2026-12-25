// Only the reviewed public manifest is bundled. Private overrides live in the account.
import guide from '../work-rules.json' with { type: 'json' };
export { rankRules } from '../rule-search.mjs';
export { ruleTree } from '../rule-tree.mjs';

export const modes = {
  explain: ['只解释', 'Explain', 'Investigate read-only. Cite evidence and open questions. Do not edit, build or deploy.'],
  ui: ['改界面', 'Change UI', 'Reuse existing components. Verify narrow screens, long labels, keyboard access and desktop layout.'],
  fix: ['修复问题', 'Fix a bug', 'Reproduce first, then verify the fix and adjacent behavior with a regression check.'],
  feature: ['开发功能', 'Build a feature', 'Define scope and acceptance first. Plan risks and recovery for data, permission or cross-module changes.'],
  release: ['发布版本', 'Release check', 'Prepare a checklist only. Verify target, revision, authorization, evidence and rollback version. Do not deploy.'],
};
export const agents = { codex: 'Codex', claude: 'Claude Code', gemini: 'Gemini CLI' };
export const domains = {
  cad: ['CAD', 'CAD', 'cad-skill'],
  dce: ['DCE 文档', 'DCE documents', 'dce-generation'],
  paper: ['论文', 'Papers', 'paper-research'],
  research: ['调研', 'Research', 'research-agent'],
};
const English = {
  personal: 'Be concise. Verify facts, preserve existing work and respect desktop permissions.',
  engineering: 'Check local status, agree on acceptance and report gaps. Plan behavior changes before coding.',
  project: 'Check the project and nested instructions.',
  onboarding: 'Follow the project’s setup and verification steps.',
  design: 'Preserve project colors, typography, layout and interactions.',
  release: 'Review release, rollback and live verification steps.',
  approval: 'Stay within the approved scope. Report any missing permission.',
};

export function resolve(entries, projectId, fixed) {
  if (fixed) return { rule: fixed, source: 'task' };
  const project = projectId && entries.find((r) => r.projectId === projectId);
  const selected = project || entries.find((r) => !r.projectId);
  if (!selected) return { source: 'base', rule: { mode: 'explain', agent: 'codex', domain: '', note: '' } };
  const { mode, agent, domain, note } = selected;
  return { rule: { mode, agent, domain, note }, source: project ? 'project' : 'personal' };
}

export function guidance(rule, en = false) {
  const mode = modes[rule.mode];
  const sources = guide.rules
    .filter((r) => (!r.only || r.only.includes(mode[0])) && !r.except?.includes(mode[0]))
    .map((r) => [r.source?.startsWith('skills/') ? r.source.split('/')[1] : r.project || r.source,
      en ? English[r.id] : r.text]);
  const file = guide.agents[agents[rule.agent]];
  if (file !== 'AGENTS.md') sources.push([file, en ? 'Check the tool-specific instructions.' : '核对工具专用约定。']);
  if (rule.domain) sources.push([domains[rule.domain][2], en ? 'Check domain-specific requirements.' : '核对领域要求和验收办法。']);
  return { purpose: en ? mode[2] : guide.modes[mode[0]], sources };
}

export function ticket(t, { mode, agent, domain }) {
  return { schema: 'orbit-work/v1', taskId: t.id, revision: t.revision, mode, agent, domain };
}

export function compatible(result, t, rule, commit) {
  const expected = ticket(t, rule);
  return result?.schema === 'orbit-check/v1' && Object.keys(result).length === 12 &&
    ['taskId','revision','mode','agent','domain'].every((k) => result[k] === expected[k]) &&
    (!commit || result.commit === commit) && typeof result.passed === 'boolean' &&
    ['manual','visual','review','python','node'].includes(result.scope) &&
    typeof result.checkedAt === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/.test(result.checkedAt) && Number.isFinite(Date.parse(result.checkedAt)) &&
    new Date(result.checkedAt).toISOString().slice(0,19) === result.checkedAt.slice(0,19) &&
    [result.commit, result.workspace, result.rules].every((v, i) =>
      typeof v === 'string' && (/^[0-9a-f]{64}$/.test(v) || (!i && /^[0-9a-f]{40}$/.test(v))));
}

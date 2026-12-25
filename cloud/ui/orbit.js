'use strict';
/* ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
 */
const icons = {
  Folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z"/>',
  ChevronDown: '<path d="m6 9 6 6 6-6"/>',
  Box: '<path d="M21 8v8a2 2 0 0 1-1 1.73l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 16V8a2 2 0 0 1 1-1.73l7-4a2 2 0 0 1 2 0l7 4A2 2 0 0 1 21 8ZM3.3 7 12 12l8.7-5M12 22V12"/>',
  Bug: '<path d="m8 2 2 2m6-2-2 2M9 7V6a3 3 0 0 1 6 0v1M6 10 3 7m3 7H2m4 3-3 3m15-10 3-3m-3 7h4m-4 3 3 3m-9-7v8"/><rect x="6" y="7" width="12" height="14" rx="6"/>',
  BookOpen:
    '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  ScanLine:
    '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
  FileText:
    '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  Calculator:
    '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
  Headset:
    '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>',
  Boxes:
    '<path d="M2.97 12.92A2 2 0 0 0 2 14.63v3.24a2 2 0 0 0 .97 1.71l3 1.8a2 2 0 0 0 2.06 0L12 19v-5.5l-5-3-4.03 2.42Z"/><path d="m7 16.5-4.74-2.85"/><path d="m7 16.5 5-3"/><path d="M7 16.5v5.17"/><path d="M12 13.5V19l3.97 2.38a2 2 0 0 0 2.06 0l3-1.8a2 2 0 0 0 .97-1.71v-3.24a2 2 0 0 0-.97-1.71L17 10.5l-5 3Z"/><path d="m17 16.5-5-3"/><path d="m17 16.5 4.74-2.85"/><path d="M17 16.5v5.17"/><path d="M7.97 4.42A2 2 0 0 0 7 6.13v4.37l5 3 5-3V6.13a2 2 0 0 0-.97-1.71l-3-1.8a2 2 0 0 0-2.06 0l-3 1.8Z"/><path d="M12 8 7.26 5.15"/><path d="m12 8 4.74-2.85"/><path d="M12 13.5V8"/>',
  CodeXml: '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
  LayoutDashboard:
    '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  Layers:
    '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  Inbox:
    '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  ChartNoAxesCombined:
    '<path d="M12 16v5"/><path d="M16 14v7"/><path d="M20 10v11"/><path d="m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15"/><path d="M4 18v3"/><path d="M8 14v7"/>',
  ChevronsUpDown: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
  Search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  Plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  Database:
    '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>',
  HardDrive:
    '<path d="M10 16h.01"/><path d="M2.212 11.577a2 2 0 0 0-.212.896V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5.527a2 2 0 0 0-.212-.896L18.55 5.11A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><path d="M21.946 12.013H2.054"/><path d="M6 16h.01"/>',
  PanelLeft: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
  ChevronRight: '<path d="m9 18 6-6-6-6"/>',
  LockKeyhole:
    '<circle cx="12" cy="16" r="1"/><rect x="3" y="10" width="18" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>',
  ArrowUpRight: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  Sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  Moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
  SquarePen:
    '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/>',
  Activity:
    '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
  MessageCircleMore:
    '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/><path d="M8 12h.01"/><path d="M12 12h.01"/><path d="M16 12h.01"/>',
  Flag: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
  ChevronLeft: '<path d="m15 18-6-6 6-6"/>',
  Diamond:
    '<path d="M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41l-7.59-7.59a2.41 2.41 0 0 0-3.41 0Z"/>',
  ChartNoAxesGantt: '<path d="M6 5h12"/><path d="M4 12h10"/><path d="M12 19h8"/>',
  List: '<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>',
  CircleDashed:
    '<path d="M10.1 2.182a10 10 0 0 1 3.8 0"/><path d="M13.9 21.818a10 10 0 0 1-3.8 0"/><path d="M17.609 3.721a10 10 0 0 1 2.69 2.7"/><path d="M2.182 13.9a10 10 0 0 1 0-3.8"/><path d="M20.279 17.609a10 10 0 0 1-2.7 2.69"/><path d="M21.818 10.1a10 10 0 0 1 0 3.8"/><path d="M3.721 6.391a10 10 0 0 1 2.7-2.69"/><path d="M6.391 20.279a10 10 0 0 1-2.69-2.7"/>',
  Columns3: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/>',
  ArrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  Copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  Printer:
    '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  Pencil:
    '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  Link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  Download:
    '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
  Upload:
    '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
  Check: '<path d="M20 6 9 17l-5-5"/>',
  X: '<path d="M6 6l12 12M18 6 6 18"/>',
  Presentation: '<path d="M2 3h20M4 3v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V3M12 16v5M7 22l5-3 5 3"/>',
  Globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2q-8 10 0 20 8-10 0-20"/>',
};

const EN = (() => {
    try {
      return localStorage.getItem('orbit.lang') === 'en';
    } catch {
      return false;
    }
  })(),
  L = (zh, en) => (EN ? en : zh);
if (EN) document.documentElement.lang = 'en';
const cloud = true;
function resetReportViews() {
  reportUI.reset();
  resetLibraryReports();
}
function leaveAccount(expired = false) {
  recovery.prepareExit(expired);
  resetReportViews();
  tasks.book.reset();
  document.documentElement.hidden = true;
  location.replace('/');
}
if (cloud) {
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      resetReportViews();
      tasks.book.reset();
      document.documentElement.hidden = true;
      location.reload();
    }
  });
  window.addEventListener('storage', (e) => {
    if (e.key === 'orbit.logout') leaveAccount();
  });
}
function localizeExamples(d) {
  const m = {
      '已完成 120 条问答评测，引用正确率从 82% 提升到 91%。':
        'Citation accuracy rose from 82% to 91% across 120 test questions.',
      '客服试用前，验证常见问题的答案与引用是否一致。':
        'Check answers against the source manuals before the support pilot.',
      '已完成报价规则梳理，整理出 50 份历史订单。':
        'Reviewed pricing rules and prepared 50 historical orders.',
      '验证产线缺陷识别，重点排查反光场景的漏检。':
        'Validate defect detection on the line, particularly missed defects under glare.',
      '复核首批缺陷样本，仍缺少强反光场景数据。':
        'Reviewed the first batch. High-glare examples are still missing.',
      '已标记 6 类高风险条款，完成法务初审。': 'Legal reviewed six categories of high-risk clauses.',
      '核对合同金额、主体和日期等关键字段。': 'Verify amounts, counterparties and dates in contracts.',
      '用 50 份历史订单回测报价结果。': 'Backtest quote accuracy on 50 historical orders.',
      '让工单自动进入正确的负责人队列。': 'Route support tickets to the correct queues.',
      '完成 4 类工单的路由规则配置。': 'Configured routing for four ticket categories.',
      '请产线补充 30 张强反光样本': 'Request 30 high-glare samples from Production',
      '评测报告 v2 · 120 条': 'Evaluation v2 · 120 questions',
      邀请售后组完成首批灰度试用: 'Invite Support to run the pilot',
      与法务确认高风险条款清单: 'Confirm high-risk clauses with Legal',
      '确认业务需求与试点范围。': 'Agreed on requirements and pilot scope.',
      在测试环境验证转派流程: 'Test handoffs in staging',
      对照历史订单计算误差: 'Measure variance against historical orders',
      '对齐税率和计价单位。': 'Aligned tax rates and units.',
      '冻结首轮测试题集。': 'Finalized the first test set.',
      '确定质检样本范围。': 'Defined the inspection sample set.',
      '确定首批审核规则。': 'Defined initial checks.',
      设备说明书自动翻译: 'Machine manual translation',
      完成下一阶段验证: 'Validate the next phase',
      '梳理合同风险项。': 'Mapped contract risks.',
      销售拜访纪要提取: 'Sales visit summaries',
      图纸版本差异比对: 'Engineering drawing comparison',
      采购邮件自动分类: 'Procurement inbox triage',
      '完成文档清洗。': 'Cleaned source documents.',
      '更新手册索引。': 'Updated the manual index.',
      '核对缺陷分类。': 'Validated defect categories.',
      '补充金额校验。': 'Added amount checks.',
      '梳理售后队列。': 'Mapped support queues.',
      合同智能审核: 'Contract Review',
      智能报价助手: 'Pricing Assistant',
      历史订单回测: 'Quote backtest',
      售后工单分流: 'Support Routing',
      缺陷复核清单: 'Defect review list',
      法务初审纪要: 'Legal review notes',
      工单配置说明: 'Routing reference',
      企业知识库: 'Knowledge Copilot',
      回测样本表: 'Backtest samples',
      灰度试用: 'Pilot rollout',
      视觉质检: 'Vision Inspection',
      样本复核: 'Sample review',
      业务验收: 'User acceptance',
      流程联调: 'Integration tests',
      技术部: 'Engineering',
      销售部: 'Sales',
      工程部: 'Operations',
      采购部: 'Procurement',
    },
    dic = new Map(Object.entries(m).map(([zh, en]) => (EN ? [zh, en] : [en, zh])));
  for (const p of [...d.projects, ...d.requests])
    for (const item of [p, ...(p.logs || [])])
      for (const k of ['name', 'source', 'goal', 'node', 'next', 't', 'proof'])
        if (dic.has(item[k])) item[k] = dic.get(item[k]);
}

let meetingIDs = null,
  reviewing = false,
  onlyRisk = false;
const $ = (id) => document.getElementById(id),
  dialog = $('modal'),
  main = $('main');
const E = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (t) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[t],
  );
const I = (name, size = 17) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
// Match the server's feature slots. Demo data stays local and separate.
function canUse(slot, level=1) {
  if (slot===5 || slot===9) return mine() && admin();
  return !mine() || admin() || Number(teamState.rights?.m[slot]||0)>=level;
}
function extra(i) { return !mine() || admin() || teamState.rights?.extra?.[i]==='1' }
function actionAllowed(action) {
  if(!mine() || admin()) return true;
  const [op,id]=action.split(':');
  const quick=tab!==0 || canUse(0,2);
  if(op==='page')return canUse(+id);
  if (['demo','spaces'].includes(op) && teamState.rights?.plan!==-1) return false;
  if(['taskVersions','previewTask','reportHit','admin','syncpage','versions','share','rights','restore','snapshots','snapshot','fork'].includes(op))return false;
  if(['print','copyreport','partialReport'].includes(op))return canUse(3,2)&&extra(0);
  if(['data','download'].includes(op))return extra(0);
  if(['new','log','edit','correct','reply','archive'].includes(op))return canUse(1,2)&&quick;
  if(['review','detail','scope','feed','todo','metric','locate','risk'].includes(op))return canUse(1);
  if(op==='convert')return canUse(1,2)&&canUse(2,2)&&quick;
  if(op==='ask')return canUse(2,id?1:2)&&(!!id||quick);
  if(op==='rule')return canUse(8,['pick','open','reload','toggle','expand','collapse','copy'].includes(id)?1:2);
  if(op==='task'){
    if(id.startsWith('rules'))return canUse(8,id==='rulesExport'?1:2)&&(id!=='rulesExport'||extra(0));
    return ['export','part'].includes(id) && canUse(7) && extra(0);
  }
  if(op==='retryLibrary')return canUse(4);
  if(op==='lib'){
    if(!canUse(4))return false;
    if(['backups','restore','reports','summary','events','product','retryReports'].includes(id))return false;
    if(id==='download')return extra(0);
    if(['release','check','ship','accept','receipt'].includes(id)&&!extra(2))return false;
    if(['link','project','ship'].includes(id)&&!canUse(1))return false;
    return ['lib','tab','open','reload','copy','project','mode','filter','clear','clearSearch'].includes(id)||canUse(4,2);
  }
  return true;
}
function B(action, text, icon = '', cls = 'btn', hint = '') {
  if (!actionAllowed(action)) return '';
  return `<button type="button" data-a="${action}" class="${cls}" ${hint ? 'title="' + E(hint) + '" aria-label="' + E(hint) + '"' : ''}>${icon ? I(icon, cls === 'ico' ? 17 : 16) : ''}${text}</button>`;
}
const ico = (a, i, h) => B(a, '', i, 'ico', h),
  grey = (t) => '<span class="small">' + E(t) + '</span>';
const dt = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
const date = (d) => new Date(d + 'T12:00:00'),
  today = () => dt(),
  add = (d, n) => {
    let v = date(d);
    v.setDate(v.getDate() + n);
    return dt(v);
  },
  ago = (n) => add(today(), n),
  days = (a, b) => Math.round((date(a) - date(b)) / 86400000),
  dayname = (d) => '日一二三四五六'[date(d).getDay()],
  mon = (d) => add(d, -((date(d).getDay() + 6) % 7)),
  short = (d) =>
    d
      ? EN
        ? date(d).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })
        : +d.slice(5, 7) + '月' + +d.slice(8) + '日'
      : L('待定', 'TBD');
const valid = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && add(d, 0) === d;
const palette = ['#6957ed', '#397ff0', '#f08a36', '#0eb397', '#a260df', '#e05d83', '#53708c'],
  glyphs = ['BookOpen', 'ScanLine', 'FileText', 'Calculator', 'Headset', 'Boxes', 'CodeXml'];
const status = [
    L('推进中', 'In progress'),
    L('待协调', 'Needs input'),
    L('已结项', 'Closed'),
    L('已暂停', 'Paused'),
  ],
  stateColor = ['var(--blue)', 'var(--gold)', 'var(--green)', 'var(--muted)'],
  labels = [
    L('工作台', 'Overview'),
    L('我的任务', 'My tasks'),
    L('需求池', 'Intake'),
    L('工作周报', 'Weekly report'),
    L('工具库中心', 'Tool library'),
  ],
  navicons = ['LayoutDashboard', 'Layers', 'Inbox', 'ChartNoAxesCombined', 'Box'];
const last = (p) => p.logs.at(-1),
  active = (p) => last(p).s !== 2,
  orb = (p) => `<span class="orb" style="--c:${palette[p.c]}">${I(glyphs[p.c], 16)}</span>`;
const tag = (name, color) =>
    `<span class="tag" style="--k:${color}"><span class="pip"></span>${E(name)}</span>`,
  badge = (p) => tag(lifeStatus(last(p)), lifeColor(last(p)));
function lifeStatus(l) {
  if (l.phase === 'review') return L('待验收', 'In review');
  if (l.phase === 'stopped') return L('已终止', 'Stopped');
  return status[l.s];
}
function lifeColor(l) {
  return l.phase === 'review' ? 'var(--green)' : l.phase === 'stopped' ? 'var(--red)' : stateColor[l.s];
}
function lifeDateLabel(l, kind) {
  if (kind === 'follow') return l.s === 3 ? L('复查', 'Revisit') : L('跟进', 'Follow up');
  if (kind === 'due') return l.phase === 'review' ? L('验收', 'Review') : L('节点', 'Milestone');
  if (kind === 'end') return L('计划结束', 'Target end');
  return L('实际结束', 'Actual end');
}
function lifeDateKeys(l) {
  if (l.s === 2) return ['end','actual'];
  return l.follow || l.s === 1 || l.s === 3 ? ['follow','due','end'] : ['due','end'];
}
function lifeSchedule(l) {
  return lifeDateKeys(l)
    .map(k => lifeDateLabel(l,k) + ' ' + (l[k] || (l.s === 2 ? L('未记录', 'Not recorded') : L('待补', 'TBD'))))
    .join(' · ');
}
function lifeShort(d) {
  return d && d.slice(0,4) !== today().slice(0,4) ? d : short(d);
}
function lifeDateFlags(l, now = today()) {
  if (l.s === 2) return [];
  const flags = lifeDates(l).filter(x => x.date < now).map(x =>
    lifeDateLabel(l,x.kind) + L('逾期 ', ' overdue by ') + days(now,x.date) + L(' 天','d'));
  if (lifeAtRisk(l)) flags.push(L('超出项目计划', 'Beyond project target'));
  if (!l.due) flags.push(L('节点待排期', 'Milestone TBD'));
  if (!l.end) flags.push(L('缺计划结束日', 'Target end TBD'));
  if (!l.follow && (l.s === 1 || l.s === 3)) flags.push(lifeDateLabel(l,'follow') + L('待排期', ' TBD'));
  return flags;
}
function lifeNext(l) {
  if (l.s === 2) return l.t;
  return [
    l.phase === 'review' && l.reviewer && !l.next?.includes(l.reviewer) ? L('验收人 ', 'Reviewer ') + l.reviewer : '',
    l.s === 1 ? l.dependency : '',
    l.next || l.node || L('补充下一步', 'Define the next step'),
  ].filter(Boolean).join(' · ');
}
const empty = (txt, btn = '') => `<div class="empty">${I('Layers', 26)}${txt}${btn}</div>`;
let timer;
function tell(msg) {
  const x = $('notice');
  x.textContent = msg;
  x.className = 'show';
  clearTimeout(timer);
  timer = setTimeout(() => (x.className = ''), 3300);
}
function key() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}
function blank() {
  return { version: 2, projects: [], requests: [] };
}
function samples() {
  let db = blank();
  const items = [
    [
      '企业知识库',
      '灰度试用',
      -5,
      2,
      0,
      '客服试用前，验证常见问题的答案与引用是否一致。',
      '邀请售后组完成首批灰度试用',
      '已完成 120 条问答评测，引用正确率从 82% 提升到 91%。',
      0,
    ],
    [
      '视觉质检',
      '样本复核',
      -2,
      5,
      1,
      '验证产线缺陷识别，重点排查反光场景的漏检。',
      '请产线补充 30 张强反光样本',
      '复核首批缺陷样本，仍缺少强反光场景数据。',
      -1,
    ],
    [
      '合同智能审核',
      '业务验收',
      -4,
      1,
      0,
      '核对合同金额、主体和日期等关键字段。',
      '与法务确认高风险条款清单',
      '已标记 6 类高风险条款，完成法务初审。',
      0,
    ],
    [
      '智能报价助手',
      '历史订单回测',
      0,
      7,
      0,
      '用 50 份历史订单回测报价结果。',
      '对照历史订单计算误差',
      '已完成报价规则梳理，整理出 50 份历史订单。',
      -2,
    ],
    [
      '售后工单分流',
      '流程联调',
      2,
      8,
      0,
      '让工单自动进入正确的负责人队列。',
      '在测试环境验证转派流程',
      '完成 4 类工单的路由规则配置。',
      -3,
    ],
  ];
  const starts = [-20, -16, -14, -10, -7];
  items.forEach(([name, node, start, end, s, goal, next, result, latest], c) => {
    const make = (d, t, st = 0) => ({
      d: ago(d),
      s: st,
      t,
      next: st === 1 ? next : '完成下一阶段验证',
      node,
      start: ago(start),
      due: ago(end),
      proof: '',
    });
    const logs = [make(starts[c], '确认业务需求与试点范围。')];
    const past = [
      [
        [-10, '完成文档清洗。'],
        [-6, '冻结首轮测试题集。'],
        [-3, '更新手册索引。'],
      ],
      [
        [-9, '确定质检样本范围。'],
        [-4, '核对缺陷分类。'],
      ],
      [
        [-8, '梳理合同风险项。'],
        [-5, '确定首批审核规则。'],
        [-2, '补充金额校验。'],
      ],
      [[-6, '对齐税率和计价单位。']],
      [[-5, '梳理售后队列。']],
    ];
    for (const [d, t] of past[c]) logs.push(make(d, t, [-10, -8, -5, -4].includes(d) ? 1 : 0));
    const log = make(latest, result, s);
    log.next = next;
    log.proof = ['评测报告 v2 · 120 条', '缺陷复核清单', '法务初审纪要', '回测样本表', '工单配置说明'][
      c
    ];
    logs.push(log);
    db.projects.push({
      id: key(),
      owner: ['Maya Chen', 'Liam Park', 'Iris Lin', 'Alex Wu', 'Amir Patel'][c],
      c,
      name,
      goal,
      links: '',
      logs,
    });
  });
  ['设备说明书自动翻译', '销售拜访纪要提取', '图纸版本差异比对', '采购邮件自动分类'].forEach((name, i) =>
    db.requests.push({
      id: key(),
      name,
      source: ['技术部', '销售部', '工程部', '采购部'][i],
      d: ago(-i - 1),
      priority: [0, 1, 1, 2][i],
      notes: '',
      state: 0,
      project: '',
    }),
  );
  return db;
}
let readable = true;
const get = (k) => {
    try {
      return localStorage.getItem('orbit.' + k);
    } catch {
      return null;
    }
  },
  put = (k, v) => localStorage.setItem('orbit.' + k, v);
let space = sessionStorage.getItem('orbit.demo') === 'yes' ? 'demo' : 'mine',
  db,
  raw,
  tab = 0,
  offset = 0,
  view = 0,
  projectMode = 0,
  filter = 'all',
  pool = 0,
  week = mon(today()),
  proofs = false,
  backup = null,
  storageError = false;
const mine = () => space === 'mine',
  dataKey = () => actor + '.' + space + '.v2',
  requests = () => db.requests.filter((x) => x.state === 0);
const ongoing = () => scoped().filter(active),
  news = () =>
    scoped()
      .flatMap((p) => p.logs.map((l, j) => ({ p, l, j })))
      .filter((x) => x.l.t)
      .sort((a, b) => b.l.d.localeCompare(a.l.d) || b.j - a.j);
function validate(x) {
  const str = (...u) => u.every((v) => typeof v === 'string'),
    ids = new Set(),
    fail = () => {
      throw Error(L('备份格式不正确，已保留原数据。', 'Invalid backup. Existing data is unchanged.'));
    };
  const id = (v) => {
    if (!/^[a-z0-9]{1,60}$/.test(v) || !str(v) || ids.has(v)) fail();
    ids.add(v);
  };
  if (!x || x.version !== 2 || !Array.isArray(x.projects) || !Array.isArray(x.requests)) fail();
  for (const p of x.projects) {
    id(p.id);
    if (
      (p.archived !== undefined && typeof p.archived !== 'boolean') ||
      (p.owner !== undefined && !str(p.owner)) ||
      !str(p.name, p.goal, p.links) ||
      !Number.isInteger(p.c) ||
      !palette[p.c] ||
      !Array.isArray(p.logs) ||
      !p.logs.length
    )
      fail();
    let prev = '';
    for (const a of p.logs) {
      if (
        !str(a.d, a.t, a.next, a.node, a.start, a.due, a.proof) ||
        !valid(a.d) ||
        a.d < prev ||
        !Number.isInteger(a.s) ||
        !status[a.s] ||
        (a.start && !valid(a.start)) ||
        (a.due && !valid(a.due)) ||
        !validLifeFields(a)
      )
        fail();
      prev = a.d;
    }
  }
  for (const r of x.requests) {
    id(r.id);
    if (
      !str(r.name, r.source, r.notes, r.project) ||
      (r.project && !x.projects.some((p) => p.id === r.project)) ||
      ![0, 1, 2].includes(r.priority) ||
      ![0, 1, 2].includes(r.state) ||
      !valid(r.d)
    )
      fail();
  }
  return x;
}
const logo =
  '<svg width="31" height="31" viewBox="0 0 32 32" fill="none"><g transform="rotate(-35 16 16)"><ellipse cx="16" cy="16" rx="15" ry="8.6" stroke="currentColor" stroke-width="3.7"/><circle cx="16" cy="16" r="4.3" fill="currentColor"/></g><circle cx="26.5" cy="5.7" r="3.6" fill="currentColor" stroke="var(--rail)" stroke-width="1.5"/></svg>';
let projectCenterOpen = true;
const centerTitle = L('项目管理中心', 'Project center');
function workspaceNavigation() {
  const item = (i) => {
    const count = i === 2 && requests().length
      ? '<span class="grow"></span><span class="miniCount">' + requests().length + '</span>' : '';
    return B('page:' + i, labels[i] + count, navicons[i], 'nav ' + (tab === i ? 'on' : ''));
  };
  const children = [4, 9].filter(i => canUse(i));
  const group = children.length ? `<button type="button" data-a="projectCenter" class="nav centerToggle"
    aria-expanded="${projectCenterOpen}" aria-controls="centerNav">${I('Boxes',16)}${centerTitle}
    <span class="grow"></span>${I(projectCenterOpen ? 'ChevronDown' : 'ChevronRight',14)}</button>
    <div id="centerNav" ${projectCenterOpen ? '' : 'hidden'}>${children.map(item).join('')}</div>` : '';
  return [0,1,...(mine() ? [8,6] : [])].map(item).join('') + group + [2,3].map(item).join('');
}
function frame() {
  $('side').innerHTML =
    `<div class="brand row">${logo}Orbit</div><div>${B('spaces', '<span class="square">' + I('Boxes', 15) + '</span><span class="grow" style="text-align:left">' + (mine() ? L('我的空间', 'My workspace') : L('演示空间', 'Demo workspace')) + '</span>' + I('ChevronsUpDown', 15), '', 'space')}
 ${B('search', L('搜索<span class="grow"></span><kbd>Ctrl K</kbd>', 'Search<span class="grow"></span><kbd>Ctrl K</kbd>'), 'Search', 'find')}
  ${workspaceNavigation()}
  ${mine() && admin() ? B('admin', labels[5]+(teamState.reviewCount?' <span class="miniCount">'+teamState.reviewCount+'</span>':''), 'Shield', 'nav ' + (tab === 5 ? 'on' : '')) : ''}
 ${tab === 4 ? libUI.sidebar() : ''}
${
  tab === 6
    ? center.bar()
    : !canUse(1) ? '' : ` <div class="cap apart">${L('进行中的任务', 'Active tasks')} ${mine() && scope === 2 && !admin() ? '' : ico('new', 'Plus', L('新建任务', 'New task'))}</div>
 ${
   ongoing()
     .slice(0, 9)
     .map(
       (p) =>
         `<button class="nav shortcut" style="--c:${palette[p.c]}" data-a="detail:${p.id}">${I(glyphs[p.c], 16)}<span class="clip">${E(p.name)}</span>${teamTag(p)}</button>`,
     )
     .join('') ||
   L(
       '<div class="small" style="padding:0 12px">暂无未结束的任务</div>',
     '<div class="small" style="padding:0 12px">No active projects</div>',
   )
 }`
}</div>
 <div class="leftbottom">${B('review', L('会议视图', 'Present'), 'Presentation', 'nav')}${B('data', mine()&&!admin()?L('导出数据','Export data'):L('数据与备份', 'Data & backups'), 'Database', 'nav')}<div class="saved row ${!readable || storageError ? 'urgent' : ''}">${I('HardDrive', 15)}${!readable || storageError ? L('存储不可用', 'Storage unavailable') : mine() ? (tab === 6 ? center.status() : tab === 4 ? libUI.storage() : backedUp ? (cloud ? L('云端已同步', 'Cloud save') : L('本机数据库', 'Local database')) + ' · v' + revision : L('需检查备份', 'Check backups')) : L('演示 · 浏览器', 'Demo · Browser')}</div></div>`;
  const dark = document.documentElement.classList.contains('dark');
  $('top').innerHTML =
    `<div class="row">${ico('menu', 'PanelLeft', L('展开或收起导航', 'Toggle sidebar'))}<span class="vline"></span><span class="faint hideM">${[4,9].includes(tab) ? centerTitle : L('项目空间', 'Workspace')}</span><span class="hideM faint">${I('ChevronRight', 14)}</span><b>${labels[tab]}</b></div>
 <div class="righttools">${langButton()}${mine() ? B('spaces', L('云端空间', 'Cloud workspace'), 'LockKeyhole', 'quiet hideM') : B('mine', L('启用我的空间', 'Use my workspace'), 'ArrowUpRight', 'mode')}
 <span class="vline"></span>${ico('theme', dark ? 'Sun' : 'Moon', dark ? L('浅色模式', 'Light mode') : L('深色模式', 'Dark mode'))}${B('account', '<span class="avatar">' + E(current().name[0].toUpperCase()) + '</span><span class="hideM">' + E(current().name) + '</span>', '', 'orbitAccount', L('我的账号', 'My account'))}</div>`;
}
function head(title, btns) {
  return `<div class="apart heading"><div class="scopeTitle"><h1>${title}</h1>${scopeControl()}</div><div class="righttools">${btns}</div></div>`;
}
const actions = () =>
  (writable().length ? B('log', L('记进展', 'Add update'), 'SquarePen', 'btn') : '') +
  (scope === 2 && !admin() && mine()
    ? ''
    : B('new', L('新建任务', 'New task'), 'Plus', 'btn primary'));
const seg = (names, sel, prefix, ii = []) =>
  `<div class="seg">${names.map((name, j) => B(prefix + ':' + j, name, ii[j], j === sel ? 'picked' : '')).join('')}</div>`;
function spark(a, num) {
  const top = Math.max(...a, 1),
    pts = a.map((v, i) => [(i * 110) / (a.length - 1), 29 - (v * 23) / top]);
  let d = 'M' + pts[0].join(' ');
  for (let i = 1; i < pts.length; i++) {
    let [x, y] = pts[i],
      [x0, y0] = pts[i - 1],
      x1 = (x + x0) / 2;
    d += ' Q' + (x0 + x1) / 2 + ' ' + y0 + ' ' + x1 + ' ' + (y + y0) / 2 + ' T' + x + ' ' + y;
  }
  return `<svg class="spark" viewBox="0 0 112 34" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="g${num}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".19"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient></defs><path d="${d} V34 H0Z" fill="url(#g${num})"/><path d="${d}" stroke="currentColor" fill="none" stroke-width="2.1" stroke-linecap="round"/></svg>`;
}
function metrics() {
  const live = ongoing(),
    feed = news();
  const sets = [
    [
      L('未结束项目', 'Open projects'),
      'Layers',
      live.length,
      '#705bee',
      'all',
      L('近 14 天未结束项目数，含暂停待复查', 'Open projects by day including paused projects · last 14 days'),
    ],
    [
      L('本周进展', 'Updates this week'),
      'Activity',
      feed.filter((x) => x.l.d >= mon(today()) && x.l.d <= today()).length,
      '#3684ef',
      'feed',
      L('近 14 天的滚动三日进展条数', 'Rolling three-day updates over the past 14 days'),
    ],
    [
      L('待协调', 'Needs input'),
      'MessageCircleMore',
      live.filter((p) => last(p).s === 1).length,
      '#ee8e33',
      'wait',
      L('近 14 天每日等待协调的项目数', 'Projects awaiting input · last 14 days'),
    ],
    [
      L('7 天内到期', 'Due in 7 days'),
      'Flag',
      live.filter((p) => taskMatches(p,'due')).length,
      '#0bab89',
      'due',
      L('未来 14 天每日需跟进、节点到期或计划结束的项目数', 'Projects with a check-in, milestone or target end · next 14 days'),
    ],
  ];
  return (
    '<div class="metrics">' +
    sets
      .map(([name, icon, n, color, a, title], i) => {
        const vals = Array.from({ length: 14 }, (_, j) => {
          const d = ago(i === 3 ? j : j - 13);
          if (i === 1) return feed.filter((x) => x.l.d <= d && x.l.d > add(d, -3)).length;
          if (i === 3) return live.filter((p) => lifeDates(last(p)).some(x => x.date === d)).length;
          return scoped().filter((p) => {
            const r = p.logs.filter((z) => z.d <= d).at(-1);
            return r && (i === 0 ? r.s !== 2 : r.s === 1);
          }).length;
        });
        return `<button class="metric panel" style="--c:${color}" data-a="metric:${a}" title="${title}"><div class="row"><span class="chipicon">${I(icon, 16)}</span>${name}</div><div class="apart"><strong>${n}</strong>${spark(vals, i)}</div></button>`;
      })
      .join('') +
      '</div>' + lifeFocus(live)
  );
}
function lifeFocus(live) {
  const chips = [
    ['today', L('今日到期', 'Due today')],
    ['overdue', L('已逾期', 'Overdue')],
    ['checkIn', L('需跟进或复查', 'Check-ins due')],
    ['review', L('待验收', 'In review')],
    ['risk', L('超出项目计划', 'Beyond project target')],
    ['missing', L('待补排期', 'Missing dates')],
  ].map(([key,label]) => {
    const count = live.filter(p => taskMatches(p,key)).length;
    if (!count) return '';
    return B('metric:'+key, label+' <b>'+count+'</b>', '', 'lifeChip '+key);
  }).join('');
  return chips ? '<div class="lifeFocus">'+chips+'</div>' : '';
}
const nDays = () => (innerWidth < 600 ? 7 : innerWidth < 1110 ? 10 : 15);
function timeline(list) {
  const n = nDays(),
    start = ago(offset - (n === 7 ? 2 : 5)),
    dd = Array.from({ length: n }, (_, i) => add(start, i)),
    end = dd.at(-1);
  const title =
    start.slice(0, 7) === end.slice(0, 7)
      ? EN
        ? date(start).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
        : start.slice(0, 4) + '年' + Number(start.slice(5, 7)) + '月'
      : short(start) + ' – ' + short(end);
  const controls = `<div class="row period">${ico('back', 'ChevronLeft', L('向前一周', 'Previous week'))}<b>${title}</b>${ico('forward', 'ChevronRight', L('向后一周', 'Next week')) + B('today', L('今天', 'Today'), '', 'btn')}</div>`;
  const bar = (p) => {
    const l = last(p);
    if (!l.due) return (roleOf(p) >= 3 && B('edit:' + p.id, L('添加节点日期', 'Schedule milestone'), 'Plus', 'offdate')) ||
      B('detail:'+p.id, L('节点待排期', 'Milestone TBD'), '', 'offdate');
    const a = l.start || l.due,
      left = Math.max(0, days(a, start)),
      right = Math.min(n, days(l.due, start) + 1);
    if (right <= left) return B('locate:' + p.id, short(l.due) + (a > end ? ' →' : ' ←'), '', 'offdate');
    return `<button class="bar ${a < start ? 'sl' : ''} ${l.due > end ? 'sr' : ''}" data-a="detail:${p.id}" title="${E(p.name + ' · ' + (l.node || l.next) + '　' + a + ' — ' + l.due)}" style="--c:${palette[p.c]};--left:calc(${(left / n) * 100}% + 3px);--w:calc(${((right - left) / n) * 100}% - 6px)"><span class="clip">${E(l.node || l.next || p.name)}</span>${l.due <= end ? I('Diamond', 10) : ''}</button>`;
  };
  const scheduleRow = (p) => {
    const l = last(p), hint = p.name+' · '+lifeSchedule(l);
    return '<div class="rowbar lifeRow"><div class="lifeBar">'+bar(p)+'</div>' +
      B('detail:'+p.id, lifeDateList(l), '', 'lifeRowDates', hint) + '</div>';
  };
  return `<section class="panel"><div class="panelhead apart"><div class="row"><h2>${L('项目排期', 'Roadmap')}</h2><span class="vline hideM"></span>${seg([L('时间线', 'Timeline'), L('列表', 'List')], view, 'view', ['ChartNoAxesGantt', 'List'])}</div>${view ? '' : controls}</div>
 ${
   !list.length
     ? empty(
         L('添加一个任务，安排第一个交付节点。', 'Start by scheduling your first task milestone.'),
         B('new', L('新建任务', 'New task'), 'Plus', 'btn primary'),
       )
     : view
       ? table(list)
       : `<div class="chart" style="--n:${n}"><div class="names"><div class="thead"><span>${L('项目名称', 'Project')}</span><span class="hideM tabOwner">${L('负责人', 'Owner')}</span><span class="hideM">${L('状态', 'Status')}</span></div>${list.map((p) => `<button class="pname" title="${E(p.name)}" data-a="detail:${p.id}"><span class="row grow">${orb(p)}${scope === 0 ? teamTag(p) : ''}<span class="clip grow">${E(p.name)}</span></span><span class="hideM tabOwner">${owner(p, false)}</span><span class="hideM">${badge(p)}</span></button>`).join('')}</div>
 <div class="dates"><div class="days">${dd.map((d) => `<div class="day ${d === today() ? 'now' : ''}">${EN ? date(d).toLocaleDateString('en-GB', { weekday: 'short' }) : '周' + dayname(d)}<b>${+d.slice(8)}</b></div>`).join('')}</div>
 <div class="grid">${dd.map((d) => `<div class="${['六', '日'].includes(dayname(d)) ? 'weekend' : ''} ${d === today() ? 'todayline' : ''}"></div>`).join('')}</div>
 ${list.map(scheduleRow).join('')}</div></div>`
 }</section>`;
}
function feedHTML(items) {
  return (
    items
      .map(
        ({ p, l }) =>
          `<button class="entry" data-a="detail:${p.id}">${orb(p)}<div class="grow"><div class="apart"><b class="clip">${E(p.name)}</b><time>${when(l.d)}</time></div><p class="clip">${E(l.t)}</p></div></button>`,
      )
      .join('') || empty(L('暂无进展记录', 'No updates yet'))
  );
}
function when(d) {
  return d === today()
    ? L('今天', 'Today')
    : d === ago(-1)
      ? L('昨天', 'Yesterday')
      : d === ago(1)
        ? L('明天', 'Tomorrow')
        : short(d);
}
function lifeDateList(l) {
  const now = today();
  return lifeDateKeys(l).map(k => {
    const d = l[k];
    const style = !d ? 'missing' : l.s === 2 ? '' : d < now ? 'late' : d === now ? 'dueNow' : '';
    const text = d ? lifeShort(d) : l.s === 2 ? L('未记','N/A') : L('待补','TBD');
    const warning = style === 'late' ? L('逾期','Late') : style === 'dueNow' ? L('今天','Today') : '';
    return '<span class="lifeDate '+style+'">'+lifeDateLabel(l,k)+' '+E(text)+(warning ? ' <b>'+warning+'</b>' : '')+'</span>';
  }).join('');
}
function todoHTML(list) {
  return (
    list
      .map((p) => {
        const a = last(p);
          const first = lifeDates(a)[0];
          const overdue = first && first.date < today();
          const due = first ? lifeDateLabel(a,first.kind)+' '+(overdue
            ? L('逾期 ', 'overdue ')+days(today(),first.date)+L(' 天','d')
            : when(first.date)) : L('待排期','Schedule needed');
          const action = roleOf(p) >= 2 && actionAllowed('log:'+p.id) ? 'log' : 'detail';
          return `<button class="entry todo lifeTodo" data-a="${action}:${p.id}">${I('CircleDashed', 16)}<span class="grow"><b class="clip">${E(lifeNext(a))}</b><small class="clip">${E(p.name)} · ${lifeStatus(a)}</small><span class="lifeDates">${lifeDateList(a)}</span></span><span class="due ${overdue ? 'urgent' : ''}">${E(due)}</span></button>`;
      })
      .join('') || empty(L('暂时没有待跟进事项', 'No follow-ups'))
  );
}
const sorted = () => ongoing()
  .map(p => ({p, first:lifeDates(last(p))[0]?.date || ''}))
  .sort((a,b) => a.first.localeCompare(b.first))
  .map(x => x.p);
function home() {
  if (mine() && (!canUse(1) || (!scoped().length && !canUse(1,2)))) {
    const links=[1,8,6,4,9,2,3].filter(i=>canUse(i));
    return head(labels[0],'') +
      (links.length ? '<section class="panel"><div class="panelhead"><h2>'+L('我的功能','My tools')+'</h2></div><div class="entries">'+
      links.map(i=>B('page:'+i,labels[i],navicons[i],'entry')).join('')+'</div></section>':
      empty(L('暂无可用内容，请联系管理员分配权限。','Ask your administrator for access.')));
  }
  if (mine() && scope === 2 && !scoped().length)
    return (
      head(L('项目概览', 'Project portfolio'), actions()) +
      empty('暂无团队任务', admin() ? '' : '请联系管理员为你分配任务')
    );
  if (mine() && !scoped().length)
    return (
      head(
        L('项目概览', 'Project portfolio'),
        B('new', L('新建任务', 'New task'), 'Plus', 'btn primary'),
      ) +
      metrics() +
      firstUse()
    );
  const section = (name, a, html) =>
    `<section class="panel"><div class="panelhead apart"><h2>${name}</h2>${B(a, L('查看全部 ', 'View all ') + I('ChevronRight', 13), '', 'quiet')}</div><div class="entries">${html}</div></section>`;
  return (
    head(
      L('项目概览', 'Project portfolio'),
      B('review', L('会议视图', 'Present'), 'Presentation', 'quiet hideM') + actions(),
    ) +
    metrics() +
    timeline(ongoing()) +
    '<div class="bottom">' +
    section(L('最近进展', 'Recent updates'), 'feed', feedHTML(news().slice(0, 4))) +
    section(L('待跟进', 'Next actions'), 'todo', todoHTML(sorted().slice(0, 4))) +
    '</div>'
  );
}

function lifeTaskDates(l) {
  return '<span class="lifeDates">'+lifeDateList(l)+(lifeAtRisk(l) ?
    '<span class="lifeWarning">'+L('超出项目计划','Beyond project target')+'</span>' : '')+'</span>';
}
function table(ps) {
  return (
    `<div class="labels tableitem lifeTask"><span>${L('任务名称', 'Task')}</span><span>${L('负责人', 'Owner')}</span><span>${L('状态', 'Status')}</span><span>${L('下一步 / 结果', 'Next action / result')}</span><span>${L('跟进与排期', 'Check-ins and dates')}</span></div>` +
    ps
      .map((p) => {
        const l = last(p);
        return `<button class="tableitem lifeTask" data-a="detail:${p.id}"><span class="row">${orb(p)}${scope === 0 ? teamTag(p) : ''}<span class="lifeName"><b class="clip">${E(p.name)}</b>${l.node && l.s !== 2 ? '<small class="clip">'+E(l.node)+'</small>' : ''}</span></span>${owner(p)}${badge(p)}<span class="lifeResult">${E(lifeNext(l))}</span>${lifeTaskDates(l)}</button>`;
      })
      .join('')
  );
}
function lifeColumns() {
  return [{s:0}, {s:1}, {s:0,phase:'review'}, {s:3}, {s:2}, {s:2,phase:'stopped'}];
}
function projects() {
  const filtered = scoped(filter === 'archived').filter(p=>taskMatches(p,filter));
  const filters = [
    ['all', L('全部任务', 'All tasks')], ['live', L('未结束', 'Open projects')],
    ['overdue', L('已逾期','Overdue')], ['today', L('今日到期','Due today')],
    ['week', L('本周到期','Due this week')], ['due', L('7 天内到期', 'Due in 7 days')],
    ['checkIn', L('需跟进或复查','Check-ins due')], ['missing', L('待补排期','Missing dates')],
    ['lateNode', L('节点或验收逾期','Late milestones / reviews')], ['lateProject', L('项目超期','Late projects')],
    ['risk', L('超出项目计划','Beyond project target')],
    ...lifeColumns().map(l => [lifeLane(l), lifeStatus(l)]), ['archived', L('已归档','Archived')],
  ];
  const board = projectMode && lifeColumns()
    .map((l) => {
      const lane = lifeLane(l);
      const items = filtered.filter((p) => lifeLane(last(p)) === lane);
      if (!items.length && (filter !== 'all' || l.phase === 'stopped')) return '';
      return `<section class="column" data-col="${lane}"><div class="apart">${tag(lifeStatus(l), lifeColor(l))}<small>${items.length}</small></div>
 ${items.map((p) => `<button class="procard panel lifeCard" draggable="${!p.archived && roleOf(p) >= 3}" data-id="${p.id}" style="--c:${palette[p.c]}" data-a="detail:${p.id}"><div class="row">${orb(p)}${scope === 0 ? teamTag(p) : ''}<b class="clip grow">${E(p.name)}</b>${owner(p, false)}</div><p class="note pre">${E(lifeNext(last(p)))}</p><div class="small">${last(p).s !== 2 ? '<span class="clip">'+E(last(p).node || L('未设节点','No milestone'))+'</span>' : ''}${lifeTaskDates(last(p))}</div></button>`).join('')}</section>`;
    })
    .join('');
  return (
    head(L('我的任务', 'My tasks'), actions()) +
    `<div class="filter apart">${seg([L('列表', 'List'), L('看板', 'Board')], projectMode, 'pm', ['List', 'Columns3'])}
 <select id="pf" aria-label="${L('筛选任务','Filter tasks')}">${filters.map(([k, v]) => `<option value="${k}" ${filter === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>` +
    (!filtered.length
      ? empty(
          L('暂无匹配任务', 'No matching tasks'),
          scope === 2 && !admin() && mine() ? '' : B('new', L('新建任务', 'New task'), 'Plus'),
        )
      : projectMode
          ? '<div class="board lifeBoard">' + board + '</div>'
        : '<div class="panel listwrap">' + table(filtered) + '</div>')
  );
}
function requestPage() {
  const rs = db.requests
    .filter((r) => r.state === pool)
    .sort((a, b) => a.priority - b.priority || b.d.localeCompare(a.d));
  return (
    head(L('需求池', 'Intake'), B('ask', L('记录需求', 'New request'), 'Plus', 'btn primary')) +
    `<div class="filter row">${seg([L('待评估 ', 'To review ') + requests().length, L('已转为任务', 'Converted'), L('暂缓', 'Deferred')], pool, 'pool')}</div>
 <div class="panel listwrap">${!rs.length ? empty(L('本组暂无需求', 'No requests in this view'), B('ask', L('记录需求', 'New request'), 'Plus')) : `<div class="tableitem reqs labels"><span>${L('需求', 'Request')}</span><span>${L('优先级', 'Priority')}</span><span>${L('提出方', 'Requested by')}</span><span>${L('提出日期', 'Submitted')}</span><span>${L('操作', 'Action')}</span></div>` + rs.map((r) => `<div class="tableitem reqs"><button data-a="ask:${r.id}" class="clip strong" style="justify-content:start">${I('Inbox', 16)}<span class="clip">${E(r.name)}</span></button>${tag([L('高', 'High'), L('中', 'Medium'), L('低', 'Low')][r.priority], ['var(--red)', 'var(--gold)', 'var(--sub)'][r.priority])}<span class="clip">${E(r.source || L('未填写', 'Not set'))}</span><span>${short(r.d)}</span>${pool === 1 ? B('detail:' + r.project, L('查看任务', 'View task'), '', 'tbtn') : B('convert:' + r.id, L('转为任务 ', 'Convert ') + I('ArrowRight', 14), '', 'tbtn')}</div>`).join('')}</div>`
  );
}
function reportRows() {
  const end = add(week, 6),
    stop = end > today() ? today() : end;
  const parts = [[], [], []];
  const actions = lifeActionLabels();
  for (const p of scoped(true)) {
    const logs = p.logs.filter((l) => l.d <= stop),
      l = logs.at(-1);
    if (!l) continue;
    const lines = [];
    logs.forEach((a,i) => {
      if (a.d < week || (!a.t && !a.action)) return;
      const prior = logs[i-1];
      const notes = [
        p.team && who(a.author),
        Object.hasOwn(actions,a.action) && actions[a.action],
        a.t,
        a.nodeDone && [prior?.node, a.nodeDone].filter(Boolean).join(' '),
        a.s === 2 && a.reviewer && L('验收人 ', 'Accepted by ') + a.reviewer,
        a.action === 'plan' && a.end && prior?.end !== a.end &&
          L('计划结束 ', 'Target end ') + [prior?.end,a.end].filter(Boolean).join(' → '),
        a.action === 'delay' && [prior?.due, a.due].filter(Boolean).join(' → '),
        a.reason,
        a.s === 2 && lifeSchedule(a),
      ].filter(Boolean);
      if (!p.team && proofs && a.proof) notes.push(L('依据：', 'Evidence: ') + a.proof);
      lines.push(short(a.d) + '　' + notes.join(' · '));
    });
    const heading = (p.team ? L('[团队] ', '[Team] ') : '') + p.name + ' · ' + lifeStatus(l) +
      (p.owner ? ' · ' + p.owner : '');
    if (lines.length)
      parts[0].push([heading, lines]);
    // A later closure or archive must not remove an earlier week's action.
    if (l.s !== 2 && (!p.archived || last(p).d > stop))
      parts[l.s === 1 ? 1 : 2].push([
        heading,
        [
          lifeNext(l) +
            (l.d < week
              ? l.s === 1
                ? L(' · 持续等待', ' · Still waiting')
                : L(' · 本周未更新', ' · No update this week')
              : ''),
          [l.node && l.node !== l.next && l.node, lifeSchedule(l), ...lifeDateFlags(l,stop)]
            .filter(Boolean).join(' · '),
        ],
      ]);
  }
  if (canUse(4) && (!mine() || scope !== 2)) libUI.appendReport(parts[0], week, stop);
  return [
    L('任务周报', 'Weekly task report') + (mine() ? '' : L(' · 演示数据', ' · Sample data')),
    week + L(' 至 ', ' to ') + end + (stop < end ? L('　截至 ', '　As of  ') + stop : ''),
    ...parts.map((items, i) => [
      [
        L('一、本周成果与进展', '01   Results and progress'),
        L('二、需协调事项', '02   Decisions and support'),
        L('三、下一步计划', '03   Next actions'),
      ][i],
      items,
    ]),
  ];
}
function weekly() {
  const [title, dateText, ...secs] = reportRows();
  const partial = needsLibrary();
  const warning = partial ? '<p class="tip">'+L('周报不完整，未包含工具库动态。','Partial report. Tool updates unavailable.')+'</p>' : '';
  return (
    head(
      L('工作周报', 'Weekly report'),
      (partial ? retryLibraryButton() : '') + (partial && !partialAcknowledged ?
        B('partialReport', L('仅导出当前内容','Use partial report'), '', 'btn') : B('copyreport', L('复制周报', 'Copy report'), 'Copy') +
        B('print', L('导出 PDF', 'Print / PDF'), 'Printer', 'btn primary')),
    ) +
    `<div class="reportnav apart"><div class="row period">${ico('prev', 'ChevronLeft', L('上一周', 'Previous week'))}<b>${short(week)} – ${short(add(week, 6))}</b>${week < mon(today()) ? ico('after', 'ChevronRight', L('下一周', 'Next week')) : ''}${B('now', L('本周', 'This week'), '', 'btn')}</div>
 <label style="${mine() && scope === 2 ? 'display:none' : ''}"><input type="checkbox" id="evidence" ${proofs ? 'checked' : ''}>${L('附上证据（含路径）', 'Include evidence and paths')}</label></div>
 <article class="panel reportbox"><h2>${title}${mine() ? ' · ' + scopeLabels[scope] : ''}</h2><div class="note">${dateText}</div>${warning}${secs.map(([section, items]) => `<h3>${section}</h3>${items.map(([n, lines]) => `<div class="part"><b>${E(n)}</b>${lines.map((t) => '<p class="pre">' + E(t) + '</p>').join('')}</div>`).join('') || grey(L('暂无记录', 'Nothing to report'))}`).join('')}</article>`
  );
}
function render() {
  if (loading) return;
  if (tab === 7) tab = 1; // Restore old bookmarks without changing feature grants.
  if (!mine() && [6,8,9].includes(tab)) tab = 0;
  if (mine() && actor && !canUse(tab)) {
    tab=[0,1,8,6,4,2,3].find(i=>canUse(i))??0;
    if(location.hash) history.replaceState(null,'',location.pathname);
  }
  if (!canUse(1)) reviewing=false;
  if (storageError) {
    reviewing = false;
    document.body.classList.remove('reviewing');
    frame();
    main.innerHTML = empty(
      E(loadError || L('暂时无法加载数据库', 'Could not load database')),
      B('reload', L('重新连接', 'Reconnect'), '', 'btn primary'),
    );
    return;
  }
  document.body.classList.toggle('reviewing', reviewing);
  frame();
  main.innerHTML = reviewing
    ? meeting()
    : storageError || !readable
      ? empty(
          L(
            '当前窗口无法使用本地存储，请检查浏览器设置。',
            'Check your browser storage settings before using this workspace.',
          ),
          B('data', L('数据与备份', 'Data & backups'), 'Database'),
        )
      : [home, projects, requestPage, weekly, libUI.view, () => '', center.view, () => '', tasks.book.view, reportUI.render][tab]();
  if (!reviewing && [1,2,3,4,8].includes(tab) && !canUse(tab,2))
    main.insertAdjacentHTML('afterbegin','<div class="note" style="margin-bottom:10px">'+L('仅查看 · 此账号没有编辑权限','View only · Editing is unavailable for this account')+'</div>');
  if (tab === 8 && mine() && !reviewing) tasks.book.mounted();
  if (!reviewing && tab === 9 && canUse(9)) reportUI.mount();
  if (!reviewing && tab === 4 && canUse(9)) mountLibraryReports();
  document.title = labels[tab] + ' · Orbit';
  refreshExtras();
}
function openReportCenter(product = '', mode = 'groups') {
  if (!canUse(9) || reviewing || loading || pendingSave) return;
  reportUI.select(product, mode);
  go(9);
}
function go(n) {
  if (n === 7) n = 1;
  if (mine() && !canUse(n)) return;
  if ([6,8,9].includes(n) && !mine()) n = 0;
  if ([4,9].includes(n)) projectCenterOpen = true;
  const routes = {1:'#tasks',4:'#library',6:'#reader',8:'#rules',9:'#reports'};
  if (routes[n] || Object.values(routes).includes(location.hash))
    history.replaceState(
      null,
      '',
      location.href.split('#')[0] + (routes[n] || ''),
    );
  partialAcknowledged = false;
  tab = n;
  filter = 'all';
  document.body.classList.remove('opened');
  render();
  if (n === 8 && $('rbFilter') && !tasks.book.dirty()) tasks.book.refresh();
  window.scrollTo(0, 0);
}
function modal(title, body, foot = '', drawer = false, submit = null) {
  dialog.className = drawer ? 'drawer' : '';
  dialog.innerHTML = `<form autocomplete="off" id="f"><div class="dtop apart"><h2>${E(title)}</h2>${ico('close', 'X', L('关闭', 'Close'))}</div><div class="db">${body}<div id="error" class="alert" role="alert"></div></div>${foot ? '<div class="dfoot row">' + foot + '</div>' : ''}</form>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $('f').onsubmit = async (ev) => {
    ev.preventDefault();
    if (pendingSave || loading) return;
    if (submit)
      try {
        await submit(Object.fromEntries([...new FormData($('f'))].map(([k, v]) => [k, v.trim()])));
      } catch (ex) {
        $('error').textContent = ex.message;
        $('error').scrollIntoView({ block: 'center' });
      }
  };
  const field = dialog.querySelector('[autofocus]');
  if (field) field.focus({ preventScroll: true });
  dialog.scrollTop = 0;
}
const submitBtn = (name = L('保存', 'Save'), back = 'close') =>
  B(back, L('取消', 'Cancel'), '', 'btn') + `<button type="submit" class="btn primary">${name}</button>`;
const input = (name, label, value = '', attr = '') =>
  `<label>${label}<input name="${name}" value="${E(value)}" ${attr}></label>`;
const area = (name, label, value = '', attr = '') =>
  `<label>${label}<textarea name="${name}" ${attr}>${E(value)}</textarea></label>`;
const select = (name, label, opts, sel) =>
  `<label>${label}<select name="${name}">${opts.map((v, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
const pBy = (id) => db.projects.find((p) => p.id === id),
  reqBy = (id) => db.requests.find((r) => r.id === id);
function finish(msg) {
  recovery.clear();
  dialog.close();
  render();
  tell(
    backedUp
      ? msg
      : L('数据库已写入，请检查备份目录。', 'Saved to database. Check the backup directory.'),
  );
}
function projectForm(p, req, copy) {
  if (p && roleOf(p) < 3) return tell('没有编辑任务的权限');
  if (p && (p.archived || last(p).s === 2)) return detail(p.id);
  if (copy && (!admin() || copy.team)) return;
  const src = p || copy,
    teamFixed = !!(copy || p?.team);
  const r = src ? last(src) : { node: '', next: '', start: today(), due: '' };
  modal(
    copy
      ? '建立团队副本'
      : p
        ? L('编辑任务', 'Edit task')
        : req
          ? L('从需求创建任务', 'Convert to task')
          : L('新建任务', 'New task'),
    `<div class="fields">
 ${teamType(p, copy, req)}
 ${input('name', L('任务名称', 'Task'), src?.name || req?.name, L('required autofocus maxlength="90" placeholder="例如，售后知识库"', 'required autofocus maxlength="90" placeholder="e.g. Support knowledge base"'))}
 ${input('owner', L('负责人', 'Owner'), src?.owner, (!p || p.owner ? 'required ' : '') + L('maxlength="65" placeholder="填写姓名或部门"', 'maxlength="65" placeholder="Name or team"'))}
 ${lifeProjectFields(p,r)}
 ${area('goal', L('需求与验收标准', 'Scope and acceptance criteria'), src?.goal || [req?.source, req?.notes].filter(Boolean).join(' · '), (!p || p.goal ? 'required ' : '') + L('maxlength="16000" placeholder="交付什么，如何验收？"', 'maxlength="16000" placeholder="How will you verify the deliverables?"'))}
 <details ${p ? 'open' : ''}><summary id="metaTitle">${teamFixed ? '任务标识' : L('代码、文件与任务标识', 'Repositories, files and task icon')}</summary><div class="fields">
 ${teamFixed ? '' : area('links', L('本地路径、内网链接或仓库地址，每行一项', 'Local paths, intranet or repository links, one per line'), p?.links)}${select('c', L('任务标识', 'Icon'), [L('紫 · 知识库', 'Violet · Knowledge'), L('蓝 · 识别', 'Blue · Vision'), L('橙 · 文档', 'Orange · Documents'), L('绿 · 数据', 'Green · Data'), L('紫红 · 服务', 'Purple · Service'), L('粉 · 应用', 'Pink · App'), L('灰 · 开发', 'Slate · Code')], src ? src.c : db.projects.length % 7)}</div></details></div>`,
    submitBtn(
      p ? L('保存修改', 'Save changes') : copy ? '建立团队副本' : L('创建任务', 'Create task'),
      p ? 'detail:' + p.id : 'close',
    ),
    false,
    async (f) => {
      if (!f.name) throw Error(L('请填写任务名称。', 'Enter a task name.'));
      const entry = lifeProjectLog(p, f);
      const team = p ? !!p.team : !!(!req && mine() && admin() && (copy || f.kind === 'team'));
      const id = p?.id || recovery.newId(team);
      await mutate((d) => {
        const item = p ? d.projects.find((a) => a.id === id) : { id, logs: [] };
        Object.assign(item, {
          name: f.name,
          owner: f.owner,
          goal: f.goal,
          links: team ? '' : f.links || '',
          c: +f.c,
        });
        if (team) item.team = true;
        if (entry) item.logs.push({ ...entry, ...(team ? { author: actor, replies: [] } : {}) });
        if (!p) d.projects.unshift(item);
        if (req)
          Object.assign(
            d.requests.find((a) => a.id === req.id),
            { project: id, state: 1 },
          );
      });
      if (req || copy || tab === 5) tab = 1;
      if (!p && mine()) {
        scope = team ? 2 : 1;
        meetingIDs = null;
        proofs = false;
      }
      filter = 'all';
      offset = 0;
      finish(p ? L('任务已更新', 'Task updated') : L('已创建任务', 'Task created'));
      detail(id);
    },
  );
  syncType();
  bindLifeProject(p);
  recovery.watch(copy ? 'fork' : p ? 'edit' : req ? 'convert' : 'new', (copy || p || req)?.id);
}
function askForm(r) {
  if (!canUse(2,2)) {
    if (r) modal(r.name,'<div class="note pre">'+E(r.source)+' · '+E(r.d)+'</div><p class="pre">'+E(r.notes)+'</p>');
    return;
  }
  modal(
    r ? L('需求详情', 'Request details') : L('记录需求', 'New request'),
    `<div class="fields">
 ${input('name', L('一句话描述需求', 'Request title'), r?.name, L('autofocus required maxlength="90" placeholder="想解决什么问题？"', 'autofocus required maxlength="90" placeholder="What needs to change?"'))}
 <div class="two">${input('source', L('提出方', 'Requested by'), r?.source, L('placeholder="可选"', 'placeholder="Optional"')) + select('priority', L('优先级', 'Priority'), [L('高', 'High'), L('中', 'Medium'), L('低', 'Low')], r?.priority ?? 1)}</div>
 ${area('notes', L('背景与预期价值', 'Context and expected impact'), r?.notes, L('placeholder="可选，准备转为任务时再补齐"', 'placeholder="Optional. Add more context later."'))}
 ${r?.state === 1 ? B('detail:' + r.project, L('查看已关联任务', 'View linked task'), 'ArrowRight') : select('state', L('处理方式', 'Request status'), [L('待评估', 'To review'), L('暂缓', 'Deferred')], r?.state === 2 ? 1 : 0)}</div>`,
    submitBtn(L('保存需求', 'Save request')),
    false,
    async (f) => {
      if (!f.name) throw Error(L('请填写需求。', 'Enter a request.'));
      const state = r?.state === 1 ? 1 : +f.state * 2;
      await mutate((d) => {
        const x = {
          id: r?.id || recovery.newId(false),
          project: r?.project || '',
          name: f.name,
          source: f.source,
          d: r?.d || today(),
          priority: +f.priority,
          notes: f.notes,
          state,
        };
        if (r)
          Object.assign(
            d.requests.find((z) => z.id === r.id),
            x,
          );
        else d.requests.unshift(x);
      });
      pool = state;
      finish(L('需求已保存', 'Request saved'));
    },
  );
  recovery.watch('ask',r?.id);
}
function detail(id) {
  const p = pBy(id);
  if (!p) return tell(L('任务暂时不可用，请刷新后再试。', 'Task unavailable. Please refresh.'));
  const l = last(p), level = roleOf(p), ended = l.s === 2;
  const canPlan = !p.archived && level >= 3;
  const access = !p.team
    ? L('仅当前账号可见', 'Private to this account')
    : admin()
      ? L('唯一管理员', 'Administrator')
      : L(roles[level], ['No access', 'Read only', 'Contributor', 'Owner', 'Administrator'][level]) +
        (p.access.via ? ' · ' + p.access.via : '');
  const update = ended ? L('重新打开', 'Reopen') :
    l.phase === 'review' && canPlan ? L('项目验收', 'Review delivery') : L('记进展', 'Add update');
  modal(
    L('任务详情', 'Task details'),
    `<div class="row">${orb(p)}<h2 class="title grow">${E(p.name)}</h2>${badge(p)}</div>
 ${mine() ? '<div class="typeLine">' + caption(p) + grey(access) + '</div>' : ''}
 ${p.archived ? '<p class="tip">' + (level >= 3 ? L('已归档，取消归档后可继续操作。', 'Unarchive this project to make changes.') : L('已归档', 'Archived')) + '</p>' : ''}
 ${lifeSummary(p)}
 <h3 class="section">${L('需求与验收标准', 'Scope and acceptance criteria')}</h3>
 <p class="note pre">${E(p.goal || L('尚未填写需求与验收标准', 'No scope or acceptance criteria yet.'))}</p>
 ${
   p.team
     ? teamPanel(p)
     : ` <div class="section apart"><h3>${L('代码与资料', 'Code and files')}</h3></div>
 ${
   p.links
     .split('\n')
     .map((link, j) =>
       link.trim()
         ? `<div class="row link">${I('Link', 15)}<span class="grow">${E(link)}</span>${ico('link:' + id + ':' + j, 'Copy', L('复制路径', 'Copy path'))}</div>`
         : '',
     )
     .join('') ||
   grey(L('可关联仓库、文件路径或内网地址', 'Add a repository, file path or intranet URL.'))
 }
 ${mine() && canUse(8,2) ? tasks.rulesButton(id) : ''}
 ${canUse(4)?libUI.forProject(id):''}`
 }
 ${taskMaintenance(p)}
 <hr><div class="section apart"><h3>${L('项目时间线', 'Project history')}</h3>${grey(p.logs.length + L(' 条记录', ' entries'))}</div>
 ${lifeTimeline(p)}`,
    (p.team && admin()
      ? B('share:' + id, L('添加成员', 'Add member'), 'People')
      : !p.team && mine() && admin()
        ? B('fork:' + id, L('建团队副本', 'Team copy'), 'People')
        : '') +
      (canPlan && !ended ? B('edit:' + id, L('资料与排期', 'Edit plan'), 'Pencil') : '') +
      (!p.archived && level >= (ended ? 3 : 2)
        ? B('log:' + id, update, ended ? 'ArrowUpRight' : 'SquarePen', 'btn primary')
        : B('close', L('返回', 'Back'))),
    true,
  );
}
function record(p, state) {
  if (!p) {
    if (!writable().length) return tell('当前没有可记录进展的任务');
    return modal(
      L('选择要更新的任务', 'Choose a task'),
      writable()
        .map((x) =>
          B(
            'log:' + x.id,
            orb(x) + '<span class="clip grow">' + E(x.name) + '</span>' + badge(x),
            '',
            'pick',
          ),
        )
        .join(''),
    );
  }
  if (p.archived || roleOf(p) < 2 || (last(p).s === 2 && roleOf(p) < 3)) return detail(p.id);
  lifeRecordForm(p, state);
}

function legacy(obj) {
  if (!Array.isArray(obj.items)) throw Error(L('不支持的文件格式。', 'Unsupported file format.'));
  const out = blank();
  for (const x of obj.items) {
    const z = last(x);
    if (z.state === 0) {
      out.requests.push({
        id: key(),
        name: x.title,
        d: z.date,
        notes: x.notes,
        priority: 1,
        project: '',
        state: 0,
        source: L('旧版看板', 'Legacy board'),
      });
    } else
      out.projects.push({
        id: key(),
        c: out.projects.length % 7,
        name: x.title,
        links: '',
        goal: x.notes,
        logs: x.logs.map((l) => ({
          s: [3, 0, 1, 2, 3][l.state],
          d: l.date,
          start: l.due && l.due < l.date ? l.due : l.date,
          due: l.due,
          node: '',
          next: l.next,
          t: l.result,
          proof: l.proof,
        })),
      });
  }
  return validate(out);
}
function download() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([mine() ? JSON.stringify(personal) : raw], { type: 'application/json' }),
  );
  a.download = 'Orbit-' + (mine() ? L('个人', 'Personal') : L('演示', 'Demo')) + '-' + today() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function switchSpace(s) {
  if (!tasks.book.canLeave()) return;
  if (!readable) throw Error(L('当前浏览器存储不可用。', 'Browser storage is unavailable.'));
  sessionStorage.setItem('orbit.demo', s === 'demo' ? 'yes' : 'no');
  scope = 1;
  backup = null;
  meetingIDs = null;
  space = s;
  offset = 0;
  projectMode = 0;
  pool = 0;
  proofs = false;
  week = mon(today());
  dialog.close();
  await loadSpace();
  go(0);
}
async function restore() {
  if (!backup) return;
  const target = cleanImported(backup);
  if (!mine()) await switchSpace('mine');
  let count = 0;
  await mutate((d) => {
    const ids = new Set([...d.projects, ...d.requests, ...teamProjects].map((x) => x.id));
    for (const field of ['projects', 'requests'])
      for (const obj of target[field]) {
        if (!ids.has(obj.id)) {
          d[field].push(obj);
          ids.add(obj.id);
          count++;
        }
      }
  });
  backup = null;
  finish(
    L('新增 ', 'Added ') +
      count +
      L(' 项，已保留同编号的原数据', ' items. Existing IDs were preserved.'),
  );
}
async function copy(t) {
  try {
    await navigator.clipboard.writeText(t);
    tell(L('已复制到剪贴板', 'Copied'));
  } catch {
    modal(
      L('复制内容', 'Copy text'),
      `<textarea id="copytext" readonly style="height:45vh">${E(t)}</textarea>`,
    );
    $('copytext').value = t;
    $('copytext').select();
  }
}
async function handle(value) {
  if(!actionAllowed(value)) return;
  const [a, id, j] = value.split(':');
  if (a === 'rule' && mine() && !loginMode && !reviewing) return tasks.book.act(id, j);
  if (a === 'task' && mine() && !loginMode && !reviewing) return tasks.act(id, j);
  let p = pBy(id);
  if (loginMode) return;
  if (p && p.team && roleOf(p) < 1) return;
  switch (a) {
    case 'scope':
      return onScope(id);
    case 'account':
      return accountPanel();
    case 'changePassword':
      if (teamState.passwords && tasks.book.canLeave()) return openTeamModal('change');
      return;
    case 'admin':
      return bridge.admin(teamState.reviewCount?'review':'members');
    case 'rights':
      return bridge.admin('grants', id);
    case 'versions':
      if (admin() && p?.team) return teamHistory(p, +j || 0);
      return;
    case 'syncpage':
      return bridge.admin('sync');
    case 'share':
      if (p?.team && admin()) return openTeamModal('share', { pid: id });
      return;
    case 'fork':
      return projectForm(null, null, p);
    case 'reply':
      return respond(p, +j);
  }
  switch (a) {
    case 'review':
      if (mine() && ongoing().length) return selectProjects();
      reviewing = true;
      onlyRisk = false;
      meetingIDs = null;
      window.scrollTo(0, 0);
      break;
    case 'choose':
      return selectProjects();
    case 'risk':
      onlyRisk = +id === 1;
      break;
    case 'exit':
      reviewing = false;
      break;
    case 'lang':
      put('lang', EN ? 'zh' : 'en');
      sessionStorage.setItem(
        'orbitSession',
        JSON.stringify({
          reviewing,
          tab,
          scope,
          meetingIDs,
          onlyRisk,
          week,
          pool,
          projectMode,
          view,
          library: libUI.state(),
        }),
      );
      location.reload();
      return;
    case 'menu':
      document.body.classList.toggle(innerWidth <= 980 ? 'opened' : 'closed');
      return;
    case 'close':
      recovery.clear();
      dialog.close();
      return;
    case 'theme':
      put('theme', document.documentElement.classList.toggle('dark') ? 'dark' : 'light');
      frame();
      return;

    case 'logout': {
      if (!tasks.book.canLeave()) return;
      const response = await fetch('/session', { method: 'DELETE' });
      if (!response.ok) throw Error(L('退出失败，请重试。', 'Sign out failed. Please retry.'));
      try {
        localStorage.setItem('orbit.logout', String(Date.now()));
      } catch {}
      leaveAccount();
      return;
    }
    case 'spaces':
      return modal(
        L('切换空间', 'Switch workspace'),
        `<div class="stack">${B('mine', I('LockKeyhole') + L('<b class="grow">我的空间</b>', '<b class="grow">My workspace</b>') + (mine() ? I('Check') : ''), '', 'pick current')}${B('demo', I('Boxes') + L('<b class="grow">演示空间</b>', '<b class="grow">Demo workspace</b>') + (!mine() ? I('Check') : ''), '', 'pick')}<p class="note">${cloud ? L('我的空间包含独立个人数据和已获授权的团队任务。切换设备后刷新即可读取最新记录。演示数据只在此浏览器保存。', 'Refresh to see changes made on another device. Demo data stays in this browser.') : L('我的空间写入本机数据库。演示空间只在此浏览器保存，不会写入数据库。', 'My workspace uses the local database. Demo data stays in this browser only.')}</p>${cloud ? B('logout', L('退出登录', 'Sign out'), 'LockKeyhole') : ''}</div>`,
      );
    case 'mine':
    case 'demo':
      return switchSpace(a);
    case 'data':
      return settings();
    case 'download':
      return download();
    case 'restore':
      return restore();
    case 'archive':
      return archiveTask(p);
    case 'taskVersions':
      return personalVersions(p);
    case 'previewTask':
      return personalVersions(p,j);
    case 'retryLibrary':
      return retryLibrary();
    case 'partialReport':
      if (tab !== 3 || !needsLibrary()) return;
      partialAcknowledged = true;
      break;
    case 'reportHit':
      if (canUse(9) && !reviewing && tasks.book.canLeave()) {
        dialog.close();
        go(9);
        return reportUI.openHit(id);
      }
      return;
    case 'snapshots':
      return snapshots();
    case 'snapshot':
      return revert(id);
    case 'correct':
      return correct(id, +j);
    case 'reload':
      return location.reload();
    case 'projectCenter':
      projectCenterOpen = !projectCenterOpen;
      frame();
      $('side').querySelector('.centerToggle')?.focus({preventScroll:true});
      return;
    case 'page':
      if (+id === 9) return openReportCenter();
      return +id === 4 ? libUI.home() : go(+id);
    case 'lib':
      return libUI.act(value.slice(4));
    case 'search':
      return search();
    case 'new':
      return projectForm();
    case 'log':
      return record(p);
    case 'edit':
      return projectForm(p);
    case 'detail':
      return detail(id);
    case 'link':
      return copy(p.links.split('\n')[+j]);
    case 'ask':
      return askForm(reqBy(id));
    case 'convert':
      return projectForm(null, reqBy(id));
    case 'pool':
      pool = +id;
      break;
    case 'pm':
      projectMode = +id;
      break;
    case 'view':
      view = +id;
      break;
    case 'metric':
      if (id === 'feed')
        return modal(
          L('本周进展', 'Updates this week'),
          feedHTML(news().filter((x) => x.l.d >= mon(today()) && x.l.d <= today())),
          '',
          true,
        );
      filter = { all: 'live', wait: '1', due: 'due' }[id] || id;
      tab = 1;
      projectMode = 0;
      break;
    case 'feed':
      return modal(L('全部进展', 'All updates'), feedHTML(news()), '', true);
    case 'todo':
      return modal(L('待跟进', 'Next actions'), todoHTML(sorted()), '', true);
    case 'back':
      offset -= 7;
      break;
    case 'forward':
      offset += 7;
      break;
    case 'today':
      offset = 0;
      break;
    case 'locate':
      offset = days(last(p).due, today());
      break;
    case 'prev':
      week = add(week, -7);
      break;
    case 'after':
      if (week < mon(today())) week = add(week, 7);
      break;
    case 'now':
      week = mon(today());
      break;
    case 'print':
      return window.print();
    case 'copyreport':
      return copy(document.querySelector('.reportbox').innerText);
    default:
      return;
  }
  render();
}
document.addEventListener('click', async (ev) => {
  if (pendingSave || loading) return;
  const b = ev.target.closest('[data-a]');
  if (!b) return;
  if (dialog.contains(b) && recovery.changed() && !recovery.dismiss()) return;
  if (!['menu','projectCenter'].includes(b.dataset.a)) document.body.classList.remove('opened');
  try {
    await handle(b.dataset.a);
  } catch (ex) {
    if (dialog.open) $('error').textContent = ex.message;
    else tell(ex.message);
  }
});
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'pf') {
    filter = ev.target.value;
    render();
  }
  if (ev.target.id === 'evidence') {
    proofs = ev.target.checked;
    render();
  }
});
document.addEventListener('keydown', (ev) => {
  if (loginMode || window.teamKit.hasModal()) return;
  if (reviewing) {
    if (ev.key === 'Escape' && !dialog.open) handle('exit');
    return;
  }
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
    ev.preventDefault();
    if (!dialog.open) search();
  }
});
document.addEventListener('dragstart', (ev) => {
  const c = ev.target.closest('[data-id]');
  if (c) ev.dataTransfer.setData('text/plain', c.dataset.id);
});
document.addEventListener('dragover', (ev) => {
  const col = ev.target.closest('[data-col]');
  if (col) {
    ev.preventDefault();
    col.classList.add('hovered');
  }
});
document.addEventListener('dragleave', (ev) => {
  const col = ev.target.closest('[data-col]');
  if (col && !col.contains(ev.relatedTarget)) col.classList.remove('hovered');
});
function lifeDropAction(l, lane) {
  if (lifeLane(l) === lane) return '';
  // Closing requires acceptance, even from the board. Every move opens a form.
  if (l.s === 2) return lane === '0' ? 'reopen' : '';
  if (lane === 'stopped') return 'stop';
  if (l.phase === 'review') return lane === '2' ? 'pass' : lane === '0' ? 'reject' : '';
  if (lane === 'review' || lane === '2') return 'review';
  return lane === '0' ? 'keep' : lane === '1' ? 'wait' : lane === '3' ? 'pause' : '';
}
document.addEventListener('drop', (ev) => {
  const col = ev.target.closest('[data-col]');
  if (!col) return;
  ev.preventDefault();
  col.classList.remove('hovered');
  const p = pBy(ev.dataTransfer.getData('text/plain'));
  if (!p || p.archived || roleOf(p) < 3 || !actionAllowed('log:'+p.id)) return;
  const lane = col.dataset.col, action = lifeDropAction(last(p),lane);
  if (action) record(p,action);
  else if (lifeLane(last(p)) !== lane)
    tell(last(p).s === 2 ? L('请先重新打开项目。','Reopen the project first.') :
      L('请先完成验收或退回整改。','Accept the delivery or request changes first.'));
});
let nBefore = nDays();
window.addEventListener('resize', () => {
  if (nBefore !== nDays() && tab === 0) {
    nBefore = nDays();
    render();
  }
});
dialog.addEventListener('cancel', (ev) => {
  if (pendingSave || !recovery.dismiss()) ev.preventDefault();
});
document.documentElement.classList.toggle('dark', get('theme') === 'dark');
let librarySession, savedScope;
try {
  const v = JSON.parse(sessionStorage.getItem('orbitSession'));
  sessionStorage.removeItem('orbitSession');
  if (v) {
    savedScope = v.scope;
    librarySession = v.library;
    reviewing = !!v.reviewing;
    tab = v.tab;
    onlyRisk = !!v.onlyRisk;
    meetingIDs = v.meetingIDs ?? null;
    week = v.week || week;
    pool = v.pool || 0;
    projectMode = v.projectMode || 0;
    view = v.view || 0;
  }
} catch {}

function owner(p, full = true) {
  const name = p.owner || L('未分配', 'Unassigned'),
    mark = p.owner
      ? /[\u3400-\u9fff]/.test(name)
        ? name.slice(0, 1)
        : name
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join('')
            .toUpperCase()
      : '–';
  return `<span class="row lead" title="${E(name)}"><span class="monogram" style="--c:${palette[p.c]}">${E(mark)}</span>${full ? '<span class="clip">' + E(name) + '</span>' : ''}</span>`;
}
function meeting() {
  const data = sorted().filter((p) => !meetingIDs || meetingIDs.includes(p.id)),
    past = (p) => taskMatches(p,'lateProject'),
    risk = (p) => last(p).s === 1 || taskMatches(p,'checkIn') || lifeDateFlags(last(p)).length,
    attention = data.filter(risk);
  const rows = onlyRisk ? attention : data;
  const row = (p) => {
    const a = last(p),
      result = [...p.logs].reverse().find((x) => x.t);
    return `<div class="meetrow"><div class="row">${orb(p)}<b class="pre">${E(p.name)}</b></div><div>${owner(p)}</div><div>${badge(p)}</div><div class="pre">${E(a.node || L('待定', 'TBD'))}${lifeTaskDates(a)}</div><div class="pre sub">${E(result?.t || '—')}</div><div class="pre">${E(lifeNext(a))}</div></div>`;
  };
  return `<div class="brief">
 <div class="apart meethead"><div class="row">${logo}<b>Orbit</b><span class="vline"></span><span class="sub">${mine() ? L('项目进度', 'Project review') : L('演示空间仅含虚构数据', 'Demo workspace · Sample data')}</span></div><div class="row tools">${langButton()}${B('print', L('导出 PDF', 'Print / PDF'), 'Printer')}${B('exit', L('退出演示', 'Exit'), 'X', 'btn primary')}</div></div>
 <div class="apart wrap meetTitle"><div><div class="smcap">AI OPERATIONS　 /　 Q${Math.floor(date(today()).getMonth() / 3) + 1}</div><h1>${L('项目例会', 'Portfolio review')}</h1></div><span class="sub">${today()}</span></div>
 <section class="briefing"><div class="leadnum"><span>${L('未结束项目', 'Open projects')}</span><strong>${data.length}</strong></div><div class="leadnum"><span>${L('待协调', 'Needs input')}</span><strong>${data.filter((p) => last(p).s === 1).length}</strong></div><div class="leadnum"><span>${L('项目超期', 'Past target end')}</span><strong>${data.filter(past).length}</strong></div>
 <div class="points grow"><b>${L('需决策与协调', 'Decisions and support')}</b>${attention.map((x) => `<p class="pre">${E([x.name,...lifeDateFlags(last(x)),lifeNext(last(x))].join(' · '))}</p>`).join('') || L('<p>暂无待协调事项</p>', '<p>No outstanding requests</p>')}</div></section>
 <div class="apart meetingtop" style="margin-bottom:14px"><h2>${L('项目排期', 'Roadmap')}</h2><div class="tools row">${ongoing().length ? B('choose', L('选择项目', 'Select projects'), 'Layers', 'quiet') : ''}${seg([L('全部项目', 'All projects'), L('只看风险', 'Risks only')], onlyRisk ? 1 : 0, 'risk')}</div></div>
 <div class="panel listwrap"><div class="meetrow labels"><span>${L('项目名称', 'Project')}</span><span>${L('负责人', 'Owner')}</span><span>${L('状态', 'Status')}</span><span>${L('交付节点', 'Milestone')}</span><span>${L('上次进展', 'Latest update')}</span><span>${L('下一步与决策', 'Next action or decision')}</span></div>
 ${rows.map(row).join('') || empty(onlyRisk ? L('没有已登记的风险', 'No risks recorded') : L('暂无项目', 'No projects'))}</div></div>`;
}
function langButton() {
  return B('lang', EN ? '中文' : 'EN', 'Globe', 'quiet lang', L('切换语言', 'Language'));
}

function selectProjects() {
  modal(
    L('选择参会项目', 'Select projects to present'),
    '<p class="note">' +
      L(
        '仅显示所选的未结束项目，含暂停待复查项目。请在共享屏幕前核对内容。',
        'Only selected open projects, including paused projects, will appear. Check the content before sharing your screen.',
      ) +
      '</p>' +
      sorted()
        .map(
          (p) =>
            '<label class="choose"><input type="checkbox" name="' +
            p.id +
            '" ' +
            (meetingIDs && !meetingIDs.includes(p.id) ? '' : 'checked') +
            '>' +
            orb(p) +
            '<span class="grow pre">' +
            E(p.name) +
            '</span>' +
            badge(p) +
            '</label>',
        )
        .join(''),
    submitBtn(L('进入会议视图', 'Start review')),
    false,
    (values) => {
      const ids = Object.keys(values);
      if (!ids.length) throw Error(L('请至少选一个项目。', 'Choose at least one project.'));
      meetingIDs = ids;
      reviewing = true;
      onlyRisk = false;
      dialog.close();
      window.scrollTo(0, 0);
      render();
    },
  );
}

let revision = -1,
  backedUp = true,
  pendingSave = false,
  viewSerial = 0,
  loading = true,
  loadError = '';
const errText = (code) =>
  ({
    401: L(
      '登录已过期。请复制未保存的输入，刷新后重新登录。',
      'Session expired. Copy your input and reload to sign in.',
    ),
    409: L(
      '另一窗口已更新数据。复制输入后刷新页面再提交。',
      'A newer revision exists. Copy your input and reload before saving.',
    ),
    413: L(
      '数据超出 16 MB，请仅保存资料路径。',
      'The 16 MB limit was reached. Store file references only.',
    ),
    422: L(
      '数据校验未通过，请检查记录或导入文件。',
      'Invalid workspace data. Check the selected file or record.',
    ),
    404: L('没有找到该备份或接口，请刷新。', 'Backup or endpoint missing. Reload to refresh.'),
  })[code] ||
  (cloud
    ? L(
        '云端请求失败，请检查网络并刷新核对。',
        'Cloud request failed. Check your connection and refresh.',
      )
    : L(
        '本地服务未完成请求。请检查日志、磁盘与备份目录。',
        'Check local service logs, disk space and backups.',
      ));
async function api(path, method = 'GET', body = null, expected = revision) {
  const options = {
    method,
    headers: { 'X-Orbit': 'personal-v1', 'X-Revision': String(expected) },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  };
  if (actor) options.headers['X-Orbit-Account'] = actor;
  if (body !== null) {
    options.headers['Content-Type'] = 'application/json';
    options.body = body;
  }
  let res;
  try {
    res = await fetch('/api/' + path, options);
  } catch {
    throw Error(
      cloud
        ? L(
            '无法确认保存状态。请保留当前输入，网络恢复后刷新核对。',
            'Keep your input and refresh after reconnecting to verify the save.',
          )
        : L(
            '无法确认保存状态。请打开启动脚本，保留当前输入，刷新后核对。',
            'Could not reach Orbit. Start the service, keep your input and refresh to verify.',
          ),
    );
  }
  if (!res.ok) {
    if (res.status === 401) leaveAccount(true);
    const err = await res.json().catch(() => ({}));
    throw Object.assign(Error(err.error || errText(res.status)), {status:res.status});
  }
  return res.json();
}
function accept(state) {
  const doc = validate(state.workspace);
  personal = doc;
  revision = state.revision;
  backedUp = !!state.backedUp;
  combine();
}
async function loadSpace() {
  resetReportViews();
  const serial = ++viewSerial;
  loading = true;
  storageError = false;
  loadError = '';
  db = blank();
  raw = '';
  revision = -1;
  backedUp = true;
  try {
    applyTeam(await api('team'));
    if (!admin() && teamState.rights?.plan!==-1 && !mine()) {
      space='mine';
      sessionStorage.removeItem('orbit.demo');
    }
    if (serial !== viewSerial) return;
    if (mine()) {
      const state = canUse(1)||canUse(2) ? await api('workspace') : {revision:0,workspace:blank(),backedUp:true};
      if (serial !== viewSerial) return;
      accept(state);
      if (!admin() && !personal.projects.length && teamProjects.length && scope===1) scope=0;
    } else {
      const sample = get(dataKey());
      db = sample ? validate(JSON.parse(sample)) : samples();
      localizeExamples(db);
      raw = JSON.stringify(db);
      put(dataKey(), raw);
    }
    if (serial === viewSerial) await Promise.all([libUI.load(serial), tasks.load(serial)]);
  } catch (e) {
    storageError = true;
    loadError = e.message;
  } finally {
    if (serial === viewSerial) loading = false;
  }
}
async function mutate(fn) {
  if (storageError || loading || pendingSave)
    throw Error(L('请等待加载或重新连接。', 'Wait for loading or reconnect.'));
  if (!mine() && get(dataKey()) !== raw) throw Error(errText(409));
  const draft = JSON.parse(JSON.stringify(db));
  fn(draft);
  validate(draft);
  const value = JSON.stringify(draft);
  if (value === raw) return;
  pendingSave = true;
  try {
    if (mine()) await commitWorkspace(draft);
    else {
      put(dataKey(), value);
      db = draft;
      raw = value;
    }
  } finally {
    pendingSave = false;
  }
}
function settings() {
  if(mine()&&!admin()){
    modal(L('导出数据','Export data'),'<div class="stack">'+
      (canUse(1)||canUse(2)?B('download',L('导出可见任务和需求','Export visible workspace'),'Download'):'')+
      (canUse(7)?B('task:export',L('导出历史任务卡','Export legacy cards'),'Download'):'')+
      (canUse(8)?B('task:rulesExport',L('导出守则','Export rules'),'Download'):'')+
      (canUse(4)?libUI.isReady()?B('lib:download',L('导出工具库','Export tools'),'Download'):retryLibraryButton():'')+'</div>');
    return;
  }
  modal(
    L('数据与备份', 'Data & backups'),
    `<div class="stack">
 <div class="tip"><b>${mine() ? (cloud ? L('个人空间 · 云端数据库', 'Personal · Cloud database') : L('个人空间 · 本机数据库', 'Personal · Local database')) : L('演示空间 · 本浏览器', 'Demo · Browser only')}</b>
 <p class="note">${mine() ? personalData().ws.projects.length : db.projects.length} ${L('个任务', 'tasks')} · ${db.requests.length} ${L('个需求', 'requests')} · ${(mine() ? personalData().ws : db).projects.flatMap((p) => p.logs).filter((l) => l.t).length} ${L('条进展', 'updates')}${mine() ? ' · v' + revision : ''}</p></div>
 <p class="note">任务与工具库分别导出。团队任务和权限保持独立。任务与工具库分别保留最近 30 次保存和最近 30 个活跃日的末次快照。</p>
 ${mine() ? '<details id="orbitUsage"><summary>'+L('查看数据占用','Storage usage')+'</summary><p id="usageData" class="pre note"></p></details>'+tasks.backupPanel() : ''}
 ${B('download', L('导出任务与需求 JSON', 'Export tasks and requests'), 'Download', 'btn primary')}
 ${mine() ? B('snapshots', L('任务与需求自动备份', 'Task snapshots'), 'Database') : ''}
 <hr><h3>${L('迁移或合并到我的空间', 'Import into My workspace')}</h3>
 <p class="note">${L('在旧看板的「我的空间 → 数据与备份」导出 JSON，然后在此选择。相同编号保留当前记录。旧版 v1 每次会创建新编号，请只导入一次。', 'Export JSON from your old personal workspace and select it here. Existing IDs are preserved. Import a v1 file only once.')}</p>
 <input id="upload" type="file" accept=".json,application/json" aria-label="JSON"><div id="importInfo"></div>${libUI.isReady()?libUI.backupPanel():retryLibraryButton()}</div>`,
  );
  backup = null;
  mountUsage();
  $('upload').onchange = async (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    backup = null;
    $('error').textContent = '';
    $('importInfo').textContent = '';
    try {
      if (f.size > 16 * 1024 * 1024) throw Error();
      const obj = JSON.parse((await f.text()).replace(/^\uFEFF/, ''));
      backup = obj.format === 'local-board-1' ? legacy(obj) : validate(obj);
      $('importInfo').innerHTML =
        `<div class="apart">${grey(backup.projects.length + L(' 个任务 · ', ' tasks · ') + backup.requests.length + L(' 个需求', ' requests'))}${B('restore', L('确认合并', 'Merge'), 'Upload', 'btn primary')}</div>`;
    } catch {
      $('error').textContent = L(
        '请选择有效的 Orbit JSON，大小不超过 16 MB。',
        'Select a valid Orbit JSON file up to 16 MB.',
      );
    }
  };
}
async function snapshots() {
  const files = await api('backups');
  const entries = files
    .map((x) => {
      const m = x.file.match(/^orbit-(\d{4})(\d{2})(\d{2})-(\d\d)(\d\d)(\d\d)-(\d+)-r(\d+)\.json$/);
      if (!m) return '';
      const label =
        m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5] + ':' + m[6] + ' · v' + m[8];
      return (
        '<div class="apart link"><span>' +
        label +
        '</span>' +
        B('snapshot:' + x.file, L('恢复', 'Restore'), '', 'quiet') +
        '</div>'
      );
    })
    .join('');
  modal(
    L('自动备份', 'Automatic backups'),
    '<p class="note">' +
      L(
        '此操作会替换整个个人空间。恢复前将另存当前版本。',
        'Restoring replaces your entire personal workspace. The current revision will be backed up first.',
      ) +
      '</p>' +
      (entries || empty(L('保存第一条记录后将生成备份。', 'The first save will create a snapshot.'))),
    B('data', L('返回', 'Back')),
  );
}
async function revert(file) {
  if (
    !mine() ||
    !confirm(
      L(
        '确认恢复此版本？当前数据会自动另存，之后可再次恢复。',
        'Restore this snapshot? Your current data will be backed up first.',
      ) +
        '\n' +
        file,
    )
  )
    return;
  pendingSave = true;
  try {
    accept(await api('restore?file=' + encodeURIComponent(file), 'POST'));
  } finally {
    pendingSave = false;
  }
  tab = 0;
  offset = 0;
  meetingIDs = null;
  finish(L('已恢复所选备份', 'Snapshot restored'));
}
function correct(id, i) {
  const p = pBy(id),
    log = p.logs[i];
  const changeNext = roleOf(p) >= 3 && log.s !== 2 && !log.action && !log.phase && !log.end;
  if (p.team && (roleOf(p) < 2 || (roleOf(p) === 2 && log.author !== actor))) return;
  modal(
    L('更正进展', 'Edit update'),
    `<div class="fields">${area('t', L('本次进展', 'Update'), log.t, 'required autofocus') + (changeNext ? input('next', L('下一步', 'Next action'), log.next) : '') + (p.team ? '' : input('proof', L('成果依据', 'Evidence'), log.proof))}</div>`,
    submitBtn(L('保存更正', 'Save changes'), 'detail:' + id),
    false,
    async (f) => {
      if (p.team) f.proof = '';
      if (!changeNext) f.next = log.next;
      if (!f.t || (log.s === 1 && !f.next))
        throw Error(L('请补全结果和待协调事项。', 'Include the result and dependency.'));
      await mutate((d) => Object.assign(d.projects.find((a) => a.id === id).logs[i], f));
      finish(L('记录已更正', 'Update corrected'));
      detail(id);
    },
  );
  recovery.watch('correct',id,i);
}
async function start() {
  try {
    const route = sessionStorage.getItem('orbit.afterLogin');
    sessionStorage.removeItem('orbit.afterLogin');
    if (!location.hash && ['#tasks','#library','#reader','#rules','#reports'].includes(route))
      history.replaceState(null, '', route);
  } catch {}
  main.innerHTML = empty(
    cloud ? L('正在读取云端数据…', 'Connecting to the cloud…') : L('连接本机数据库…', 'Connecting…'),
  );
  await loadSpace();
  if (tab === 5 && admin()) bridge.draw({ nav: 'members' });
  if (location.hash === '#library' && !reviewing) tab = 4;
  if (location.hash === '#reader' && mine() && !reviewing) tab = 6;
  if (location.hash === '#tasks' && !reviewing) tab = 1;
  if (location.hash === '#reports' && mine() && !reviewing) tab = 9;
  if (location.hash === '#rules' && mine() && !reviewing) tab = 8;
  libUI.restoreState(librarySession);
  render();
  recovery.resume();
}

function firstUse() {
  const list = requests();
  return (
    '<section class="panel welcome"><div class="orb" style="--c:#6957ed">' +
    I('Layers', 21) +
    '</div><h2>' +
    L('先从一件要推进的事开始', 'Start with one task') +
    '</h2><p class="note">' +
    L(
      '已确认的工作可以直接创建任务。还在评估的想法先放进需求池。',
      'Create a task for approved work or capture an idea for review.',
    ) +
    '</p><div class="row wrap">' +
    B('ask', L('记录需求', 'New request'), 'Inbox') +
    B('data', L('导入旧数据', 'Import data'), 'Upload') +
    B('demo', L('查看演示空间', 'View demo'), '', 'quiet') +
    '</div></section>' +
    (list.length
      ? '<div class="panel listwrap" style="margin-top:18px"><div class="panelhead apart"><h2>' +
        L('待评估需求', 'Open requests') +
        '</h2>' +
        B('page:2', L('查看全部', 'View all'), '', 'quiet') +
        '</div>' +
        list
          .slice(0, 5)
          .map(
            (r) =>
              '<div class="apart entry"><button class="clip" data-a="ask:' +
              r.id +
              '">' +
              E(r.name) +
              '</button>' +
              B('convert:' + r.id, L('转为任务', 'Convert'), 'ArrowRight', 'tbtn') +
              '</div>',
          )
          .join('') +
        '</div>'
      : '')
  );
}

const { person: employee, roleList: roles, OWNER: adminId } = window.teamKit;
const clone = (x) => JSON.parse(JSON.stringify(x));
const roleOf = (p) => (p?.team ? p.access.level : canUse(1,2)?4:1);
const admin = () => actor === adminId;
const current = () => employee(teamState, actor) || { name: 'Orbit' };
let scope = [0, 1, 2].includes(savedScope) ? savedScope : 1,
  actor = null,
  teamState = { users: [] },
  teamProjects = [],
  viewState = {},
  loginMode = false;
const adminPage = () => tab === 5 && admin() && mine();
const scopeLabels = [L('全部', 'All'), L('个人任务', 'Personal'), L('团队任务', 'Team')];
const who = (id) => employee(teamState, id)?.name || '—';
const scoped = (includeArchived = false) => db.projects.filter(p =>
  (includeArchived || !p.archived) && (!mine() || !scope || (scope === 2 ? !!p.team : !p.team)));
const writable = () => ongoing().filter((p) => roleOf(p) >= 2);
const typeLabel = (p) => (p.team ? scopeLabels[2] : scopeLabels[1]);
const teamTag = (p) =>
  mine() && p.team ? '<span class="teamMark" title="团队任务">' + I('People', 13) + '</span>' : '';
const caption = (p) =>
  '<span class="typeFlag ' +
  (p.team ? 'grouped' : '') +
  '">' +
  I(p.team ? 'People' : 'LockKeyhole', 14) +
  typeLabel(p) +
  '</span>';
function scopeControl() {
  if (!mine() || !canUse(1) || (!admin() && !teamProjects.length) || ![0, 1, 3].includes(tab)) return '';
  return (
    '<div class="seg scopeBar" aria-label="任务范围">' +
    scopeLabels
      .map((x, i) =>
        B(
          'scope:' + i,
          x,
          i === 1 ? 'LockKeyhole' : i === 2 ? 'People' : '',
          i === scope ? 'picked' : '',
        ),
      )
      .join('') +
    '</div>'
  );
}

function bootTeam() {
  icons.People =
    '<path d="M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M17 3.5a4 4 0 0 1 0 7.5M22 21v-2a4 4 0 0 0-3-3.9"/><circle cx="8.5" cy="7" r="4"/>';
  icons.Person = '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>';
  icons.Shield = '<path d="M12 2 3 6v6c0 5 5 8 9 10 4-2 9-5 9-10V6l-9-4Z"/><path d="m8 12 3 3 5-6"/>';
  labels[5] = L('账号与权限', 'Accounts & access');
  navicons[5] = 'Shield';
}
let personal = blank(),
  currentVersion = -1,
  refreshBusy = false,
  visibleTeamId = '';
const personalData = () => ({ ws: personal });
function applyTeam(data) {
  if (actor && actor !== data.uid) {
    leaveAccount();
    throw Error('会话已改变');
  }
  if (data.version < currentVersion) return;
  actor = data.uid;
  teamState = data.s;
  teamProjects = data.teams;
  currentVersion = data.version;
  if (mine() && !admin() && !teamProjects.length && scope === 2) {
    scope = 1;
    filter = 'all';
    meetingIDs = null;
    offset = 0;
    proofs = false;
    if (!loading) tell(L('团队任务范围已调整，已切换到个人任务。','Showing personal tasks after a change to team access.'));
  }
}
function combine() {
  const safe = cleanImported(personal);
  db = { ...safe, projects: [...safe.projects, ...teamProjects] };
  validate(db);
  raw = JSON.stringify(db);
  if (tab === 5 && !admin()) tab = 0;
}
async function sendChange(endpoint, body) {
  return api(endpoint, 'POST', JSON.stringify({ ...body, requestId: endpoint === 'team/project' ? recovery.requestId(body) : crypto.randomUUID() }));
}
function operation(next, old) {
  const pid = next.id;
  const info = { name: next.name, owner: next.owner, c: next.c, goal: next.goal };
  if (!old) return { kind: 'create', pid, info, log: next.logs[0] };
  const rev = old.rev;
  if (!!next.archived !== !!old.archived) return {kind:'archive',pid,rev,archived:!!next.archived};
  const extra = next.logs.length > old.logs.length ? next.logs.at(-1) : null;
  if (extra?.t) return { kind: 'log', pid, rev, log: extra };
  const index = old.logs.findIndex((l, i) => JSON.stringify(l) !== JSON.stringify(next.logs[i]));
  if (index < 0) return { kind: 'edit', pid, rev, info, log: extra };
  const a = old.logs[index],
    b = next.logs[index],
    entryId = a.id;
  if (b.replies.length > a.replies.length)
    return { kind: 'reply', pid, rev, index, entryId, body: b.replies.at(-1).body };
  return { kind: 'correct', pid, rev, index, entryId, body: b.t, next: b.next };
}
async function commitWorkspace(draft) {
  const delta = draft.projects.filter(
    (p) => p.team && JSON.stringify(p) !== JSON.stringify(teamProjects.find((t) => t.id === p.id)),
  );
  if (delta.length) {
    if (delta.length !== 1) throw Error('请逐一提交任务。');
    const p = delta[0];
    applyTeam(
      await sendChange(
        'team/project',
        operation(
          p,
          teamProjects.find((t) => t.id === p.id),
        ),
      ),
    );
    combine();
  } else {
    const privateDocument = {
      version: 2,
      projects: canUse(1,2) ? draft.projects.filter((p) => !p.team) : personal.projects,
      requests: canUse(2,2) ? draft.requests : personal.requests,
    };
    try {
      accept(await api('workspace', 'PUT', JSON.stringify(privateDocument)));
    } catch (error) {
      if (error.status !== 409 || !dialog.open || (backup && $('upload'))) throw error;
      const latest = await api('workspace');
      const merged = mergePersonalChanges(cleanImported(personal), cleanImported(privateDocument),
        cleanImported(latest.workspace));
      if (!merged) throw Error(L('同一条记录已被其他窗口修改，已保留当前输入。请复制内容，刷新核对后再编辑。',
        'This record changed elsewhere. Copy your edits and review the latest revision before saving.'));
      if (JSON.stringify(merged) === JSON.stringify(cleanImported(latest.workspace))) accept(latest);
      else accept(await api('workspace', 'PUT', JSON.stringify(merged), latest.revision));
    }
  }
}
function permissionChanges(next) {
  const status = next.users
    .filter((u) => employee(teamState, u.id)?.status !== u.status)
    .map(({ id, status }) => ({ id, status }));
  if (status.length) return { kind: 'status', version: teamState.version, changes: status };
  const key = (g) => g.p + '|' + g.id;
  const prev = new Map(teamState.grants.map((g) => [key(g), g])),
    after = new Map(next.grants.map((g) => [key(g), g]));
  const changes = [];
  for (const [k, g] of prev) if (!after.has(k)) changes.push({ id: g.id, p: g.p, level: -1 });
  for (const [k, g] of after)
    if (prev.get(k)?.level !== g.level || prev.get(k)?.deep !== g.deep) changes.push(g);
  return { kind: 'grant', version: teamState.version, changes };
}
async function refreshTeam(force = false) {
  if (refreshBusy || !actor || loading || pendingSave || !mine() || (document.hidden && !force)) return;
  refreshBusy = true;
  const serial = viewSerial;
  try {
    const data = await api(force ? 'team' : 'team?since=' + currentVersion);
    if (!mine() || loading || pendingSave || serial !== viewSerial || data.version < currentVersion) return;
    if (data.same) {
      if (admin() && data.reviewCount !== teamState.reviewCount) {
        teamState.reviewCount = data.reviewCount;
        frame();
        if (adminPage() && !dialog.open && !window.teamKit.hasModal()) bridge.draw(viewState);
      }
      return;
    }
    if (dialog.open || window.teamKit.hasModal()) {
      const removed = teamProjects.some(
        (t) => !data.teams.some((p) => t.id === p.id && p.access.level >= t.access.level),
      );
      if (!removed) return;
      if (dialog.open && !recovery.unaffectedBy(data.teams)) {
        recovery.clear();
        dialog.close();
      }
      bridge.draw({});
      tell(L('任务访问范围已调整。','Task access has changed.'));
    }
    applyTeam(data);
    combine();
    if ([6,8,9].includes(tab) && !reviewing) frame();
    else render();
    if (adminPage()) bridge.draw({ nav: viewState.nav || 'members', refId: viewState.refId });
  } catch (e) {
    if (force) tell(e.message);
  } finally {
    refreshBusy = false;
  }
}
setInterval(() => refreshTeam(), 30000);
let focusTimer;
function checkAfterFocus() {
  clearTimeout(focusTimer);
  focusTimer = setTimeout(() => {
    if (document.hidden || !mine() || loading || pendingSave || !actor) return;
    refreshTeam();
    refreshPersonal();
  }, 125);
}
window.addEventListener('focus', checkAfterFocus);
window.addEventListener('online', checkAfterFocus);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkAfterFocus();
});
function accountPanel() {
  const u = current();
  modal(
    L('我的账号', 'My account'),
    '<div class="stack"><div class="tip"><div class="row"><span class="avatar">' +
      E(u.name[0].toUpperCase()) +
      '</span><b>' +
      E(u.name) +
      '</b>' +
      grey(admin() ? '唯一管理员' : '普通成员') +
      '</div><p class="note">' +
      (teamState.passwords ? L('账号密码','Password') : '企业钉钉') +
      ' · ' +
      teamProjects.length +
      ' 个团队任务'+(teamState.rights?.until?' · '+new Date(teamState.rights.until).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})+' 到期':'')+'</p></div>' +
      (admin() && mine()
        ? B('admin', labels[5], 'Shield', 'pick') + B('syncpage', '钉钉同步', 'People', 'pick')
        : '') +
      (teamState.passwords ? B('changePassword', L('修改密码','Change password'), 'LockKeyhole', 'pick') : '') +
      B('spaces', L('切换空间', 'Switch workspace'), 'Boxes', 'pick') +
      B('logout', L('退出登录', 'Sign out'), 'LockKeyhole', 'pick') +
      '</div>',
  );
}
async function teamHistory(p, rev) {
  const { record: old, latest, revisions } = await api('team/history?pid=' + p.id + '&rev=' + rev);
  if (latest !== p.rev) throw Error('任务已有更新，请关闭详情并刷新后核对。');
  const changes = [];
  function diff(title, a, b) {
    if (a !== b)
      changes.push(
        '<div class="versionDiff"><b>' +
          E(title) +
          '</b><p class="pre">' +
          E(a || '空') +
          '</p><p class="pre">' +
          E(b || '空') +
          '</p></div>',
      );
  }
  for (const [key, label] of Object.entries({
    name: '任务名称',
    owner: '负责人',
    goal: '目标与验收标准',
    c: '任务颜色',
  })) {
    diff(label, key === 'c' ? palette[p.c] : p[key], key === 'c' ? palette[old.c] : old[key]);
  }
  for (const [key, label] of Object.entries({
    node: '交付节点',
    end: '项目计划结束日',
    follow: '下次跟进日',
    actual: '实际结束日',
    dependency: '等待事项',
    reviewer: '验收人',
    start: '开始日期',
    due: '截止日期',
    next: '下一步',
    s: '状态',
  })) {
    diff(
      label,
      key === 's' ? lifeStatus(last(p)) : last(p)[key] || '',
      key === 's' ? lifeStatus(last(old)) : last(old)[key] || '',
    );
  }
  old.logs.forEach((l, i) => {
    const a = p.logs[i];
    if (!l.t) return;
    diff(l.d + ' · ' + who(l.author) + ' 的进展', a.t, l.t);
    if (i !== p.logs.length - 1) diff(l.d + ' · 记录中的下一步', a.next, l.next);
  });
  const menu = [latest, ...revisions]
    .map(
      (v) =>
        '<option value="' +
        v +
        '" ' +
        (v === old.rev ? 'selected' : '') +
        '>v' +
        v +
        (v === latest ? ' · 当前版本' : '') +
        '</option>',
    )
    .join('');
  const content =
    '<div class="stack"><div class="apart"><b class="pre">' +
    E(old.name) +
    '</b>' +
    grey(old.savedAt || last(old).d) +
    '</div>' +
    '<label>查看版本<select id="revSelector">' +
    menu +
    '</select></label>' +
    '<p class="note">保留最近 30 个历史版本。恢复会生成新版本，保留后续进展、全部回复及当前权限。</p>' +
    (changes.length
      ? '<h3>请核对修改 · 上方是当前内容，下方是恢复结果</h3>' + changes.join('')
      : '<div class="tip">' +
        (revisions.length === 0
          ? '任务下一次保存后，会在这里保留历史版本。'
          : old.rev === latest
            ? '选择历史版本即可对比。'
            : '资料、计划和更正内容均无差异。') +
        '</div>') +
    '<div class="apart">' +
    grey(
      old.logs.filter((x) => x.t).length +
        ' 条进展 · ' +
        old.logs.reduce((n, x) => n + x.replies.length, 0) +
        ' 条回复',
    ) +
    '<button id="snapshotFile" type="button" class="quiet">导出此版本</button></div></div>';
  modal(
    '团队任务 · 历史版本',
    content,
    changes.length
      ? submitBtn('确认恢复 v' + old.rev, 'detail:' + p.id)
      : B('detail:' + p.id, '返回任务'),
    false,
    async () => {
      if (!changes.length) return;
      pendingSave = true;
      try {
        applyTeam(
          await sendChange('team/project', { pid: p.id, kind: 'restore', rev: p.rev, source: old.rev }),
        );
        combine();
        finish('已恢复为新版本，后续进展和回复已保留。');
      } finally {
        pendingSave = false;
      }
    },
  );
  $('revSelector').onchange = async (e) => {
    const v = Number(e.target.value);
    try {
      e.target.disabled = true;
      await teamHistory(p, v);
    } catch (err) {
      e.target.value = String(old.rev);
      e.target.disabled = false;
      $('error').textContent = err.message;
    }
  };
  $('snapshotFile').onclick = () => {
    const a = document.createElement('a');
    const ids = new Set(
      old.logs.flatMap((l) => [l.author, l.editedBy, ...l.replies.map((r) => r.u)]).filter(Boolean),
    );
    const data = {
      format: 'orbit-team-1',
      project: old,
      authors: Object.fromEntries([...ids].map((id) => [id, who(id)])),
    };
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = 'Orbit-' + p.id + '-v' + old.rev + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
}
function teamPanel(p) {
  return (
    '<div class="teamPeople"><div class="apart"><h3>任务成员 · ' +
    p.members.length +
    '</h3>' +
    (admin()
      ? '<div class="row">' +
        B('versions:' + p.id, '历史版本', '', 'quiet') +
        B('rights:' + p.id, '管理权限', 'Shield', 'quiet') +
        '</div>'
      : '') +
    '</div><div class="facesRow">' +
    p.members
      .map(
        (m) =>
          '<span><i>' +
          E(who(m.id)[0].toUpperCase()) +
          '</i>' +
          E(who(m.id)) +
          '<small>' +
          roles[m.level] +
          '</small></span>',
      )
      .join('') +
    '</div></div>'
  );
}

const bridge = {
  tr: (zh,en) => L(zh,en),
  applications:()=>api('access'),
  async patchAccess(body) {
    if (pendingSave) throw Error('正在保存，请稍后重试。');
    pendingSave = true;
    try {
      await api('access','POST',JSON.stringify(body));
      applyTeam(await api('team'));
      combine();
      render();
      this.draw({nav:viewState.nav||'members',refId:viewState.refId});
      tell(L('权限设置已更新。','Access settings updated.'));
    } finally { pendingSave=false; }
  },
  history: (query) => api('journal?' + new URLSearchParams(query)),
  async account(body) {
    const result=await api('accounts', 'POST', JSON.stringify(body));
    if (result.logout) {
      try {localStorage.setItem('orbit.logout', String(Date.now()));} catch {}
      return leaveAccount();
    }
    this.draw({nav:'members'});
    await refreshTeam(true);
    tell(L('已保存，成员首次登录须更换临时密码。','Saved. The member must change their temporary password.'));
  },
  get s() {
    return teamState;
  },
  get uid1() {
    return actor;
  },
  draw(v = {}) {
    viewState = v;
    window.teamKit.render(this, v);
  },
  admin(nav = 'members', refId = null) {
    if (!admin() || !mine()) return;
    if (nav === 'create') {
      scope = 2;
      go(1);
      projectForm();
      return;
    }
    if (['#tasks', '#library', '#reader', '#rules', '#reports'].includes(location.hash))
      history.replaceState(null, '', location.href.split('#')[0]);
    dialog.close();
    reviewing = false;
    tab = 5;
    document.body.classList.remove('opened');
    render();
    this.draw({ nav, refId });
    window.scrollTo(0, 0);
  },
  detail(pid) {
    this.draw(adminPage() ? { nav: viewState.nav, refId: pid } : {});
    detail(pid);
  },
  async sync() {
    if (pendingSave) return;
    try {
      await api('dingtalk/sync', 'POST', '{}');
      await refreshTeam(true);
      setTimeout(() => refreshTeam(true), 3500);
    } catch (e) {
      tell(e.message);
    }
  },
  async commit(next, msg) {
    if (pendingSave) return;
    pendingSave = true;
    try {
      const result = await sendChange('team/manage', permissionChanges(next));
      applyTeam(result);
      combine();
      render();
      const share = viewState.mod?.type === 'share' ? viewState.mod.pid : null;
      this.draw(adminPage() ? { nav: viewState.nav, refId: viewState.refId } : {});
      tell(msg);
      if (share && pBy(share)) detail(share);
    } catch (e) {
      this.draw(adminPage() ? { nav: viewState.nav, refId: viewState.refId } : {});
      tell(e.message);
      setTimeout(() => refreshTeam(true), 100);
    } finally {
      pendingSave = false;
    }
  },
};
function openTeamModal(type, data = {}) {
  if (type === 'share' && !teamState.synced && !teamState.passwords) return bridge.admin('sync');
  dialog.close();
  bridge.draw({
    ...(adminPage() ? { nav: viewState.nav, refId: viewState.refId } : {}),
    mod: { type, ...data },
  });
}

function replies(p, v, i) {
  if (!p.team || !v.t) return '';
  return (
    (v.replies || [])
      .map((q) => '<div class="orbReply pre"><b>' + E(who(q.u)) + '</b>　' + E(q.body) + '</div>')
      .join('') +
    (roleOf(p) >= 2 ? B('reply:' + p.id + ':' + i, '回复', 'MessageCircleMore', 'tbtn') : '')
  );
}
function respond(p, i) {
  if (!p.team || roleOf(p) < 2) return;
  const r = p.logs[i];
  modal(
    '回复进展',
    '<div class="fields"><div class="tip"><b>' +
      E(who(r.author)) +
      '</b><p class="pre">' +
      E(r.t) +
      '</p></div>' +
      area('body', '回复内容', '', 'required autofocus maxlength="500"') +
      '</div>',
    submitBtn('发送回复', 'detail:' + p.id),
    false,
    async (f) => {
      if (!f.body) throw Error('请填写回复内容');
      await mutate((d) => {
        const a = d.projects.find((t) => t.id === p.id).logs[i];
        (a.replies ??= []).push({ u: actor, body: f.body });
      });
      finish('回复已保存');
      detail(p.id);
    },
  );
  recovery.watch('reply',p.id,i);
}
function teamType(p, copy, req) {
  if (!mine()) return '';
  if (p)
    return (
      '<div class="row">' +
      caption(p) +
      grey(p.team ? '成员可查看团队资料和进展' : '仅当前账号可见') +
      '</div>'
    );
  if (req)
    return (
      '<div class="row">' + caption({}) + grey('个人需求默认建立个人任务，可另建团队副本') + '</div>'
    );
  if (copy)
    return '<div class="tip">原个人任务原样保留。请核对下方内容，历史进展、代码路径、证据和工具均不复制。</div>';
  if (!admin()) return '<div class="row">' + caption({}) + grey('仅当前账号可见') + '</div>';
  return (
    '<label>任务类型<select name="kind" id="projectKind"><option value="me" ' +
    (scope !== 2 ? 'selected' : '') +
    '>个人任务 · 仅自己可见</option><option value="team" ' +
    (scope === 2 ? 'selected' : '') +
    '>团队任务 · 按成员授权</option></select></label><div id="kindHint" class="small"></div>'
  );
}
function syncType() {
  const s = $('projectKind');
  if (!s) return;
  s.onchange = () => {
    const team = s.value === 'team';
    $('kindHint').textContent = team
      ? '创建后请添加成员。填写负责人姓名不会自动授予权限。'
      : '保留个人任务的完整功能，仅当前账号可见。';
    $('metaTitle').textContent = team
      ? L('任务标识', 'Task icon')
      : L('代码、文件与任务标识', 'Repositories, files and task icon');
    $('f').elements.links.parentElement.hidden = team;
    $('f').elements.links.disabled = team;
  };
  s.onchange();
}
function cleanImported(doc) {
  return {
    version: 2,
    projects: doc.projects.map(({ id, name, c, links, owner, goal, logs, archived }) => ({
      ...(archived ? {archived:true} : {}),
      id,
      name,
      c,
      links,
      owner,
      goal,
      logs: logs.map(({ d, s, t, node, next, start, due, proof, sourceTask, ...rest }) => ({
        ...lifeFields(rest),
        ...(typeof sourceTask === 'string' && /^[a-f0-9]{32}$/.test(sourceTask) ? { sourceTask } : {}),
        d,
        s,
        t,
        node,
        next,
        start,
        due,
        proof,
      })),
    })),
    requests: doc.requests.map(({ id, name, source, notes, project, d, priority, state }) => ({
      id,
      name,
      source,
      notes,
      project,
      d,
      priority,
      state,
    })),
  };
}
function onScope(s) {
  partialAcknowledged = false;
  scope = +s;
  filter = 'all';
  offset = 0;
  proofs = false;
  meetingIDs = null;
  render();
}
function refreshExtras() {
  if (loginMode) return;
  $('main').hidden = adminPage() && !reviewing;
  $('teamRoot').classList.toggle('adminView', adminPage() && !reviewing);
  if (!adminPage() && viewState.nav) bridge.draw({});
  if (adminPage() && !reviewing && !viewState.nav) bridge.draw({ nav: 'members' });
}

bootTeam();
const center = createReader(readerDirectory, readerIcons);
const libUI = createLibrary();
const tasks = createTaskSupport();
const recovery = createFormRecovery();
labels[9] = L('问题报告中心', 'Issue reports');
navicons[9] = 'Bug';
labels[8] = L('AI 开发守则', 'AI rules');
navicons[8] = 'BookOpen';
window.addEventListener('hashchange', () => {
  if (location.hash === '#rules' && mine() && !loading && !pendingSave && !dialog.open && !reviewing)
    return go(8);
  if (location.hash === '#tasks' && !loading && !pendingSave && !dialog.open && !reviewing)
    return go(1);
  if (location.hash === '#reports' && !loading && !pendingSave && !dialog.open && !reviewing)
    return openReportCenter();
  if (location.hash === '#reader' && mine() && !loading && !pendingSave && !dialog.open && !reviewing)
    go(6);
  if (location.hash === '#library' && canUse(4) && !loading && !pendingSave && !dialog.open && !reviewing)
    libUI.home();
});
start();

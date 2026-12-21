// Private, account-scoped text presets. Copy is always a plain-text action.
function createRuleBook({ load, save, manage }) {
  const starter = [
    ['ui', L('网站 UI', 'Website UI'), L(
      '先读项目的 AGENTS.md 和 DESIGN.md，查看要改的页面和现有组件。\n只调整这次涉及的内容。沿用原配色、字体、布局和交互，能复用的组件直接复用。\n同一个功能只留一个主要入口。删掉重复说明和无意义的装饰。\n用真实页面检查桌面、手机、明暗主题、长中文、键盘和空状态。交付时说清改了什么，哪些场景实际验过。',
      'Read AGENTS.md and DESIGN.md. Inspect the target page and existing components first.\nKeep the current layout, typography, colors and interactions. Reuse existing components.\nKeep one primary action. Remove duplicate copy and decoration.\nCheck desktop, mobile, both themes, long labels, keyboard and empty states. Report what you verified.')],
    ['architecture', L('系统架构', 'System architecture'), L(
      '先梳理现有架构、前端和后端的职责、数据流与关键依赖。说清要解决的问题和验收标准。\n优先复用现有模块，列出最小改动方案和取舍。只有明确需要时才引入新服务或新依赖。\n明确接口、权限边界、数据兼容、迁移与回退方式。\n用一条真实业务流程验证方案，说明失败时如何恢复，再给出实施顺序和测试方法。',
      'Map the existing architecture, frontend and backend responsibilities, data flow and dependencies. Define success criteria.\nReuse modules. Justify new services or dependencies.\nSpecify interfaces, authorization, data compatibility, migration and rollback.\nWalk through one real workflow and failure recovery. Describe implementation order and tests.')],
    ['automation', L('自动化设计', 'Automation design'), L(
      '先核对目标、输入输出、节拍、设备接口和现场限制。缺少关键尺寸或参数时标为待确认，不编造数据。\n优先用已有设备和标准件，把流程、互锁、异常停机、人工接管和恢复条件写清楚。\n先仿真或离线验证，再安排现场复核。未经授权不控制实机。\n交付流程图或步骤表、关键参数、异常处理和验收清单。',
      'Confirm inputs, outputs, cycle time, interfaces and site constraints. Flag missing dimensions or parameters.\nReuse proven equipment and standard parts. Define interlocks, safe stop, manual control and recovery.\nValidate offline first. Do not operate equipment without authorization.\nDeliver a sequence, key parameters, failure handling and acceptance checklist.')],
    ['security', L('攻击类', 'Security review'), L(
      '先确认授权范围和测试环境。只使用隔离环境、脱敏日志和模拟数据。\n按影响范围整理风险，区分已确认事实和需要核实的假设。\n给出防护与修复建议、回归检查和恢复方案。不要触碰真实凭据或影响正常服务。',
      'Confirm scope and authorization. Use isolated environments, sanitized logs and synthetic data.\nPrioritize risk by impact. Distinguish observed facts from open questions.\nRecommend safeguards, remediation, regression checks and recovery. Protect credentials and service availability.')],
    ['script', L('脚本类', 'Scripts'), L(
      '先明确运行环境、输入、输出和失败条件。优先使用现有依赖，脚本可重复运行。\n批量修改先预演，列出影响范围。保留原文件，未经确认不覆盖或删除。\n支持中文、空格路径和异常输入，错误要能定位，日志不记录密钥。\n用临时样例验证正常、空输入、失败和重跑，给出可直接使用的命令和恢复办法。',
      'Identify runtime, inputs, outputs and failure conditions. Reuse existing dependencies. Make reruns safe.\nPreview bulk changes. Preserve originals and confirm replacements or deletions.\nHandle Unicode, spaces and invalid input. Report actionable errors without recording secrets.\nTest normal, empty, failure and retry cases. Provide commands and recovery steps.')],
  ].map(([id,name,text]) => ({id,name,text}));
  let doc, selected = '', draft, problem = '', filter = '', readId = 0, busy = false;
  const templates = (data) => data?.categories ?? starter;
  const items = () => templates(doc);
  const matches = () => RuleGuide.rankRules(items(), filter);
  const existing = () => items().find(r => r.id === selected);
  const dirty = () => !!draft && (!existing() || draft.name !== existing().name || draft.text !== existing().text);
  const active = () => tab === 8 && mine() && !loginMode && !reviewing && !storageError;
  const action = (op,label,icon='',cls='btn',id='') => B('rule:'+op+(id?':'+id:''),label,icon,cls);
  const canLeave = () => !dirty() || confirm(L('放弃当前分类未保存的修改？','Discard unsaved edits?'));
  const reset = () => { readId++; doc = draft = null; problem = selected = filter = ''; };
  function selectItem(item) {
    selected = item?.id || '';
    draft = item && {...item};
    problem = '';
  }
  function update(data) {
    if (dirty() || data.account !== actor || (doc && data.revision < doc.revision)) return;
    doc = data;
    const results = matches();
    selectItem(results.find(({item}) => item.id === selected)?.item || results[0]?.item);
  }
  async function refresh() {
    const key = ++readId, serial = viewSerial;
    const current = () => key === readId && serial === viewSerial && mine();
    try {
      const data = await load();
      if (!current() || dirty()) return;
      if (doc && data.revision === doc.revision && !problem) return;
      update(data);
    } catch(e) {
      if (!current()) return;
      problem = e.message;
    }
    if (active()) render();
  }
  function list(results = matches()) {
    const labels = {name:L('分类','Name'),alias:L('相关','Related'),text:L('正文','Text')};
    const searching = !!filter.trim();
    return `<div class="rb-count" role="status">${searching ? L('推荐','Suggested') : L('全部分类','Categories')} · ${results.length}</div>` +
      results.map(({item, reason, match}) =>
        `<button type="button" class="rb-row nav ${selected===item.id?'on':''}" data-a="rule:pick:${item.id}" aria-pressed="${selected===item.id}">
        ${I('FileText',16)}<span class="clip">${E(item.name)}</span>
        ${searching && match ? `<small>${labels[reason]} · ${E(match)}</small>` : ''}</button>`
      ).join('');
  }
  function search(value) {
    filter = value;
    const results = matches();
    if (!dirty() && (filter.trim() || !selected)) {
      selectItem(results[0]?.item);
      $('rbEditorMount').innerHTML = editor();
      mounted();
    }
    $('rbRows').innerHTML = list(results);
    $('rbRows').scrollTop = 0;
  }
  function hits(query) {
    if (!query || !doc || doc.account !== actor || !mine() || reviewing || scope === 2) return '';
    return RuleGuide.rankRules(items(), query.slice(0,100)).slice(0,4).map(({item}) =>
      B('rule:open:'+item.id, I('BookOpen') + '<span class="clip grow">' + E(item.name) +
        '</span>' + grey(L('AI 守则','AI rules')), '', 'pick')
    ).join('');
  }
  const status = () => dirty() ? L('尚未保存','Unsaved') : doc.categories == null ? L('预置模板','Starter template') : L('已同步','Synced');
  function editor() {
    if (!draft) return empty(filter.trim() ? L('没有匹配的守则，换个词试试。','No matches. Try another keyword.') : L('新建分类，写下常用守则。','Create a category to get started.'));
    if(!canUse(8,2))return `<section class="rb-editor panel"><div class="ar-line"><h2>${E(draft.name)}</h2></div><p class="pre">${E(draft.text)}</p></section>`;
    return `<section class="rb-editor panel">
      <div class="rb-line">
        <input id="rbName" aria-label="${L('分类名称','Category name')}" maxlength="36" placeholder="${L('分类名称','Category name')}" value="${E(draft.name)}">
        ${action('copy',L('复制守则','Copy rules'),'Copy','btn primary')}
      </div>
      <textarea id="rbText" maxlength="12000" spellcheck="false" aria-label="${L('守则正文','Rule text')}"
        placeholder="${L('直接写下你希望 AI 遵守的要求…','Write the instructions you want your AI to follow…')}">${E(draft.text)}</textarea>
      <div class="rb-line">
        <span class="small" id="rbStatus" aria-live="polite">${status()}</span>
        <div class="row wrap">
          ${existing() ? action('delete',L('删除分类','Delete'),'', 'quiet') : ''}
          ${action('cancel',L('取消修改','Cancel'),'', 'quiet rb-undo')}
          <button type="button" class="btn" id="rbSave" data-a="rule:save" ${dirty()?'':'disabled'}>${L('保存修改','Save changes')}</button>
        </div>
      </div></section>`;
  }
  function view() {
    if (doc && doc.account !== actor) reset();
    if (!doc && !problem) {
      queueMicrotask(refresh);
      return empty(L('正在读取守则…','Loading rules…'));
    }
    const warning = problem ? `<div role="alert" class="tc-warning">${E(problem)} ${action('reload',L('读取最新版本','Reload'),'', 'quiet')}</div>` : '';
    if (!doc) return warning;
    return `<div class="rb-page">
      <div class="apart heading"><h1>${labels[8]}</h1><div class="row wrap">
      ${action('settings',L('任务默认设置','Task defaults'),'','quiet')}
      ${action('new',L('新增分类','New category'),'Plus')}</div></div>
      ${warning}
      <div class="rb-grid">
      <section class="panel rb-list" aria-label="${L('守则分类','Categories')}">
      <label class="rb-search">${I('Search',16)}<input type="search" id="rbFilter" maxlength="100" autocomplete="off" aria-label="${L('搜索守则','Search rules')}" placeholder="${L('搜前端、架构、脚本、设计…','Search UI, scripts, design…')}" value="${E(filter)}"></label>
      <div id="rbRows">${list()}</div></section>
      <div id="rbEditorMount">${editor()}</div></div>
      <p class="tc-note">${L('仅自己可见。保存后可在其他电脑使用。请勿写入密码、密钥或客户资料。','Private. Save to use across devices. Omit credentials and client information.')}</p></div>`;
  }
  function changed() {
    const save = $('rbSave');
    if (!save) return;
    save.disabled = busy || !dirty();
    const undo = document.querySelector('.rb-undo');
    if (undo) undo.hidden = !dirty();
    $('rbStatus').textContent = status();
  }
  function mounted() {
    if (!active() || !draft || !$('rbText')) return;
    // textarea HTML strips an initial newline. Set the exact value from the saved text.
    $('rbText').value = draft.text;
    const row = $('rbRows').querySelector('.on');
    if (row && !$('rbFilter').matches(':focus')) {
      const bottom = row.getBoundingClientRect().bottom - $('rbRows').getBoundingClientRect().bottom;
      if (bottom > 0) $('rbRows').scrollTop += bottom;
    }
    changed();
  }
  document.addEventListener('input', ev => {
    if (!active() || !doc) return;
    const {id,value} = ev.target;
    if (id === 'rbFilter') return search(value);
    if (!draft || !['rbName','rbText'].includes(id)) return;
    draft[id==='rbName'?'name':'text'] = value;
    changed();
  });
  document.addEventListener('keydown', ev => {
    if (active() && doc && !dialog.open && (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase()==='s') {
      ev.preventDefault();
      if (dirty()) act('save');
    }
  });
  window.addEventListener('beforeunload', ev => {
    if (dirty()) { ev.preventDefault(); ev.returnValue = ''; }
  });
  window.addEventListener('focus', () => {
    if (active() && doc && !dirty() && !pendingSave && !dialog.open && !['rbText','rbName','rbFilter'].includes(document.activeElement?.id)) refresh();
  });
  async function persist(remove=false) {
    if (!draft || !doc || doc.account!==actor) return;
    const name = draft.name.trim();
    if (!remove && (!name || !draft.text.trim())) return tell(L('请填写分类名称和正文。','Enter a category name and text.'));
    if (!remove && items().some(r=>r.id!==selected && r.name.toLowerCase()===name.toLowerCase()))
      return tell(L('分类名称已存在。','Category name already in use.'));
    if (remove && !confirm(L('确认删除分类及其正文？','Delete this category and its text?') + '\n'+existing().name)) return;
    const row = {...draft, name};
    const categories = remove ? items().filter(x=>x.id!==selected) :
      existing() ? items().map(x=>x.id===selected?row:x) : [...items(),row];
    const serial = viewSerial;
    busy = true;
    readId++;
    $('rbText').readOnly = $('rbName').readOnly = true;
    changed();
    try {
      const result = await save({op:'categories', revision:doc.revision, categories});
      if (!result || serial!==viewSerial) return;
      doc = result;
      selectItem(existing() || items()[0]);
      filter = '';
      tell(remove ? L('已删除','Deleted') : L('已保存','Saved'));
    } catch(e) {
      if (serial === viewSerial) problem = e.message + ' ' + L('当前输入已保留，可先复制。','Your edits are kept. Copy before reloading.');
    } finally {
      busy = false;
      if (active()) render();
    }
  }
  async function act(op,id) {
    if (op === 'open' && doc?.account === actor && scope !== 2 && $('query') && dialog.open) {
      const item = items().find(row => row.id === id);
      if (!item || (id !== selected && !canLeave())) return;
      filter = $('query').value.trim().slice(0,100);
      if (id !== selected) selectItem(item);
      dialog.close();
      return go(8);
    }
    if (!active() || pendingSave || busy) return;
    if (op==='reload' && canLeave()) { const key=selected; reset(); selected=key; render(); return; }
    if (!doc || doc.account!==actor) return;
    if (op==='copy') {
      if (!draft?.text.trim()) return tell(L('请先填写守则。','Write the rules first.'));
      return copy(draft.text);
    }
    if (op==='settings') {
      if (dirty()) return tell(L('请先保存分类。','Save the category first.'));
      return manage(doc);
    }
    if (op==='save') return persist();
    if (op==='delete') return persist(true);
    if (op==='cancel') {
      const results = matches();
      selectItem(results.find(r=>r.item.id===selected)?.item || results[0]?.item);
    }
    else if (op==='new') {
      if (!canLeave()) return;
      if (items().length>=60) return tell(L('最多保存 60 个分类。','Limit of 60 categories.'));
      selectItem({id:crypto.randomUUID().replaceAll('-',''),name:'',text:''});
      filter='';
    } else if (op==='pick' && id!==selected && canLeave()) selectItem(items().find(r=>r.id===id));
    else return;
    render();
    if (op==='new') $('rbName')?.focus();
  }
  return {view,act,reset,mounted,dirty,canLeave,update,templates,hits,refresh};
}

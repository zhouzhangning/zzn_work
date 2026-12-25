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
  let doc, tree, selected = '', draft, problem = '', filter = '', readId = 0, busy = false;
  const folded = new Set();
  const items = () => doc?.categories ?? starter;
  const templates = data => (doc && data === doc ? tree : RuleGuide.ruleTree(data?.categories ?? starter))
    .rows.filter(({item}) => !item.folder).map(({item, path}) => ({...item, name:path}));
  const matches = () => tree.search(filter);
  const current = () => tree?.byId.get(selected);
  const existing = () => current()?.item;
  const dirty = () => !!draft && (!existing() || draft.name !== existing().name || draft.text !== existing().text
    || (draft.parentId || '') !== (existing().parentId || ''));
  const active = () => tab === 8 && mine() && !loginMode && !reviewing && !storageError;
  const action = (op,label,icon='',cls='btn',id='') => B('rule:'+op+(id?':'+id:''),label,icon,cls);
  const canLeave = () => !dirty() || confirm(L('放弃当前未保存的修改？','Discard unsaved edits?'));
  const reset = () => { readId++; doc = draft = tree = null; problem = selected = filter = ''; folded.clear(); };
  function selectItem(item) {
    selected = item?.id || '';
    draft = item && {...item};
    for (const id of current()?.ancestors || []) folded.delete(id);
    problem = '';
  }
  function setDocument(data) {
    doc = data;
    tree = RuleGuide.ruleTree(items());
    for (const id of folded) if (!tree.byId.get(id)?.count) folded.delete(id);
  }
  function update(data) {
    if (dirty() || data.account !== actor || (doc && data.revision < doc.revision)) return;
    setDocument(data);
    const results = matches();
    selectItem(results.find(({item}) => item.id === selected)?.item || results[0]?.item);
  }
  async function refresh() {
    const key = ++readId, serial = viewSerial;
    const currentRead = () => key === readId && serial === viewSerial && mine();
    try {
      const data = await load();
      if (!currentRead() || dirty() || busy) return;
      if (doc && data.revision === doc.revision && !problem) return;
      update(data);
    } catch(e) {
      if (!currentRead()) return;
      problem = e.message;
    }
    if (active()) render();
  }

  function entryButton(row, searchResult) {
    const { item, path, count } = row;
    const labels = {name:L('名称','Name'),alias:L('相关','Related'),text:L('正文','Text')};
    const hint = searchResult?.match ? labels[searchResult.reason] + ' · ' + searchResult.match : '';
    const detail = searchResult && (row.depth ? path : hint);
    return `<button type="button" class="rb-row nav ${selected===item.id?'on':''}" data-a="rule:pick:${item.id}"
        title="${E(path)}" aria-pressed="${selected===item.id}">
      ${I(item.folder?'Folder':'FileText',16)}<span class="clip">${E(item.name)}</span>
      ${count ? `<small>${count}</small>` : ''}
      ${detail ? `<small class="rb-path">${E(detail)}</small>` : ''}</button>`;
  }
  function list(results = matches()) {
    const searching = !!filter.trim(), expandable = tree.rows.some(row => row.count);
    const control = searching || !expandable ? '' : folded.size
      ? action('expand', L('全部展开','Expand all'), '', 'tbtn')
      : action('collapse', L('全部收起','Collapse all'), '', 'tbtn');
    const header = `<div class="rb-count apart"><span role="status">${searching ? L('搜索结果','Results') : L('全部分类','All categories')} · ${results.length}</span>${control}</div>`;
    if (searching) return header + results.map(r => entryButton(tree.byId.get(r.item.id), r)).join('');
    return header + tree.rows.filter(row => !row.ancestors.some(id=>folded.has(id))).map(row => {
      const { item, depth, count } = row, open = !folded.has(item.id);
      const toggle = count ? `<button type="button" class="rb-toggle" data-a="rule:toggle:${item.id}"
          aria-label="${open?L('收起','Collapse'):L('展开','Expand')} ${E(item.name)}" aria-expanded="${open}">
          ${I(open?'ChevronDown':'ChevronRight',15)}</button>` : (depth ? '<span class="rb-guide"></span>' : '<span></span>');
      return `<div class="rb-branch" style="--depth:${depth}">${toggle}${entryButton(row)}</div>`;
    }).join('');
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
    if (!filter.trim()) revealSelection();
  }
  function hits(query) {
    if (!query || !doc || doc.account !== actor || !mine() || reviewing || !canUse(8)) return '';
    return tree.search(query.slice(0,100)).slice(0,4).map(({item}) => {
      const path = tree.byId.get(item.id).path;
      return B('rule:open:'+item.id, I(item.folder?'Folder':'BookOpen') + '<span class="clip grow" title="' + E(path) + '">' + E(path) +
        '</span>' + grey(L('AI 守则','AI rules')), '', 'pick');
    }).join('');
  }
  function status() {
    if (draft.text.length > 12000) return L('正文超过 12000 字，请分篇保存。','Over 12,000 characters. Split into separate rules.');
    return dirty() ? L('尚未保存','Unsaved') : doc.categories == null ? L('预置模板','Starter template') : L('已同步','Synced');
  }
  function parentPicker() {
    const option = (id, name) => `<option value="${id}" ${(draft.parentId || '')===id?'selected':''}>${E(name)}</option>`;
    return `<label class="rb-parent">${L('上级分类','Parent')}
      <select id="rbParent">${option('',L('全部分类','All categories'))}
        ${tree.parents(selected).map(row => option(row.item.id,row.path)).join('')}
      </select></label>`;
  }
  function folderContents() {
    if (!existing()) return `<p class="rb-tip">${L('保存分类后，可以在里面添加子分类和守则。','Save this category to start adding subcategories and rules.')}</p>`;
    const children = tree.rows.filter(row => row.item.parentId===selected);
    return children.length
      ? `<div class="rb-children">${children.map(row=>entryButton(row)).join('')}</div>`
      : `<p class="rb-tip">${L('这个分类还是空的。','This category is empty.')}</p>`;
  }
  function editor() {
    if (!draft) return empty(filter.trim() ? L('没有匹配的守则，换个词试试。','No matches. Try another keyword.') : L('新建分类或守则，开始整理。','Create a category or rule to get started.'));
    if (!canUse(8,2)) return `<section class="rb-editor panel"><h2 class="pre">${E(current().path)}</h2>
      ${draft.folder ? folderContents() : `<p class="pre">${E(draft.text)}</p>`}</section>`;
    const label = draft.folder ? L('分类名称','Category name') : L('守则名称','Rule name');
    const nested = existing() && current().depth < 7 ? `<div class="row wrap rb-add">
      ${action('folder',L('新建子分类','Subcategory'),'Folder','quiet',selected)}
      ${action('new',L('添加子守则','Child rule'),'Plus','quiet',selected)}</div>` : '';
    const remove = existing() && !current().count
      ? action('delete',draft.folder?L('删除分类','Delete category'):L('删除守则','Delete rule'),'', 'quiet') : '';
    return `<section class="rb-editor panel">
      <div class="rb-line">
        ${draft.folder ? I('Folder',20) : ''}
        <input id="rbName" aria-label="${label}" maxlength="36" placeholder="${label}" value="${E(draft.name)}">
        ${draft.folder ? '' : action('copy',L('复制守则','Copy rules'),'Copy','btn primary')}
      </div>
      <div class="rb-line rb-location">${parentPicker()}${nested}</div>
      ${draft.folder ? folderContents() : `<textarea id="rbText" spellcheck="false" aria-label="${L('守则正文','Rule text')}"
        placeholder="${L('直接写下你希望 AI 遵守的要求…','Write the instructions you want your AI to follow…')}"></textarea>`}
      <div class="rb-line rb-foot">
        <span class="small"><span id="rbStatus" aria-live="polite">${status()}</span>${draft.folder?'':'<span id="rbLength"></span>'}</span>
        <div class="row wrap">
          ${remove}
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
      ${action('folder',L('新建分类','New category'),'Folder')}
      ${action('new',L('新建守则','New rule'),'Plus')}</div></div>
      ${warning}
      <div class="rb-grid">
      <section class="panel rb-list" aria-label="${L('守则分类','Categories')}">
      <label class="rb-search">${I('Search',16)}<input type="search" id="rbFilter" maxlength="100" autocomplete="off" aria-label="${L('搜索守则','Search rules')}" placeholder="${L('搜索分类、守则和正文','Search categories and rules')}" value="${E(filter)}"></label>
      <div id="rbRows">${list()}</div></section>
      <div id="rbEditorMount">${editor()}</div></div>
      <div class="rb-notes apart wrap"><p class="tc-note">${L('仅自己可见。保存后可在其他电脑使用。请勿写入密码、密钥或客户资料。','Private. Save to use across devices. Omit credentials and client information.')}</p>
      <span class="small">${L('已用','Used')} ${Math.ceil(new TextEncoder().encode(JSON.stringify(doc)).length / 1024)} KB / 1 MB</span></div></div>`;
  }
  function changed() {
    const save = $('rbSave');
    if (!save) return;
    save.disabled = busy || !dirty() || draft.text.length>12000;
    const undo = document.querySelector('.rb-undo');
    if (undo) undo.hidden = !dirty();
    $('rbStatus').textContent = status();
    if ($('rbLength')) $('rbLength').textContent = ' · ' + draft.text.length + ' / 12000';
    $('rbParent').title = $('rbParent').selectedOptions[0].textContent;
  }
  function revealSelection() {
    const list = $('rbRows'), row = list.querySelector('.on');
    if (!row) return;
    const rect = row.getBoundingClientRect(), bounds = list.getBoundingClientRect();
    const top = bounds.top + list.querySelector('.rb-count').offsetHeight;
    if (rect.bottom > bounds.bottom) list.scrollTop += rect.bottom - bounds.bottom;
    else if (rect.top < top) list.scrollTop -= top - rect.top;
  }
  function mounted() {
    if (!active() || !draft || !$('rbRows')) return;
    // Preserve initial newlines as well as indentation.
    if ($('rbText')) $('rbText').value = draft.text;
    if (!$('rbFilter').matches(':focus')) revealSelection();
    changed();
  }
  document.addEventListener('input', ev => {
    if (!active() || !doc || busy) return;
    const {id,value} = ev.target;
    if (id === 'rbFilter') return search(value);
    if (!draft || !canUse(8,2)) return;
    if (id === 'rbParent') draft.parentId = value;
    else if (id === 'rbName') draft.name = value;
    else if (id === 'rbText') draft.text = value;
    else return;
    changed();
  });
  document.addEventListener('keydown', ev => {
    if (active() && doc && canUse(8,2) && !dialog.open && (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase()==='s') {
      ev.preventDefault();
      if (dirty()) act('save');
    }
  });
  window.addEventListener('beforeunload', ev => {
    if (dirty()) { ev.preventDefault(); ev.returnValue = ''; }
  });
  window.addEventListener('focus', () => {
    if (active() && doc && !dirty() && !pendingSave && !dialog.open && !document.activeElement?.closest('.rb-page')) refresh();
  });
  async function persist(remove=false) {
    if (!draft || !doc || doc.account!==actor || !canUse(8,2)) return;
    const name = draft.name.trim(), parentId = draft.parentId || '';
    if (remove) {
      if (!existing() || current().count) return;
      if (!confirm(L('确认删除此项？','Delete this item?') + '\n' + current().path)) return;
    } else {
      if (!name) return tell(L('请填写名称。','Enter a name.'));
      if (!draft.folder && !draft.text.trim()) return tell(L('请填写守则正文。','Enter the rule text.'));
      if (draft.text.length > 12000) return tell(status());
      const fold = s => s.normalize('NFKC').toLowerCase();
      if (items().some(r=>r.id!==selected && (r.parentId||'')===parentId && fold(r.name)===fold(name)))
        return tell(L('同一分类下已有这个名称。','This name is already used in this category.'));
    }
    const row = {...draft, name};
    if (!parentId) delete row.parentId;
    const categories = remove ? items().filter(x=>x.id!==selected) :
      existing() ? items().map(x=>x.id===selected?row:x) : [...items(),row];
    const next = remove ? existing().parentId : selected;
    const serial = viewSerial;
    busy = true;
    readId++;
    $('rbFilter').readOnly = $('rbName').readOnly = $('rbParent').disabled = true;
    if ($('rbText')) $('rbText').readOnly = true;
    changed();
    try {
      const result = await save({op:'categories', revision:doc.revision, categories});
      if (!result || serial!==viewSerial) return;
      setDocument(result);
      selectItem(tree.byId.get(next)?.item || tree.rows[0]?.item);
      filter = '';
      tell(remove ? L('已删除','Deleted') : L('已保存','Saved'));
    } catch(e) {
      if (serial === viewSerial) problem = e.message + ' ' + L('已保留当前输入。','Your edits are kept.');
    } finally {
      busy = false;
      if (active()) render();
    }
  }
  function toggle(op,id) {
    const box = $('rbRows'), top = box.scrollTop;
    if (op==='expand') folded.clear();
    else if (op==='collapse') {
      for (const row of tree.rows) if (row.count) folded.add(row.item.id);
    } else if (folded.has(id)) folded.delete(id);
    else folded.add(id);
    box.innerHTML = list();
    box.scrollTop = top;
    const button = op==='toggle' ? box.querySelector(`[data-a="rule:toggle:${id}"]`) : box.querySelector('.rb-count button');
    button?.focus({preventScroll:true});
  }
  async function act(op,id) {
    if (busy || pendingSave) return;
    if (op === 'open' && doc?.account === actor && canUse(8) && $('query') && dialog.open) {
      const item = tree.byId.get(id)?.item;
      if (!item || (id !== selected && !canLeave())) return;
      filter = '';
      if (id !== selected) selectItem(item);
      for (const ancestor of current().ancestors) folded.delete(ancestor);
      dialog.close();
      return go(8);
    }
    if (!active()) return;
    if (op==='reload' && canLeave()) { const key=selected; reset(); selected=key; render(); return; }
    if (!doc || doc.account!==actor) return;
    if (['toggle','collapse','expand'].includes(op)) return toggle(op,id);
    if (op==='copy') {
      if (!draft?.text.trim()) return tell(L('请先填写守则。','Write the rules first.'));
      return copy(draft.text);
    }
    if (op==='settings') {
      if (dirty()) return tell(L('请先保存修改。','Save your edits first.'));
      return manage(doc);
    }
    if (op==='save') return persist();
    if (op==='delete') return persist(true);
    const adding = op==='new' || op==='folder';
    if (op==='cancel') {
      selectItem(existing() || tree.byId.get(draft.parentId)?.item || matches()[0]?.item);
    } else if (adding) {
      if (items().length>=500) return tell(L('分类和守则合计最多 500 项。','Limit of 500 categories and rules.'));
      // New categories start at the root. Keep adding rules to the current branch.
      const branch = existing()?.folder || current()?.count ? selected : draft?.parentId || '';
      const parentId = id || (op==='folder' ? '' : branch);
      if (tree.byId.get(parentId)?.depth>=7) return tell(L('最多 8 层，请选择上一级分类。','Limit of eight levels. Choose a parent higher up.'));
      if (!canLeave()) return;
      selectItem({id:crypto.randomUUID().replaceAll('-',''),name:'',text:'',parentId,...(op==='folder'?{folder:true}:{})});
      filter='';
    } else if (op==='pick') {
      const row = tree.byId.get(id);
      if (!row || (id!==selected && !canLeave())) return;
      if (id!==selected) selectItem(row.item);
      folded.delete(id);
      filter='';
    } else return;
    render();
    if (adding) $('rbName')?.focus();
  }
  return {view,act,reset,mounted,dirty,canLeave,update,templates,hits,refresh};
}

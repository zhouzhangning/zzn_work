// Private rules can apply to one task or to the account.
function createDevRules({ request, picker, note, fact, button, sameRequest, saveFile }) {
  const { modes, agents, domains, resolve, guidance } = RuleGuide;
  const title = L('AI 开发守则', 'AI development rules');
  const labels = { base: L('基础守则','Built in'), personal: L('个人默认','Personal defaults'),
    project: L('任务约定','Task rules'), task: L('任务专用','This task') };
  const name = (item) => item[EN ? 1 : 0];
  const optionList = (items) => Object.entries(items).map(([key, text]) => [key, name(text)]);
  const fields = (r, doc) => `<div class="dr-choices">${
    picker('drMode', L('工作类型', 'Work type'), optionList(modes), r.mode) +
    picker('drAgent', L('工具', 'Assistant'), Object.entries(agents), r.agent) +
    picker('drDomain', L('领域技能', 'Domain skill'), [['', L('无', 'None')], ...optionList(domains)], r.domain)
  }</div>${doc && book.templates(doc).length ? picker('drTemplate', '', [
    ['', L('从守则带入正文…', 'Insert a rule…')], ...book.templates(doc).map(item => [item.id, item.name])
  ], '', 'aria-label="' + L('从守则带入正文','Insert a rule') + '"') : ''}
  ${area('drNote', L('补充约定（可选）', 'Additional instructions (optional)'), r.note,
    'maxlength="1200" placeholder="' + L('例如，保持现有布局。不要填写路径和密钥。', 'Keep the existing layout. Omit secrets and paths.') + '"')}`;
  function insert(ev, doc) {
    if (ev.target.name !== 'drTemplate' || !ev.target.value) return;
    const item = book.templates(doc).find(row => row.id === ev.target.value);
    ev.target.value = '';
    if (!item) return;
    const field = $('f').elements.drNote;
    if (item.text.length > field.maxLength) return tell(L('超过 1200 字，请在守则页直接复制。','Over 1,200 characters. Copy from AI rules instead.'));
    if (field.value.trim() && !confirm(L('用这份正文替换补充约定？','Replace additional instructions?'))) return;
    field.value = item.text;
  }
  const read = (v) => ({ mode: v.drMode, agent: v.drAgent, domain: v.drDomain, note: v.drNote.trim() });
  const current = () => read(Object.fromEntries(new FormData($('f'))));
  const headline = (rule) => [name(modes[rule.mode]),agents[rule.agent],rule.domain && name(domains[rule.domain])].filter(Boolean).join(' · ');
  const describe = (rule, showNote = true) => {
    const {purpose, sources} = guidance(rule, EN);
    return `<div class="tc-focus">${E(purpose)}
      ${showNote ? fact(L('补充约定','Additional instructions'), rule.note) : ''}
      ${note(sources.map(([path]) => path).join(' · '))}</div>`;
  };
  const brief = (rule) => {
    const { purpose, sources } = guidance(rule, EN);
    return [title + ' · v0.10.0 · ' + headline(rule), purpose,
      ...sources.map(([file, text]) => file + ' · ' + text),
      L('先核对项目实际文件和授权，缺少证据要说明。', 'Check the actual files and permissions. Flag missing evidence.'),
    ].join('\n');
  };
  const valid = (doc) => doc?.account === actor && mine() && !reviewing &&
    doc.format === 'orbit-dev-rules-1' && Array.isArray(doc.entries);
  const effective = (doc, id, fixed) => {
    const item = resolve(valid(doc) ? doc.entries : [], id, fixed);
    return { ...item, missing: !fixed && !valid(doc) };
  };
  async function load() {
    if(!canUse(8))return null;
    const doc = await request();
    if (!valid(doc)) throw Error(L('请重新登录后核对守则。', 'Sign in again to verify rules.'));
    return doc;
  }
  async function write(data) {
    if (pendingSave || !mine() || reviewing) return;
    pendingSave = true;
    try {
      const doc = await request(data);
      if (!valid(doc)) throw Error(L('账号已变化，请重新打开。', 'Account changed. Reopen this page.'));
      if (data.op === 'categories') return doc;
      book.update(doc);
      dialog.close();
      if (tab === 8) render();
      tell(data.op === 'import' ? L('已补回 ', 'Restored ') + doc.imported :
        data.op === 'clear' ? L('已恢复默认', 'Default restored') : L('守则已保存', 'Rules saved'));
    } finally {
      pendingSave = false;
    }
  }

  function manage(doc, selected = '') {
    const entries = doc.entries;
    const scopes = [['', labels.personal], ...personal.projects.map(p => [p.id,p.name])];
    for (const item of entries) {
      if (!scopes.some(([id]) => item.projectId === id))
        scopes.push([item.projectId, L('任务已移除', 'Removed task') + ' · ' + item.projectId.slice(0,8)]);
    }
    const get = (id) => effective(doc, id);
    const next = sameRequest();
    let initial;
    modal(title,
      picker('drProject',L('应用到','Applies to'),scopes,selected,'id="drProject"') +
      '<div id="drSettings"></div><div id="drManage"></div>',
      submitBtn(L('保存守则','Save rules')),true,
      async (values) => {
        const id = values.drProject;
        if (id && !personal.projects.some(p => p.id === id)) return;
        const entry = {projectId:id, ...read(values)};
        await write(next({op:'save',revision:doc.revision,entry}));
      });
    const scope = $('drProject');
    const renderScope = () => {
      const id = scope.value;
      const {rule,source} = get(id);
      const stored = entries.some(r => r.projectId === id);
      const orphan = id && !personal.projects.some(p => p.id === id);
      const body = $('drSettings');
      initial = JSON.stringify(rule);
      body.innerHTML = note(orphan ? L('只能查看或清理此约定。','View or remove these rules.') :
        id ? (stored ? L('本任务单独使用这份守则。','This task uses its own rules.') :
          L('当前沿用个人默认。保存后本任务单独使用。','Uses personal defaults until saved here.')) :
          L('同一账号跨电脑使用。每个任务可单独设置。', 'Shared across your computers. Each task can override these rules.')) +
        fields(rule,doc) + '<div id="drPreview" aria-live="polite"></div>';
      const preview = () => { $('drPreview').innerHTML = describe(current(),false); };
      body.onchange = ev => { insert(ev,doc); preview(); };
      preview();
      if (orphan) body.innerHTML = note(L('任务已移除','Removed task')) + describe(rule);
      $('f').querySelector('button[type=submit]').hidden = !!orphan;
      $('drManage').innerHTML = `<div class="tc-actions">
        <button type="button" id="drCopy" class="quiet">${I('Copy',15)}${L('复制开工说明','Copy instructions')}</button>
        ${stored ? `<button type="button" id="drClear" class="quiet">${orphan ? L('移除此项','Remove') : id ? L('改用个人默认','Use personal defaults') : L('恢复基础守则','Restore built-in rules')}</button>` : ''}
        </div>` + note('v0.10.0 · ' + labels[source] + ' · ' + L('只同步约定，本机文件和会话留在本机。','Files and sessions stay local.'));
      $('drCopy').onclick = () => {
        const r = orphan ? rule : current();
        copy([brief(r), r.note && JSON.stringify({userNote:r.note})].filter(Boolean).join('\n'));
      };
      if (stored) $('drClear').onclick = async () => {
        if (!confirm(L('清除这份自定义约定？','Remove this override?'))) return;
        try { await write(next({op:'clear',revision:doc.revision,projectId:id})); }
        catch (e) { $('error').textContent = e.message; }
      };
      $('error').textContent = '';
      selected = id;
    };
    scope.onchange = () => {
      if ($('drPreview') && JSON.stringify(current()) !== initial && !confirm(L('放弃未保存的修改？','Discard unsaved changes?'))) {
        scope.value = selected;
        return;
      }
      renderScope();
    };
    renderScope();
  }

  function backups() {
    return `<div class="tip"><b>${title}</b>${note(L('包括分类目录、守则正文、个人默认和任务约定。','Includes folders, rule text, personal defaults and task rules.'))}
    <div class="tc-actions">${button('rulesExport','',L('导出守则','Export rules'),'Download') +
    button('rulesImport','',L('补回守则','Restore rules'),'Upload')}</div></div>`;
  }
  function restore(doc) {
    const next = sameRequest();
    modal(L('补回开发守则','Restore rules'),note(L('仅补回当前账号缺少的设置，保留已有内容。','Only add missing settings for this account.')) +
      '<input id="drFile" type="file" required accept=".json,application/json">',submitBtn(L('补回','Restore')),false,
      async () => {
        const file = $('drFile').files[0];
        if (!file || file.size > 1024*1024) throw Error(L('请选择 1 MB 以内的备份。','Choose a backup up to 1 MB.'));
        const backup = JSON.parse(await file.text());
        if (!valid(backup)) throw Error(L('备份格式或账号不匹配。','Backup format or account mismatch.'));
        await write(next({op:'import',revision:doc.revision,backup}));
      });
  }
  const categoryRequest = sameRequest();
  const book = createRuleBook({load, manage, save: data => write(categoryRequest(data))});
  return {book, load, manage, backups, restore};
}

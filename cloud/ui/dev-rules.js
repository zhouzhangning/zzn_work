// One drawer shared by the personal dashboard and project/task views.
function createDevRules({ request, picker, note, fact, button, sameRequest, saveFile }) {
  const { modes, agents, domains, resolve, guidance, ticket, compatible } = RuleGuide;
  const title = L('AI 开发守则', 'AI development rules');
  const labels = { base: L('基础守则','Built in'), personal: L('个人默认','Personal defaults'),
    project: L('项目约定','Project rules'), task: L('任务专用','This task') };
  const name = (item) => item[EN ? 1 : 0];
  const optionList = (items) => Object.entries(items).map(([key, text]) => [key, name(text)]);
  const fields = (r, doc) => `<div class="dr-choices">${
    picker('drMode', L('工作类型', 'Work type'), optionList(modes), r.mode) +
    picker('drAgent', L('工具', 'Assistant'), Object.entries(agents), r.agent) +
    picker('drDomain', L('领域技能', 'Domain skill'), [['', L('无', 'None')], ...optionList(domains)], r.domain)
  }</div>${doc && book.templates(doc).length ? picker('drTemplate', '', [
    ['', L('从分类带入正文…', 'Insert a category…')], ...book.templates(doc).map(item => [item.id, item.name])
  ], '', 'aria-label="' + L('从分类带入正文','Insert a category') + '"') : ''}
  ${area('drNote', L('补充约定（可选）', 'Additional instructions (optional)'), r.note,
    'maxlength="1200" placeholder="' + L('例如，保持现有布局。不要填写路径和密钥。', 'Keep the existing layout. Omit secrets and paths.') + '"')}`;
  function insert(ev, doc) {
    if (ev.target.name !== 'drTemplate' || !ev.target.value) return;
    const item = book.templates(doc).find(row => row.id === ev.target.value);
    ev.target.value = '';
    const field = $('f').elements.drNote;
    if (item.text.length > field.maxLength) return tell(L('超过 1200 字，请在守则页直接复制。','Over 1,200 characters. Copy from AI rules instead.'));
    if (field.value.trim() && !confirm(L('用这份正文替换补充约定？','Replace additional instructions?'))) return;
    field.value = item.text;
  }
  const read = (v) => ({ mode: v.drMode, agent: v.drAgent, domain: v.drDomain, note: v.drNote.trim() });
  const current = () => read(Object.fromEntries(new FormData($('f'))));
  const headline = (rule) => [name(modes[rule.mode]),agents[rule.agent],rule.domain && name(domains[rule.domain])].filter(Boolean).join(' · ');
  const unavailable = L('未读到云端守则，暂用基础提示。请重开任务核对。', 'Cloud rules unavailable. Reopen the task to verify.');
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
  const summary = (doc, id, fixed) => {
    const {rule,source,missing} = effective(doc, id, fixed);
    return missing ? note(unavailable) : `<details class="tc-history">
      <summary>${title} · ${labels[source]} · ${E(headline(rule))}</summary>${describe(rule)}</details>`;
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
        scopes.push([item.projectId, L('项目已移除', 'Removed project') + ' · ' + item.projectId.slice(0,8)]);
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
        id ? (stored ? L('本项目单独使用这份守则。','This project uses its own rules.') :
          L('当前沿用个人默认。保存后本项目单独使用。','Uses personal defaults until saved here.')) :
          L('同一账号跨电脑使用。项目和任务可单独设置。', 'Shared across your computers. Projects and tasks can override.')) +
        fields(rule,doc) + '<div id="drPreview" aria-live="polite"></div>';
      const preview = () => { $('drPreview').innerHTML = describe(current(),false); };
      body.onchange = ev => { insert(ev,doc); preview(); };
      preview();
      if (orphan) body.innerHTML = note(L('项目已移除','Removed project')) + describe(rule);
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
        if (!confirm(L('清除这份自定义约定？固定到任务的版本不受影响。','Remove this override? Pinned tasks are unchanged.'))) return;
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

  function options(doc, id, fixed) {
    const {rule,source,missing} = effective(doc,id,fixed);
    return `<details class="tc-history" id="drTask">
      <summary id="drCaption">${title} · ${labels[source]} · ${E(headline(rule))}</summary>
      ${missing ? note(unavailable) : ''}
      <label class="tc-check"><input id="drPin" name="drPin" type="checkbox" ${fixed ? 'checked' : ''}>
      <span>${L('仅此任务固定一份守则','Pin rules for this task only')}</span></label>
      <div id="drFixed" ${fixed ? '' : 'hidden'}>${fields(rule,doc)}</div>
      <div id="drSelected"></div></details>`;
  }
  function bind(doc) {
    const project = $('f').elements.projectId, pin = $('drPin'), fixed = $('drFixed');
    const refresh = () => {
      const {rule,source} = effective(doc,project.value,pin.checked ? current() : null);
      $('drCaption').textContent = [title,labels[source],headline(rule)].join(' · ');
      $('drSelected').innerHTML = describe(rule,!pin.checked);
      fixed.hidden = !pin.checked;
      if (!pin.checked) fixed.innerHTML = fields(rule,doc);
    };
    project.addEventListener('change',refresh);
    $('drTask').onchange = ev => { insert(ev,doc); refresh(); };
    refresh();
  }
  function patch(v,t,out) {
    const fixed = v.drPin ? read(v) : null;
    if (JSON.stringify(fixed) !== JSON.stringify(t?.devRule ?? null)) out.devRule = fixed;
    if (t && (Object.hasOwn(out,'devRule') || 'criteria' in out || 'projectId' in out) && t.proof && !('proof' in out)) out.proof = '';
  }

  function backups() {
    return `<div class="tip"><b>${title}</b>${note(L('包括分类正文、个人和项目约定。任务专用版本随任务保存。','Categories and defaults. Pinned rules are backed up with tasks.'))}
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
  function localHelp(t, allowPaste = false) {
    return `<details class="tc-history"><summary>${L('本机核验（可选）','Local checks (optional)')}</summary>
      ${note(L('在桌面端选择同一任务类型、工具和领域，复制下方编号登记检查。','Use the same type, assistant and domain on the desktop. Register the check with this ID.'))}
      <code class="dr-id">${E(t.id)}@${t.revision}</code>
      <div class="tc-actions">${button('workfile',t.id,L('下载核验单','Download check request'),'Download')}
      <a class="quiet" download href="/orbit-handoff.zip">${L('换机技能包','Handoff skill')}</a></div>
      ${note(L('核验单只含编号、版本和选项。放在仓库外，让 Codex 用 $orbit-handoff 读本机记录，检查结果后粘贴到交接。','Save the request outside Git. Ask $orbit-handoff to look up your desktop checks. Review the JSON before handoff.'))}
      ${allowPaste ? area('drResult',L('核验结果 JSON','Check JSON'),'','maxlength="1800" spellcheck="false"') +
        '<div id="drResultStatus" role="status"></div>' + note(L('随交接保存本次约定和核验摘要，仍需人工验收。','Attaching pins the rules and saves the result for manual review.')) : ''}
    </details>`;
  }
  function checkFact(c) {
    if (!c) return '';
    const scopes = {manual:L('人工核验','Manual'),visual:L('界面','Visual'),review:L('人工复核测试','Reviewed tests'),node:'Node',python:'Python'};
    return `<div class="${c.passed ? 'tc-git' : 'tc-warning'}">${L('本机记录','Local record')} · ${E(scopes[c.scope])} · ${c.passed ? L('通过','Passed') : L('未通过','Failed')}
      ${note([c.commit.slice(0,10), L('工作区 ','Worktree ')+c.workspace.slice(0,10), L('守则 ','Rules ')+c.rules.slice(0,10), new Date(c.checkedAt).toLocaleString()].join(' · '))}</div>`;
  }
  function parseCheck(text, t, rule, commit) {
    let record;
    try { record = JSON.parse(text); } catch {}
    if (!compatible(record,t,rule,commit)) throw Error(L('请核对任务编号、修订、选项与提交号，重新生成核验结果。','Verify task, revision, options and commit. Generate a fresh check.'));
    return record;
  }
  function bindCheck(t,rule) {
    const el = $('f').elements.drResult, status = $('drResultStatus');
    const update = () => {
      try {
        const commit = JSON.parse($('tcSnap').value || 'null')?.commit;
        status.innerHTML = el.value.trim() ? checkFact(parseCheck(el.value,t,rule,commit)) : '';
      } catch(e) { status.textContent = e.message; }
    };
    el.oninput = update;
    $('tcSnap').addEventListener('input',update);
  }
  function addCheck(v, out, t, rule) {
    if (!v.drResult) return;
    const commit = ('handoff' in out ? out.handoff : t.handoff)?.commit;
    out.check = parseCheck(v.drResult,t,rule,commit);
    if (!out.check.passed && v.target === 'review')
      throw Error(L('本次核验未通过，请先修复。','Resolve the failed check before review.'));
    if (!t.devRule) out.devRule = rule;
    if (v.proof && v.proof !== t.proof) out.proof = v.proof;
    else if (v.target === 'review') throw Error(L('请补充本次验证的证据。','Enter fresh evidence.'));
  }
  const categoryRequest = sameRequest();
  const book = createRuleBook({load, manage, save: data => write(categoryRequest(data))});
  return {book, title, load, manage, effective, summary, options, bind, patch, brief, backups, restore,
    ticket, headline, unavailable, localHelp, checkFact, bindCheck, addCheck};
}

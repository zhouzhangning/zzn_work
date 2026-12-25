// The last row contains the current plan. Event-only fields never carry over.
const lifePersistent = ['phase', 'end', 'follow', 'actual', 'reviewer', 'dependency'];
const lifeKeys = [...lifePersistent, 'action', 'nodeDone', 'reason'];
function lifeFields(row, keys = lifeKeys) {
  return Object.fromEntries(keys.filter((k) => Object.hasOwn(row, k)).map((k) => [k, row[k]]));
}
function validLifeFields(row) {
  return (
    lifeKeys.every((k) => row[k] === undefined || typeof row[k] === 'string') &&
    ['end', 'follow', 'actual', 'nodeDone'].every((k) => !row[k] || valid(row[k])) &&
    (!row.phase ||
      (row.phase === 'review' && row.s === 0) ||
      (row.phase === 'stopped' && row.s === 2)) &&
    (!row.actual || (row.s === 2 && row.actual <= row.d)) &&
    (!row.nodeDone || row.nodeDone <= row.d)
  );
}
function lifeCarry(l) {
  const { s, node, due, start, next } = l;
  return { s, node, due, start, next, ...lifeFields(l, lifePersistent) };
}
function lifeRequire(ok, cn, en) {
  if (!ok) throw Error(L(cn, en));
}
function lifeBeyond(plan) {
  return !!plan.end && (plan.due > plan.end || plan.follow > plan.end);
}
function lifeRiskCheck(plan, f) {
  lifeRequire(
    !lifeBeyond(plan) || f.risk === 'yes',
    '排期超出项目计划结束日，请调整日期或确认延期风险。',
    'Adjust the dates or confirm the risk of missing the project deadline.',
  );
}
function lifeCheck(name, text) {
  return `<label class="lifeCheck"><input type="checkbox" name="${name}" value="yes"><span>${text}</span></label>`;
}
function lifeRiskBox() {
  return (
    '<div id="lifeRisk" class="lifeRisk" hidden>' +
    lifeCheck(
      'risk',
      L(
        '排期超出项目计划结束日。我已知悉风险，保留本次排期。',
        'The schedule exceeds the project deadline. Keep it with a risk flag.',
      ),
    ) +
    '</div>'
  );
}
function lifeUpdateRisk(plan) {
  const risk = $('lifeRisk');
  if (!risk) return;
  const key = [plan.end, plan.due, plan.follow].join('|');
  const check = risk.querySelector('input');
  if (key !== risk.dataset.plan) check.checked = false;
  risk.dataset.plan = key;
  risk.hidden = check.disabled = !lifeBeyond(plan);
}
function lifeDate(name, title, value = '', required = true) {
  return input(name, title, value, 'type="date"' + (required ? ' required' : ''));
}
function lifePair(a, b) {
  return `<div class="two lifePair">${a + b}</div>`;
}
function lifeProjectFields(p, r) {
  const due = lifeDate('due', L('节点截止日', 'Milestone due'), r.due, !p || !!r.due);
  const end = lifeDate('end', L('项目计划结束日', 'Project deadline'), r.end, !p || !!r.end);
  const node = input(
    'node',
    L('交付节点', 'Milestone'),
    r.node,
    'maxlength="80" ' + (!p || r.node ? 'required' : ''),
  );
  const next = input(
    'next',
    L('下一步行动', 'Next action'),
    r.next,
    'maxlength="2000" ' + (!p || r.next ? 'required' : ''),
  );
  const follow = lifeDate('follow', L('下次跟进日（可选）', 'Follow-up (optional)'), r.follow, false);
  if (!p)
    return (
      lifePair(lifeDate('start', L('项目计划开始日', 'Project start'), r.start || today()), end) +
      lifePair(node, due) +
      lifePair(next, follow) +
      grey(L('跟进日留空时，按节点截止日提醒。', 'If blank, the milestone due date is used.')) +
      lifeRiskBox()
    );
  // Existing commitments can only be moved through a dated progress event.
  const missing = (!r.node ? node : '') + (!r.due ? due : '') + (!r.next ? next : '');
  return `<div class="tip lifePlanNote">${E(r.node || L('待补节点', 'No milestone'))} · ${E(r.due || L('未排期', 'Unscheduled'))}
    <div class="small">${L('节点完成、延期或调整跟进，请使用「记进展」。', 'Use Add update to finish, delay or follow up.')}</div></div>
    ${missing ? '<div class="fields">' + missing + '</div>' : ''}
    ${end}<div id="lifeReason" hidden>${input('reason', L('项目改期原因', 'Reason for rescheduling'), '', 'maxlength="500" disabled')}</div>
    ${lifeRiskBox()}`;
}
function bindLifeProject(p) {
  dialog.classList.add('lifeProject');
  const form = $('f'),
    l = p && last(p);
  function update() {
    const value = (k) => form.elements.namedItem(k)?.value ?? l?.[k] ?? '';
    if (p) {
      const changed = !!l.end && l.end !== value('end');
      $('lifeReason').hidden = !changed;
      form.elements.reason.disabled = !changed;
      form.elements.reason.required = changed;
    }
    lifeUpdateRisk({ end: value('end'), due: value('due'), follow: value('follow') });
  }
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.lifeRefresh = update;
  update();
}
function lifeProjectLog(p, f) {
  const l = p && last(p);
  lifeRequire((p && !p.owner) || f.owner, '请填写负责人。', 'Enter an owner.');
  lifeRequire((p && !p.goal) || f.goal, '请说明验收标准。', 'Enter acceptance criteria.');
  const plan = p ? lifeCarry(l) : { s: 0, start: f.start, follow: f.follow || '' };
  for (const k of ['node', 'due', 'next', 'end']) if (f[k] !== undefined) plan[k] = f[k];
  if (p && ['node', 'due', 'next', 'end'].every((k) => (plan[k] || '') === (l[k] || ''))) return null;
  lifeRequire(
    p || (plan.start && plan.node && plan.due && plan.next && plan.end),
    '请补齐项目起止、首个节点、日期和下一步。',
    'Complete the schedule and the next action.',
  );
  if (l?.end && l.end !== plan.end)
    lifeRequire(f.reason, '请填写项目改期原因。', 'Explain the change to the project deadline.');
  const start = p ? p.logs[0].start : plan.start;
  lifeRequire(
    !plan.end || plan.end >= start,
    '项目计划结束日不能早于项目开始日。',
    'The deadline cannot precede the project start.',
  );
  lifeRequire(
    !plan.due || plan.due >= plan.start || (p && l.due === plan.due),
    '节点截止日不能早于开始日。',
    'The milestone cannot precede the start.',
  );
  lifeRequire(
    p || !plan.follow || (plan.follow >= start && plan.follow <= plan.due),
    '首次跟进日须在开始日与节点截止日之间。',
    'The first follow-up must fall within the milestone.',
  );
  lifeRiskCheck(plan, f);
  return {
    ...plan,
    action: p ? 'plan' : 'create',
    d: today(),
    t: '',
    proof: '',
    ...(f.reason ? { reason: f.reason } : {}),
  };
}
function lifeOptions(p, limited) {
  const l = last(p);
  if (limited) return ['note'];
  if (l.s === 2) return ['reopen'];
  if (l.phase === 'review') return ['pass', 'reject', 'chase', 'stop'];
  return ['keep', 'advance', 'delay', 'wait', 'pause', 'review', 'stop'];
}
function lifeDefault(p, state, options) {
  const l = last(p);
  const requested = typeof state === 'number' ? ['keep', 'wait', 'review', 'pause'][state] : state;
  if (options.includes(requested)) return requested;
  if (l.phase === 'review' && options.includes('chase')) return 'chase';
  if (l.s === 1 && options.includes('wait')) return 'wait';
  if (l.s === 3 && options.includes('pause')) return 'pause';
  if (l.due && l.due <= today() && options.includes('advance')) return 'advance';
  return options[0];
}
function lifeLog(p, f, limited = false) {
  const l = last(p),
    a = limited ? 'note' : f.lifeAction;
  lifeRequire(
    !p.archived && lifeOptions(p, limited).includes(a) && !(limited && l.s === 2),
    '当前状态或操作权限已改变，请重新打开项目。',
    'The project or permissions changed. Open it again.',
  );
  lifeRequire(f.t, '请填写本次进展或处理结果。', 'Describe the update or outcome.');
  lifeRequire(
    valid(f.d) && f.d >= l.d && f.d <= today(),
    '记录日需要在上次记录与今天之间。',
    'Use a date between the previous update and today.',
  );
  const row = { ...lifeCarry(l), d: f.d, t: f.t, proof: p.team ? '' : f.proof || '' };
  if (limited) return row;
  const next = ['keep', 'advance', 'delay', 'wait', 'pause', 'reject', 'reopen', 'chase'].includes(a);
  const change = ['advance', 'reject', 'reopen'].includes(a);
  const closing = ['pass', 'stop'].includes(a);
  const first = p.logs[0].start;
  Object.assign(row, {
    action: a,
    s: 0,
    phase: '',
    actual: '',
    follow: '',
    dependency: '',
    reviewer: '',
  });
  if (!l.end && f.end && a !== 'reopen') {
    lifeRequire(
      valid(f.end) && f.end >= first,
      '计划结束日不能早于项目开始日。',
      'The project deadline must not precede its start.',
    );
    row.end = f.end;
  }
  if (next) {
    lifeRequire(f.next, '请写明下一步行动。', 'Enter the next action.');
    row.next = f.next;
    row.follow = f.follow || '';
    if (['wait', 'pause', 'chase'].includes(a))
      lifeRequire(row.follow, '请安排下次跟进或复查。', 'Schedule the next follow-up.');
    if (row.follow)
      lifeRequire(
        valid(row.follow) && row.follow >= f.d,
        '跟进日不能早于记录日。',
        'Follow-up cannot precede the update.',
      );
  }
  if (a === 'advance' || a === 'review') {
    lifeRequire(
      valid(f.nodeDone) && f.nodeDone <= f.d && f.nodeDone >= (l.start || first || ''),
      '请确认本节点实际完成日，日期应在节点开始日和记录日之间。',
      'Completion must fall between the milestone start and the update date.',
    );
    row.nodeDone = f.nodeDone;
  }
  if (change || a === 'review') {
    row.start = f.d;
    row.node = a === 'review' ? L('项目验收', 'Project acceptance') : f.node;
    lifeRequire(row.node, '请填写新节点目标。', 'Enter the new milestone.');
  }
  if (a === 'keep') {
    row.node = l.node || f.node;
    row.due = l.due || f.due;
    lifeRequire(
      row.node && valid(row.due) && row.due >= (l.start || ''),
      '请补充当前节点与有效的截止日期。',
      'Add the current milestone and a valid due date.',
    );
  }
  if (change || a === 'review' || a === 'delay') {
    row.due = f.due;
    lifeRequire(
      valid(row.due) && row.due >= f.d && row.due >= (row.start || ''),
      '新节点或验收日期不能早于记录日和开始日。',
      'The new due date must be on or after the start and update dates.',
    );
    lifeRequire(
      !row.follow || (row.follow >= row.start && row.follow <= row.due),
      '跟进日须在新节点开始和截止日期之间。',
      'Follow up within the new milestone.',
    );
  }
  if (a === 'delay') {
    lifeRequire(
      l.due,
      '请先在「资料与排期」中补充原节点截止日。',
      'Add the missing due date in Edit plan first.',
    );
    lifeRequire(
      l.due && row.due > l.due && f.reason,
      '请填写延期原因，新日期须晚于原截止日。',
      'Explain the delay and choose a later date.',
    );
    row.reason = f.reason;
  }
  if (a === 'wait') {
    lifeRequire(f.dependency, '请注明等待对象及事项。', 'Identify the dependency.');
    row.s = 1;
    row.dependency = f.dependency;
  }
  if (a === 'pause') row.s = 3;
  if (a === 'review' || a === 'chase') {
    row.phase = 'review';
    row.reviewer = a === 'review' ? f.reviewer : l.reviewer;
    lifeRequire(row.reviewer, '请填写验收人。', 'Enter the reviewer.');
    if (a === 'review') row.next = L('确认验收结果 · ', 'Confirm acceptance · ') + row.reviewer;
  }
  if (a === 'review' || closing)
    lifeRequire(f.confirm === 'yes', '请确认本次操作。', 'Confirm this action.');
  if (closing) {
    lifeRequire(
      valid(f.actual) && f.actual <= f.d && f.actual >= l.d,
      '实际结束日应在上次记录和本次记录日之间。',
      'The end date must fall between the previous and current update.',
    );
    if (a === 'pass') lifeRequire(f.reviewer, '请填写实际验收人。', 'Enter the reviewer.');
    Object.assign(row, {
      s: 2,
      phase: a === 'stop' ? 'stopped' : '',
      actual: f.actual,
      reviewer: a === 'pass' ? f.reviewer : '',
      next: '',
      node: '',
      start: '',
      due: '',
    });
  }
  if (a === 'reopen') {
    lifeRequire(
      valid(f.end) && f.end >= f.d && f.end >= first,
      '请重新安排项目计划结束日。',
      'Set a new project deadline.',
    );
    row.end = f.end;
  }
  lifeRiskCheck(row, f);
  return row;
}

// Each action owns its draft dates. Switching to another milestone cannot copy
// the previous deadline (or an acceptance checkbox) into the next submission.
function lifeRecordForm(p, state) {
  const l = last(p),
    limited = roleOf(p) === 2;
  const options = lifeOptions(p, limited),
    initial = lifeDefault(p, state, options);
  const labels = {
    ...lifeActionLabels(),
    note: L('补充进展', 'Add a note'),
    pause: L('暂停', 'Pause'),
    review: L('提交验收', 'Submit for review'),
    pass: L('验收通过', 'Accept'),
    chase: L('跟进验收', 'Follow up'),
    delay: L('节点延期', 'Reschedule'),
  };
  const iconsByAction = {
    keep: 'Activity',
    advance: 'Check',
    delay: 'ChartNoAxesGantt',
    wait: 'MessageCircleMore',
    pause: 'CircleDashed',
    review: 'Flag',
    pass: 'Check',
    reject: 'Pencil',
    chase: 'MessageCircleMore',
  };
  const choice = (k) =>
    `<button type="button" class="btn" data-life="${k}" aria-pressed="false">${I(iconsByAction[k], 15)}${labels[k]}</button>`;
  const choices =
    options.length > 1
      ? `<div class="lifeChoices" role="group" aria-label="${L('本次处理方式', 'Update type')}">${options
          .filter((k) => k !== 'stop')
          .map(choice)
          .join('')}</div>`
      : '';
  const addEnd = !limited && !l.end && l.s !== 2;
  const stop = options.includes('stop')
    ? `<button type="button" class="quiet lifeStop" data-life="stop" aria-pressed="false">${L('终止项目…', 'Stop project…')}</button>`
    : '';
  const title =
    l.s === 2
      ? labels.reopen
      : l.phase === 'review'
        ? L('项目验收', 'Project acceptance')
        : L('记录进展', 'Add update');
  const info = `<div class="lifeInfo">
    <div class="row">${orb(p)}<h2 class="grow">${E(p.name)}</h2>${badge(p)}</div>
    ${lifeSummary(p)}
    <div id="lifeProposed" class="lifeProposed" hidden></div>
    ${
      addEnd
        ? `<div class="lifeMissingPlan">${lifeDate('end', L('补充项目计划结束日（可选）', 'Add project deadline (optional)'), '', false)}
      <small>${L('原节点日期保留。留空可稍后在「资料与排期」中补充。', 'Leave blank to set it later in Edit plan.')}</small></div>`
        : ''
    }
    <details ${l.phase === 'review' ? 'open' : ''}><summary>${L('需求与验收标准', 'Acceptance criteria')}</summary><p class="pre note">${E(p.goal || L('未填写', 'Not set'))}</p></details>
    ${stop}</div>`;
  const proof = p.team
    ? `<p class="small">${L('成员可见，请勿填写私人路径。记录人 · ', 'Visible to members. Do not include private paths. Author · ')}${E(current().name)}</p>`
    : input(
        'proof',
        L('成果依据（可选，默认不加入周报）', 'Evidence (optional, excluded from reports by default)'),
        '',
        'maxlength="2000"',
      );
  modal(
    title,
    `<div class="lifeEditor">${info}<div class="fields lifeEntry">
    <input type="hidden" name="lifeAction" value="${initial}">
    <div class="lifeLead"><label><span id="lifePrompt"></span><textarea name="t" required autofocus maxlength="16000"></textarea></label>
    ${lifeDate('d', L('记录日期', 'Update date'), today())}</div>
    ${choices}<div id="lifeSelected" class="fields"></div>${lifeRiskBox()}${proof}
    <div id="lifePreview" class="tip" aria-live="polite"></div>
    </div></div>`,
    submitBtn(L('保存进展', 'Save update')),
    false,
    async (f) => {
      const row = lifeLog(p, f, limited);
      if (p.team) Object.assign(row, { author: actor, replies: [] });
      await mutate((d) => {
        const task = d.projects.find((x) => x.id === p.id);
        lifeRequire(
          task && !task.archived && JSON.stringify(last(task)) === JSON.stringify(l),
          '排期已变化，请重新打开后核对。',
          'The schedule changed. Review the latest plan.',
        );
        task.logs.push(row);
      });
      finish(
        row.s === 2
          ? L('项目已结束，已退出待办。', 'Project closed and removed from follow-ups.')
          : L('进展已保存，排期和周报已更新。', 'Saved. Schedule and report updated.'),
      );
      if (!limited) detail(p.id);
    },
  );
  dialog.classList.add('lifeDialog');
  const form = $('f'),
    action = form.elements.lifeAction,
    panel = $('lifeSelected');
  const draft = new Map(),
    recordDate = form.elements.d;
  recordDate.min = l.d;
  recordDate.max = today();
  const planDate = (label, value = '') => lifeDate('due', label, value);
  const milestone = (label, value = '') => input('node', label, value, 'maxlength="80" required');
  const next = (text = '', label = L('下一步行动', 'Next action')) =>
    input('next', label, text, 'maxlength="2000" required');
  const follow = (required = false, value = '', paused = false) =>
    lifeDate(
      'follow',
      paused
        ? L('复查日', 'Revisit on')
        : required
          ? L('下次跟进日', 'Follow-up date')
          : L('跟进日（可选）', 'Follow-up (optional)'),
      value,
      required,
    );
  const carryFollow = l.follow && l.follow >= today() ? l.follow : '';
  const reviewer = () =>
    input('reviewer', L('验收人', 'Reviewer'), l.reviewer, 'maxlength="100" required');
  const done = () =>
    lifeDate(
      'nodeDone',
      L('本节点实际完成日', 'Milestone completed on'),
      l.due && l.due < today() ? '' : recordDate.value,
    );
  const hint = (text) => `<p class="note">${E(text)}</p>`;
  function controls(a) {
    switch (a) {
      case 'note':
        return hint(
          L(
            '协作者只能补充进展。排期、状态由负责人调整。',
            'Collaborators may add notes. Owners manage the schedule.',
          ),
        );
      case 'advance':
      case 'reject':
      case 'reopen':
        return (
          (a === 'advance' ? done() : '') +
          lifePair(
            milestone(
              a === 'reject' ? L('整改节点', 'Correction milestone') : L('下一节点', 'Next milestone'),
            ),
            planDate(L('节点截止日', 'Milestone due')),
          ) +
          lifePair(next(), follow()) +
          (a === 'reopen' ? lifeDate('end', L('新的项目计划结束日', 'New project deadline')) : '')
        );
      case 'delay':
        return (
          lifePair(
            input('reason', L('延期原因', 'Reason for delay'), '', 'required maxlength="500"'),
            planDate(L('新节点截止日', 'New due date')),
          ) + lifePair(next(l.next), follow(false, carryFollow))
        );
      case 'wait':
        return (
          input(
            'dependency',
            L('等谁确认什么', 'Waiting for'),
            l.dependency,
            'maxlength="500" required',
          ) +
          lifePair(
            next(l.s === 1 ? l.next : '', L('跟进动作', 'Follow-up action')),
            follow(true, l.s === 1 ? carryFollow : ''),
          )
        );
      case 'pause':
        return lifePair(
          next(l.s === 3 ? l.next : '', L('恢复条件或复查动作', 'Resume condition or next step')),
          follow(true, l.s === 3 ? carryFollow : '', true),
        );
      case 'keep':
        return (
          (!l.node ? milestone(L('当前节点', 'Current milestone')) : '') +
          (!l.due ? planDate(L('节点截止日', 'Milestone due')) : '') +
          lifePair(next(l.next), follow(false, carryFollow)) +
          hint(
            l.s === 1 || l.s === 3
              ? L('保存后恢复推进，保留当前节点。', 'Resume work on the same milestone.')
              : L(
                  '保留原节点和截止日。跟进日留空时按节点日期提醒。',
                  'Keep this milestone. A blank follow-up uses its due date.',
                ),
          )
        );
      case 'review':
        return (
          lifePair(done(), planDate(L('预计验收日', 'Review due'))) +
          reviewer() +
          lifeCheck(
            'confirm',
            L(
              '本节点已完成，交付内容已提交验收。',
              'This milestone is complete and submitted for review.',
            ),
          )
        );
      case 'chase':
        return lifePair(next(l.next, L('催办事项', 'Follow-up action')), follow(true, carryFollow));
      case 'pass':
      case 'stop':
        return (
          (a === 'pass' ? reviewer() : '') +
          lifeDate(
            'actual',
            a === 'pass' ? L('实际结项日', 'Actual finish') : L('实际终止日', 'Stopped on'),
            recordDate.value,
          ) +
          lifeCheck(
            'confirm',
            a === 'pass'
              ? L(
                  '已满足验收标准，确认整个项目结项。',
                  'Acceptance criteria are met. Close the project.',
                )
              : L('确认终止项目，保留历史，不再继续跟进。', 'Stop this project and retain its history.'),
          )
        );
    }
  }
  function refresh() {
    const a = action.value,
      v = (k) => form.elements.namedItem(k)?.value ?? l[k] ?? '';
    const closed = ['pass', 'stop'].includes(a);
    const plan = {
      end: v('end'),
      due: closed ? '' : v('due'),
      follow: closed || a === 'review' ? '' : v('follow'),
    };
    lifeUpdateRisk(limited ? {} : plan);
    const proposed = $('lifeProposed');
    proposed.hidden = !['advance', 'delay', 'review', 'reject', 'reopen'].includes(a);
    if (!proposed.hidden) {
      const target =
        a === 'review' ? L('项目验收', 'Acceptance') : a === 'delay' ? labels.delay : v('node');
      proposed.textContent =
        L('拟安排 · ', 'Proposed · ') +
        (target || L('下一节点', 'Next milestone')) +
        '  ' +
        (plan.due || L('待填日期', 'Choose a date'));
    }
    const parts = [];
    if (closed) parts.push(L('实际结束', 'Actual finish') + ' ' + (v('actual') || '—'));
    else {
      if (['advance', 'reject', 'reopen'].includes(a))
        parts.push(v('node') || L('待填新节点', 'New milestone'));
      if (plan.follow)
        parts.push((a === 'pause' ? L('复查', 'Revisit') : L('跟进', 'Follow up')) + ' ' + plan.follow);
      parts.push(
        (a === 'review' || a === 'chase' ? L('验收', 'Review') : L('节点截止', 'Due')) +
          ' ' +
          (plan.due || L('待排期', 'TBD')),
      );
    }
    parts.push(L('计划结束', 'Planned finish') + ' ' + (plan.end || L('待补充', 'TBD')));
    $('lifePreview').textContent = parts.join('  ·  ');
  }
  function choose(k) {
    if (!options.includes(k)) return;
    if (panel.children.length) draft.set(action.value, Object.fromEntries(new FormData(form)));
    action.value = k;
    form
      .querySelectorAll('[data-life]')
      .forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.life === k)));
    const prompts = {
      pause: L('本次进展与暂停原因', 'Update and reason for pause'),
      review: L('交付结果', 'Deliverables'),
      pass: L('验收结果与交付说明', 'Acceptance result'),
      reject: L('退回原因与整改要求', 'Reason and required changes'),
      chase: L('验收进展', 'Review update'),
      stop: L('终止原因与遗留事项', 'Reason for stopping and open items'),
      reopen: L('重开原因', 'Reason for reopening'),
    };
    $('lifePrompt').textContent = prompts[k] || L('本次进展', 'Progress');
    form.elements.t.placeholder = L(
      '说明本次结果，这段内容会进入周报。',
      'This update appears in your weekly report.',
    );
    panel.innerHTML = controls(k);
    for (const el of panel.querySelectorAll('input:not([type="checkbox"])'))
      if (draft.get(k)?.[el.name] !== undefined) el.value = draft.get(k)[el.name];
    const commits = {
      advance: L('完成并安排下一节点', 'Finish and schedule next'),
      pass: L('确认结项', 'Close project'),
      delay: L('确认延期', 'Reschedule'),
      reject: L('退回并安排整改', 'Request changes'),
    };
    form.querySelector('[type=submit]').textContent =
      commits[k] ||
      (['keep', 'note', 'wait', 'pause', 'chase'].includes(k)
        ? L('保存进展', 'Save update')
        : labels[k]);
    $('error').textContent = '';
    refresh();
  }
  choose(initial);
  form.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-life]');
    if (!b || pendingSave || action.value === b.dataset.life) return;
    choose(b.dataset.life);
    action.dispatchEvent(new Event('input', { bubbles: true }));
  });
  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);
  form.lifeRefresh = refresh;
  form.lifeChoose = choose;
  recovery.watch('log', p.id);
}

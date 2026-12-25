// Keep the historical commitment separate from the dates on today's active node.
function lifeSummary(p) {
  const l = last(p),
    now = today(),
    ended = l.s === 2,
    review = l.phase === 'review';
  const firstEnd = p.logs.find((v) => v.end)?.end;
  const dateText = (d) => d || L('待补充', 'Not set');
  const compare = (actual, plan) => {
    if (!actual || !plan) return '';
    const n = days(actual, plan),
      count = Math.abs(n);
    if (!n) return L('按期', 'On time');
    const unit = count === 1 ? ' day' : ' days';
    return n > 0
      ? L('晚 ' + count + ' 天', count + unit + ' late')
      : L('提前 ' + count + ' 天', count + unit + ' early');
  };
  const dueText = (d) => {
    if (!d) return '';
    if (d === now) return L('今天到期', 'Due today');
    const n = days(now, d);
    return n > 0 ? L('逾期 ' + n + ' 天', n + (n === 1 ? ' day overdue' : ' days overdue')) : '';
  };
  const line = (color, icon, label, value, date, hint = '') =>
    `<div class="ld-step ld-${color}"><span class="ld-dot">${I(icon, 13)}</span>
       <div><div class="ld-row"><span>${E(label)}</span><time>${E(dateText(date))}</time></div>
       ${value ? '<strong class="pre">' + E(value) + '</strong>' : ''}
       ${hint ? '<div class="ld-hint">' + E(hint) + '</div>' : ''}</div></div>`;
  const history = [];
  let original = '';
  for (let i = 1; i < p.logs.length; i++) {
    const v = p.logs[i],
      prior = p.logs[i - 1];
    if (v.nodeDone) {
      const due = original || prior.due;
      history.push(
        line(
          'done',
          'Check',
          L('节点完成', 'Completed'),
          prior.node,
          v.nodeDone,
          due ? L('原定 ', 'Originally due ') + due + ' · ' + compare(v.nodeDone, due) : '',
        ),
      );
    }
    if (v.action === 'delay') original ||= prior.due;
    else if (v.nodeDone || v.node !== prior.node || v.due !== prior.due || v.restoredFrom) original = '';
  }
  let rows = history.length
    ? `<details><summary>${L('已完成节点', 'Completed milestones')} · ${history.length}</summary>${history.join('')}</details>`
    : '';
  if (!ended) {
    const hints = [
      dueText(l.due),
      original && original !== l.due && L('原定 ', 'Originally due ') + original,
    ];
    if (l.end && l.due > l.end)
      hints.push(L('截止日晚于项目计划结束日', 'Due after the planned finish'));
    const late = l.due && (l.due < now || (l.end && l.due > l.end));
    rows += line(
      late ? 'late' : review ? 'done' : 'current',
      review ? 'Flag' : 'Diamond',
      review ? L('验收期限', 'Review deadline') : L('当前节点', 'Current milestone'),
      review
        ? l.reviewer || L('待指定验收人', 'Reviewer not set')
        : l.node || L('节点待补充', 'Milestone not set'),
      l.due,
      hints.filter(Boolean).join(' · '),
    );
  }
  const endNotes = [];
  if (firstEnd && firstEnd !== l.end) endNotes.push(L('最初计划 ', 'Initial plan ') + firstEnd);
  if (!ended && l.end) endNotes.push(dueText(l.end));
  rows += line(
    !l.end ? 'wait' : !ended && l.end < now ? 'late' : 'finish',
    'Flag',
    L('项目计划结束', 'Planned finish'),
    '',
    l.end,
    endNotes.filter(Boolean).join(' · '),
  );
  if (ended) {
    const stopped = l.phase === 'stopped';
    rows += line(
      stopped ? 'finish' : 'done',
      stopped ? 'Flag' : 'Check',
      stopped ? L('实际终止', 'Stopped on') : L('实际结项', 'Actual finish'),
      l.reviewer && !stopped ? L('验收人 · ', 'Accepted by · ') + l.reviewer : '',
      l.actual || L('未记录', 'Not recorded'),
      compare(l.actual, l.end),
    );
    if (l.t && (l.action === 'pass' || l.action === 'stop')) {
      const title = stopped ? L('终止原因', 'Reason for stopping') : L('验收结果', 'Acceptance result');
      rows += `<div class="ld-next"><span>${title}</span><div class="pre">${E(l.t)}</div></div>`;
    }
  } else {
    const followLabel = l.s === 3 ? L('暂停复查', 'Revisit on') : L('下次跟进', 'Follow-up');
    const notes = [];
    if (l.follow && l.end && l.follow > l.end)
      notes.push(L('跟进日晚于项目计划结束日', 'Follow-up after the planned finish'));
    else if (l.follow && l.due && l.follow > l.due)
      notes.push(L('跟进日晚于节点截止日', 'Follow-up after the milestone'));
    if (l.follow || l.s === 3 || l.s === 1) {
      const late = notes.length || (l.follow && l.follow < now);
      rows += line(
        late ? 'late' : 'wait',
        'CircleDashed',
        followLabel,
        '',
        l.follow,
        [dueText(l.follow), ...notes].filter(Boolean).join(' · '),
      );
    }
    const dep = l.dependency
      ? '<div class="pre">' + E(L('待协调 · ', 'Waiting for · ') + l.dependency) + '</div>'
      : '';
    rows += `<div class="ld-next">${dep}<span>${L('下一步', 'Next action')}</span><div class="pre">${E(l.next || L('待补充', 'Not set'))}</div></div>`;
  }
  return `<section class="ld-plan">
    <div class="ld-row"><h3>${L('项目排期', 'Project schedule')}</h3><span>${E(p.owner || L('未分配', 'Unassigned'))} · ${L('负责人', 'Owner')}</span></div>
    <div class="ld-start">${L('计划开始', 'Planned start')} · ${E(dateText(p.logs[0].start))}</div>
    ${rows}</section>`;
}

function lifeActionLabels() {
  return {
    create: L('项目建立', 'Project created'),
    plan: L('调整项目计划', 'Plan updated'),
    keep: L('继续推进', 'In progress'),
    advance: L('完成节点', 'Milestone completed'),
    delay: L('节点延期', 'Milestone rescheduled'),
    wait: L('待协调', 'Waiting for input'),
    pause: L('暂停项目', 'Project paused'),
    review: L('完成节点并提交验收', 'Submitted for acceptance'),
    pass: L('验收通过', 'Accepted'),
    reject: L('退回整改', 'Changes requested'),
    chase: L('跟进验收', 'Followed up on review'),
    stop: L('终止项目', 'Project stopped'),
    reopen: L('重新打开项目', 'Project reopened'),
  };
}

function lifeTimeline(p) {
  const level = roleOf(p);
  const actions = lifeActionLabels();
  const fact = (label, value) =>
    value ? `<p class="note pre"><span>${label} · </span>${E(value)}</p>` : '';
  const change = (before, after) =>
    before && after && before !== after ? before + ' → ' + after : after;
  return p.logs
    .map((v, i) => {
      const prior = p.logs[i - 1];
      const canCorrect = v.t && (level >= 3 || (p.team && level === 2 && v.author === actor));
      const action = v.restoredFrom
        ? L('恢复自版本 ', 'Restored from version ') + v.restoredFrom
        : Object.hasOwn(actions, v.action)
          ? actions[v.action]
          : !i
            ? actions.create
            : v.t
              ? L('记录进展', 'Update')
              : L('调整节点计划', 'Schedule updated');
      const statusLabel = lifeStatus(v);
      const stamp = [v.d, p.team && who(v.author), action !== statusLabel && statusLabel]
        .filter(Boolean)
        .join(' · ');
      const milestone = [v.node, v.action === 'delay' ? change(prior?.due, v.due) : v.due]
        .filter(Boolean)
        .join(' · ');
      return `<article class="history ld-history">
      <div class="row"><b>${E(action)}</b>${grey(stamp)}
      ${canCorrect ? B('correct:' + p.id + ':' + i, L('更正', 'Edit'), '', 'tbtn') : ''}</div>
      ${v.t ? '<p class="pre">' + E(v.t) + '</p>' : ''}
      ${v.nodeDone ? fact(L('已完成节点', 'Completed milestone'), [prior?.node, v.nodeDone].filter(Boolean).join(' · ')) : ''}
      ${fact(v.phase === 'review' ? L('验收期限', 'Acceptance deadline') : L('节点', 'Milestone'), milestone)}
      ${fact(L('项目计划结束', 'Planned finish'), change(prior?.end, v.end))}
      ${fact(L('调整原因', 'Reason'), v.reason)}
      ${fact(L('验收人', 'Reviewer'), v.reviewer)}
      ${fact(v.phase === 'stopped' ? L('实际终止', 'Stopped on') : L('实际结项', 'Actual finish'), v.actual)}
      ${fact(L('待协调', 'Waiting for'), v.dependency)}
      ${fact(v.s === 3 ? L('复查日', 'Revisit on') : L('跟进日', 'Follow-up'), v.follow)}
      ${fact(L('下一步', 'Next action'), v.next)}
      ${p.team ? '' : fact(L('依据', 'Evidence'), v.proof)}
      ${replies(p, v, i)}</article>`;
    })
    .reverse()
    .join('');
}

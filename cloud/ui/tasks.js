// The original workspace owns My tasks. Keep private AI rules, weekly report
// deduplication and explicit export of old handoffs independent of that page.
function createTaskSupport() {
  let openToken = 0, cards = [];
  const project = (id) => personal.projects.find((p) => p.id === id);
  const button = (op, id, label, icon = '', cls = 'btn') =>
    B('task:' + op + (id ? ':' + E(id) : ''), label, icon, cls);
  const picker = (name, label, choices, value, attr = '') =>
    `<label>${label}<select name="${name}" ${attr}>${choices.map(([k, v]) => `<option value="${E(k)}" ${k === value ? 'selected' : ''}>${E(v)}</option>`).join('')}</select></label>`;
  const note = (text) => `<p class="tc-note">${E(text)}</p>`;
  const call = async (suffix = '', body = null, endpoint = '/api/tasks') => {
    const headers = { 'X-Orbit': 'personal-v1', 'X-Orbit-Account': actor };
    const options = {
      method: body ? 'POST' : 'GET',
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    };
    if (body) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(endpoint + suffix, options);
    } catch {
      throw Error(
        L(
          '网络中断。请保留输入，恢复后重试或核对结果。',
          'Connection interrupted. Keep your draft and verify after reconnecting.',
        ),
      );
    }
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      const error = Error(
        {
          401: L('登录已失效，请保留草稿并重新登录。', 'Sign in again after saving your draft.'),
          409: L(
            '记录已变化，已保留输入。请对照最新内容再操作。',
            'Changed elsewhere. Compare with your draft.',
          ),
          422: L('请核对必填项和任务信息。', 'Check required fields and task details.'),
          413: L(
            '内容过大，请缩短文字或分批导入。',
            'Too large. Shorten the text or import fewer entries.',
          ),
        }[res.status] || errText(res.status),
      );
      if (!EN && [403, 409, 413, 422].includes(res.status) && data?.error) error.message = data.error;
      error.status = res.status;
      throw error;
    }
    return data;
  };
  const rules = createDevRules({
    request: (body) => call('', body, '/api/dev-rules'),
    picker, note, fact, button, sameRequest, saveFile,
  });
  const rulesButton = (id) => id ? button('rules', id, L('任务约定','Task rules'), 'BookOpen', 'quiet') : '';
  async function ruleAction(op, id) {
    const serial = viewSerial, ticket = ++openToken;
    const doc = await rules.load();
    if (serial !== viewSerial || ticket !== openToken || !mine() || reviewing || pendingSave) return;
    if (op === 'rulesExport') return saveFile(doc, 'Orbit-dev-rules.json');
    if (op === 'rulesImport') return rules.restore(doc);
    rules.manage(doc, id);
  }
  async function load(serial) {
    rules.book.reset();
    openToken++;
    exportPlan = null;
    cards = [];
    // Only legacy users with previously published entries need card metadata.
    if (!mine() || !canUse(7) || !canUse(3) || !canUse(4) ||
        !personal.projects.some(p => p.logs.some(l => l.sourceTask))) return;
    const result = await call().catch(() => null);
    if (result && serial === viewSerial && mine())
      cards = result.tasks.filter(c => c.publishedAt).map(({id, projectId, toolId}) =>
        ({id, projectId, toolId}));
  }
  const isPublishedActivity = (a, start, end) => {
    if (!mine() || !a.pr) return false;
    const sources = new Set(
      cards.filter((c) => c.toolId === a.id && c.projectId === a.pr).map((c) => c.id),
    );
    return (
      sources.size > 0 &&
      project(a.pr)?.logs.some(
        (l) => l.d >= start && l.d <= end && sources.has(l.sourceTask) && l.t.trim() === a.body.trim(),
      )
    );
  };
  function backupPanel() {
    const archive = canUse(7) && extra(0)
      ? '<div class="tc-actions">' +
        button('export', '', L('导出历史任务卡', 'Export legacy cards'), 'Download') +
        '<a class="quiet" href="/orbit-handoff.zip" download>' + L('下载历史交接工具', 'Download handoff tools') + '</a></div>'
      : '';
    return rules.backups() + archive;
  }
  function fact(label, value) {
    return value ? `<div class="tc-fact"><span>${E(label)}</span><div>${E(value)}</div></div>` : '';
  }
  function saveFile(object, name) {
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([JSON.stringify(object)], { type: 'application/json' }));
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function sameRequest() {
    let last = '',
      requestId;
    return (payload) => {
      const key = JSON.stringify(payload);
      if (last !== key) {
        requestId = crypto.randomUUID();
        last = key;
      }
      return { ...payload, requestId };
    };
  }
  let exportPlan;
  async function exportPart(index) {
    const plan = exportPlan;
    if (!plan || plan.serial !== viewSerial || !plan.parts[index]) return;
    const ids = plan.parts[index];
    const backup = await call(
      '?export=1&revision=' + plan.revision + (ids.length ? '&ids=' + ids.join(',') : ''),
    );
    if (plan.serial !== viewSerial) return;
    const suffix = plan.parts.length > 1 ? '-' + (index + 1) + '-of-' + plan.parts.length : '';
    saveFile(backup, 'Orbit-tasks-' + today() + suffix + '.json');
    if (new Blob([JSON.stringify(backup)]).size > 16 * 1024 * 1024 - 300)
      tell(
        L(
          '该任务历史超出单次导入容量，请保留导出文件。',
          'History exceeds the import limit. Retain the archive.',
        ),
      );
  }
  async function exportTasks() {
    const serial = viewSerial,
      manifest = await call('?export=manifest');
    if (!mine() || serial !== viewSerial || !dialog.open) return;
    const parts = [[]];
    let size = 0;
    for (const card of manifest.cards) {
      if (parts.at(-1).length && (size + card.size > 8 * 1024 * 1024 || parts.at(-1).length >= 64)) {
        parts.push([]);
        size = 0;
      }
      parts.at(-1).push(card.id);
      size += card.size;
    }
    exportPlan = { serial, parts, revision: manifest.revision };
    if (parts.length === 1) return exportPart(0);
    modal(
      L('分批导出历史任务卡', 'Export task files'),
      note(
        L(
          '请逐份下载并妥善保管。',
          'Download each file and keep them safe.',
        ),
      ) +
        '<div class="tc-actions">' +
        parts
          .map((ids, i) =>
            button(
              'part',
              String(i),
              L('第 ', 'Part ') +
                (i + 1) +
                ' / ' +
                parts.length +
                ' · ' +
                ids.length +
                L(' 条', ' tasks'),
              'Download',
            ),
          )
          .join('') +
        '</div>',
    );
  }
  async function act(op, id) {
    if (!mine() || reviewing || loading || pendingSave || storageError) return;
    if (!actionAllowed('task:'+op)) return;
    if (['rules', 'rulesExport', 'rulesImport'].includes(op)) return ruleAction(op,id);
    if (op === 'export') return exportTasks();
    if (op === 'part') return exportPart(Number(id));
  }
  return { load, act, rulesButton, backupPanel, isPublishedActivity, book: rules.book };
}

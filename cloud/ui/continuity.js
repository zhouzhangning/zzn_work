// Loaded in the same script as orbit.js. Only task/request forms opt into recovery.
function createFormRecovery() {
  const storageKey = 'orbit.form.v1', ttl = 30 * 60000;
  let entry, form, timer, leaving = false;
  const fields = () => Object.fromEntries([...new FormData(form)].filter(([,v]) => typeof v === 'string'));
  const current = () => form && form === $('f') && dialog.open;
  const changed = () => current() && JSON.stringify(fields()) !== entry.initial;
  function erase() {
    clearTimeout(timer);
    try { sessionStorage.removeItem(storageKey); } catch {}
  }
  function clear() {
    erase();
    form = entry = null;
  }
  function remember() {
    if (!current()) return;
    erase();
    if (!mine() || !changed()) return;
    try {
      const expires = Date.now() + ttl;
      sessionStorage.setItem(storageKey, JSON.stringify({...entry, fields:fields(), expires}));
      timer = setTimeout(erase, ttl);
    } catch {
      tell(L('无法暂存草稿，请在关闭前复制内容。','Draft storage is unavailable. Copy your text before leaving.'));
    }
  }
  function watch(op, id = '', index = null) {
    form = $('f');
    entry = {op, id, index, owner:actor, initial:JSON.stringify(fields())};
    form.addEventListener('input', remember);
    form.addEventListener('change', remember);
  }
  function dismiss() {
    if (changed() && !confirm(L('放弃这次未保存的修改？','Discard unsaved changes?'))) return false;
    clear();
    return true;
  }
  function prepareExit(expired) {
    leaving = true;
    if (expired) remember();
    else clear();
  }
  window.addEventListener('beforeunload', e => {
    if (leaving || !changed()) return;
    remember();
    e.preventDefault();
    e.returnValue = '';
  });
  // Keep one operation ID per form and unchanged payload. A new form never
  // deduplicates the user's intentional second entry with identical text.
  function requestId(body) {
    if (!current()) return crypto.randomUUID();
    // Refreshing after a lost reply can advance the team's revision. The
    // content and destination of an append still identify the same attempt.
    const payload = JSON.stringify(['log','reply'].includes(body.kind) ? {...body,rev:undefined} : body);
    if (entry.payload !== payload) {
      entry.request = crypto.randomUUID();
      entry.payload = payload;
      remember();
    }
    return entry.request;
  }
  function newId(team) {
    if (!current()) return team ? 'tp' + crypto.randomUUID().replaceAll('-','') : key();
    if (!entry.created || entry.team !== team) {
      entry.created = team ? 'tp' + crypto.randomUUID().replaceAll('-','') : key();
      entry.team = team;
      remember();
    }
    return entry.created;
  }
  function resume() {
    if (!actor || storageError || loading || dialog.open) return;
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
    if (!saved) return;
    erase();
    if (saved.owner !== actor || !mine() || !(Date.now() < saved.expires) || reviewing) return;
    let initial;
    try { initial = JSON.parse(saved.initial); } catch { return; }
    if (!initial || typeof initial !== 'object' || !saved.fields || typeof saved.fields !== 'object') return;
    const {op,id,index} = saved, p = pBy(id), r = reqBy(id);
    if (!actionAllowed(op + ':' + id) || (saved.created && (pBy(saved.created) || reqBy(saved.created)))) return;
    const row = p?.logs?.[index];
    if (op === 'log' && (roleOf(p) < 2 || !p)) return;
    if (op === 'edit' && (!p || roleOf(p) < 3)) return;
    if (op === 'fork' && (!admin() || !p || p.team)) return;
    if (op === 'convert' && (!r || r.state === 1)) return;
    if (op === 'ask' && (!canUse(2,2) || (id && !r))) return;
    if (['reply','correct'].includes(op) && (!row || roleOf(p)<2 ||
        (op === 'correct' && roleOf(p)===2 && row.author!==actor))) return;
    if (!confirm(L('检测到本账号在此标签页的未保存草稿。继续编辑？取消将清除草稿。','Resume this account’s draft? Cancel discards it.'))) return;
    switch (op) {
      case 'new': projectForm(); break;
      case 'edit': projectForm(p); break;
      case 'fork': projectForm(null,null,p); break;
      case 'convert': projectForm(null,r); break;
      case 'ask': askForm(r); break;
      case 'log': record(p); break;
      case 'reply': respond(p,index); break;
      case 'correct': correct(id,index); break;
      default: return;
    }
    if (!current()) return;
    if ($('projectKind') && ['team','me'].includes(saved.fields.kind)) {
      $('projectKind').value = saved.fields.kind;
      syncType();
    }
    if (op === 'log' && form.lifeChoose && saved.fields.lifeAction) {
      form.lifeChoose(saved.fields.lifeAction);
    }
    const switchedAction = op === 'log' && saved.fields.lifeAction !== initial.lifeAction;
    for (const [name,value] of Object.entries(saved.fields)) {
      const input = form.elements.namedItem(name);
      // A restored draft must not confirm a closure or a scheduling risk.
      if (!input || input.type === 'checkbox' || name === 'lifeAction') continue;
      if ((!input.disabled || name === 'reason') && (initial[name] !== value || name === 'kind' ||
          (switchedAction && input.closest('#lifeSelected')))) input.value = value;
    }
    if ($('projectKind')) syncType();
    form.lifeRefresh?.();
    for (const k of ['created','team','request','payload']) entry[k] = saved[k];
    remember();
    $('error').textContent = L('草稿已恢复。请核对最新内容和时间线后再保存。','Draft restored. Review the current history before saving.');
  }
  function unaffectedBy(teams) {
    if (!current() || !changed()) return false;
    const task = pBy(entry.id);
    if (!task?.team) return entry.op !== 'new' || !entry.team;
    return teams.some(t => t.id === task.id && t.access.level >= task.access.level);
  }
  return {unaffectedBy, watch, dismiss, clear, resume, requestId, newId, prepareExit, changed};
}

// Apply changes against the latest revision only if each affected record
// still matches our base or the result we intended to write.
function mergePersonalChanges(base, draft, remote) {
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const result = {version:2};
  for (const kind of ['projects','requests']) {
    const byId = rows => new Map(rows.map(row => [row.id,row]));
    const before = byId(base[kind]), next = byId(draft[kind]), fresh = byId(remote[kind]);
    const additions = [];
    for (const [id,item] of next) {
      if (same(item,before.get(id)) || same(item,fresh.get(id))) continue;
      if (!same(fresh.get(id),before.get(id))) return null;
      if (!before.has(id)) additions.push(item);
      else fresh.set(id,item);
    }
    // No automatic reconciliation of deletions or whole-document restores.
    for (const id of before.keys()) if (!next.has(id)) return null;
    result[kind] = [...additions,...fresh.values()];
  }
  return result;
}

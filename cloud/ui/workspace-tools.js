// Cloud additions share the existing dialog, navigation and capability checks.
let refreshingPersonal = false, partialAcknowledged = false;
async function refreshPersonal() {
  const serial = viewSerial, base = revision;
  const available = () => actor && mine() && viewSerial === serial && !pendingSave && !storageError &&
    !loading && !window.teamKit.hasModal() && !reviewing;
  if (!available() || refreshingPersonal) return;
  refreshingPersonal = true;
  try {
    if (dialog.open) {
      const form = $('f');
      if (!form || !form.querySelector('[type=submit]') || $('remoteChange')) return;
      const [tasks,library] = await Promise.allSettled([
        canUse(1) || canUse(2) ? api('workspace?revision=1') : null,
        canUse(4) && libUI.isReady() ? api('library?revision=1') : null,
      ]);
      if (!available() || !dialog.open || form !== $('f')) return;
      const changed = tasks.value?.revision > revision || library.value?.revision > libUI.revision();
      if (!changed) return;
      const note = document.createElement('p');
      note.id = 'remoteChange';
      note.className = 'tip';
      note.textContent = L('其他窗口有更新，已保留你的输入。保存时将核对版本。','Changes in another window. Your input is preserved and will be checked on save.');
      $('error').before(note);
      dialog.addEventListener('close', checkAfterFocus, {once:true});
      return;
    }
    const [ws, library] = await Promise.allSettled([
      canUse(1) || canUse(2) ? api('workspace?since=' + base) : null,
      canUse(4) ? libUI.refresh(false) : false,
    ]);
    if (!available() || dialog.open) return;
    const changed = ws.value && !ws.value.same && base === revision && ws.value.revision > base;
    if (changed) accept(ws.value);
    if (changed || library.value) {
      if (tab < 5 && document.activeElement?.id !== 'find') render();
      else frame();
    }
  } catch (e) {
    tell(e.message);
  } finally {
    refreshingPersonal = false;
  }
}

function needsLibrary() {
  return canUse(4) && (!mine() || scope !== 2) && !libUI.isReady();
}
function retryLibraryButton() {
  return B('retryLibrary', L('重试读取工具库','Retry tool library'), 'RefreshCw');
}
async function retryLibrary() {
  const from = $('f');
  if (!mine()) await libUI.load(viewSerial);
  else await libUI.refresh(true);
  if (!libUI.isReady()) throw Error(L('工具库尚未加载，请检查连接后重试。','Library unavailable. Check your connection.'));
  partialAcknowledged = false;
  render();
  if (from && $('f') === from && dialog.open) settings();
  tell(L('工具库已重新加载。','Tool library reloaded.'));
}

// A milestone, a check-in and the project target are independent commitments.
// A single project can match more than one day but never appears twice in a list.
function lifeDates(l) {
  if (l.s === 2) return [];
  return ['follow', 'due', 'end']
    .filter(kind => l[kind])
    .map(kind => ({kind, date:l[kind]}))
    .sort((a,b) => a.date.localeCompare(b.date));
}
function lifeMissing(l) {
  return l.s !== 2 && (!l.due || !l.end || ((l.s === 1 || l.s === 3) && !l.follow));
}
function lifeAtRisk(l) {
  return l.s !== 2 && !!l.end && (l.due > l.end || l.follow > l.end);
}
function lifeLane(l) {
  return l.phase || String(l.s);
}
function taskMatches(p, criterion) {
  if (criterion === 'archived') return !!p.archived;
  if (p.archived) return false;
  const l = last(p);
  if (criterion === 'all') return true;
  if (criterion === 'live') return l.s !== 2;
  if (criterion === 'missing') return lifeMissing(l);
  if (criterion === 'risk') return lifeAtRisk(l);
  if (!['due','overdue','today','week','lateProject','lateNode','checkIn'].includes(criterion))
    return lifeLane(l) === criterion;
  const now = today();
  return lifeDates(l).some(({kind,date}) => {
    if (criterion === 'lateProject') return kind === 'end' && date < now;
    if (criterion === 'lateNode') return kind === 'due' && date < now;
    if (criterion === 'checkIn') return kind === 'follow' && date <= now;
    if (criterion === 'overdue') return date < now;
    if (criterion === 'today') return date === now;
    if (criterion === 'week') return date >= mon(now) && date <= add(mon(now),6);
    return date >= now && date <= add(now,6);
  });
}
function taskMaintenance(p) {
  const history = mine() && admin() && !p.team
    ? B('taskVersions:' + p.id,L('历史版本','Versions'),'Database','quiet') : '';
  const archive = roleOf(p) >= 3 && (p.archived || last(p).s === 2) ? B('archive:' + p.id,
    p.archived ? L('取消归档','Unarchive') : L('归档任务','Archive task'), '', 'quiet') : '';
  return history || archive ? '<div class="row section">' + history + archive + '</div>' : '';
}
async function archiveTask(p) {
  if (!p || roleOf(p) < 3) return;
  const undo = !!p.archived;
  if (!undo && last(p).s !== 2)
    return tell(L('请先完成验收结项或终止项目，再归档。','Close or stop the project before archiving.'));
  if (!undo && !confirm(L('归档后将移出当前任务，历史进展仍会出现在周报。可在「已归档」中恢复。','Hide this task from active views? Its history stays in weekly reports. You can unarchive later.'))) return;
  await mutate(d => {
    const item = d.projects.find(x => x.id === p.id);
    if (undo) delete item.archived;
    else item.archived = true;
  });
  filter = 'all';
  finish(undo ? L('已取消归档','Task restored') : L('已归档，可从任务筛选中查看。','Archived. Find it under Archived tasks.'));
}

async function personalVersions(p, file) {
  if (!p || p.team || !mine() || !admin()) return;
  const id = p.id, form = $('f'), base = revision;
  const valid = () => dialog.open && form === $('f') && mine() && admin() && revision === base;
  if (!file) {
    const files = await api('backups');
    if (!valid()) return;
    const choices = files.map(({file}) => {
      const m = file.match(/^orbit-(\d{4})(\d{2})(\d{2})-(\d\d)(\d\d)(\d\d)-(\d+)-r(\d+)\.json$/);
      if (!m || +m[8] >= base) return '';
      const stamp = m[1]+'-'+m[2]+'-'+m[3]+' '+m[4]+':'+m[5]+':'+m[6];
      return B('previewTask:'+id+':'+file, stamp + ' · v' + m[8], '', 'pick');
    }).join('');
    modal(L('任务历史版本','Task versions'),
      '<h3>'+E(p.name)+'</h3><p class="note">'+L('选择个人快照，预览其中的这条任务。','Select a snapshot to preview this task.')+'</p>'+
      (choices || empty(L('尚无较早的版本','No earlier snapshots'))),B('detail:'+id,L('返回','Back')));
    return;
  }
  const state = await api('backups?file='+encodeURIComponent(file));
  if (!valid()) return;
  const saved = cleanImported(validate(state.workspace)).projects.find(x => x.id === id);
  if (!saved) throw Error(L('该版本中没有这条任务，请选择其他版本。','Task not found in that snapshot.'));
  const describe = (item, label) => {
    const l = last(item);
    return '<div class="tip"><b>'+label+' · '+E(item.name)+'</b><p class="note">'+
      E([item.owner, lifeStatus(l),item.archived?L('已归档','Archived'):'',l.node,lifeSchedule(l)].filter(Boolean).join(' · '))+
      '</p><p class="pre">'+E(l.next || l.t)+'</p><details><summary>'+item.logs.length+L(' 条进展',' updates')+
      '</summary><p class="pre">'+E([item.goal,item.links,...item.logs.map(a=>[a.d,a.t,a.next,a.proof].filter(Boolean).join(' · '))].join('\n'))+
      '</p></details></div>';
  };
  modal(L('预览并恢复任务','Preview and restore'),
    '<div class="stack">'+describe(p,L('当前','Current')+' v'+base)+describe(saved,L('快照','Snapshot')+' v'+state.revision)+
    '<p class="note">'+L('仅替换这条任务及其时间线。其他任务、需求和工具库保持原样。','Replace just this task and its history. Other tasks, requests and tools stay unchanged.')+'</p></div>',
    submitBtn(L('仅恢复此任务','Restore only this task'),'taskVersions:'+id),true,async()=>{
      if (revision !== base) throw Error(errText(409));
      await mutate(d => {d.projects[d.projects.findIndex(x=>x.id===id)] = saved;});
      filter = saved.archived ? 'archived' : 'all';
      finish(L('已恢复这条任务。','Task restored.'));
    });
}

function mountUsage() {
  const box = $('orbitUsage');
  if (!box || !mine() || !admin()) return;
  box.ontoggle = async () => {
    if (!box.open || box.dataset.wait) return;
    box.dataset.wait = '1';
    const out = $('usageData');
    out.textContent = L('正在统计…','Loading…');
    const [ws,lib,reader,reports] = await Promise.allSettled(
      ['workspace?usage=1','library?usage=1','reader?usage=1','reports?view=catalog'].map(path=>api(path)));
    if (box !== $('orbitUsage')) return;
    delete box.dataset.wait;
    const size = n => n < 1024 ? n+' B' : n < 1048576 ? (n/1024).toFixed(1)+' KiB' : (n/1048576).toFixed(2)+' MiB';
    const missing = L('暂不可用','Unavailable');
    const summary = d => !d ? missing : L('当前 ','Current ')+size(d.bytes)+' · '+d.versions+
      L(' 个版本共占 ',' versions use ')+size(d.storedBytes)+' · '+L('节省 ','Saved ')+size(Math.max(0,d.rawBytes-d.storedBytes));
    const info = reader.value, items = reports.value?.items;
    out.textContent = [
      L('个人任务与需求','Tasks and requests')+'　'+summary(ws.value),
      L('工具库','Library')+'　'+summary(lib.value),
      L('信息中心','Reader')+'　'+(info ? info.sources+'/'+info.limit+L(' 个来源，',' feeds, ')+info.articles+L(' 篇，',' articles, ')+size(info.bytes) : missing),
      L('问题报告','Issue reports')+'　'+(items ? items.reduce((s,i)=>s+i.groups,0)+'/150 '+L('组，全站共享','groups across products') : missing),
      L('快照按正文统计，信息中心按内容大小估算。未计入索引和平台开销。','Snapshot payloads and reader content only. Excludes indexes and platform overhead.'),
    ].join('\n');
  };
}

function search() {
  const teamOnly = mine() && scope === 2;
  modal(L('搜索','Search'),
    '<input id="query" maxlength="100" placeholder="'+ L('搜索任务、需求、工具、守则和问题…','Search tasks, requests, tools, rules and issues…') +'" autofocus>'+
    (teamOnly ? '<label class="row"><input type="checkbox" id="allScopes">'+L('包括个人空间','Include personal workspace')+'</label>' : '')+
    '<div id="hits" style="margin-top:14px"></div><div id="reportHits"></div>');
  const query = $('query');
  let timer, sequence = 0;
  const show = () => {
    const q = query.value.trim().toLowerCase(), token = ++sequence;
    const full = !teamOnly || $('allScopes').checked;
    const projects = !canUse(1) ? [] : full ? db.projects : db.projects.filter(p=>p.team);
    const rows = [...projects, ...(full && canUse(2) ? db.requests : [])];
    const matches = rows.filter(x=>q ? JSON.stringify(Object.values(x)).toLowerCase().includes(q) : !x.archived);
    const local = (full && canUse(8) ? tasks.book.hits(q) : '') +
      (full && canUse(4) ? libUI.hits(q) : '') +
      matches.map(x => B((x.logs ? 'detail:' : 'ask:') + x.id,
        (x.logs ? orb(x) : I('Inbox')) + '<span class="clip grow">' + E(x.name) + '</span>' +
        grey(x.archived ? L('已归档','Archived') : x.logs ? typeLabel(x) : L('需求','Request')), '', 'pick')).join('');
    clearTimeout(timer);
    $('hits').innerHTML = local;
    const out = $('reportHits');
    const none = local ? '' : empty(L('没有匹配项','No matches'));
    if (!q || !full || !canUse(9) || reviewing) {
      out.innerHTML = none;
      return;
    }
    out.textContent = L('正在搜索问题报告…','Searching reports…');
    timer = setTimeout(async () => {
      const current = () => dialog.open && $('query') === query && sequence === token && canUse(9);
      if (!current()) return;
      try {
        const html = await reportUI.hits(q);
        if (current()) out.innerHTML = html || none;
      } catch {
        if (current()) out.textContent = L('暂时无法检索问题报告。','Could not search reports.');
      }
    },280);
  };
  query.oninput = show;
  if (teamOnly) $('allScopes').onchange = show;
  show();
  if (mine() && canUse(8) && !reviewing && !tasks.book.dirty())
    tasks.book.refresh().then(() => {
      if (dialog.open && $('query') === query && query.value) show();
    });
}

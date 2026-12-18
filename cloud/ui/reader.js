function createReader({ catalog, tags }, icoMap) {
  /* reader-illustrations */

  const topicIcon = ['Box', 'CodeXml', 'FlaskConical', 'Bot', 'ChartNoAxesCombined', 'Podcast'],
    tone = ['#7261ef', '#3781ea', '#16a481', '#df842c', '#d86183', '#9262dd'];
  let picN = 0;
  const g = (id, w = 16) =>
    `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icoMap[id] || icoMap.Rss}</svg>`;
  icons.IX = icoMap.Newspaper;
  labels[6] = L('信息中心', 'Information');
  navicons[6] = 'IX';
  const act = (id, label, ic = '', cls = 'btn', hint = '') =>
    `<button type="button" data-ix="${E(id)}" class="${cls}"${hint ? ' title="' + E(hint) + '" aria-label="' + E(hint) + '"' : ''}>${ic ? g(ic) : ''}${label}</button>`;
  const mini = (id, icon, title, cls = '') => act(id, '', icon, 'ix-mini ' + cls, title);
  const end = (label, back = 'dismiss') =>
    act(back, '取消') + `<button type="submit" class="btn primary">${label}</button>`;
  const link = (url, s, css = 'ix-link') =>
    `<a target="_blank" rel="noopener noreferrer" href="${E(url)}" class="${css}">${s}${g('ArrowUpRight', 15)}</a>`;
  const defaultView = () => ({
    section: 'picks',
    topic: '',
    source: '',
    q: '',
    time: 0,
    sort: 'rank',
    unread: false,
    type: '',
    layout: 'digest',
    count: 3,
    showTags: true,
    showChannels: true,
    who: '',
    view: '',
  });

  const defaults = () => ({
    read: [],
    unreadIds: [],
    saved: [],
    less: [],
    pins: [],
    notes: {},
    req: {},
    follow: [],
    allAuthors: true,
    prefs: defaultView(),
    custom: [],
    cols: [0, 1, 2, 3, 4, 5],
  });
  const initial = () => ({
    ...defaults(),
    list: structuredClone(catalog),
    blocks: [],
    sources: {},
    mgr: '全部',
    sq: '',
    pane: 'read',
    qty: 30,
  });
  let renderDay = '',
    data = initial(),
    owner = '',
    seq = -1,
    version = 0,
    ready = false,
    reading = false,
    saving = false,
    problem = '',
    previous,
    local = null,
    saveTimer,
    nextCheck,
    tickets = {};
  const S = () => data;
  const active = () => tab === 6 && mine() && !reviewing && actor === owner;
  const stamp = (n) => (n ? new Date(n + 28800000).toISOString().slice(0, 16).replace('T', ' ') : '');
  const day = () => stamp(Date.now()).slice(0, 10);
  const pending = () =>
    Object.values(data.sources).some((a) => !a.paused && !a.wait && a.next && a.next <= Date.now());
  const status = () =>
    problem
      ? '信息中心需核对'
      : !ready
        ? '正在读取订阅'
        : saving || dirty()
          ? '正在保存…'
          : pending()
            ? '正在更新来源…'
            : '阅读记录已同步';
  const post = (x) => api('reader', 'POST', JSON.stringify(x));
  function snapshot() {
    const state = Object.fromEntries(Object.keys(defaults()).map((k) => [k, data[k]]));
    const feeds = {};
    for (const s of data.list) {
      const cfg = data.sources[s.id];
      if (!cfg) continue;
      const { topic, freq, keywords, paused, stopped, hide, gone, beforeHide } = cfg;
      feeds[s.id] = JSON.stringify({
        info: s,
        settings: { topic, freq, keywords, paused, stopped, hide, gone, beforeHide },
      });
    }
    return { state: JSON.stringify(state), feeds };
  }
  function dirty() {
    return ready && JSON.stringify(previous) !== JSON.stringify(snapshot());
  }
  function checkLater(ms) {
    clearTimeout(nextCheck);
    nextCheck = null;
    if (active())
      nextCheck = setTimeout(
        () => {
          nextCheck = null;
          load(false);
        },
        ms ?? (pending() ? 4000 : 60000),
      );
  }
  function redraw() {
    if (active() && !loading && !storageError) render();
  }
  function hydrate(res) {
    const list = new Map(structuredClone(catalog).map((s) => [s.id, s]));
    for (const s of res.list) list.set(s.id, s);
    const current = new Set(res.blocks.map((t) => t.id));
    const fields = { ...defaults(), ...res.state };
    for (const k of ['read', 'unreadIds', 'saved', 'less', 'pins'])
      fields[k] = fields[k].filter((id) => current.has(id));
    const read = new Set(fields.read),
      unread = new Set(fields.unreadIds);
    for (const t of res.blocks) if (t.historical && !unread.has(t.id)) read.add(t.id);
    fields.read = [...read];
    Object.assign(data, fields, { list: [...list.values()], sources: res.sources, blocks: res.blocks });
    seq = res.seq;
    version = res.version;
    previous = snapshot();
    ready = true;
    problem = '';
  }
  async function load(force = false) {
    if (reading) return;
    if (!force && (!active() || document.hidden || problem)) return checkLater();
    if (!force && (dialog.open || saving || dirty())) return checkLater(3500);
    reading = true;
    const uid = owner,
      at = version;
    try {
      let res = await api('reader?since=' + seq);
      if (!res.initialized && !res.same) res = await post({ op: 'setup', starters: true });
      if (
        uid !== owner ||
        uid !== actor ||
        (!force && (at !== version || saving || dirty() || dialog.open))
      )
        return;
      if (!res.same) {
        hydrate(res);
        redraw();
      } else if (day() !== renderDay) redraw();
      else if (problem) {
        problem = '';
        redraw();
      }
    } catch (e) {
      if (uid === owner) {
        problem = e.message;
        redraw();
      }
    } finally {
      reading = false;
      checkLater();
    }
  }
  function saveSoon(delay = 0) {
    clearTimeout(saveTimer);
    if (!ready || saving || problem || owner !== actor || !dirty()) return;
    if (!delay) return persist();
    saveTimer = setTimeout(persist, delay);
  }
  async function persist() {
    if (!ready || saving || problem || owner !== actor || !dirty()) return;
    saving = true;
    const uid = owner;
    let changed = false;
    try {
      while (uid === owner && uid === actor && dirty()) {
        const current = snapshot(),
          updates = [];
        for (const [id, text] of Object.entries(current.feeds)) {
          if (previous.feeds[id] !== text) updates.push({ ...JSON.parse(text), ticket: tickets[id] });
        }
        const attachment = local;
        const out = await post({
          op: 'save',
          version,
          state: JSON.parse(current.state),
          updates,
          local: attachment,
        });
        if (uid !== owner) return;
        version = out.version;
        previous = current;
        changed ||= updates.length > 0;
        problem = '';
        if (attachment === local) local = null;
        for (const t of updates) delete tickets[t.info.id];
      }
    } catch (e) {
      problem = e.message;
      tell('阅读记录待保存，请在信息中心核对。');
    } finally {
      saving = false;
      redraw();
      checkLater(changed ? 30 : undefined);
    }
  }
  function reload() {
    if (!dirty()) {
      problem = '';
      seq = -1;
      redraw();
      return load(true);
    }
    pop(
      '重新读取云端记录',
      tip('将舍弃此窗口尚未保存的修改，可先导出个人记录。'),
      act('prefs', '导出记录', 'FileJson') + end('重新读取'),
      () => {
        dialog.close();
        seq = -1;
        problem = '';
        ready = false;
        local = null;
        redraw();
        return load(true);
      },
    );
  }
  async function sync(id) {
    if (saving || dirty()) return tell('请先等阅读记录保存完成。');
    dialog.close();
    const out = await post({ op: 'sync', id });
    tell(out.queued ? '已安排更新 ' + out.queued + ' 个来源' : '一分钟内刚检查过，或暂无可更新的来源。');
    checkLater(500);
  }
  function notice() {
    return problem
      ? `<div class="ix-problem" role="alert">${E(problem)} ${dirty() ? act('retry', '重试保存', '', 'ix-link') + act('prefs', '导出记录', '', 'ix-link') : ''} ${act('reload', '重新读取', '', 'ix-link')}</div>`
      : '';
  }
  window.addEventListener('beforeunload', (e) => {
    if (dirty()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveSoon();
    else if (active()) load();
  });
  dialog.addEventListener('close', () => {
    if (ready && dirty() && !problem) saveSoon();
  });

  const pref = () => S().prefs,
    src = (id) => S().list.find((v) => v.id === id),
    conf = (id) => S().sources[id],
    subs = () => S().list.filter((t) => conf(t.id)),
    row = (id) => S().blocks.find((t) => t.id === id);
  const has = (name, id) => S()[name].includes(id);
  const flip = (name, id) => {
    let ls = S()[name];
    if (has(name, id)) ls.splice(ls.indexOf(id), 1);
    else ls.push(id);
  };
  const visiblePaths = (t) => t.paths.filter(([k]) => conf(k) && !conf(k).gone);
  const lead = (t) => src((visiblePaths(t)[0] || t.paths[0])[0]),
    url = (t) => (visiblePaths(t)[0] || t.paths[0])[1];
  const topics = (t) => [
    ...new Set([
      ...(visiblePaths(t).length ? [conf(lead(t).id).topic] : [lead(t).topic]),
      ...t.topics.slice(1),
    ]),
  ];
  const age = (t) => (Date.parse(day()) - Date.parse(t.time.slice(0, 10))) / 86400000;
  const within = (t, q) =>
    !q ||
    q
      .toLowerCase()
      .split(/\s+/)
      .every((word) =>
        [
          t.title,
          t.orig,
          t.author,
          t.kind,
          ...t.paths.map(([k]) => src(k)?.name || ''),
          ...topics(t).map((k) => tags[k]),
          S().notes[t.id] || '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(word),
      );
  const matchRule = (t, k) =>
    !conf(k).keywords ||
    conf(k)
      .keywords.split(/[,，、]/)
      .filter((a) => a.trim())
      .some((a) => within(t, a.trim()));

  function pickSet() {
    const chosen = new Map(),
      counts = new Map(),
      u = S();
    const eligible = u.blocks.filter(
      (t) =>
        !has('less', t.id) &&
        visiblePaths(t).some(([k]) => !conf(k).hide && matchRule(t, k)) &&
        t.published <= Date.now(),
    );
    const fresh = eligible.filter((t) => age(t) === 0);
    const todayOnly = fresh.length > 0;
    const score = (t) =>
      (has('pins', t.id) ? 100 : 0) +
      (visiblePaths(t).some(([k]) => conf(k).keywords && matchRule(t, k)) ? 10 : 0) +
      (visiblePaths(t).length > 1 ? 2 : 0);
    const list = todayOnly ? fresh : eligible;
    const points = new Map(list.map((t) => [t, score(t)]));
    list.sort((a, b) => points.get(b) - points.get(a) || b.published - a.published);
    // Rotate publishers so a burst from one changelog cannot fill the first row.
    for (let round = 0; round < 3 && chosen.size < 12; round++) {
      for (const t of list) {
        const k = lead(t).id;
        if (chosen.has(t.id) || (counts.get(k) || 0) > round) continue;
        counts.set(k, (counts.get(k) || 0) + 1);
        chosen.set(t.id, chosen.size + 1);
        if (chosen.size === 12) break;
      }
    }
    return { chosen, todayOnly };
  }
  const authors = () => [
    ...new Set(
      data.blocks
        .filter((t) => visiblePaths(t).length)
        .map((t) => t.author)
        .filter(Boolean),
    ),
  ];
  const followed = () => (data.allAuthors ? authors() : data.follow);

  const sections = [
    ['picks', '今日精选'],
    ['all', '全部更新'],
    ['people', '人物与播客'],
    ['saved', '已收藏'],
  ];
  function filtered(v = pref()) {
    const picks = v.section === 'picks' ? pickSet().chosen : new Map();
    const reads = new Set(S().read);
    return S()
      .blocks.filter((t) => {
        if (v.section === 'saved' ? !has('saved', t.id) : !visiblePaths(t).length) return false;
        if (v.section === 'picks' && !picks.has(t.id)) return false;
        if (v.section === 'people' && (!t.author || (!S().allAuthors && !has('follow', t.author))))
          return false;
        return (
          (!v.who || t.author === v.who) &&
          (!v.source || visiblePaths(t).some(([k]) => v.source.split('|').includes(k))) &&
          (v.topic === '' || topics(t).includes(Number(v.topic))) &&
          (!v.type || v.type === t.kind) &&
          (!v.time || (age(t) >= 0 && age(t) < v.time)) &&
          (!v.unread || !reads.has(t.id)) &&
          within(t, v.q)
        );
      })
      .sort(
        (a, b) =>
          (v.sort === 'rank' ? (picks.get(a.id) || 100) - (picks.get(b.id) || 100) : 0) ||
          b.published - a.published,
      );
  }
  const mark = (k, big = false) => {
    const s = src(k);
    if (!s) return '';
    const sym = { hf: 'Bot', openai: 'BrainCircuit', pod: 'AudioLines', nvidia: 'Cpu', ieee: 'Bot' };
    const logo = { best: 'B', lp: 'L', fb: '𝕏', arxivAi: 'aX', arxivRo: 'aX', deepmind: 'G', hn: 'Y' };
    const sun = `<svg width="77%" height="77%" viewBox="0 0 24 24">${Array.from({ length: 12 }, (_, n) => `<path d="M12 12L${n % 2 ? 13 : 11} 1.8" stroke="white" stroke-width="2.2" stroke-linecap="round" transform="rotate(${n * 30} 12 12)"/>`).join('')}</svg>`;
    const git =
      '<svg width="80%" height="80%" viewBox="0 0 24 24" fill="white"><path d="M5 7 4 3l5 2a16 16 0 0 1 6 0l5-2-1 4c4 5 1 10-4 10l.5 4.9h-7l.2-2c-4 1-4-3-6-3 2-2 3 3 6 1l.4-.9C4 17 1 12 5 7"/></svg>';
    const o = k.startsWith('claude')
      ? sun
      : k === 'gh' || k === 'github'
        ? git
        : logo[k] || g(sym[k] || 'Rss', big ? 20 : 15);
    return `<i class="ix-mark ${big ? 'ix-lg' : ''}" style="background:${s.color}">${o}</i>`;
  };
  const when = (t) =>
    !t.published
      ? '时间未知'
      : t.time.startsWith(day())
        ? t.time.slice(11)
        : t.time.slice(5, 10).replace('-', '/');
  const chips = (t) =>
    !pref().showTags
      ? ''
      : `<span class="ix-tag" style="--tone:${tone[topics(t)[0]]}">${E(tags[topics(t)[0]])}</span>`;
  const fav = (t) =>
    mini(
      'save:' + t.id,
      'Bookmark',
      has('saved', t.id) ? '取消收藏' : '收藏',
      has('saved', t.id) ? 'marked' : '',
    );
  const channel = (t) =>
    !pref().showChannels || visiblePaths(t).length <= 1
      ? ''
      : act('read:' + t.id, visiblePaths(t).length + ' 个渠道', 'Layers3', 'ix-path');
  const dot = (t) => (has('read', t.id) ? '' : '<span class="ix-dot" title="未读"></span>');
  const srcTitle = (t) => E(t.author || lead(t).name);
  const byline = (t) =>
    `<span class="ix-by">${mark(lead(t).id)}<span class="ix-ellipsis">${srcTitle(t)}</span><span class="ix-time">·　${when(t)}</span></span>`;
  const title = (t) =>
    `<button class="ix-title ${has('read', t.id) ? 'dim' : ''}" type="button" data-ix="read:${t.id}">${E(t.title)}</button>`;
  const artOf = (t) => t.art || ['vision', 'dev', 'research', 'research', 'data', 'talk'][topics(t)[0]];
  function card(t, i) {
    return `<article class="ix-card panel"><button type="button" aria-label="阅读 ${E(t.title)}" class="ix-img" data-ix="read:${t.id}">${cover(['vision', 'dev', 'data'][i] || artOf(t))}</button>
 <div class="ix-cardbody"><div class="ix-flex">${byline(t)}${fav(t)}</div>${title(t)}
  <div class="ix-details">${chips(t)}${channel(t)}<span class="grow"></span>${dot(t)}</div></div></article>`;
  }
  function line(t) {
    return `<article class="ix-item">${mark(lead(t).id, true)}
 <div class="ix-lines"><div class="ix-name">${dot(t)}${title(t)}</div>
 <div class="ix-details"><span>${srcTitle(t)}</span><span>·</span><span>${when(t)}</span>${channel(t)}${S().req[t.id] ? '<span class="ix-too">已转需求</span>' : ''}${S().notes[t.id] ? g('SquarePen', 14) : ''}</div></div>
 <div class="ix-class">${chips(t)}</div>${fav(t)}</article>`;
  }

  function bar() {
    if (!ready || owner !== actor) return '';
    const v = pref(),
      u = S();
    return `<div class="ix-rail"><div class="cap apart">我的视图 ${mini('blankview', 'Plus', '新建视图')}</div>
 ${u.custom.map((c) => act('view:' + c.id, `<span class="clip">${E(c.name)}</span>`, 'LayoutList', 'nav shortcut ' + (v.view === c.id && u.pane === 'read' ? 'on' : ''))).join('')}
 ${tags
   .slice(0, 5)
   .map(
     (n, i) =>
       `<button class="nav shortcut ${v.topic === String(i) && !v.view && u.pane === 'read' ? 'on' : ''}" data-ix="topic:${i}"><span style="color:${tone[i]}">${g(topicIcon[i], 16)}</span>${n}</button>`,
   )
   .join('')}
 </div>`;
  }
  const sourceHead = () =>
    `${act('manage', '来源管理', 'Settings2', 'btn ix-manage')}${act('add', '添加来源', 'Plus', 'btn primary')}`;
  const head = (name, buttons) =>
    `<div class="ix-heading"><div class="ix-hgroup"><h1>${E(name)}</h1><span class="ix-private">${g('LockKeyhole', 13)}仅自己可见</span></div><div class="ix-tools">${buttons}</div></div>`;
  const chipsActive = (v) =>
    [
      [v.topic !== '' ? '专题 · ' + tags[v.topic] : '', 'topic'],
      [
        v.source
          ? v.source.includes('|')
            ? v.source.split('|').length + ' 个来源'
            : src(v.source)?.name
          : '',
        'source',
      ],
      [v.type, 'type'],
      [v.q ? '包含 ' + v.q : '', 'q'],
      [v.time ? '近 ' + v.time + ' 天' : '', 'time'],
      [v.who, 'who'],
    ].filter((q) => q[0]);
  const layouts = [
    ['digest', 'LayoutPanelTop', '图文速览'],
    ['list', 'List', '紧凑列表'],
    ['cols', 'Columns3', '专题分栏'],
  ];
  function view() {
    picN = 0;
    renderDay = day();
    if (!owner) owner = actor;
    if (!ready) {
      if (!reading && !problem) queueMicrotask(() => load(true));
      return `<div class="ix">${head('信息中心', '')}${problem ? notice() : empty('正在读取个人订阅…')}</div>`;
    }
    if (!nextCheck && !reading) checkLater(100);

    const u = S(),
      v = pref(),
      rs = filtered(),
      meta = u.custom.find((c) => c.id === v.view);
    if (u.pane === 'manage') return `<div class="ix">${notice()}${managePage()}</div>`;
    const titleText = meta?.name || (v.topic !== '' ? tags[v.topic] : '信息中心');
    const filters = chipsActive(v);
    const nav = sections
      .map(([k, n]) =>
        act(
          'section:' + k,
          n + (k === 'saved' && u.saved.length ? ' <small>' + u.saved.length + '</small>' : ''),
          '',
          'ix-tab ' + (v.section === k ? 'here' : ''),
        ),
      )
      .join('');
    const layoutMenu = layouts
      .map(([k, i, n]) => mini('layout:' + k, i, n, v.layout === k ? 'chosen' : ''))
      .join('');
    let groups = '';
    if (v.layout === 'cols' && rs.length) {
      const listOf = u.cols.filter((n) => rs.some((t) => topics(t).includes(n)));
      const sectionsByTopic = listOf.map((n, i) => {
        const list = rs.filter((t) => topics(t).includes(n));
        return `<section class="panel ix-col"><div class="ix-flex"><b style="--tone:${tone[n]}">${g(topicIcon[n])}${tags[n]}<small>${list.length}</small></b>${listOf.length > 1 ? mini('front:' + n, i ? 'ArrowLeft' : 'ArrowRight', i ? '将' + tags[n] + '前移' : '将' + tags[n] + '后移') : ''}</div>
    ${list
      .slice(0, u.qty)
      .map((t) => `<article>${title(t)}<div class="ix-flex">${byline(t)}${fav(t)}</div></article>`)
      .join(
        '',
      )}${list.length > u.qty ? act('load', '继续阅读', 'ChevronDown', 'ix-load') : ''}</section>`;
      });
      const lanes = Array.from({ length: 3 }, () => ({ height: 0, body: '' }));
      sectionsByTopic.forEach((html, i) => {
        const lane = lanes.reduce((a, b) => (a.height <= b.height ? a : b));
        lane.height += Math.min(u.qty, rs.filter((t) => topics(t).includes(listOf[i])).length) + 0.8;
        lane.body += html;
      });
      groups =
        '<div class="ix-cols">' +
        lanes
          .filter((x) => x.body)
          .map((x) => '<div class="ix-lane">' + x.body + '</div>')
          .join('') +
        '</div>';
    }
    const readIds = new Set(u.read);
    const first = v.layout === 'digest' ? rs.slice(0, v.count || 3) : [],
      rest = rs.slice(first.length, u.qty),
      short = v.section === 'picks',
      nUnread = rs.filter((t) => !readIds.has(t.id)).length;
    return `<div class="ix">${notice()}${head(titleText, sourceHead())}
 <div class="ix-menu"><nav class="ix-tabs">${nav}</nav><div class="ix-tools">
 ${mini('query', 'Search', '搜索信息')}${act('filter', '筛选' + (filters.length ? ' ' + filters.length : ''), 'SlidersHorizontal', 'quiet ix-filter')}
 <div class="ix-rule"></div><div class="ix-layout">${layoutMenu}</div></div></div>
 ${meta || filters.length ? `<div class="ix-tags">${act('home', '全部视图', 'ArrowLeft', 'ix-back')}${filters.map(([n, k]) => act('clear:' + k, E(n) + g('X', 13), '', 'ix-pill')).join('')}<span class="grow"></span>${act('viewadd', meta ? '编辑视图' : '保存视图', meta ? 'Pencil' : 'Plus', 'ix-link')}</div>` : ''}
 ${
   v.section === 'people'
     ? `<div class="ix-tags">${act('authors', '管理关注', 'Settings2', 'ix-link')}${followed()
         .slice(0, 10)
         .map((n, i) => act('author:' + i, E(n), '', 'ix-pill ' + (v.who === n ? 'here' : '')))
         .join('')}</div>`
     : ''
 }
 <div class="ix-toolbar"><div class="ix-details"><b>${short && v.layout !== 'cols' ? (pickSet().todayOnly ? day().slice(5).replace('-', ' 月 ') + ' 日　·　' : '最近更新　·　') : v.layout === 'cols' ? '去重后 ' : '共 '}${rs.length} 条</b><span>${nUnread} 条未读</span></div>
 <div class="ix-tools">${act('unread', '仅未读', '', 'ix-switch ' + (v.unread ? 'yes' : ''))}<div class="ix-rule"></div>
 ${act('sort', v.sort === 'rank' ? '推荐顺序' : '最新优先', 'ArrowDownWideNarrow', 'ix-sort')}
 ${mini('more', 'Ellipsis', '更多阅读操作')}</div></div>
 ${
   !rs.length
     ? `<div class="ix-empty panel">${g('Inbox', 30)}<h2>${v.section === 'saved' && !u.saved.length ? '还没有收藏' : pending() ? '正在更新来源' : v.section === 'people' ? '还没有匹配的人物动态' : '没有符合条件的内容'}</h2><p>${v.section === 'saved' && !u.saved.length ? '点击文章旁的书签即可收藏。' : pending() ? '完成后会自动显示。' : v.section === 'people' ? '从来源目录添加人物动态或播客，按人或节目关注。' : '试试清除筛选或查看全部更新。'}</p>${v.section === 'people' || !subs().length ? act('add', '添加来源', 'Plus', 'btn') : act('all', '查看全部更新', 'ArrowRight', 'btn')}</div>`
     : groups ||
       `${first.length ? `<div class="ix-cards">${first.map(card).join('')}</div>` : ''}${rest.length ? `<section class="ix-stream panel">${first.length ? `<div class="ix-listhead"><h2>${short ? '更多精选' : '更多更新'}</h2><span>${rs.length - first.length}</span><div class="grow"></div>${nUnread ? act('readall', '全部已读', 'CheckCheck', 'ix-back') : ''}</div>` : ''}${rest.map(line).join('')}${rs.length > u.qty ? act('load', '再看 ' + Math.min(rs.length - u.qty, 30) + ' 条', 'ChevronDown', 'ix-load') : ''}</section>` : ''}`
 }
 <div class="ix-end">${pending() ? '正在更新来源…' : subs().length + ' 个来源 · 北京时间'} ${act('about', '数据说明', '', 'ix-link')}</div></div>`;
  }
  const field = (name, label, value = '', attr = '') =>
    `<label>${label}<input type="text" name="${name}" value="${E(value)}" ${attr}></label>`;
  const choose = (name, label, arr, val) =>
    `<label>${label}<select name="${name}">${arr
      .map((x) => {
        const [id, n] = Array.isArray(x) ? x : [x, x];
        return `<option value="${E(id)}" ${String(val) === String(id) ? 'selected' : ''}>${E(n)}</option>`;
      })
      .join('')}</select></label>`;
  const check = (id, str, ok) =>
    `<label class="ix-check"><input type="checkbox" name="${id}" ${ok ? 'checked' : ''}>${E(str)}</label>`;
  const tip = (t) => `<p class="ix-tip">${t}</p>`;
  const stack = (...a) => `<div class="ix-form">${a.join('')}</div>`;
  const pop = (name, body, foot = '', submit = null, drawer = false) =>
    modal(
      name,
      body,
      foot,
      drawer,
      submit
        ? async (f) => {
            await submit(f);
            saveSoon();
          }
        : null,
    );
  const update = () => {
    dialog.close();
    render();
  };
  const nav = (o = {}) => {
    const { layout, count, showTags, showChannels } = pref();
    Object.assign(S(), {
      pane: 'read',
      qty: 30,
      prefs: { ...defaultView(), layout, count, showTags, showChannels, ...o },
    });
    update();
    window.scrollTo(0, 0);
  };
  const say = (s) => {
    update();
    tell(s);
  };
  const more = (id, n, i) => act(id, n, i, 'ix-action');
  const topicsMenu = tags.map((t, i) => [i, t]);
  function rules(f) {
    const source = subs()
      .filter((s) => f['src_' + s.id])
      .map((s) => s.id)
      .join('|');
    return { ...Object.fromEntries(Object.entries(f).filter(([k]) => !k.startsWith('src_'))), source };
  }
  function filterPanel(edit = false, fresh = false, init = pref()) {
    let v = { ...init };
    if (fresh) {
      v.view = '';
      v.section = 'all';
      v.who = '';
    }
    const meta = S().custom.find((c) => c.id === v.view);
    const form = stack(
      edit
        ? field(
            'name',
            '视图名称',
            meta?.name || '',
            'placeholder="例如，机器人周读" maxlength="22" required autofocus',
          )
        : '',
      `<div class="ix-pair">${choose('section', '阅读范围', sections, v.section)}${choose('topic', '专题', [['', '所有专题'], ...topicsMenu], v.topic)}</div>`,
      field('q', '关键词', v.q, 'maxlength="250" placeholder="多个词以空格隔开，同时匹配"'),
      `<details class="ix-srcset"><summary>来源范围 <span id="ix-sourcecount"></span></summary><div>${subs()
        .map((s) => check('src_' + s.id, s.name, v.source.split('|').includes(s.id)))
        .join('')}</div></details>`,
      `<div class="ix-pair">${choose('type', '类型', [['', '所有类型'], ...new Set(S().blocks.map((t) => t.kind))], v.type)}${choose(
        'time',
        '时间范围',
        [
          [0, '不限时间'],
          [1, '今天'],
          [7, '近 7 天'],
          [30, '近 30 天'],
        ],
        v.time,
      )}</div>`,
      `<div class="ix-pair">${choose(
        'layout',
        '阅读布局',
        layouts.map(([k, i, n]) => [k, n]),
        v.layout,
      )}${choose(
        'sort',
        '排序',
        [
          ['rank', '推荐顺序'],
          ['time', '最新优先'],
        ],
        v.sort,
      )}</div>`,
      check('unread', '仅显示未读', v.unread),
      `<div class="ix-flex"><span class="note" id="ix-hits"></span>${edit && meta ? act('delview:' + meta.id, '删除视图', 'Trash2', 'ix-red') : ''}</div>`,
    );
    const parse = (f) => ({
      ...v,
      ...rules(f),
      who: f.section === 'people' ? v.who : '',
      time: +f.time,
      unread: !!f.unread,
    });
    pop(
      edit ? (meta ? '编辑视图' : '新建视图') : '筛选信息',
      form,
      (edit ? '' : act('reset', '清空条件', '', 'quiet') + act('filterSave', '另存视图', 'Plus')) +
        end(edit ? '保存视图' : '应用筛选'),
      (f) => {
        const q = parse(f);
        if (edit) {
          if (!meta && S().custom.length >= 40) throw Error('最多可保存 40 个视图。');
          if (!f.name) throw Error('请输入视图名称');
          q.view = meta?.id || key();
          const data = { id: q.view, name: f.name, q, cols: [...S().cols] };
          if (meta) Object.assign(meta, data);
          else S().custom.unshift(data);
        }
        nav(q);
      },
      true,
    );
    const h = () => {
      const rule = parse(Object.fromEntries(new FormData($('f'))));
      $('ix-hits').textContent = '当前匹配 ' + filtered(rule).length + ' 条';
      $('ix-sourcecount').textContent = rule.source
        ? '已选 ' + rule.source.split('|').length + ' 个，匹配任一'
        : '全部来源 · 可多选';
    };
    $('f').oninput = h;
    h();
  }
  function details(t) {
    const u = S(),
      id = t.id,
      p = visiblePaths(t);
    if (!has('read', id)) {
      u.read.push(id);
      u.unreadIds = u.unreadIds.filter((x) => x !== id);
      render();
    }
    const sources = (p.length ? p : t.paths)
      .map(
        ([k, address]) =>
          `<div class="ix-origin">${mark(k)}<div class="grow"><b>${E(src(k).name)}</b><div class="small">${E(new URL(address).hostname)}</div></div>${link(address, t.kind === '播客' ? '节目主页' : '查看链接')}</div>`,
      )
      .join('');
    pop(
      '内容详情',
      stack(
        `<div class="ix-flex">${byline(t)}${fav(t)}</div>`,
        `<h2 class="title">${E(t.title)}</h2>`,
        t.orig !== t.title ? `<p class="note">${E(t.orig)}</p>` : '',
        `<div class="ix-details">${topics(t)
          .map((i) => act('topic:' + i, tags[i], '', 'ix-pill'))
          .join('')}<span>${E(t.time)} · 北京时间</span></div>`,
        `<div class="ix-art">${cover(artOf(t))}</div>`,
        t.desc ? `<p class="ix-text">${E(t.desc)}</p>` : '',
        `<div class="ix-flex"><h3>来源与收录</h3><span class="small">${p.length > 1 ? '按原文链接合并，只计一条' : t.kind === '播客' ? '按节目和单集 GUID 区分' : E(t.kind)}</span></div><div class="panel">${sources}</div>`,
        t.guid ? `<span class="small">原始标识　${E(t.guid)}</span>` : '',
        `<label>私人笔记<textarea id="ix-note" maxlength="4000" rows="3" placeholder="记下值得跟进的想法…">${E(u.notes[id] || '')}</textarea></label>`,
        `<div class="ix-flex">${act('unreadOne:' + id, '标为未读', 'Mail', 'ix-back')}${act('pin:' + id, has('pins', id) ? '取消优先' : '优先推荐', 'Star', 'ix-back')}${act('less:' + id, has('less', id) ? '恢复精选资格' : '从精选隐藏', 'EyeOff', 'ix-back')}</div>`,
      ),
      link(url(t), t.kind === '播客' ? '节目主页' : '打开原文', 'btn') +
        act('convert:' + id, u.req[id] ? '查看需求' : '转为需求', 'Inbox', 'btn primary'),
      null,
      true,
    );
    $('ix-note').oninput = (e) => {
      u.notes[id] = e.target.value;
      saveSoon(600);
    };
  }
  function convert(t) {
    const h = S();
    if (h.req[t.id] || db.requests.some((r) => r.id === 'news' + t.id)) {
      const r = db.requests.find((r) => r.id === (h.req[t.id] || 'news' + t.id));
      if (r) {
        dialog.close();
        pool = r.state;
        go(2);
        return handle('ask:' + r.id);
      }
      delete h.req[t.id];
    }
    pop(
      '转为个人需求',
      stack(
        tip('仅写入当前账号的个人需求池。原文链接将随备注保留，笔记由你决定是否带入。'),
        field('name', '需求名称', t.title.slice(0, 90), 'maxlength="90" required'),
        choose(
          'prio',
          '优先级',
          [
            [0, '高'],
            [1, '中'],
            [2, '低'],
          ],
          1,
        ),
        `<label>跟进说明<textarea rows="4" name="details" placeholder="下一步要验证什么？"></textarea></label>`,
        h.notes[t.id] ? check('withNotes', '附上我的笔记', false) : '',
        `<div class="small">${E(url(t))}</div>`,
      ),
      end('加入需求池', 'read:' + t.id),
      async (f) => {
        if (!f.name) throw Error('请先填写需求名称。');
        const id = 'news' + t.id;
        await mutate((d) =>
          d.requests.unshift({
            id,
            name: f.name,
            notes: [f.details, f.withNotes ? h.notes[t.id] : '', url(t)].filter(Boolean).join('\n'),
            source: lead(t).name,
            state: 0,
            priority: +f.prio,
            project: '',
            d: today(),
          }),
        );
        h.req[t.id] = id;
        dialog.close();
        pool = 0;
        go(2);
        tell('已加入个人需求池');
      },
    );
  }
  function state(s) {
    const a = conf(s.id);
    return a.gone
      ? '已清除'
      : a.stopped
        ? '已取消'
        : a.paused
          ? '已暂停'
          : a.error
            ? '待核对'
            : a.wait
              ? '待接入'
              : a.hide
                ? '仅专题'
                : '已订阅';
  }
  const forSrc = (k) => S().blocks.filter((t) => t.paths.some(([id]) => id === k));
  function managePage() {
    const u = S(),
      ls = subs(),
      active = u.mgr;
    const choices = ['全部', '参与精选', '仅专题', '已停止', '待核对'];
    const matches = (s, n) =>
      n === '全部' ||
      (n === '参与精选'
        ? state(s) === '已订阅'
        : n === '已暂停' || n === '已停止'
          ? ['已暂停', '已取消', '已清除'].includes(state(s))
          : n === '待核对'
            ? ['待核对', '待接入'].includes(state(s))
            : state(s) === n);
    const rs = ls.filter(
      (s) =>
        matches(s, active) &&
        (s.name + ' ' + s.url + ' ' + s.sub).toLowerCase().includes(u.sq.toLowerCase()),
    );
    return `${head('来源管理', act('back', '返回阅读', 'ArrowLeft', 'btn') + act('add', '添加来源', 'Plus', 'btn primary'))}
   <div class="ix-menu"><nav class="ix-tabs">${choices.map((n) => act('mg:' + n, n + ' <small>' + ls.filter((s) => matches(s, n)).length + '</small>', '', 'ix-tab ' + (active === n ? 'here' : ''))).join('')}</nav>
    <div class="ix-tools">${mini('smatch', 'Search', '搜索来源')}${act('opml', '导入导出', 'ArrowUpRight', 'quiet')}</div></div>
   <div class="ix-toolbar"><span class="note">${u.sq ? act('unsq', E(u.sq) + g('X'), '', 'ix-pill') : pending() ? '正在更新来源…' : '最近检查 · ' + (stamp(Math.max(0, ...Object.values(u.sources).map((a) => a.checked || 0))) || '等待首次更新')}</span>${act('sync', '立即更新', 'RefreshCw', 'ix-link')}</div>
   <section class="panel ix-source">${
     rs
       .map((s) => {
         const k = s.id,
           a = conf(k),
           n = state(s);
         return `<div class="ix-srow">${mark(k, true)}<button class="ix-sname" data-ix="edit:${k}"><b>${E(s.name)}</b><span>${s.type} · ${tags[a.topic]} · ${a.gone ? 0 : forSrc(k).length} 条</span></button>
    <span class="ix-rate">${a.error ? '保留上次结果' : a.stopped ? '已停止更新' : a.wait ? '暂不抓取' : a.paused ? '暂停更新' : s.type === 'XML' ? '单次导入' : a.freq}</span><span class="ix-badge ${a.error || a.wait ? 'warn' : a.paused ? 'off' : ''}">${n}</span>
    <div class="ix-tools">${mini('show:' + k, 'List', '阅读 ' + s.name)}${mini('tog:' + k, a.paused ? 'Play' : 'Pause', (a.paused ? '恢复 ' : '暂停 ') + s.name)}${mini('edit:' + k, 'Settings2', '设置 ' + s.name)}</div></div>`;
       })
       .join('') || '<div class="ix-empty">没有匹配的来源</div>'
   }</section>
   <div class="ix-end">${act('about', '数据说明', '', 'ix-link')}</div>`;
  }
  function add() {
    const choices = S()
      .list.filter((s) => s.type !== 'XML')
      .filter((s) => !conf(s.id) || conf(s.id).gone || conf(s.id).stopped);
    pop(
      '添加来源',
      stack(
        field('addr', '订阅地址', '', 'placeholder="粘贴 RSS 或 Atom 网址" autofocus required'),
        `<div class="ix-flex">${act('opml', '导入 OPML', 'Upload', 'ix-link')}${act('local', '读取本地订阅文件', 'FileText', 'ix-link')}</div>`,
        tip(
          '可直接订阅目录内来源与 GitHub Releases Atom。其他公开地址先登记为待接入。请勿填入带有密钥的私有链接。',
        ),
        `<div class="ix-flex"><h3>从来源目录选择</h3><span class="small">${choices.length} 个可添加</span></div>`,
        `<div class="panel">${choices.map((s) => `<button type="button" data-ix="edit:${s.id}" class="ix-origin">${mark(s.id)}<div class="grow"><b>${E(s.name)}</b><div class="small">${E(s.sub)}</div></div>${g('ChevronRight')}</button>`).join('') || '<p class="ix-empty">已全部添加</p>'}</div>`,
      ),
      end('预览来源'),
      (f) => {
        const url = validUrl(f.addr);
        if (!url) throw Error('请输入公开的 HTTPS 订阅地址，不能包含账号或密码。');
        const old = S().list.find((s) => validUrl(s.url) === url);
        if (old && conf(old.id) && !conf(old.id).gone && !conf(old.id).stopped)
          throw Error('已经订阅，请在来源管理中调整。');

        return preview(old || temp(url));
      },
      true,
    );
  }
  const validUrl = (z) => {
    try {
      const a = new URL(z);
      if (
        a.href.length > 1500 ||
        a.port ||
        !a.hostname.includes('.') ||
        !/[a-z]{2,}$/i.test(a.hostname) ||
        /(^|\.)(localhost|internal|home|local|test|invalid|lan|intranet|arpa)$/i.test(a.hostname) ||
        a.protocol !== 'https:' ||
        a.username ||
        a.password ||
        a.hostname === 'localhost' ||
        /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|169\.254\.|\[)/.test(a.hostname)
      )
        return '';
      a.hash = '';
      return a.href;
    } catch {
      return '';
    }
  };
  const temp = (url, name) => ({
    id: 's' + key(),
    name: (name || new URL(url).hostname).slice(0, 60),
    url,
    sub: '自定义',
    color: '#6153dd',
    type: 'RSS',
    topic: 0,
    tip: '未验证的链接仅保存为待接入。',
  });

  async function preview(s) {
    if ((conf(s.id) && !conf(s.id).gone) || s.type === 'XML') return edit(s);
    pop('预览来源', tip('正在读取 ' + E(s.name) + '…'), act('dismiss', '取消'));
    const current = $('f');
    let response,
      warning = '';
    try {
      response = await post({ op: 'preview', url: s.url });
    } catch (e) {
      warning = e.message;
    }
    if (!dialog.open || current !== $('f')) return;
    if (response) tickets[s.id] = response.ticket;
    return edit(s, null, response?.items, warning);
  }

  function edit(s, localRows = null, previewItems = null, warning = '') {
    const k = s.id,
      u = S(),
      c = conf(k),
      a = c && !c.gone ? c : null,
      items = localRows || previewItems || forSrc(k),
      wait = a ? !!a.wait : warning.includes('尚未通过校验');
    pop(
      a ? '来源设置' : '预览来源',
      stack(
        `<div class="ix-origin">${a || src(k) ? mark(k, true) : g('Rss', 22)}<div class="grow"><h2>${E(s.name)}</h2><div class="small">${E(s.url)}</div></div></div>`,
        a?.error || warning
          ? tip(E(a?.error || warning) + (a ? act('sync:' + k, '重新检查', 'RefreshCw', 'ix-link') : ''))
          : '',
        a?.checked
          ? tip(
              '最近检查 ' +
                stamp(a.checked) +
                '　最近成功 ' +
                (stamp(a.success) || '暂无') +
                (!a.paused && a.next ? '<br>下次更新 ' + stamp(a.next) : ''),
            )
          : '',
        field('name', '来源名称', s.name, 'required maxlength="60"'),
        `<div class="ix-pair">${choose('topic', '归入专题', topicsMenu, a?.topic ?? s.topic)}${choose('freq', '更新频率', s.type === 'XML' ? ['手动'] : ['每小时', '每 2 小时', '每 6 小时', '每日', '手动'], a?.freq || '每 2 小时')}</div>`,
        choose(
          'range',
          '首页展示',
          [
            ['show', '允许进入今日精选'],
            ['hide', '仅在专题与全部更新中显示'],
          ],
          (a?.stopped ? a.beforeHide : a?.hide) ||
            (!a && ['arxivAi', 'arxivRo', 'github', 'fb', 'pod'].includes(k))
            ? 'hide'
            : 'show',
        ),
        field(
          'kw',
          '精选关键词',
          a?.keywords || '',
          'maxlength="240" placeholder="留空不限制，多个词用逗号分隔"',
        ),
        tip(
          E(s.tip || '按原文链接保存。') +
            (items.length ? '<br>最新发布于 ' + E(items[0].time) + '（北京时间）' : ''),
        ),
        `<h3>${wait ? '等待接入' : '内容预览 · ' + Math.min(5, items.length) + ' 条'}</h3>
    <div>${
      items
        .slice(0, 5)
        .map((t, i) => `<p class="ix-preview"><span>${i + 1}</span>${E(t.title)}</p>`)
        .join('') || '<p class="note">暂时没有可预览的内容。保存后可在来源管理中查看。</p>'
    }</div>`,
        a
          ? `<div class="ix-flex">${act('tog:' + k, a.paused ? '恢复更新' : '暂停更新', a.paused ? 'Play' : 'Pause', 'ix-back')}${act('remove:' + k, '取消订阅', 'Archive', 'ix-red')}</div>`
          : '',
      ),
      end(
        a?.stopped ? '重新订阅' : a ? '保存设置' : wait ? '保存为待接入' : '确认订阅',
        a ? 'dismiss' : 'add',
      ),
      (f) => {
        if (!c && subs().length >= 50) throw Error('最多可管理 50 个来源。');
        if (localRows && local) throw Error('请等待上次导入完成。');
        if (!f.name) throw Error('请输入来源名称。');
        if (!src(k)) u.list.push(s);
        s.name = f.name;
        s.topic = +f.topic;
        if (localRows)
          local = {
            id: k,
            items: localRows.map((t) => ({ title: t.title, url: t.paths[0][1], date: t.date })),
          };

        u.sources[k] = {
          ...a,
          gone: false,
          stopped: false,
          paused: a?.stopped ? false : !!a?.paused,
          wait,
          hide: f.range === 'hide',
          keywords: f.kw,
          topic: +f.topic,
          freq: f.freq,
        };
        u.sq = '';
        u.mgr = '全部';
        u.pane = 'manage';
        say(a ? '设置已保存' : wait ? '已加入待接入列表' : '已加入订阅');
      },
      true,
    );
  }
  function files(opml) {
    pop(
      opml ? '导入与导出' : '本地订阅预览',
      stack(
        tip(
          opml
            ? 'OPML 只迁移网址型 RSS 与 Atom 订阅，不含 JSON 和本地文件。导入会按网址排重，保留现有设置。支持本地读取小于 2 MB 的文件。'
            : '选择 RSS 或 Atom 文件，最多导入 50 个有标题和公开链接的条目。确认后仅将标题、链接和时间保存到个人云端。',
        ),
        `<label>选择${opml ? ' OPML' : ' XML'} 文件<input type="file" id="ix-file" accept="${opml ? '.xml,.opml' : '.xml,.rss,.atom'}"></label>`,
        opml
          ? act('export', '导出 OPML 清单', 'Download') + act('prefs', '导出规则与阅读记录', 'FileJson')
          : '',
        `<p id="ix-msg" class="note"></p>`,
      ),
      act('dismiss', '关闭'),
    );
    $('ix-file').onchange = async (e) => {
      try {
        const f = e.target.files[0];
        if (!f) return;
        if (f.size > 2 * 1024 * 1024) throw Error('文件过大，请选择 2 MB 以下的文件。');
        const str = await f.text();
        if (/<!DOCTYPE|<!ENTITY/i.test(str)) throw Error('不支持带有外部声明的文件。');
        const xml = new DOMParser().parseFromString(str, 'application/xml');
        if (xml.querySelector('parsererror')) throw Error('XML 无法解析，请检查文件。');
        if (opml) {
          const nodes = [...xml.querySelectorAll('outline[xmlUrl]')],
            ready = new Map(),
            bad = [];
          for (const q of nodes) {
            const url = validUrl(q.getAttribute('xmlUrl')),
              s = S().list.find((a) => validUrl(a.url) === url);
            if (!url) {
              bad.push(q);
              continue;
            }
            if (s && conf(s.id) && !conf(s.id).gone) continue;
            ready.set(
              url,
              s || temp(url, (q.getAttribute('title') || q.getAttribute('text') || '').slice(0, 60)),
            );
          }
          const ls = [...ready.values()];
          if (ls.filter((s) => !conf(s.id)).length + subs().length > 50)
            throw Error('超过 50 个来源的上限，请精简后再导入。');
          pop(
            '核对导入清单',
            stack(
              tip(
                `新增 ${ls.length} 个，重复 ${nodes.length - bad.length - ls.length} 个，暂缓或无效 ${bad.length} 个。仅登记到专题。`,
              ),
              ...ls.map(
                (s) =>
                  `<p>${E(s.name)} <span class="small">${catalog.some((t) => t.id === s.id) ? '目录来源' : '自定义'}</span></p>`,
              ),
            ),
            ls.length ? end('确认导入') : act('dismiss', '关闭'),
            () => {
              for (const s of ls) {
                if (!src(s.id)) S().list.push(s);
                S().sources[s.id] = {
                  hide: true,
                  wait: !forSrc(s.id).length,
                  topic: s.topic,
                  freq: '每日',
                  keywords: '',
                };
              }
              S().pane = 'manage';
              S().mgr = '全部';
              S().sq = '';
              say('已导入 ' + ls.length + ' 个来源');
            },
          );
        } else {
          const nodes = [...xml.querySelectorAll('entry,item')],
            feed = xml.querySelector('channel,feed');
          if (!feed || !nodes.length) throw Error('没有找到 RSS 或 Atom 条目。');
          const fileName = feed.querySelector('title')?.textContent?.trim().slice(0, 50) || '本地快照';
          const s = {
            id: 's' + key(),
            name: fileName,
            url: '本地文件 · ' + f.name,
            type: 'XML',
            topic: 1,
            color: '#554bd5',
            tip: '仅导入条目的标题、网址和日期，不自动更新。',
          };
          const rows = new Map();
          for (const n of nodes) {
            const tag = n.querySelector('link[rel="alternate"],link'),
              title = n.querySelector('title')?.textContent.trim().slice(0, 180),
              address = validUrl(tag?.getAttribute('href') || tag?.textContent.trim());
            if (!title || !address) continue;
            const d = Date.parse(n.querySelector('pubDate,updated,published')?.textContent);
            const time = Number.isFinite(d)
              ? new Date(d + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' ')
              : '时间未知';
            rows.set(address, {
              id: key(),
              date: Number.isFinite(d) ? new Date(d).toISOString() : null,
              title,
              orig: title,
              paths: [[s.id, address]],
              topics: [],
              kind: '文章',
              time,
            });
            if (rows.size === 50) break;
          }
          if (!rows.size) throw Error('没有带有标题和公开 HTTPS 链接的条目。');
          edit(s, [...rows.values()]);
        }
      } catch (err) {
        $('error').textContent = err.message;
      }
    };
  }
  function downloadConfig(isXML) {
    const u = S(),
      a = document.createElement('a');
    const payload = isXML
      ? '<?xml version="1.0" encoding="UTF-8"?><opml version="2.0"><head><title>Orbit</title></head><body>' +
        subs()
          .filter((s) => s.type !== 'JSON' && !conf(s.id).stopped && !conf(s.id).gone && validUrl(s.url))
          .map(
            (s) => `<outline type="rss" text="${E(s.name)}" title="${E(s.name)}" xmlUrl="${E(s.url)}"/>`,
          )
          .join('') +
        '</body></opml>'
      : JSON.stringify(
          { ...u, blocks: u.blocks.filter((t) => visiblePaths(t).length || has('saved', t.id)) },
          null,
          2,
        );
    a.href = URL.createObjectURL(
      new Blob([payload], { type: isXML ? 'application/xml' : 'application/json' }),
    );
    a.download = isXML ? 'Orbit-订阅清单.opml' : 'Orbit-个人阅读记录.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function about() {
    pop(
      '信息中心说明',
      stack(
        '<p>订阅、阅读记录、收藏和笔记只在当前账号内同步。转成需求后，可以在个人需求池继续跟进。</p>',
        '<p>今日精选按北京时间更新，每天最多 12 条，每个来源最多 3 条。优先展示你标注的内容、命中来源关键词和被多个渠道收录的文章。今天没有更新时展示最近内容。</p>',
        '<p>首次收录超过 24 小时的文章默认已读。普通历史保留近 90 天每源最多 160 条，低频来源保留最近 5 条。收藏和笔记单独保留。</p>',
        '<p>标题和摘要来自公开来源，封面为示意图。目录之外的地址需要核验后才能自动抓取。</p>',
      ),
      act('dismiss', '知道了'),
    );
  }
  function onAction(value) {
    const [a, id] = value.split(':'),
      u = S(),
      v = pref(),
      t = row(id),
      s = src(id),
      c = conf(id);
    switch (a) {
      case 'dismiss':
        return dialog.close();
      case 'reload':
        return reload();
      case 'retry':
        problem = '';
        return persist();
      case 'sync':
        return sync(id);
      case 'pin':
        if (!has('pins', id) && u.pins.length >= 100) return tell('最多优先标注 100 条。');
        flip('pins', id);
        if (has('pins', id) && has('less', id)) flip('less', id);
        break;
      case 'about':
        return about();
      case 'section':
        return nav({
          section: id,
          sort: id === 'picks' ? 'rank' : 'time',
          layout: id === 'picks' ? 'digest' : 'list',
        });
      case 'reset':
      case 'all':
        return nav({ section: 'all', sort: 'time' });
      case 'home':
        return nav(defaultView());
      case 'layout':
        v.layout = id;
        break;
      case 'sort':
        v.sort = v.sort === 'rank' ? 'time' : 'rank';
        break;
      case 'load':
        u.qty += 30;
        break;
      case 'unread':
        v.unread = !v.unread;
        break;
      case 'topic':
        return nav({ section: 'all', topic: id, sort: 'time' });
      case 'clear':
        v[id] = id === 'time' ? 0 : '';
        v.view = '';
        break;
      case 'view': {
        const x = u.custom.find((q) => q.id === id);
        u.cols = x.cols.slice();
        return nav({ ...x.q });
      }
      case 'front': {
        const rs = filtered(),
          arr = u.cols.filter((n) => rs.some((t) => topics(t).includes(n))),
          i = arr.indexOf(+id),
          j = u.cols.indexOf(+id),
          k = u.cols.indexOf(arr[i ? i - 1 : 1]);
        [u.cols[j], u.cols[k]] = [u.cols[k], u.cols[j]];
        break;
      }
      case 'viewadd':
        return filterPanel(true, false);
      case 'blankview':
        return filterPanel(true, true);
      case 'filter':
        return filterPanel();
      case 'filterSave': {
        const f = Object.fromEntries(new FormData($('f')));
        return filterPanel(true, false, {
          ...v,
          ...rules(f),
          time: +f.time,
          unread: !!f.unread,
          view: '',
          who: f.section === 'people' ? v.who : '',
        });
      }
      case 'delview':
        u.custom = u.custom.filter((q) => q.id !== id);
        return nav();
      case 'author':
        v.who = v.who === followed()[+id] ? '' : followed()[+id];
        break;
      case 'authors': {
        const people = [...new Set([...u.follow, ...authors()])].slice(0, 300);
        return pop(
          '管理关注',
          stack(
            tip('关注仅影响当前栏目。勾选全部会自动包含新加入的人物和节目。'),
            ...people.map((n, i) => check('p' + i, n, u.allAuthors || u.follow.includes(n))),
          ),
          end('保存关注'),
          (f) => {
            u.follow = people.filter((n, i) => f['p' + i]);
            u.allAuthors = u.follow.length === people.length;
            v.who = '';
            update();
          },
        );
      }
      case 'query':
      case 'smatch': {
        const sm = a === 'smatch';
        return pop(
          sm ? '搜索来源' : '搜索信息',
          stack(
            field(
              'term',
              sm ? '来源名称或地址' : '标题、来源、专题或笔记',
              sm ? u.sq : v.q,
              'autofocus maxlength="250"',
            ),
            sm
              ? ''
              : choose(
                  'where',
                  '查找范围',
                  [
                    ['all', '全部更新'],
                    ['saved', '已收藏'],
                    ['picks', '今日精选'],
                    ['people', '人物与播客'],
                  ],
                  'all',
                ),
          ),
          end('搜索'),
          (f) => {
            if (sm) {
              u.sq = f.term;
              u.mgr = '全部';
              update();
            } else nav({ section: f.where, q: f.term, layout: 'list' });
          },
        );
      }
      case 'read':
        return details(t);
      case 'save':
        if (!has('saved', id) && u.saved.length >= 1500) return tell('最多收藏 1500 条。');
        flip('saved', id);
        if (dialog.open) {
          details(t);
          render();
          return;
        }
        break;
      case 'unreadOne':
        if (has('read', id)) flip('read', id);
        if (!has('unreadIds', id)) u.unreadIds.push(id);
        break;
      case 'less':
        flip('less', id);
        return say(has('less', id) ? '已隐藏，仍可从全部更新恢复' : '已恢复精选资格');
      case 'convert':
        return convert(t);
      case 'customize':
        return pop(
          '自定义布局',
          stack(
            choose(
              'layout',
              '阅读布局',
              layouts.map(([k, i, n]) => [k, n]),
              v.layout,
            ),
            choose(
              'count',
              '图文速览的头图数量',
              [
                [3, '3 张'],
                [6, '6 张'],
                [9, '9 张'],
              ],
              v.count,
            ),
            check('tags', '展示专题标签', v.showTags),
            check('channels', '展示重复收录渠道数', v.showChannels),
            tip('分栏模式中，可以用每列标题旁的箭头调整前后顺序。保存视图时会一并记住显示方式。'),
          ),
          end('应用布局'),
          (f) => {
            Object.assign(v, {
              layout: f.layout,
              count: +f.count,
              showTags: !!f.tags,
              showChannels: !!f.channels,
            });
            update();
          },
        );
      case 'more':
        return pop(
          '阅读选项',
          stack(
            more('customize', '自定义布局', 'LayoutGrid'),
            more('viewadd', v.view ? '编辑视图' : '保存为视图', 'LayoutList'),
            more('readall', '将当前结果标为已读', 'CheckCheck'),
            more('opml', '导入导出', 'Download'),
            more('about', '数据说明', 'FileText'),
          ),
        );
      case 'readall': {
        const readIds = new Set(u.read);
        const rows = filtered().filter((t) => !readIds.has(t.id));
        return pop(
          '全部已读',
          tip(`将匹配当前条件的 ${rows.length} 条未读内容标为已读，包含列表中未展开的结果。`),
          end('确认已读'),
          () => {
            const ids = new Set(rows.map((t) => t.id));
            u.read.push(...ids);
            u.unreadIds = u.unreadIds.filter((k) => !ids.has(k));
            say('已标为已读');
          },
        );
      }
      case 'manage':
        u.pane = 'manage';
        u.sq = '';
        u.mgr = '全部';
        window.scrollTo(0, 0);
        break;
      case 'back':
        u.pane = 'read';
        break;
      case 'mg':
        u.mgr = id;
        break;
      case 'unsq':
        u.sq = '';
        break;
      case 'edit':
        return preview(s);
      case 'add':
        return add();

      case 'show':
        return nav({ section: 'all', source: id, sort: 'time', layout: 'list' });
      case 'tog':
        if (c.gone) return preview(s);
        if (c.stopped) {
          c.stopped = false;
          c.hide = !!c.beforeHide;
        }
        c.paused = !c.paused;
        return say(c.paused ? '已暂停，历史仍可查看' : '已恢复更新设置');
      case 'remove':
        return pop(
          '取消订阅',
          stack(
            tip('默认停止后续更新并移出精选。保留的记录仍在全部更新中，想继续跟踪可恢复。'),
            check('clear', '同时清除本来源的非收藏历史', false),
          ),
          end('确认取消', 'edit:' + id),
          (f) => {
            const stop = () => {
              c.beforeHide = c.hide;
              c.stopped = true;
              c.paused = true;
              c.hide = true;
              u.mgr = '全部';
            };
            if (!f.clear) {
              stop();
              say('已停止订阅，历史已保留');
              return;
            }
            pop(
              '确认清除历史',
              tip(
                '将从阅读列表移除此来源的历史，保留收藏和其他渠道的副本。已保存的笔记和关联需求会保留。此操作无法撤销。',
              ),
              end('确认清除', 'edit:' + id),
              () => {
                stop();
                c.gone = true;
                say('已清除来源历史，收藏仍保留');
              },
            );
          },
        );

      case 'export':
        return downloadConfig(true);
      case 'prefs':
        return downloadConfig(false);
      case 'opml':
        return files(true);
      case 'local':
        return files(false);
    }
    update();
  }
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-ix]');
    if (!b || !active() || pendingSave || loading) return;
    ev.preventDefault();
    document.body.classList.remove('opened');
    try {
      await onAction(b.dataset.ix);
      if (!problem) saveSoon();
    } catch (err) {
      if (dialog.open) $('error').textContent = err.message;
      else tell(err.message);
    }
  });
  return {
    bar,
    view,
    status,
    search: () => {
      if (ready) onAction(data.pane === 'manage' ? 'smatch' : 'query');
    },
  };
}

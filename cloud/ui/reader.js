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
  const allowedReader = value => {
    const op=value.split(':')[0];
    if (!canUse(6)) return false;
    if (op==='convert')return canUse(6,2)&&canUse(2,2);
    if (['export','opml','prefs'].includes(op)) return extra(0);
    return canUse(6,2) || ['read','dismiss','reload','section','all','home','layout','sort','load','topic','clear','view','front','filter','author','query','smatch','group','collapse','return','about','resume','back','more','reset','reveal','unread'].includes(op);
  };
  const act = (id, label, ic = '', cls = 'btn', hint = '') =>
    !allowedReader(id)?'':`<button type="button" data-ix="${E(id)}" class="${cls}"${hint ? ' title="' + E(hint) + '" aria-label="' + E(hint) + '"' : ''}>${ic ? g(ic) : ''}${label}</button>`;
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
    later: [],
    interests: ReaderPolicy.interests,
    collapse: true,
    calendar: false,
    layouts: {},
    positions: {},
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
    feedSeq = -1,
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
        : !canUse(6,2)
          ? L('仅查看 · 不保存阅读记录', 'Read only · Progress is not saved')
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
    if(!canUse(6,2))return false;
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
  function hydrate(res, manual = false) {
    const hadItems = data.blocks.some((t) => !t.explore);
    const previousIds = new Set(data.blocks.map((t) => t.id));
    if (!hadItems || manual || allowNext || data.pane === 'manage' || !ready) held.clear();
    else if (!pending() && active() && window.scrollY > 80) {
      for (const t of res.blocks)
        if (!t.explore && !previousIds.has(t.id) && t.published <= Date.now()) held.add(t.id);
    }
    allowNext = false;

    const list = new Map(structuredClone(catalog).map((s) => [s.id, s]));
    for (const s of res.list) list.set(s.id, s);
    const current = new Set(res.blocks.map((t) => t.id));
    for (const id of held) if (!current.has(id)) held.delete(id);

    const fields = { ...defaults(), ...res.state };
    for (const k of ['read', 'unreadIds', 'saved', 'later', 'less', 'pins'])
      fields[k] = fields[k].filter((id) => current.has(id));
    const read = new Set(fields.read),
      unread = new Set(fields.unreadIds);
    for (const t of res.blocks) if (t.historical && !unread.has(t.id)) read.add(t.id);
    fields.read = [...read];
    Object.assign(data, fields, { list: [...list.values()], sources: res.sources, blocks: res.blocks });
    seq = res.seq;
    feedSeq = res.feedSeq ?? -1;
    version = res.version;
    previous = snapshot();
    ready = true;
    problem = '';
  }
  async function load(force = false) {
    if (reading || !canUse(6)) return;
    if (!force && (!active() || document.hidden || problem)) return checkLater();
    if (!force && (dialog.open || saving || dirty())) return checkLater(3500);
    reading = true;
    const uid = owner,
      at = version;
    try {
      const cursor = ready && !force && feedSeq >= 0 ? '&feed=' + feedSeq + '&version=' + at : '';
      let res = await api('reader?since=' + seq + cursor);
      if (canUse(6,2) && !res.initialized && !res.same) res = await post({ op: 'setup', starters: true });
      if (
        uid !== owner ||
        uid !== actor ||
        (!force && (at !== version || saving || dirty() || dialog.open))
      )
        return;
      seq = res.seq;
      if (!res.same) {
        if (res.stateOnly) res = { ...res, list: data.list, blocks: data.blocks, sources: data.sources };
        hydrate(res, force);
        redraw();
      } else if (day() !== renderDay || (Date.now() - dayClock > 60000 && window.scrollY < 90)) redraw();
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
        // Only a content response can advance feedSeq. A publisher may have
        // delivered new articles between our last poll and this save.
        changed ||= out.contentChanged || updates.length > 0;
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
      checkLater(changed || allowNext ? 80 : undefined);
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
    allowNext = true;
    held.clear();
    const out = await post({ op: 'sync', id });
    tell(out.queued ? '已安排更新 ' + out.queued + ' 个来源' : '一分钟内刚检查过，或暂无可更新的来源。');
    checkLater(500);
    redraw();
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
    subs = () => S().list.filter((t) => conf(t.id) && !conf(t.id).gone),
    row = (id) => S().blocks.find((t) => t.id === id);
  const has = (name, id) => S()[name].includes(id);
  const flip = (name, id) => {
    let ls = S()[name];
    if (has(name, id)) ls.splice(ls.indexOf(id), 1);
    else ls.push(id);
  };
  const visiblePaths = (t) => (t.explore ? [] : t.paths.filter(([k]) => conf(k) && !conf(k).gone));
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

  const policy = ReaderPolicy,
    dayMs = 86400000;
  const activePath = (k) =>
    conf(k) && !conf(k).gone && !conf(k).stopped && !conf(k).paused && !conf(k).wait;
  const eligibleForFeed = (t) => !t.explore && t.published <= Date.now() && !held.has(t.id);
  const topicsAllowed = (t) =>
    visiblePaths(t).filter(
      ([k]) =>
        activePath(k) &&
        !conf(k).hide &&
        (!conf(k).keywords || policy.hit(t, policy.keywords(conf(k).keywords))),
    );
  const userMatch = (t) => policy.hit(t, policy.keywords(data.interests));
  const focusTerm = (t) =>
    userMatch(t) ||
    topicsAllowed(t)
      .map(([k]) => policy.hit(t, policy.keywords(conf(k).keywords)))
      .find(Boolean) ||
    '';
  const isEarlier = (t) => t.published <= Date.now() - dayMs;
  const positionKey = () => pref().view || pref().section;
  let held = new Set(),
    allowNext = false,
    currentGroups = new Map(),
    pageRows = [],
    sessionSeen = new Set(),
    drawing = false,
    lastDraw = null,
    drawId = 0,
    dayClock = 0;
  const authors = () => [
    ...new Set(
      data.blocks
        .filter((t) => eligibleForFeed(t) && visiblePaths(t).length)
        .map((t) => t.author)
        .filter(Boolean),
    ),
  ];
  const followed = () => (data.allAuthors ? authors() : data.follow);
  const sections = [
    ['picks', '今日精选'],
    ['all', '全部更新'],
    ['later', '稍后读'],
    ['saved', '已收藏'],
    ['people', '人物与播客'],
  ];
  function filtered(v = pref()) {
    const read = new Set(data.read),
      later = new Set(data.later),
      saved = new Set(data.saved),
      pins = new Set(data.pins),
      less = new Set(data.less);
    const rows = data.blocks.filter((t) => {
      if (t.published > Date.now() || held.has(t.id)) return false;
      if (
        v.section === 'saved'
          ? !saved.has(t.id)
          : v.section === 'later'
            ? !later.has(t.id)
            : t.explore || (!t.retired && !visiblePaths(t).length)
      )
        return false;
      if (v.section === 'people' && (!t.author || (!data.allAuthors && !has('follow', t.author))))
        return false;
      return (
        (!v.who || t.author === v.who) &&
        (!v.source || visiblePaths(t).some(([k]) => v.source.split('|').includes(k))) &&
        (v.topic === '' || topics(t).includes(Number(v.topic))) &&
        (!v.type || t.kind === v.type) &&
        (!v.time || (age(t) >= 0 && age(t) < v.time)) &&
        (!v.unread || !read.has(t.id)) &&
        within(t, v.q)
      );
    });
    if (v.section === 'picks') {
      const pool = [];
      for (const item of rows) {
        if (less.has(item.id)) continue;
        const paths = topicsAllowed(item);
        if (!paths.length) continue;
        pool.push({ item, key: paths[0][0], pin: pins.has(item.id), match: focusTerm(item) });
      }
      const picks = (data.calendar ? policy.calendarRank : policy.rank)(pool, Date.now());
      return v.sort === 'time' ? picks.sort((a, b) => b.published - a.published) : picks;
    }
    if (v.section === 'later' && v.sort === 'rank') {
      const m = new Map(data.later.map((id, i) => [id, i]));
      return rows.sort((a, b) => m.get(b.id) - m.get(a.id));
    }
    return rows.sort((a, b) => b.published - a.published);
  }

  function randomBatch(mode = 'auto') {
    if (drawing) return;
    dialog.close();
    const review = mode === 'review',
      read = new Set(data.read),
      less = new Set(data.less);
    const pool = data.blocks.filter(
      (t) =>
        eligibleForFeed(t) &&
        t.paths.some(([k]) => activePath(k)) &&
        !less.has(t.id) &&
        read.has(t.id) === review,
    );
    const avoid = new Set(sessionSeen);
    for (const t of pageRows) avoid.add(policy.keyTitle(t));
    let result = policy.sample(pool, avoid);
    // After exhausting the pool, allow unread items to reappear, never the last draw.
    if (!result.length) {
      const recent = new Set((lastDraw?.ids || []).map(row).filter(Boolean).map(policy.keyTitle));
      if (!review && lastDraw?.mode !== 'local' && mode === 'auto')
        for (const t of pageRows) recent.add(policy.keyTitle(t));
      if (review || mode === 'local' || !lastDraw) {
        result = policy.sample(pool, recent);
        if (result.length) sessionSeen.clear();
      }
    }
    if (!result.length) {
      if (!review && mode === 'local') {
        if (!pool.length) return tell('订阅中没有未读内容，可拉取新内容或随机回顾。');
        result = policy.sample(pool);
      }
      if (!review && !result.length) return discover();
      if (review && !lastDraw && pool.length) result = policy.sample(pool);
      if (!result.length) return tell('没有更多可回顾的内容，试试拉取新文章。');
    }
    displayDraw(
      result,
      review ? 'review' : 'local',
      review ? '随机回顾 · 已读记录保持不变' : '来自你的订阅 · 优先未读',
    );
  }
  function displayDraw(rows, mode, note) {
    for (const t of rows) sessionSeen.add(policy.keyTitle(t));
    lastDraw = { ids: rows.map((t) => t.id), note, mode };
    data.pane = 'draw';
    currentGroups = new Map();
    if (active()) {
      update();
      window.scrollTo(0, 0);
    }
  }
  async function discover() {
    if (drawing) return;
    dialog.close();
    const token = ++drawId;
    const before = lastDraw;
    drawing = true;
    data.pane = 'draw';
    redraw();
    window.scrollTo(0, 0);
    try {
      const result = await post({ op: 'discover' });
      if (token !== drawId || actor !== owner || data.pane !== 'draw') return;
      if (result.items.length) {
        const ids = new Set(data.blocks.map((t) => t.id));
        data.blocks.unshift(...result.items.filter((t) => !ids.has(t.id)));
        displayDraw(
          result.items,
          'remote',
          result.live ? '已从公开目录拉取 · 未新增订阅' : '来自近期拉取的公开内容 · 未新增订阅',
        );
      } else lastDraw = { ids: before?.ids || [], mode: 'remote', note: result.reason };
    } catch (err) {
      if (token === drawId && data.pane === 'draw')
        lastDraw = { ids: before?.ids || [], mode: 'remote', note: '拉取未完成。' + err.message };
    } finally {
      drawing = false;
      if (token === drawId) redraw();
    }
  }
  function leaveDraw() {
    if (data.pane === 'draw') {
      drawId++;
      data.pane = 'read';
      lastDraw = null;
    }
  }
  const randomButton = (text = '随机读', cls = 'btn ix-random') => act('random', text, 'Shuffle', cls);
  function drawPage() {
    currentGroups = new Map();
    const list = (lastDraw?.ids || []).map(row).filter(Boolean);
    pageRows = list;
    const remote = lastDraw?.mode === 'remote',
      review = lastDraw?.mode === 'review';
    const more = () =>
      act(
        review ? 'reviewDraw' : remote ? 'fetchRandom' : 'nextDraw',
        '换一批',
        'Shuffle',
        'btn primary',
      );
    const remaining = list.filter((t) => !has('read', t.id)).length;
    return `<div class="ix">${notice()}${head('随机读', act('return', '返回阅读', 'ArrowLeft', 'btn'))}
      <div class="ix-draw panel">
      <div class="ix-flex"><b>${g('Shuffle', 18)} ${drawing ? '正在拉取新内容…' : lastDraw?.mode === 'local' ? '随机未读' : review ? '随机回顾' : '探索新来源'}</b>
      ${drawing ? '' : more()}</div>
      <p aria-live="polite">${drawing ? '正在检查公开目录，自动跳过重复文章和已停用来源。' : E(lastDraw?.note || '')}</p>
      ${drawing ? '' : `<div class="ix-tools">${remote || review ? act('drawLocal', '抽取订阅未读', 'Mail', 'ix-link') : ''}${remote ? '' : act('fetchRandom', '拉取新内容', 'Radio', 'ix-link')}${review ? '' : act('reviewDraw', '随机回顾', 'History', 'ix-link')}${act('sync', '检查订阅更新', 'RefreshCw', 'ix-link')}${data.blocks.some((t) => t.explore) ? act('trials', '试读记录', 'Clock3', 'ix-link') : ''}</div>`}
      </div>
      ${
        list.length
          ? `<div class="ix-cards">${list.slice(0, 3).map(card).join('')}</div>${list.length > 3 ? `<section class="ix-stream panel">${list.slice(3).map(line).join('')}</section>` : ''}
      <div class="ix-continue">${remaining ? act('pageRead', '本批标为已读', 'CheckCheck', 'ix-back') : '<span>这一批读完了</span>'}${drawing ? '' : more()}</div>`
          : ''
      }
      </div>`;
  }
  function trialHistory() {
    const items = data.blocks.filter((t) => t.explore);
    const results = (q) =>
      items
        .filter((t) => within(t, q))
        .map((t) =>
          act(
            'trial:' + t.id,
            '<span>' +
              E(t.title) +
              '<span class="small">' +
              srcTitle(t) +
              ' · ' +
              E(when(t)) +
              (has('read', t.id) ? ' · 已读' : ' · 未读') +
              (data.notes[t.id] ? ' · 有笔记' : '') +
              '</span></span>',
            data.notes[t.id] ? 'SquarePen' : 'Newspaper',
            'ix-related',
          ),
        )
        .join('') || tip('没有匹配的试读文章。');
    pop(
      '试读记录',
      stack(
        tip(
          '按拉取顺序显示，最近一批在最前。临时保留 240 条，收藏、稍后读、有笔记或关联需求的文章另行保留。',
        ),
        field('trialQuery', '搜索标题、来源或笔记', '', 'id="ix-trial-search" maxlength="250"'),
        '<div class="ix-form" id="ix-trial-results">' + results('') + '</div>',
      ),
      act('dismiss', '关闭'),
      null,
      true,
    );
    $('ix-trial-search').oninput = (e) => {
      $('ix-trial-results').innerHTML = results(e.target.value);
    };
  }
  const rulePanel = () =>
    pop(
      '精选与关注',
      stack(
        tip(
          '近 24 小时最多选 6 条，每个来源最多 2 条，聚合渠道各 1 条。再从近 7 天补充 1 条机器人动态和 1 条命中关注的文章。',
        ),
        field(
          'interests',
          '关注词',
          data.interests,
          'maxlength="250" placeholder="用逗号分隔，命中任意一项"',
        ),
        tip('只匹配来源标题和原始标题。清空可关闭关键词优先。来源设置中的关键词仍然生效。'),
        check('collapse', '在全部更新中折叠相似报道', data.collapse),
        check(
          'calendar',
          '使用原有自然日精选（北京时间当日最多 12 条，无匹配时回看历史）',
          data.calendar,
        ),
      ),
      end('保存偏好'),
      (f) => {
        data.interests = f.interests;
        data.collapse = !!f.collapse;
        data.calendar = !!f.calendar;
        say('阅读偏好已保存');
      },
    );
  function groupPanel(id) {
    const entries = id ? currentGroups.get(id) : [...currentGroups.values()];
    if (!entries?.length) return;
    pop(
      id ? '相似报道' : '相似内容分组',
      stack(
        tip('标题相同或事件相近的文章放在一起，打开和标为已读只影响所选文章。'),
        ...entries.map((x) => {
          const t = id ? x : x[0];
          return act(
            (id ? 'read:' : 'group:') + t.id,
            `<span>${E(t.title)}<span class="small">${id ? srcTitle(t) + ' · ' + E(t.time) + (has('read', t.id) ? ' · 已读' : ' · 未读') : x.length + ' 篇 · 展开对照'}</span></span>`,
            'Layers3',
            'ix-related',
          );
        }),
      ),
      act('dismiss', '返回', '', 'btn'),
      null,
      true,
    );
  }
  function bundle(name) {
    const people = name === 'people',
      ids = people ? ['fb', 'pod'] : ['ieee', 'nvidia', 'arxivRo'];
    const missing = ids.filter((k) => !conf(k));
    const open = () =>
      nav(
        people
          ? { section: 'people', sort: 'time', layout: 'list' }
          : { section: 'all', time: 7, topic: '3', sort: 'time', layout: 'list' },
      );
    if (!missing.length) return open();
    return pop(
      people ? '人物与播客' : '机器人周读',
      stack(
        tip('将下列公开来源加入你的账号。每日更新，仅在专题与全部更新中显示。已有订阅和停用设置不变。'),
        ...missing.map((k) => `<div class="ix-origin">${mark(k)} ${E(src(k).name)}</div>`),
      ),
      end('确认添加'),
      async () => {
        const out = await post({ op: 'bundle', name });
        if (!active()) return;
        open();
        allowNext = true;
        checkLater(150);
        tell('已加入 ' + out.added + ' 个来源，正在更新。');
      },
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
      : Date.now() - t.published < 3600000
        ? Math.max(1, Math.floor((Date.now() - t.published) / 60000)) + ' 分钟前'
        : Date.now() - t.published < dayMs
          ? Math.floor((Date.now() - t.published) / 3600000) + ' 小时前'
          : t.time.slice(5, 10).replace('-', '/');

  function reason(t) {
    if (t.explore) return '目录试读';
    if (data.pane === 'draw' || pref().section !== 'picks') return tags[topics(t)[0]];
    if (!data.calendar && isEarlier(t)) return '关注回顾';
    if (has('pins', t.id)) return '优先推荐';
    const k = focusTerm(t);
    return k
      ? '关注 · ' + (k === 'evalua' ? '模型评估' : k.slice(0, 16))
      : data.calendar && age(t) !== 0
        ? '历史回看'
        : '近期更新';
  }
  const chips = (t) =>
    !pref().showTags
      ? ''
      : `<span class="ix-tag" style="--tone:${data.pane === 'read' && pref().section === 'picks' ? (isEarlier(t) ? '#b77320' : focusTerm(t) ? tone[0] : tone[2]) : tone[topics(t)[0]]}">${E(reason(t))}</span>`;
  const later = (t) =>
    mini(
      'later:' + t.id,
      has('later', t.id) ? 'CircleCheck' : 'Clock3',
      has('later', t.id) ? '移出稍后读' : '加入稍后读',
      has('later', t.id) ? 'ix-clock chosen' : 'ix-clock',
    );
  function actions(t) {
    return `<div class="ix-tools ix-actions">${later(t)}${fav(t)}</div>`;
  }
  const fav = (t) =>
    mini(
      'save:' + t.id,
      'Bookmark',
      has('saved', t.id) ? '取消收藏' : '收藏',
      has('saved', t.id) ? 'marked' : '',
    );
  const channel = (t) =>
    currentGroups.has(t.id)
      ? act(
          'group:' + t.id,
          '另 ' + (currentGroups.get(t.id).length - 1) + ' 篇相似',
          'Layers3',
          'ix-path',
        )
      : !pref().showChannels || visiblePaths(t).length <= 1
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
    return `<article class="ix-card panel"><button type="button" aria-label="阅读 ${E(t.title)}" class="ix-img" data-ix="read:${t.id}">${picture(t)}</button>
 <div class="ix-cardbody"><div class="ix-flex">${byline(t)}${dot(t)}</div>${title(t)}
  <div class="ix-details">${chips(t)}${channel(t)}<span class="grow"></span>${actions(t)}</div></div></article>`;
  }
  function line(t) {
    return `<article class="ix-item">${mark(lead(t).id, true)}
 <div class="ix-lines"><div class="ix-name">${dot(t)}${title(t)}</div>
 <div class="ix-details"><span>${srcTitle(t)}</span><span>·</span><span>${when(t)}</span>${channel(t)}${S().req[t.id] ? '<span class="ix-too">已转需求</span>' : ''}${S().notes[t.id] ? g('SquarePen', 14) : ''}</div></div>
 <div class="ix-class">${chips(t)}</div>${actions(t)}</article>`;
  }

  function bar() {
    if (!ready || owner !== actor) return '';
    const v = pref(),
      u = S();
    const counts = tags.map(() => 0);
    for (const t of u.blocks)
      if (eligibleForFeed(t) && (t.retired || visiblePaths(t).length)) for (const n of topics(t)) counts[n]++;
    return `<div class="ix-rail"><div class="cap apart">我的视图 ${mini('blankview', 'Plus', '新建视图')}</div>
 ${u.custom.map((c) => act('view:' + c.id, `<span class="clip">${E(c.name)}</span>`, 'LayoutList', 'nav shortcut ' + (v.view === c.id && u.pane === 'read' ? 'on' : ''))).join('')}
 ${tags
   .slice(0, 5)
   .map(
     (n, i) =>
       `<button class="nav shortcut ${v.topic === String(i) && !v.view && u.pane === 'read' ? 'on' : ''}" data-ix="topic:${i}"><span style="color:${tone[i]}">${g(topicIcon[i], 16)}</span>${n}<span class="grow"></span><small>${counts[i]}</small></button>`,
   )
   .join('')}
 ${act('devRead', '开发速读', 'CodeXml', 'nav shortcut')}
 ${act('bundle:robot', '机器人周读', 'RadioTower', 'nav shortcut')}
 ${act('random', '随机读', 'Shuffle', 'nav shortcut ' + (u.pane === 'draw' ? 'on' : ''))}</div>`;
  }
  const sourceHead = () =>
    `${act('manage', '来源管理', 'Settings2', 'btn ix-manage')}${act('add', '添加来源', 'Plus', 'btn primary')}`;
  const head = (name, buttons) =>
    `<div class="ix-heading"><div class="ix-hgroup"><h1>${E(name)}</h1><span class="ix-private${canUse(6,2) ? '' : ' ix-readonly'}">${g('LockKeyhole', 13)}${canUse(6,2) ? L('仅自己可见', 'Private') : L('仅查看', 'Read only')}</span></div><div class="ix-tools">${buttons}</div></div>`;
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
    dayClock = Date.now();
    if (!owner) owner = actor;
    if (!ready) {
      if (!reading && !problem) queueMicrotask(() => load(true));
      return `<div class="ix">${head('信息中心', '')}${problem ? notice() : empty('正在读取个人订阅…')}</div>`;
    }
    if (!nextCheck && !reading) checkLater(100);

    const u = S(),
      v = pref(),
      meta = u.custom.find((c) => c.id === v.view);
    if (u.pane === 'manage') return `<div class="ix">${notice()}${managePage()}</div>`;
    if (u.pane === 'draw') return drawPage();
    const allRows = filtered();
    const grouped =
      v.section === 'all' && u.collapse
        ? policy.groupStories(allRows)
        : { kept: allRows, groups: new Map() };
    const rs = grouped.kept;
    currentGroups = grouped.groups;
    const titleText = meta?.name || (v.topic !== '' ? tags[v.topic] : '信息中心');
    const filters = chipsActive(v);
    const nav = sections
      .map(([k, n]) =>
        act(
          'section:' + k,
          n +
            (['saved', 'later'].includes(k) && u[k].length ? ' <small>' + u[k].length + '</small>' : ''),
          '',
          'ix-tab ' + (v.section === k ? 'here' : ''),
        ),
      )
      .join('');
    const layoutMenu = layouts
      .map(([k, i, n]) => mini('layout:' + k, i, n, v.layout === k ? 'chosen' : ''))
      .join('');
    let groups = '';
    const columnIds = new Set();
    if (v.layout === 'cols' && rs.length) {
      const listOf = u.cols.filter((n) => rs.some((t) => topics(t).includes(n)));
      const sectionsByTopic = listOf.map((n, i) => {
        const list = rs.filter((t) => topics(t).includes(n));
        for (const t of list.slice(0, u.qty)) columnIds.add(t.id);
        return `<section class="panel ix-col"><div class="ix-flex"><b style="--tone:${tone[n]}">${g(topicIcon[n])}${tags[n]}<small>${list.length}</small></b>${listOf.length > 1 ? mini('front:' + n, i ? 'ArrowLeft' : 'ArrowRight', i ? '将' + tags[n] + '前移' : '将' + tags[n] + '后移') : ''}</div>
    ${list
      .slice(0, u.qty)
      .map((t) => `<article>${title(t)}<div class="ix-flex">${byline(t)}${actions(t)}</div></article>`)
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
    const short = v.section === 'picks';
    const group = v.section === 'all' && u.collapse;
    const shown = rs.slice(0, u.qty);
    const nUnread = allRows.filter((t) => !readIds.has(t.id)).length;
    const rolling = short && !data.calendar;
    const latest = rolling ? shown.filter((t) => !isEarlier(t)) : shown;
    const backlog = rolling ? shown.filter(isEarlier) : [];
    const first = v.layout === 'digest' ? latest.slice(0, v.count || 3) : [],
      rest = latest.slice(first.length);
    pageRows = v.layout === 'cols' ? rs.filter((t) => columnIds.has(t.id)) : shown;
    const pos = u.positions[positionKey()];
    const groupBtn =
      group && currentGroups.size
        ? act('group', currentGroups.size + ' 组相似报道', 'Layers3', 'ix-back')
        : '';
    const footer = `<div class="ix-continue"><span>${!nUnread && rs.length ? '这一页读完了' : v.unread && !rs.length ? '未读已清空，换一批看看' : short ? '想再看点别的？' : '探索其他内容'}</span>${randomButton('随机再来一批', 'btn primary')}${act('fetchRandom', '拉取新内容', 'Radio', 'ix-back')}${act('reviewDraw', '随机回顾', 'History', 'ix-back')}</div>`;
    const stream = (name, list, tools = '') =>
      !list.length
        ? ''
        : `<section class="ix-stream panel">${name ? `<div class="ix-listhead"><h2>${name}</h2><span>${list.length}</span><div class="grow"></div>${tools}</div>` : ''}${list.map(line).join('')}</section>`;
    const markPage = pageRows.some((t) => !readIds.has(t.id))
      ? act('pageRead', '本页已读', 'CheckCheck', 'ix-back')
      : '';
    const emptyTitle =
      v.section === 'later'
        ? '还没有稍后读内容'
        : v.section === 'saved' && !u.saved.length
          ? '还没有收藏'
          : pending()
            ? '正在更新来源'
            : v.section === 'people'
              ? '还没有匹配的人物动态'
              : v.unread
                ? '没有匹配的未读内容'
                : short
                  ? '暂时没有匹配的精选'
                  : '没有符合条件的内容';
    const emptyText =
      v.section === 'later'
        ? '点击文章旁的时钟即可加入稍后读。'
        : v.section === 'saved'
          ? '点击文章旁的书签即可收藏。'
          : pending()
            ? '完成后会自动显示。'
            : v.section === 'people'
              ? '可选择公开的人物动态和播客订阅。'
              : '可检查订阅更新，或随机读一批其他内容。';
    const emptyActions =
      v.section === 'people'
        ? act('bundle:people', '人物与播客来源', 'Podcast', 'btn primary')
        : !subs().length
          ? act('add', '添加来源', 'Plus', 'btn')
          : act('all', '查看全部更新', 'ArrowRight', 'btn') +
            act('sync', '检查更新', 'RefreshCw', 'btn');
    return `<div class="ix">${notice()}${head(titleText, sourceHead())}
    <div class="ix-menu"><nav class="ix-tabs">${nav}</nav><div class="ix-tools">
    ${randomButton()}${mini('query', 'Search', '搜索信息')}${act('filter', '筛选' + (filters.length ? ' ' + filters.length : ''), 'SlidersHorizontal', 'quiet ix-filter')}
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
    ${held.size ? `<div class="ix-fresh">${act('reveal', '有 ' + held.size + ' 条新内容，点击显示', 'ArrowUp', 'ix-link')}</div>` : ''}
    <div class="ix-toolbar"><div class="ix-details">${short ? act('rules', (data.calendar ? '自然日精选' : '近 24 小时 + 关注回顾') + g('ChevronDown', 12), '', 'ix-back') : ''}
    <b>${group && rs.length !== allRows.length ? allRows.length + ' 条 · ' + rs.length + ' 组' : rs.length + ' 条'}</b><span>${nUnread} 条未读</span></div>
    <div class="ix-tools">${act('unread', '仅未读', '', 'ix-switch ' + (v.unread ? 'yes' : ''))}<div class="ix-rule"></div>
    ${act('sort', v.sort === 'rank' ? (v.section === 'later' ? '加入顺序' : '推荐顺序') : '最新优先', 'ArrowDownWideNarrow', 'ix-sort')}
    ${mini('more', 'Ellipsis', '更多阅读操作')}</div></div>
    ${v.section === 'all' && (groupBtn || !u.collapse) ? `<div class="ix-flex ix-groups">${groupBtn}${act('collapse', group ? '展开全部' : '折叠相似报道', 'Layers3', 'ix-back')}</div>` : ''}
    ${pos && rs.findIndex((t) => t.id === pos) >= u.qty ? act('resume', '回到上次阅读位置', 'History', 'ix-back ix-resume') : ''}
    ${
      !rs.length
        ? `<div class="ix-empty panel">${g('Inbox', 30)}<h2>${emptyTitle}</h2><p>${emptyText}</p><div class="ix-empties">${emptyActions}</div></div>`
        : groups ||
          (first.length ? `<div class="ix-cards">${first.map(card).join('')}</div>` : '') +
            stream(
              short
                ? rolling
                  ? '近 24 小时'
                  : age(shown[0]) === 0
                    ? '今日更新'
                    : '历史回看'
                : first.length
                  ? '更多更新'
                  : '',
              rest,
              markPage,
            ) +
            stream('关注回顾', backlog, '<small>近 7 天</small>') +
            (rs.length > u.qty
              ? act('load', '再看 ' + Math.min(rs.length - u.qty, 30) + ' 条', 'ChevronDown', 'ix-load')
              : '')
    }
    ${footer}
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
    leaveDraw();
    if (o.section && o.layout === undefined)
      o.layout = data.layouts[o.section] || (o.section === 'picks' ? 'digest' : 'list');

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
    const editable = canUse(6,2);
    if (editable && u.pane === 'read' && pageRows.some((item) => item.id === id)) u.positions[positionKey()] = id;
    if (editable && !has('read', id)) {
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
        `<div class="ix-flex">${byline(t)}${actions(t)}</div>`,
        `<h2 class="title">${E(t.title)}</h2>`,
        t.orig !== t.title ? `<p class="note">${E(t.orig)}</p>` : '',
        `<div class="ix-details">${topics(t)
          .map((i) => act('topic:' + i, tags[i], '', 'ix-pill'))
          .join('')}<span>${E(t.time)} · 北京时间</span></div>`,
        `<div class="ix-art">${picture(t)}</div>`,
        t.explore
          ? tip(
              '随机试读 · 未自动订阅。可用稍后读或收藏长期保留。' +
                (!conf(lead(t).id) ? act('edit:' + lead(t).id, '查看来源', 'Rss', 'ix-link') : ''),
            )
          : pref().section === 'picks'
            ? tip(E(reason(t)) + (t.paths.length > 1 ? ' · 多个渠道仅计一条。' : ''))
            : '',
        t.desc ? `<p class="ix-text">${E(t.desc)}</p>` : '',
        `<div class="ix-flex"><h3>来源与收录</h3><span class="small">${p.length > 1 ? '按原文链接合并，只计一条' : t.kind === '播客' ? '按节目和单集 GUID 区分' : E(t.kind)}</span></div><div class="panel">${sources}</div>`,
        t.guid ? `<span class="small">原始标识　${E(t.guid)}</span>` : '',
        editable
          ? `<label>私人笔记<textarea id="ix-note" maxlength="4000" rows="3" placeholder="记下值得跟进的想法…">${E(u.notes[id] || '')}</textarea></label>`
          : `<div><b>${L('私人笔记 · 仅查看', 'Private notes · Read only')}</b><p class="ix-text">${E(u.notes[id] || L('暂无笔记', 'No notes yet'))}</p></div>`,
        `<div class="ix-flex">${act('unreadOne:' + id, '标为未读', 'Mail', 'ix-back')}${t.explore ? '' : act('pin:' + id, has('pins', id) ? '取消优先' : '优先推荐', 'Star', 'ix-back')}${t.explore ? '' : act('less:' + id, has('less', id) ? '恢复精选资格' : '从精选隐藏', 'EyeOff', 'ix-back')}</div>`,
      ),
      link(url(t), t.kind === '播客' ? '节目主页' : '打开原文', 'btn') +
        act('convert:' + id, u.req[id] ? '查看需求' : '转为需求', 'Inbox', 'btn primary'),
      null,
      true,
    );
    if (!editable) return;
    $('ix-note').oninput = (e) => {
      if (!canUse(6,2)) return;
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
  const forSrc = (k) =>
    S().blocks.filter(
      (t) => !t.explore && t.published <= Date.now() && t.paths.some(([id]) => id === k),
    );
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
   <div class="ix-toolbar"><span class="note">${L('来源名额', 'Sources')} ${ls.length}/50 · ${ls.length >= 50 ? '彻底移除来源可释放名额' : u.sq ? act('unsq', E(u.sq) + g('X'), '', 'ix-pill') : pending() ? '正在更新来源…' : '最近检查 · ' + (stamp(Math.max(0, ...Object.values(u.sources).map((a) => a.checked || 0))) || '等待首次更新')}</span>${act('sync', '立即更新', 'RefreshCw', 'ix-link')}</div>
   <section class="panel ix-source">${
     rs
       .map((s) => {
         const k = s.id,
           a = conf(k),
           n = state(s);
         return `<div class="ix-srow">${mark(k, true)}<button class="ix-sname" data-ix="edit:${k}"><b>${E(s.name)}</b><span>${s.type} · ${tags[a.topic]} · ${a.gone ? '已清除' : forSrc(k).length + ' 条 · 24h 内 ' + forSrc(k).filter((t) => !isEarlier(t)).length + ' · 独有 ' + forSrc(k).filter((t) => visiblePaths(t).length === 1).length}</span></button>
    <span class="ix-rate">${a.error ? '保留上次结果' : a.stopped ? '已停止更新' : a.wait ? '暂不抓取' : a.paused ? '暂停更新' : s.type === 'XML' ? '单次导入' : a.freq}</span><span class="ix-badge ${a.error || a.wait ? 'warn' : a.paused ? 'off' : ''}">${n}</span>
    <div class="ix-tools">${mini('show:' + k, 'List', '阅读 ' + s.name)}${mini('tog:' + k, a.paused ? 'Play' : 'Pause', (a.paused ? '恢复 ' : '暂停 ') + s.name)}${mini('edit:' + k, 'Settings2', '设置 ' + s.name)}</div></div>`;
       })
       .join('') || '<div class="ix-empty">没有匹配的来源</div>'
   }</section>
   <div class="ix-end">${act('about', '数据说明', '', 'ix-link')}</div>`;
  }
  function add() {
    const choices = S()
      .list.filter((s) => !s.retired && s.type !== 'XML')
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
                (a.lastNew ? '<br>最近收录新内容 ' + stamp(a.lastNew) : '') +
                '<br>当前收录中，近 7 天发布 ' +
                forSrc(k).filter((t) => t.published > Date.now() - 7 * dayMs).length +
                ' 条，近 30 天发布 ' +
                forSrc(k).filter((t) => t.published > Date.now() - 30 * dayMs).length +
                ' 条' +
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
          ? `<div class="ix-flex">${act('tog:' + k, a.paused ? '恢复更新' : '暂停更新', a.paused ? 'Play' : 'Pause', 'ix-back')}${act('remove:' + k, L('停止或移除', 'Stop or remove'), 'Archive', 'ix-red')}</div>`
          : '',
      ),
      end(
        a?.stopped ? '重新订阅' : a ? '保存设置' : wait ? '保存为待接入' : '确认订阅',
        a ? 'dismiss' : 'add',
      ),
      (f) => {
        if (!c && subs().length >= 50) throw Error('已用满 50 个名额，请在来源管理中彻底移除不需要的来源。');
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
        leaveDraw();
        u.pane = 'manage';
        say(a ? '设置已保存' : wait ? '已加入待接入列表' : '已加入订阅');
      },
      true,
    );
  }
  function files(opml) {
    if (!canUse(6,2)) return pop(
      '导出记录 · 仅查看',
      stack(act('export', '导出 OPML 清单', 'Download'), act('prefs', '导出规则与阅读记录', 'FileJson')),
      act('dismiss', '关闭'),
    );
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
          {
            ...u,
            blocks: u.blocks.filter(
              (t) =>
                visiblePaths(t).length ||
                has('saved', t.id) ||
                has('later', t.id) ||
                has('pins', t.id) ||
                u.notes[t.id] ||
                u.req[t.id],
            ),
          },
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
        '<p>近 24 小时最多 6 条，近 7 天关注回顾最多 2 条。点击精选规则可编辑关注词。全部更新中的相似报道可以展开，阅读状态独立。</p>',
        '<p>随机读每批最多 6 条，先抽订阅未读。未读不足时可从公开目录拉取。探索不会自动订阅，试读历史最多暂存 240 条，稍后读、收藏、笔记及已转需求的文章另行保留。</p>',
        '<p>按 J / K 选择文章，Enter 打开，S 收藏，L 加入稍后读，/ 搜索。</p>',
        '<p>首次收录超过 24 小时的文章默认已读。普通历史保留近 90 天每源最多 160 条，低频来源保留最近 5 条。收藏和笔记单独保留。</p>',
        '<p>标题和摘要来自公开来源，封面为示意图。目录之外的地址需要核验后才能自动抓取。</p>',
      ),
      act('dismiss', '知道了'),
    );
  }
  function onAction(value) {
    if(!allowedReader(value))return;
    const [a, id] = value.split(':'),
      u = S(),
      v = pref(),
      t = row(id),
      s = src(id),
      c = conf(id);
    switch (a) {
      case 'random':
        return randomBatch('auto');
      case 'nextDraw':
        return randomBatch('auto');
      case 'drawLocal':
        return randomBatch('local');
      case 'trials':
        return trialHistory();
      case 'trial':
        return details(t);
      case 'devRead':
        return nav({ section: 'all', time: 1, topic: '1', sort: 'time', layout: 'list' });
      case 'reviewDraw':
        return randomBatch('review');
      case 'fetchRandom':
        return discover();
      case 'rules':
        return rulePanel();
      case 'group':
        return groupPanel(id);
      case 'collapse':
        u.collapse = !u.collapse;
        break;
      case 'bundle':
        return bundle(id);
      case 'return':
        leaveDraw();
        update();
        return window.scrollTo(0, 0);
      case 'reveal':
        held.clear();
        window.scrollTo(0, 0);
        break;
      case 'later': {
        if (!has('later', id) && u.later.length >= 1500) return tell('稍后读已达 1500 条，请先整理。');
        flip('later', id);
        if (dialog.open) {
          const top = dialog.scrollTop;
          details(t);
          dialog.scrollTop = top;
          render();
          return;
        }
        tell(has('later', id) ? '已加入稍后读' : '已移出稍后读');
        break;
      }
      case 'pageRead': {
        const batch = pageRows.filter((t) => !has('read', t.id)).map((t) => t.id);
        if (!batch.length) {
          dialog.close();
          return tell('本页已读完，试试随机读。');
        }
        return pop(
          '本页已读',
          tip('将已展示的 ' + batch.length + ' 条未读内容标为已读。折叠和未展开的文章不受影响。'),
          end('确认已读'),
          () => {
            const ids = new Set(batch);
            u.read = [...new Set([...u.read, ...batch])];
            u.unreadIds = u.unreadIds.filter((k) => !ids.has(k));
            say('已标为已读');
          },
        );
      }
      case 'resume': {
        const id = u.positions[positionKey()];
        const all = filtered(),
          idx = all.findIndex((t) => t.id === id);
        if (idx < 0) {
          dialog.close();
          return tell('本视图暂无可恢复的阅读位置。');
        }
        if (!pageRows.some((t) => t.id === id) && currentGroups.size) u.collapse = false;
        u.qty = Math.max(u.qty, idx + 1);
        update();
        const target = main.querySelector('.ix-title[data-ix="read:' + id + '"]');
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: 'center' });
        return;
      }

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
          sort: id === 'picks' || id === 'later' ? 'rank' : 'time',
        });
      case 'reset':
      case 'all':
        return nav({ section: 'all', sort: 'time' });
      case 'home':
        return nav(defaultView());
      case 'layout':
        v.layout = id;
        u.layouts[v.section] = id;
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
                    ['later', '稍后读'],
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
          const top = dialog.scrollTop;
          details(t);
          dialog.scrollTop = top;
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
            u.layouts[v.section] = f.layout;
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
            more('rules', '精选与关注', 'Settings2'),
            more('random', '随机读', 'Shuffle'),
            more('fetchRandom', '拉取新内容', 'Radio'),
            u.blocks.some((t) => t.explore) ? more('trials', '试读记录', 'Clock3') : '',
            more('resume', '回到上次阅读位置', 'History'),
            more('pageRead', '本页已读', 'CheckCheck'),
            more('customize', '自定义布局', 'LayoutGrid'),
            more('viewadd', v.view ? '编辑视图' : '保存为视图', 'LayoutList'),
            more('readall', '将当前结果标为已读', 'CheckCheck'),
            more('opml', canUse(6,2) ? '导入导出' : '导出记录', 'Download'),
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
        leaveDraw();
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
          L('停止或移除来源', 'Stop or remove source'),
          stack(
            tip(E(s.name)),
            tip(L('默认停止更新，保留历史和设置，仍占 1 个名额，可随时恢复。', 'Stopping keeps history and settings, uses one slot and can be undone.')),
            check('clear', L('彻底移除来源并释放名额', 'Remove permanently and free a slot'), false),
          ),
          end(L('继续', 'Continue'), 'edit:' + id),
          (f) => {
            const stop = () => {
              if (!c.stopped) c.beforeHide = c.hide;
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
              L('彻底移除来源', 'Remove permanently'),
              tip(
                '清除来源设置及未标记的历史。收藏、稍后读、优先推荐、带笔记或关联需求的文章仍可在「全部更新」查看，其他来源的副本不受影响。此操作无法撤销。',
              ),
              end(L('确认移除', 'Confirm removal'), 'edit:' + id),
              () => {
                stop();
                c.gone = true;
                for (const rule of [u.prefs, ...u.custom.map((x) => x.q)])
                  rule.source = rule.source.split('|').filter((key) => key !== id).join('|');
                say('已移除来源，保留已标记的文章');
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

  document.addEventListener('keydown', (ev) => {
    if (
      !active() ||
      !ready ||
      dialog.open ||
      pendingSave ||
      loading ||
      storageError ||
      window.teamKit.hasModal() ||
      ev.defaultPrevented ||
      ev.ctrlKey ||
      ev.altKey ||
      ev.metaKey ||
      ev.isComposing ||
      ev.target.isContentEditable ||
      ev.target.closest('input,textarea,select')
    )
      return;
    const key = ev.key.toLowerCase();
    if (key === '/') {
      ev.preventDefault();
      return onAction(data.pane === 'manage' ? 'smatch' : 'query');
    }
    const list = [...main.querySelectorAll('.ix-title[data-ix]')];
    if (!list.length) return;
    const i = list.indexOf(document.activeElement);
    if (key === 'j' || key === 'k') {
      ev.preventDefault();
      const j = Math.min(list.length - 1, Math.max(0, i + (key === 'j' ? 1 : -1)));
      list[j].focus({ preventScroll: true });
      list[j].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else if (!ev.repeat && i >= 0 && (key === 's' || key === 'l')) {
      ev.preventDefault();
      const id = list[i].dataset.ix.split(':')[1];
      onAction((key === 's' ? 'save:' : 'later:') + id);
      saveSoon();
      const updated = [...main.querySelectorAll('.ix-title[data-ix]')];
      updated[Math.min(i, updated.length - 1)]?.focus({ preventScroll: true });
    }
  });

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

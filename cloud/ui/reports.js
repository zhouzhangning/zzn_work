// Report data only lives in the mounted administrator view. Fetch details on demand.
const reportUI = (() => {
  const url = 'https://zznw.pages.dev/ingest/v1/reports';
  let product = '', events = false, generation = 0;
  let saved = {};

  const post = (op, body) => api('reports/' + op, 'POST', JSON.stringify(body));
  function query(q) {
    q = q.trim().slice(0,160);
    const term = q.toLowerCase();
    const matches = q ? libUI.reportTools().filter(t => t.name.toLowerCase().includes(term))
      .slice(0,150).map(t => t.id) : [];
    return {q, matches};
  }

  async function hits(q) {
    if (!actor || !canUse(9) || reviewing || !q.trim()) return '';
    const owner = actor, serial = viewSerial;
    const {items} = await post('page', {...query(q), quick:true});
    if (serial !== viewSerial || owner !== actor || !canUse(9) || reviewing) return '';
    return items.map(g => B('reportHit:'+g.id, '<span class="clip grow">' +
      E([reportProductName(g.product,g.tool), g.code, g.message].join(' · ')) + '</span>' +
      grey(L('问题报告','Issue')), 'Inbox','pick')).join('');
  }

  function openHit(id) {
    if (allowed()) $('reportInbox')?.dispatchEvent(new CustomEvent('report-hit',{detail:id}));
  }

  function select(value = '', mode = 'groups') {
    product = value;
    events = mode === 'events';
    saved = {};
  }

  function reset() {
    generation++;
    select();
    $('reportInbox')?.remove();
  }

  const allowed = () => tab === 9 && actor && mine() && admin() && !reviewing;
  const pressed = value => `aria-pressed="${!!value}"`;
  const close = (action, label) => `<button type="button" class="ri-icon" data-ri="${action}" aria-label="${label}">${I('X')}</button>`;

  function render() {
    if (!allowed()) return '';
    const refresh = L('刷新','Refresh');
    return `<section id="reportInbox">
      <div class="apart ri-title">
        <h1>${L('问题报告','Issue reports')}</h1>
        <div class="row">
          <button type="button" class="btn" id="riSetup" data-ri="setup" aria-expanded="false" aria-controls="riGuide">${I('CodeXml')}${L('API 接入','API setup')}</button>
          <button type="button" class="btn" id="riRefresh" data-ri="refresh" title="${refresh}" aria-label="${refresh}">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8m0-6v6h-6"/></svg>
          </button>
        </div>
      </div>
      <div id="riGuide" hidden>
        <div class="apart"><b>${L('API 接入','API setup')}</b>${close('setup', L('收起 API 接入','Close API setup'))}</div>
        <div class="row wrap">
          <code class="grow">POST ${url}</code>
          <button type="button" class="tbtn" id="riAddress">${I('Copy',14)}${L('复制地址','Copy URL')}</button>
        </div>
        <pre>Content-Type: application/json
Authorization: Bearer &lt;${L('上报密钥','upload key')}&gt;</pre>
        <p class="note">${L('每个项目固定使用一个 product，可从工具卡复制。单次最多 8 KiB，发送前移除个人信息和凭据。上报密钥仅可提交报告。','Use a stable product ID from the tool card. Remove personal data and credentials before sending up to 8 KiB. The upload key only permits submissions.')}</p>
        <div class="row wrap">
          <button type="button" class="btn" id="riKey" disabled>${I('LockKeyhole',15)}${L('复制上报密钥','Copy upload key')}</button>
          <button type="button" class="btn" id="riSample">${I('Copy',15)}${L('复制 JSON 示例','Copy JSON sample')}</button>
          <span class="small" id="riCopy" role="status"></span>
        </div>
        <pre id="riJSON"></pre>
        <p class="note">${L('相同 product、version、module 和 code 合并计数。version 最多 43 个字符，product、module、code 各 64 个，message 320 个，detail 2048 个。module 和 detail 可省略。','Issues are grouped by product, version, module and code. Limits are 43 characters for version, 64 for product, module and code, 320 for message and 2048 for detail. Module and detail are optional.')}</p>
      </div>
      <p id="riStatus" class="small" role="alert"></p>
      <div id="riProjects"></div>
      <p id="riCapacity" class="small"></p>
      <div class="ri-toolbar">
        <div class="ri-tabs">
          <button type="button" data-ri="groups">${I('List')}${L('问题汇总','Issues')}</button>
          <button type="button" data-ri="events">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
            ${L('上报记录','Reports')}
          </button>
        </div>
        <select id="riProduct" aria-label="${L('选择项目','Select project')}" hidden></select>
        <select id="riFilter" aria-label="${L('处理状态','Status')}">
          <option value="all">${L('全部状态','All statuses')}</option>
          <option value="open">${L('未处理','Open')}</option>
          <option value="resolved">${L('已处理','Resolved')}</option>
        </select>
        <label class="ri-search">${I('Search',16)}<input id="riSearch" type="search" maxlength="160" autocomplete="off" placeholder="${L('搜索问题、错误码、项目','Search issues, codes, projects')}" aria-label="${L('搜索问题','Search issues')}"></label>
      </div>
      <p id="riHint" class="small" hidden>${L('仅显示保留的上报明细，每个问题最多 5 条。','Only retained reports are shown, up to five per issue.')}</p>
      <div id="riPanes">
        <div id="riItems" aria-label="${L('问题列表','Issue list')}"></div>
        <section id="riDetail" hidden></section>
      </div>
    </section>`;
  }

  function mount() {
    const root = $('reportInbox');
    if (!root || !allowed()) return;
    const owner = actor, ticket = ++generation;
    const active = () => root.isConnected && ticket === generation && owner === actor && allowed();
    const list = $('riItems'), detail = $('riDetail'), search = $('riSearch');
    const guide = $('riGuide'), credential = $('riKey'), notice = $('riCopy');
    const hint = $('riHint'), picker = $('riProduct'), status = $('riStatus'), refresh = $('riRefresh');
    const retention = L('近 30 天最多保留 150 个问题，每个问题最多保留最近 5 条明细。','Up to 150 issues from the last 30 days, with up to five recent reports per issue.');
    const waiting = `<div class="ri-empty" role="status">${L('读取中…','Loading…')}</div>`;
    const filter = $('riFilter');
    search.value = saved.q || '';
    filter.value = saved.state || 'all';
    let products = new Map(), visible = [], total = 0, pageSize;
    let {page = 0, sort = 'last', asc: ascending = false} = saved;
    let busy = false, failed = false, saving = false, selected = null, serial = 0, timer;

    function example() {
      $('riJSON').textContent = JSON.stringify({
        product: products.get(product)?.tool || product || 'example-app', version: '1.0.0', code: 'REQUEST_TIMEOUT',
        message: L('请求超时','Request timed out'), module: 'network', detail: 'Timeout · 3000 ms',
      }, null, 2);
    }

    // Do not put the upload key in HTML, storage or a URL.
    function copier(button, read) {
      button.onclick = async () => {
        if (!active() || guide.hidden) return;
        button.disabled = true;
        notice.textContent = '';
        try {
          const result = read();
          const value = typeof result === 'string' ? result : (await result).key;
          if (!active() || guide.hidden) return;
          if (!value) throw Error();
          await navigator.clipboard.writeText(value);
          if (active()) notice.textContent = L('已复制到剪贴板。','Copied to clipboard.');
        } catch {
          if (active()) notice.textContent = L('复制失败，请检查网络和剪贴板权限。','Check your connection and clipboard permissions.');
        } finally {
          if (active()) button.disabled = false;
        }
      };
    }
    copier($('riAddress'), () => url);
    copier($('riSample'), () => $('riJSON').textContent);
    copier(credential, () => api('reports/key', 'POST', '{}'));

    const name = value => value ? reportProductName(value,products.get(value)?.tool) : L('全部项目','All projects');
    const glyph = value => {
      const index = products.get(value)?.index || 0;
      return `<span class="ri-glyph ri-color-${index % 4}">${I(['Boxes','ScanLine','CodeXml','Layers'][index % 4],16)}</span>`;
    };
    function drawProducts() {
      const keys = [...products.keys()];
      const cards = keys.slice(0, 4);
      if (!cards.includes(product)) cards[3] = product;
      $('riProjects').innerHTML = cards.map(value => {
        const { issues, count, index } = products.get(value);
        return `<button type="button" data-ri="project" data-index="${index}" class="ri-project" ${pressed(value === product)} title="${E(value || name(value))}">
          ${glyph(value)}<span><b>${E(name(value))}</b><small>${products.get(value).pending ? L('待关联 · ','Unlinked · ') : ''}${L(issues + ' 个问题',issues + (issues === 1 ? ' issue' : ' issues'))} · ${L(count + ' 次上报',count + (count === 1 ? ' report' : ' reports'))}</small></span>
          ${value === product ? I('Check',15) : ''}
        </button>`;
      }).join('');
      picker.hidden = keys.length <= 4;
      if (!picker.hidden) picker.innerHTML = keys.map((value, i) =>
        `<option value="${i}" ${value === product ? 'selected' : ''}>${E(name(value))}${value && value !== name(value) ? ' · ' + E(value) : ''}</option>`).join('');
      example();
    }
    function choose(index) {
      if (!active() || saving) return;
      product = [...products.keys()][index] || '';
      drawProducts();
      restart();
    }
    picker.onchange = () => choose(Number(picker.value));

    const date = (at, precise = false) => {
      const value = new Date(Number(at) + 8 * 3600000).toISOString();
      return value.slice(5, precise ? 19 : 16).replace('-','/').replace('T',' ');
    };
    const badge = version => `<span class="ri-version" title="${E(version)}">${E(/^v/i.test(version) ? version : 'v' + version)}</span>`;
    const projectLabel = value => `<span class="ri-name" title="${E(value)}">${glyph(value)}<bdi>${E(name(value))}</bdi></span>`;

    function order(field, title) {
      const current = field === sort;
      const direction = ascending ? '↑' : '↓';
      return `<button type="button" data-ri="${field}" ${pressed(current)}>${title}${current ? direction : I('ChevronsUpDown',14)}</button>`;
    }

    function heading() {
      const time = order('last',events ? L('上报时间','Reported') : L('最近上报','Last seen'));
      const label = `<span>${events ? L('本次上报','Report') : L('问题','Issue')}</span>`;
      const meta = `${product ? '' : `<span class="ri-desk">${L('所属项目','Project')}</span>`}<span class="ri-desk">${L('版本','Version')}</span>`;
      return `<div class="ri-head">${events ? time + label + meta : label + meta +
        `<span class="ri-desk">${order('count',L('上报次数','Count'))}</span>` + time}</div>`;
    }

    function line({ group: g, event, at }, index, max) {
      const activeRow = selected?.group.id === g.id && selected.event?.eventId === event?.eventId;
      const main = `<span class="ri-main">
        <b>${g.resolved ? '<span class="ri-done">'+L('已处理','Resolved')+'</span>' : ''}${E(event?.message ?? g.message)}</b>
        <small class="ri-desk">${E([g.code,g.module].filter(Boolean).join(' · '))}</small>
        <small class="ri-mini">${E([product ? '' : name(g.product),g.code,event ? '' : g.version].filter(Boolean).join(' · '))}</small>
      </span>`;
      const meta = `${product ? '' : `<span class="ri-desk">${projectLabel(g.product)}</span>`}<span class="ri-desk">${badge(g.version)}</span>`;
      const time = `<span class="ri-date" title="${date(at,true)} UTC+8">${date(at,events)}</span>`;
      const count = `<span class="ri-number ri-desk"><b>${E(g.count)}</b><span><i style="width:${100 * g.count / max}%"></i></span></span>`;
      const side = `<span class="ri-mini ri-tail"><b>${events ? date(at,true) : L(g.count+' 次',g.count+'×')}</b><small>${events ? E(g.version) : date(at)}</small></span>`;
      return `<button type="button" class="ri-item" data-ri="issue" data-index="${index}" ${pressed(activeRow)}>
        ${events ? time + main + meta : main + meta + count + time}${side}<span class="ri-arrow">${I('ChevronRight',15)}</span>
      </button>`;
    }

    function drawList() {
      root.classList.toggle('ri-split', !!selected);
      root.classList.toggle('ri-stream', events);
      root.classList.toggle('ri-one', !!product);
      root.querySelector('[data-ri="groups"]').setAttribute('aria-pressed', !events);
      root.querySelector('[data-ri="events"]').setAttribute('aria-pressed', events);
      detail.hidden = !selected;
      if (!selected) detail.replaceChildren();
      hint.hidden = !events;
      if (busy) {
        list.innerHTML = waiting;
        return;
      }
      if (failed) {
        list.innerHTML = `<div role="alert" class="ri-empty">${L('未能获取最新报告。','Unable to load reports.')} <button type="button" class="btn" data-ri="refresh">${L('重试','Retry')}</button></div>`;
        return;
      }
      const term = search.value.trim() || filter.value !== 'all';
      const max = Math.max(1,...visible.map(r=>r.group.count));
      const pages = Math.ceil(total/pageSize);
      if (!visible.length) {
        list.innerHTML = `<div class="ri-empty">${I('Inbox',24)}
          <b>${term ? L('没有找到匹配的问题','No matching issues') : L('暂未收到问题报告','No reports yet')}</b>
          <button type="button" class="btn" data-ri="${term ? 'clear' : 'setup'}">${term ? L('清空筛选','Reset filters') : L('API 接入','API setup')}</button>
        </div>`;
        return;
      }
      const foot = pages <= 1 ? '' : `<div class="apart ri-footer">
        <span>${L('共 ' + total + ' 条记录',total + ' results')}</span>
        <div class="row"><button type="button" class="ri-icon" data-ri="prev" aria-label="${L('上一页','Previous page')}" ${page ? '' : 'disabled'}>${I('ChevronLeft')}</button>
          <span>${page+1} / ${pages}</span>
          <button type="button" class="ri-icon" data-ri="next" aria-label="${L('下一页','Next page')}" ${page+1 < pages ? '' : 'disabled'}>${I('ChevronRight')}</button>
        </div>
      </div>`;
      list.innerHTML = heading() + visible.map((item,index) => line(item,index,max)).join('') + foot;
    }

    function drawTimeline(items, target) {
      const timeline = $('riTimeline'), g = selected.group;
      const missing = !!target && !items.some(item => item.eventId === target);
      const legacy = items.some(item => item.legacy);
      const total = L('累计 ' + g.count + ' 次　可查 ' + items.length + ' 条', g.count + ' total · ' + items.length + ' available');
      timeline.innerHTML = `<div class="apart ri-history"><h3>${L('上报记录','Reports')}</h3><small>${E(total)}</small></div>
        ${missing || !items.length ? `<p class="small">${L('该记录已更新或过期，请刷新列表。','This report changed or expired. Refresh the list.')}</p>` : ''}
        ${items.map((item,i) => {
          const tag = item.legacy ? L('历史样本','Legacy') : i ? '' : L('最新','Latest');
          return `<details class="ri-entry" ${target ? item.eventId === target ? 'open' : '' : i === 0 ? 'open' : ''}>
            <summary class="ri-event">
              ${date(item.at,true)}${tag ? `<span class="ri-tag">${tag}</span>` : ''}${I('ChevronRight',14)}
            </summary>
            <div class="ri-payload"><p>${E(item.message)}</p>${item.detail ? `<pre>${E(item.detail)}</pre>` : ''}</div>
          </details>`;
        }).join('')}
        <p class="small ri-note">${legacy ? L('旧版仅保留最后一条样本，之前的上报没有明细。','Earlier versions kept only the last sample.') + ' ' : ''}${retention} · UTC+8</p>`;
    }

    function binding(g) {
      const entry = products.get(g.product);
      const current = entry.tool || '', tools = libUI.reportTools();
      const raw = `<div class="ri-summary"><span>product</span><code>${E(g.product)}</code></div>`;
      if (!current && !entry.pending) return raw;
      if (!tools.length) return raw + '<p class="small">'+L('工具库暂无可关联的工具。','No tools are available to link.')+'</p>';
      const pending = entry.pending ? L('待关联','Unlinked') : L('已关联','Linked');
      const unknown = current && entry.pending ? `<option value="${E(current)}" selected>${E(current)}</option>` : '';
      return raw + `<div class="ri-binding">
        <label for="riTool">${pending}</label>
        <select id="riTool" aria-label="${L('关联工具','Link tool')}">
          <option value="">${current ? L('解除关联','Unlink') : L('选择工具','Select tool')}</option>${unknown}
          ${tools.map(t => `<option value="${E(t.id)}" ${current===t.id?'selected':''}>${E(t.name)} · ${E(t.id)}</option>`).join('')}
        </select>
        <button class="btn" type="button" data-ri="bind" disabled>${L('确认','Confirm')}</button>
      </div>`;
    }
    function showDetail(data, target, moveFocus) {
      const g = data.group;
      const event = data.samples.find(s => s.eventId === target);
      selected = {group:g, event};
      drawList();
      detail.innerHTML = `<div class="apart ri-detail-title"><h2>${E(event?.message ?? g.message)}</h2>${close('close',L('关闭详情','Close details'))}</div>
        <div class="ri-summary">${projectLabel(g.product)}${badge(g.version)}<span>${E(g.module)}</span></div>
        <div class="ri-summary"><code>${E(g.code)}</code><small>${L('首次上报','First seen')}　${date(g.firstAt)}</small></div>
        <div class="ri-summary">
          <b>${g.resolved ? L('已处理','Resolved') : L('未处理','Open')}</b>
          <button type="button" class="btn" data-ri="resolve">${g.resolved ? L('重新打开','Reopen') : L('标记已处理','Resolve')}</button>
          <small>${L('再次上报自动重开','Reopens on recurrence')}</small>
        </div>
        ${binding(g)}
        <div id="riTimeline"></div>`;
      const select = $('riTool');
      if (select) select.onchange = () => {
        detail.querySelector('[data-ri="bind"]').disabled = select.value === (products.get(g.product).tool || '');
      };
      drawTimeline(data.samples,target);
      if (moveFocus) {
        detail.querySelector('[data-ri="close"]').focus({preventScroll:true});
        detail.scrollIntoView({block:'nearest'});
      }
    }

    function closeDetail() {
      const index = visible.findIndex(row => row.group.id === selected.group.id &&
        row.event?.eventId === selected.event?.eventId);
      selected = null;
      saved.focus = saved.target = '';
      drawList();
      list.querySelectorAll('.ri-item')[Math.max(0,index)]?.focus();
    }
    function restart() {
      page = 0;
      sort = 'last';
      ascending = false;
      load();
    }

    function updateProducts(rows) {
      libUI.updateReportStats(rows);
      const ids = new Set(libUI.reportTools().map(t=>t.id));
      const all = {index:0, issues:0, count:0};
      products = new Map([['',all]]);
      for (const r of rows) {
        products.set(r.product,{...r,index:products.size,issues:r.groups,pending:!ids.has(r.tool || r.product)});
        all.issues += r.groups;
        all.count += r.count;
      }
      if (!products.has(product)) products.set(product,{index:products.size, issues:0, count:0});
      const last = rows.length ? L(' · 最近上报 ',' · Last report ') + date(rows[0].lastAt) + ' UTC+8' : '';
      $('riCapacity').textContent = L('全站共用 '+all.issues+'/150 个问题 · 每组最近 5 条，最长 30 天 · 满额时先移除最久未更新的问题',
        all.issues+'/150 issues across all products · Up to 5 samples per issue for 30 days · Least recently updated removed first at capacity') + last;
      drawProducts();
    }

    async function load(focus = '', target = '', moveFocus = false) {
      if (!active() || saving) return;
      clearTimeout(timer);
      const request = ++serial;
      busy = refresh.disabled = picker.disabled = true;
      failed = false;
      selected = null;
      saved = {q:search.value, state:filter.value, page, sort, asc:ascending, focus, target};
      drawList();
      try {
        const data = await post('page',{...query(saved.q), state:saved.state, product,
          mode:events?'events':'groups', page, sort, asc:ascending, focus});
        if (!active() || request !== serial) return;
        status.textContent = data.configured ? '' : L('尚未配置上报密钥。','The upload key is not configured.');
        credential.disabled = !data.configured;
        updateProducts(data.products);
        page = saved.page = data.page;
        pageSize = data.limit;
        total = data.total;
        visible = data.items.map(group => ({group, at:group.at,
          event:events ? {message:group.message, eventId:group.id+':'+group.sample} : null}));
        busy = false;
        if (data.group) showDetail(data,target,moveFocus);
        else {
          if (focus) {
            status.textContent = L('该问题已过期或移除。','This issue expired or was removed.');
            saved.focus = saved.target = '';
          }
          drawList();
        }
      } catch {
        if (!active() || request !== serial) return;
        failed = true;
        busy = false;
        selected = null;
        $('riCapacity').textContent = '';
        $('riProjects').replaceChildren();
        picker.hidden = true;
        drawList();
      } finally {
        if (active() && request === serial) refresh.disabled = picker.disabled = false;
      }
    }

    async function change(op) {
      if (!selected || saving) return;
      const {id,seq,resolved,product:key} = selected.group;
      const previous = products.get(key).tool || '';
      const body = op === 'bind' ? {product:key,previous,tool:$('riTool').value} : {id,seq,resolved:!resolved};
      saving = root.inert = true;
      let error = '';
      try {
        await post(op,body);
        if (active() && op === 'bind') resetLibraryReports();
      } catch (e) {
        error = e.message;
      } finally {
        saving = root.inert = false;
      }
      if (!active()) return;
      const keep = error || op === 'bind' || filter.value === 'all';
      await load(keep ? id : '', keep ? saved.target : '');
      if (error && active()) status.textContent = error;
    }

    root.addEventListener('report-hit', e => {
      if (!active() || saving) return;
      select();
      filter.value = 'all';
      search.value = '';
      page = 0;
      sort = 'last';
      ascending = false;
      load(e.detail,'',true);
    });
    filter.onchange = restart;
    search.oninput = () => {
      if (!active() || saving) return;
      page = 0;
      saved = {q:search.value, state:filter.value, page, sort, asc:ascending};
      clearTimeout(timer);
      serial++;
      selected = null;
      busy = true;
      drawList();
      timer = setTimeout(() => load(),180);
    };
    root.onkeydown = e => {
      if (active() && selected && e.key === 'Escape') {
        e.stopPropagation();
        closeDetail();
      }
    };
    root.onclick = e => {
      const button = e.target.closest('button[data-ri]');
      if (!button || !active()) return;
      const action = button.dataset.ri, index = Number(button.dataset.index);
      if (action === 'setup') {
        guide.hidden = button === $('riSetup') || guide.contains(button) ? !guide.hidden : false;
        $('riSetup').setAttribute('aria-expanded',!guide.hidden);
        notice.textContent = '';
        if (guide.hidden) $('riSetup').focus();
        else {
          example();
          guide.querySelector('button').focus();
        }
        return;
      }
      if (action === 'groups' || action === 'events') {
        events = action === 'events';
        restart();
        return;
      }
      if (busy || saving) return;
      switch (action) {
        case 'refresh': load(saved.focus,saved.target); break;
        case 'project': choose(index); break;
        case 'issue': load(visible[index].group.id,visible[index].event?.eventId,true); break;
        case 'resolve': change('status'); break;
        case 'bind': change('bind'); break;
        case 'close': closeDetail(); break;
        case 'clear':
          filter.value = 'all';
          search.value = '';
          search.focus();
          restart();
          break;
        case 'last':
        case 'count':
          ascending = sort === action ? !ascending : false;
          sort = action;
          page = 0;
          load().then(()=>active() && list.querySelector(`[data-ri="${action}"]`)?.focus());
          break;
        case 'prev':
        case 'next':
          page += action === 'next' ? 1 : -1;
          load().then(()=>active() && list.querySelector('.ri-item')?.focus());
          break;
      }
    };
    // A global search hit can supply a new focus immediately after navigation.
    queueMicrotask(() => { if (!serial) load(saved.focus,saved.target); });
  }

  return { render, mount, select, reset, hits, openHit };
})();

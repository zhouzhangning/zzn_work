// Report data only lives in the mounted administrator view. Fetch details on demand.
const reportUI = (() => {
  const url = 'https://zznw.pages.dev/ingest/v1/reports';
  const pageSize = 8;
  let product = '', events = false, generation = 0;

  function select(value = '', mode = 'groups') {
    product = value;
    events = mode === 'events';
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
        <p class="note">${L('按 product 识别项目，相同版本、模块和错误码合并计数。字段均为文本，module 和 detail 可省略。每份最多 8 KiB，请先移除个人信息、密码与凭据。','Set product to the project ID. Reports with matching versions, modules and codes are grouped. All fields are text. The module and detail fields are optional. Limit each report to 8 KiB and remove personal data and credentials.')}</p>
      </div>
      <p id="riStatus" class="small" role="alert"></p>
      <div id="riProjects"></div>
      <div class="ri-toolbar">
        <div class="ri-tabs">
          <button type="button" data-ri="groups">${I('List')}${L('问题汇总','Issues')}</button>
          <button type="button" data-ri="events">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
            ${L('上报记录','Reports')}
          </button>
        </div>
        <select id="riProduct" aria-label="${L('选择项目','Select project')}" hidden></select>
        <label class="ri-search">${I('Search',16)}<input id="riSearch" type="search" autocomplete="off" placeholder="${L('搜索问题、错误码、项目','Search issues, codes, projects')}" aria-label="${L('搜索问题','Search issues')}"></label>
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
    let groups = [], history = null, products = new Map(), visible = [];
    let selected = null, page = 0, sort = 'last', ascending = false, detailRequest = 0;
    let busy = false, failed = false;

    function example() {
      $('riJSON').textContent = JSON.stringify({
        product: product || 'example-app', version: '1.0.0', code: 'REQUEST_TIMEOUT',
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

    const name = value => value ? reportProductName(value) : L('全部项目','All projects');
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
          ${glyph(value)}<span><b>${E(name(value))}</b><small>${L(issues + ' 个问题',issues + (issues === 1 ? ' issue' : ' issues'))} · ${L(count + ' 次上报',count + (count === 1 ? ' report' : ' reports'))}</small></span>
          ${value === product ? I('Check',15) : ''}
        </button>`;
      }).join('');
      picker.hidden = keys.length <= 4;
      if (!picker.hidden) picker.innerHTML = keys.map((value, i) =>
        `<option value="${i}" ${value === product ? 'selected' : ''}>${E(name(value))}${value && value !== name(value) ? ' · ' + E(value) : ''}</option>`).join('');
      example();
    }
    function choose(index) {
      if (!active() || busy) return;
      product = [...products.keys()][index] || '';
      search.value = '';
      drawProducts();
      restart();
    }
    picker.onchange = () => choose(Number(picker.value));

    const date = (at, precise = false) => {
      const value = new Date(Number(at) + 8 * 3600000).toISOString();
      return value.slice(5, precise ? 19 : 16).replace('-','/').replace('T',' ');
    };
    const badge = version => `<span class="ri-version">${E(/^v/i.test(version) ? version : 'v' + version)}</span>`;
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
        <b>${E(event?.message ?? g.message)}</b>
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
      const term = search.value.trim().toLowerCase();
      const own = groups.filter(g => !product || g.product === product);
      const max = Math.max(1,...own.map(g => g.count));
      const rows = events ? history : groups.map(group => ({group, at: group.lastAt}));
      const filtered = rows.filter(({group: g,event}) => (!product || product === g.product) &&
        (!term || [event?.message ?? g.message,g.code,g.module,g.version,g.product,name(g.product)]
          .some(value => value?.toLowerCase().includes(term))));
      filtered.sort((a,b) => (ascending ? -1 : 1) * ((sort === 'count' && b.group.count - a.group.count) || b.at - a.at));
      const pages = Math.ceil(filtered.length / pageSize);
      page = Math.max(0,Math.min(page,pages - 1));
      visible = filtered.slice(page * pageSize, (page + 1) * pageSize);
      if (!visible.length) {
        list.innerHTML = `<div class="ri-empty">${I('Inbox',24)}
          <b>${term ? L('没有找到匹配的问题','No matching issues') : L('暂未收到问题报告','No reports yet')}</b>
          <button type="button" class="btn" data-ri="${term ? 'clear' : 'setup'}">${term ? L('清空搜索','Clear search') : L('API 接入','API setup')}</button>
        </div>`;
        return;
      }
      const foot = pages <= 1 ? '' : `<div class="apart ri-footer">
        <span>${L('共 ' + filtered.length + ' 条记录',filtered.length + ' results')}</span>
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

    async function open(row) {
      const request = ++detailRequest;
      selected = row;
      drawList();
      const g = row.group;
      detail.innerHTML = `<div class="apart ri-detail-title"><h2>${E(row.event?.message ?? g.message)}</h2>${close('close',L('关闭详情','Close details'))}</div>
        <div class="ri-summary">${projectLabel(g.product)}${badge(g.version)}<span>${E(g.module)}</span></div>
        <div class="ri-summary"><code>${E(g.code)}</code><small>${L('首次上报','First seen')}　${date(g.firstAt)}</small></div>
        <div id="riTimeline">${waiting}</div>`;
      detail.querySelector('[data-ri="close"]').focus({preventScroll:true});
      detail.scrollIntoView({block:'nearest'});
      try {
        const { items } = await api('reports?id=' + encodeURIComponent(g.id));
        if (active() && request === detailRequest) drawTimeline(items,row.event?.eventId);
      } catch {
        if (!active() || request !== detailRequest) return;
        $('riTimeline').innerHTML = `<div class="ri-empty" role="alert">${L('未能加载上报记录。','Could not load reports.')}<button type="button" class="btn" data-ri="retry">${L('重试','Retry')}</button></div>`;
      }
    }

    function dismiss() {
      selected = null;
      detailRequest++;
      drawList();
    }
    function closeDetail() {
      const index = visible.findIndex(row => row.group.id === selected.group.id &&
        row.event?.eventId === selected.event?.eventId);
      dismiss();
      list.querySelectorAll('.ri-item')[index]?.focus();
    }
    function restart() {
      page = 0;
      sort = 'last';
      ascending = false;
      dismiss();
    }

    async function load(reload = true) {
      if (!active() || busy) return;
      busy = refresh.disabled = picker.disabled = true;
      failed = false;
      dismiss();
      try {
        if (reload) {
          const data = await api('reports?view=summary');
          if (!active()) return;
          groups = data.items;
          history = null;
          status.textContent = data.configured ? '' : L('尚未配置上报密钥。','The upload key is not configured.');
          credential.disabled = !data.configured;
          products = new Map([['',{index:0, issues:0, count:0}]]);
          function ensure(key) {
            if (!products.has(key)) products.set(key,{index:products.size, issues:0, count:0});
            return products.get(key);
          }
          for (const g of groups) {
            for (const key of ['',g.product]) {
              const stats = ensure(key);
              stats.issues++;
              stats.count += g.count;
            }
          }
          ensure(product);
          drawProducts();
        }
        if (events && !history) {
          const { items } = await api('reports?view=events');
          if (!active()) return;
          const byId = new Map(groups.map(g => [g.id,g]));
          history = items.filter(e => byId.has(e.id)).map(event => ({group:byId.get(event.id), event, at:event.at}));
        }
      } catch {
        failed = true;
      } finally {
        if (active()) {
          busy = refresh.disabled = picker.disabled = false;
          drawList();
        }
      }
    }

    search.oninput = () => {
      if (!active()) return;
      page = 0;
      dismiss();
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
        if (!busy && (failed || (events && !history))) {
          page = 0;
          ascending = false;
          sort = 'last';
          load(failed);
        } else restart();
        return;
      }
      if (busy) return;
      switch (action) {
        case 'refresh': load(); break;
        case 'project': choose(index); break;
        case 'issue': open(visible[index]); break;
        case 'retry': open(selected); break;
        case 'close': closeDetail(); break;
        case 'clear':
          search.value = '';
          search.focus();
          restart();
          break;
        case 'last':
        case 'count':
          ascending = sort === action ? !ascending : false;
          sort = action;
          page = 0;
          dismiss();
          list.querySelector(`[data-ri="${action}"]`)?.focus();
          break;
        case 'prev':
        case 'next':
          page += action === 'next' ? 1 : -1;
          dismiss();
          list.querySelector('.ri-item')?.focus();
          break;
      }
    };
    load();
  }

  return { render, mount, select, reset };
})();

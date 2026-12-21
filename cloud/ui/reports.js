// The inbox is loaded on demand. Keep the write-only key out of the DOM and web storage.
async function openReports() {
  if (!mine() || !admin() || reviewing || loading || pendingSave) return;
  const url = 'https://zznw.pages.dev/ingest/v1/reports';
  const sample = JSON.stringify({
    product: 'vision-inspect',
    version: '2.4.1',
    code: 'CAM_TIMEOUT',
    message: L('相机采集超时', 'Camera timed out'),
    module: 'camera',
    detail: 'Camera.WaitFrame · 3000 ms',
  }, null, 2);
  const time = new Intl.DateTimeFormat(EN ? 'en-GB' : 'zh-CN', {
    timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const count = n => L(n + ' 次', n + (n === 1 ? ' event' : ' events'));
  const row = r => `<details class="ri-item">
    <summary>
      <span class="grow">
        <span class="ri-label"><bdi>${E(r.product)}</bdi> · ${E(r.version)} · ${E(r.code)}</span>
        <b class="ri-message">${E(r.message)}</b>
      </span>
      <span class="ri-info"><b>${E(count(r.count))}</b><small>${E(time.format(r.lastAt))}</small></span>
      ${I('ChevronRight', 15)}
    </summary>
    <div class="ri-detail">
      ${r.module ? `<p class="note">${L('模块','Module')} · ${E(r.module)}</p>` : ''}
      ${r.detail ? `<pre>${E(r.detail)}</pre>` : ''}
      <small>${L('首次','First')} ${E(time.format(r.firstAt))}　${L('最近','Last')} ${E(time.format(r.lastAt))} · UTC+8</small>
    </div>
  </details>`;

  modal(L('问题报告', 'Issue reports'), `
    <section id="reportInbox">
      <details class="ri-api">
        <summary>${I('CodeXml')}<b class="grow">${L('API 接入','API setup')}</b>${I('ChevronRight', 15)}</summary>
        <div class="stack">
          <div class="row wrap">
            <code class="grow">POST ${url}</code>
            <button type="button" class="tbtn" id="riAddress">${I('Copy', 14)}${L('复制地址','Copy URL')}</button>
          </div>
          <pre>Content-Type: application/json
Authorization: Bearer &lt;${L('上报密钥','upload key')}&gt;</pre>
          <p class="note">${L('客户端使用的密钥仅可上报，不能读取报告。请勿填入管理员密码。','The client key can only submit reports. Never use your admin password.')}</p>
          <div class="row wrap">
            <button type="button" class="btn" id="riKey" disabled>${I('LockKeyhole', 15)}${L('复制上报密钥','Copy upload key')}</button>
            <button type="button" class="btn" id="riSample">${I('Copy', 15)}${L('复制 JSON 示例','Copy JSON sample')}</button>
          </div>
          <p id="riCopy" role="status" aria-live="polite"></p>
          <pre>${E(sample)}</pre>
          <p class="note">${L('所有字段均为文本，module 和 detail 可省略。每份最多 8 KiB。请先移除个人信息、密码与凭据。','All fields are text. The module and detail fields are optional. Limit each report to 8 KiB and remove personal data and credentials.')}</p>
        </div>
      </details>
      <div class="apart ri-toolbar">
        <h3 id="riCount" aria-live="polite"></h3>
        <button type="button" class="btn" id="riRefresh">${L('刷新','Refresh')}</button>
      </div>
      <p class="small">${L('相同产品、版本、模块和错误码合并计数，展示最新内容。近 30 天最多保留 150 组。','Grouped by product, version, module and code. Latest sample shown, up to 150 groups from the last 30 days.')}</p>
      <p id="riStatus" role="alert"></p>
      <div id="riItems"></div>
    </section>`, '', true);
  dialog.classList.add('ri-drawer');
  const root = $('reportInbox'), list = $('riItems'), status = $('riStatus'), title = $('riCount');
  const refresh = $('riRefresh'), credential = $('riKey'), notice = $('riCopy');
  const active = () => root.isConnected && dialog.open && mine() && admin();
  dialog.addEventListener('close', () => root.remove(), { once: true });

  function copier(button, read) {
    button.onclick = async () => {
      if (!active()) return;
      button.disabled = true;
      notice.textContent = '';
      try {
        const value = read();
        if (typeof value === 'string') {
          await navigator.clipboard.writeText(value);
        } else {
          const { key } = await value;
          if (!active()) return;
          if (!key) throw Error();
          await navigator.clipboard.writeText(key);
        }
        notice.textContent = L('已复制到剪贴板。','Copied to clipboard.');
      } catch {
        notice.textContent = L('复制失败，请检查网络和剪贴板权限。','Copy failed. Check your connection and clipboard permissions.');
      } finally {
        button.disabled = false;
      }
    };
  }
  copier($('riAddress'), () => url);
  copier($('riSample'), () => sample);
  copier(credential, () => api('reports/key', 'POST', '{}'));

  async function load() {
    if (!active()) return;
    refresh.disabled = true;
    title.textContent = L('读取中…', 'Loading…');
    status.textContent = '';
    try {
      const { items, configured } = await api('reports');
      if (!active()) return;
      const records = items.map(row).join('');
      credential.disabled = !configured;
      title.textContent = L('最近问题', 'Recent issues') + ' · ' + items.length;
      list.innerHTML = records || `<div class="empty">${I('Inbox', 26)}
        <b>${L('暂未收到问题报告','No reports yet')}</b>
        <p>${L('展开上方「API 接入」查看地址和示例。','Open API setup above for the URL and sample.')}</p></div>`;
      if (!configured) status.textContent = L('尚未配置上报密钥。','The upload key is not configured.');
    } catch {
      if (!active()) return;
      title.textContent = L('最近问题', 'Recent issues');
      status.textContent = L('未能获取最新报告，请稍后刷新。','Could not load the latest reports. Try refreshing later.');
    } finally {
      refresh.disabled = false;
    }
  }
  refresh.onclick = load;
  await load();
}

import { useState, useEffect, useRef } from 'react';
import {
  Check,
  X,
  Eye,
  SlidersHorizontal,
  RefreshCw,
  Search,
  ShieldCheck,
  Clock3,
  Globe2,
  ArrowLeft,
  UsersRound,
  LayoutDashboard,
} from 'lucide-react';
import {
  features,
  levels,
  options,
  enabledOptions,
  plans,
  durations,
  policy,
  expired,
  rightsOf,
  possible,
  describe,
  validRights,
} from '../permissions.mjs';
import { access, roleList, OWNER, statusText } from './model.mjs';

const date = (ms) =>
  new Date(ms).toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
const term = (n) => (n ? n + ' 天' : '长期有效');
const planTitle = (r) => plans[r.plan]?.[0] || '原有权限';
const intentLabel = (intent) =>
  intent === '查看项目' ? '查看任务' : intent === '项目协作' ? '任务协作' : intent;
const change = (s, k, v) => s.slice(0, k) + v + s.slice(k + 1);
const search = (u, q) =>
  [u.login, u.name, u.company, u.post].join(' ').toLowerCase().includes(q.trim().toLowerCase());
const statuses = { pending: '待审核', returned: '待补充', rejected: '已驳回' };
const usable = (u) => !u.left && !u.missing && !expired(u) && u.status === 'active';
function Who({ u }) {
  return (
    <div className="ar-who">
      <span>{Array.from(u.name)[0]}</span>
      <div>
        <b>{u.name}</b>
        <small>
          @{u.login} · {u.company || u.post || '个人用户'}
        </small>
      </div>
    </div>
  );
}
function Select({ label, value, items, on }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => on(e.target.value)}>
      {items.map(([k, t]) => (
        <option key={k} value={k}>
          {t}
        </option>
      ))}
    </select>
  );
}
function Sheet({ title, close, children, footer, wide = false, busy = false, error }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={'modal ar ' + (wide ? 'wide drawer' : '')}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="inside">
        <div className="dhead">
          <h2>{title}</h2>
          <button className="ar-icon" aria-label="关闭" disabled={busy} onClick={close}>
            <X size={18} />
          </button>
        </div>
        <div className="dmain">{children}</div>
        {error && (
          <div className="ar-error" role="alert">
            {error}
          </div>
        )}
        <div className="footer">
          <button className="btn" disabled={busy} onClick={close}>
            取消
          </button>
          {footer}
        </div>
      </div>
    </dialog>
  );
}
function Settings({ ctx, close }) {
  const [cfg, set] = useState(ctx.s.registration || policy),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  async function save() {
    wait(true);
    try {
      await ctx.bridge.patchAccess({ action: 'settings', ...cfg, version: ctx.s.version });
      close();
    } catch (e) {
      fail(e.message);
      wait(false);
    }
  }
  return (
    <Sheet
      {...{ close, busy, error }}
      title="注册设置"
      footer={
        <button disabled={busy} className="btn primary" onClick={save}>
          保存设置
        </button>
      }
    >
      <label className="ar-line">
        <div>
          <b>开放注册</b>
          <small>关闭后保留已有申请及账号。</small>
        </div>
        <input
          type="checkbox"
          role="switch"
          checked={cfg.open}
          onChange={() => set({ ...cfg, open: !cfg.open })}
        />
      </label>
      <div className="ar-tip">
        <ShieldCheck size={17} />
        始终需要管理员审核。新账号不继承全员权限。
      </div>
      {[
        ['plan', '审核默认模板', plans.map(([name], k) => [k, name])],
        ['days', '默认有效期', durations.map((n) => [n, term(n)])],
        ['retention', '申请保留期', [7, 14, 30].map((n) => [n, term(n)])],
      ].map(([k, t, items]) => (
        <label className="ar-line" key={k}>
          {t}
          <Select label={t} items={items} value={cfg[k]} on={(x) => set({ ...cfg, [k]: Number(x) })} />
        </label>
      ))}
      <small>
        模板和有效期只为审核提供初始值。未完成申请和驳回记录按提交或处理时的保留期清理。通过后删除申请说明。
      </small>
    </Sheet>
  );
}
export function RightsDialog({ ctx, u, close, applicant = false, initial = 'edit', done }) {
  const { s, bridge } = ctx,
    cfg = s.registration || policy;
  const [version] = useState(s.version);
  const [base] = useState(s);
  const [original] = useState(() =>
    applicant ? { plan: cfg.plan, days: cfg.days, m: plans[cfg.plan][2], extra: '000' } : rightsOf(u),
  );
  const [r, set] = useState(original),
    [picked, pick] = useState({}),
    [stage, show] = useState(initial),
    [q, query] = useState('');
  const [busy, wait] = useState(false),
    [error, fail] = useState('');
  const old = (p) => base.grants.find((g) => g.p === p && g.id === u.id)?.level ?? -1;
  const changes = Object.entries(picked)
    .filter(([p, v]) => old(p) !== v)
    .map(([p, level]) => ({ p, level }));
  const updated = {
    ...s,
    users: [
      ...s.users.filter((x) => x.id !== u.id),
      {
        ...u,
        status: applicant ? 'active' : u.status,
        rights: { ...r, until: 0 },
        depts: u.depts || [],
        publicSignup: applicant || u.publicSignup,
      },
    ],
    grants: [
      ...base.grants.filter((g) => g.id !== u.id || !Object.hasOwn(picked, g.p)),
      ...Object.entries(picked)
        .filter(([, level]) => level >= 0)
        .map(([p, level]) => ({ p, level, id: u.id })),
    ],
  };
  const result = s.projects.map((p) => ({ ...p, ...access(updated, u.id, p.id) }));
  const granted = result.filter((p) => p.level > 0);
  const selected = features.filter(([i]) => r.m[i] !== '0');
  const actions = enabledOptions(r);
  const diff = describe(r, applicant ? undefined : original, false);
  const roleName = (n) =>
    n === -1 ? (applicant || u.publicSignup ? '不分配' : '继承部门') : roleList[n];
  const unchanged =
    !applicant && !changes.length && !diff.length && original.plan === r.plan && !expired(u);
  function update(i, l) {
    const m = change(r.m, i, l);
    set({ ...r, m, extra: [...r.extra].map((v, k) => (possible(m, k) ? v : '0')).join('') });
  }
  function choosePlan(plan, template) {
    // Preserve existing archive access without granting it to new accounts.
    const m = change(template, 7, original.m[7]);
    const extra = possible(m, 1) ? change('000', 1, r.extra[1]) : '000';
    set({ ...r, plan, m, extra });
  }
  async function save() {
    wait(true);
    try {
      await bridge.patchAccess({
        version,
        action: applicant ? 'approve' : 'rights',
        id: u.id,
        rights: r,
        changes,
      });
      close();
      done?.();
    } catch (e) {
      fail(e.message);
      wait(false);
    }
  }
  const edit = stage === 'edit';
  return (
    <Sheet
      key={stage}
      title={
        edit
          ? applicant
            ? '审核并配置权限'
            : '配置功能权限'
          : applicant
            ? '确认开通权限'
            : '确认权限变更'
      }
      wide
      close={close}
      error={error}
      busy={busy}
      footer={
        edit ? (
          <button className="btn primary" disabled={!validRights(r)} onClick={() => show('preview')}>
            <Eye size={16} />
            预览并确认
          </button>
        ) : (
          <>
            <button className="btn" disabled={busy} onClick={() => show('edit')}>
              返回修改
            </button>
            <button className="btn primary" disabled={busy || unchanged} onClick={save}>
              {busy ? '保存中…' : applicant ? '确认开通' : expired(u) ? '续期并保存' : '保存权限'}
            </button>
          </>
        )
      }
    >
      <Who u={u} />
      {applicant && (
        <div className="ar-note">
          <small>
            {intentLabel(u.intent)} · {date(u.submitted)} 申请
          </small>
          {u.note}
        </div>
      )}
      {edit ? (
        <>
          <div className="ar-line">
            <h3>权限模板</h3>
            <label>
              有效期　
              <Select
                label="账号有效期"
                value={r.days}
                items={durations.map((n) => [n, term(n)])}
                on={(v) => set({ ...r, days: Number(v) })}
              />
            </label>
          </div>
          <div className="ar-plans">
            {plans.map(([title, hint, m], plan) => {
              const Icon = [Globe2, UsersRound, LayoutDashboard][plan];
              return (
                <button
                  key={title}
                  aria-pressed={r.plan === plan}
                  onClick={() => choosePlan(plan, m)}
                >
                  <b>
                    <Icon size={16} />
                    {title}
                  </b>
                  <small>{hint}</small>
                </button>
              );
            })}
          </div>
          <small>切换模板会重设功能和额外操作，保留任务选择与期限。</small>
          <section>
            <div className="ar-line">
              <h3>功能权限</h3>
              <small>使用包含查看</small>
            </div>
            {features.map(([i, label, view, use]) => (
              <div className="ar-line ar-feature" key={i}>
                <div>
                  <b>{label}</b>
                  <small>{['隐藏入口，禁止访问', view, use][r.m[i]]}</small>
                </div>
                <div className="ar-seg" role="group" aria-label={label}>
                  {levels.map((v, k) => (
                    <button key={k} aria-pressed={+r.m[i] === k} onClick={() => update(i, k)}>
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>
          {r.m[1] === '0' && r.m[3] !== '0' && (
            <p className="ar-tip">“我的任务”已关闭，周报不会包含任务内容。</p>
          )}
          {!selected.length && r.m[7] === '0' && (
            <div className="ar-error">请至少开放一个功能。暂停访问请在成员详情中停用账号。</div>
          )}
          <section>
            <div className="ar-line">
              <h3>团队任务</h3>
              <small>
                可访问 {granted.length} / {result.length}
              </small>
            </div>
            {(applicant || u.publicSignup) && (
              <p className="ar-tip">
                <ShieldCheck size={16} />
                独立账号只能访问指定的团队任务，不继承部门授权。
              </p>
            )}
            {r.m[1] !== '2' && (
              <small>
                {r.m[1] === '1'
                  ? '“我的任务”仅允许查看，所选角色最多只读。'
                  : '“我的任务”已关闭，任务角色不生效。'}
              </small>
            )}
            {result.length > 6 && (
              <input
                type="search"
                value={q}
                placeholder="搜索任务"
                onChange={(e) => query(e.target.value)}
              />
            )}
            {!result.length && <small>尚未建立团队任务。</small>}
            {result
              .filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()))
              .map((p) => (
                <div key={p.id} className="ar-line ar-feature">
                  <div>
                    <b>{p.name}</b>
                    <small>
                      {p.level ? roleList[p.level] : '不可见'} · {p.via}
                    </small>
                  </div>
                  <Select
                    label={p.name + '角色'}
                    value={picked[p.id] ?? old(p.id)}
                    items={[-1, 0, 1, 2, 3].map((n) => [n, roleName(n)])}
                    on={(v) => pick({ ...picked, [p.id]: Number(v) })}
                  />
                </div>
              ))}
          </section>
          <section>
            <h3>额外操作</h3>
            {options.map(([i, t, hint]) => (
              <label className="ar-line ar-feature" key={i}>
                <div>
                  <b>{t}</b>
                  <small>{hint}</small>
                </div>
                <input
                  type="checkbox"
                  checked={r.extra[i] === '1'}
                  disabled={!possible(r.m, i)}
                  onChange={(e) => set({ ...r, extra: change(r.extra, i, +e.target.checked) })}
                />
              </label>
            ))}
          </section>
        </>
      ) : (
        <>
          <div className="ar-tip">
            <ShieldCheck size={17} />
            {planTitle(r)} · {term(r.days)} · {selected.length} 项功能 · {granted.length} 个团队任务
          </div>
          {!applicant && expired(u) && <b>保存后将从现在开始续期。</b>}
          {!applicant && u.status !== 'active' && <b>账号未启用，以下配置在启用后生效。</b>}
          <section>
            <h3>可见功能</h3>
            {selected.map(([k, t]) => (
              <div className="ar-line ar-feature" key={k}>
                {t}
                <b>{levels[r.m[k]]}</b>
              </div>
            ))}
          </section>
          <section>
            <h3>团队任务</h3>
            {granted.map((p) => (
              <div key={p.id} className="ar-line ar-feature">
                {p.name}
                <b>{roleList[p.level]}</b>
              </div>
            ))}
            {!granted.length && <small>未分配可见团队任务。</small>}
          </section>
          <section>
            <h3>额外操作</h3>
            <p>{actions.join('、') || '全部关闭'}</p>
          </section>
          {!applicant && (
            <div className="ar-note">
              <b>本次更改</b>
              {diff.map((x) => (
                <div key={x}>{x}</div>
              ))}
              {changes.map((c) => (
                <div key={c.p}>
                  {s.projects.find((p) => p.id === c.p)?.name} · {roleName(old(c.p))} →{' '}
                  {roleName(c.level)}
                </div>
              ))}
              <small>权限变更后该成员需要重新登录。仅更换功能不延长有效期。</small>
            </div>
          )}
          <small>个人数据按账号隔离。问题报告中心、注册审核、全量恢复和审计仅限管理员使用。</small>
        </>
      )}
    </Sheet>
  );
}
function Reason({ ctx, close, u, status, done }) {
  const [reply, set] = useState(''),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  async function send() {
    wait(true);
    try {
      await ctx.bridge.patchAccess({ action: status, id: u.id, version: ctx.s.version, reply });
      close();
      done();
    } catch (e) {
      fail(e.message);
      wait(false);
    }
  }
  return (
    <Sheet
      title={status === 'returned' ? '退回补充' : '驳回申请'}
      {...{ busy, error, close }}
      footer={
        <button
          className={'btn ' + (status === 'returned' ? 'primary' : 'danger')}
          disabled={!reply.trim() || busy}
          onClick={send}
        >
          {status === 'returned' ? '确认退回' : '确认驳回'}
        </button>
      }
    >
      <Who u={u} />
      <label>
        给申请人的留言
        <textarea
          rows={4}
          value={reply}
          maxLength={120}
          onChange={(e) => set(e.target.value)}
          placeholder="请说明原因，避免包含内部资料"
        />
      </label>
      <small>
        申请人下次使用账号和密码登录时会看到这条留言。
        {status === 'returned' ? '补充后可重新提交。' : '本次申请将结束。'}
      </small>
    </Sheet>
  );
}
export function AccessPanel({ ctx }) {
  const { s, nav, bridge } = ctx,
    review = nav === 'review';
  const [items, setItems] = useState(null),
    [filter, choose] = useState('pending'),
    [q, query] = useState(''),
    [active, select] = useState(null),
    [sheet, open] = useState(''),
    [error, fail] = useState(''),
    [tick, reload] = useState(0),
    [slot, slotTo] = useState('all'),
    [which, show] = useState('all');
  const refresh = () => reload((x) => x + 1);
  const close = () => open('');
  useEffect(() => {
    if (!review) return;
    let live = true;
    fail('');
    bridge
      .applications()
      .then(({ rows }) => {
        if (live) setItems(rows);
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [review, tick, s.reviewCount, s.version]);
  const list = (items || []).filter((u) => u.status === filter && search(u, q));
  const u = list.find((x) => x.id === active) || list[0];
  const config = s.registration || policy;
  const searchBox = (
    <label className="ar-search">
      <Search size={16} />
      <input
        type="search"
        value={q}
        aria-label="搜索姓名或账号"
        placeholder="姓名、账号或单位"
        onChange={(e) => {
          query(e.target.value);
          select(null);
        }}
      />
    </label>
  );
  const users = s.users.filter((u) => !u.left && u.id !== OWNER && search(u, q));
  return (
    <div className="ar">
      <div className="head">
        <div>
          <h1>
            {review ? '注册审核' : '功能权限'}
            {review && (
              <span className={'ar-pill ' + (config.open ? 'yes' : '')}>
                {config.open ? '开放注册中' : '注册已关闭'}
              </span>
            )}
          </h1>
          <p>
            {review
              ? '核对申请用途，按需开通功能与任务。'
              : '按账号设置可见范围，或选择一项功能核对实际可用成员。'}
          </p>
        </div>
        {review ? (
          <div className="row">
            <button className="ar-icon" aria-label="刷新申请" onClick={refresh}>
              <RefreshCw size={16} />
            </button>
            <button className="btn" onClick={() => open('settings')}>
              <SlidersHorizontal size={16} />
              注册设置
            </button>
          </div>
        ) : (
          <button className="btn" onClick={() => ctx.go('inspect')}>
            <Eye size={16} />
            权限检查
          </button>
        )}
      </div>
      {error && (
        <p className="ar-error" role="alert">
          {error}
        </p>
      )}
      {review ? (
        <div className={'ar-review ' + (active && u ? 'ar-selected' : '')}>
          <div className="panel ar-queue">
            {searchBox}
            <div className="ar-filters">
              {Object.entries(statuses).map(([k, v]) => (
                <button
                  key={k}
                  aria-pressed={filter === k}
                  onClick={() => {
                    choose(k);
                    select(null);
                    query('');
                  }}
                >
                  {v} {items?.filter((x) => x.status === k).length || 0}
                </button>
              ))}
            </div>
            <div className="ar-queue-body">
              {list.map((item) => (
                <button
                  key={item.id}
                  className="ar-person"
                  aria-pressed={item.id === u?.id}
                  onClick={() => select(item.id)}
                >
                  <Who u={item} />
                  <small>
                    {intentLabel(item.intent)} · {date(item.submitted)}
                  </small>
                </button>
              ))}
              {!list.length && (
                <div className="ar-empty">
                  {!items ? '正在读取…' : q ? '未找到匹配申请' : '暂无' + statuses[filter] + '申请'}
                </div>
              )}
            </div>
          </div>
          <section className="panel ar-detail">
            {u ? (
              <>
                <button className="ar-back" onClick={() => select(null)}>
                  <ArrowLeft size={15} />
                  返回申请列表
                </button>
                <div className="ar-line">
                  <Who u={u} />
                  <b className="ar-pill">{statuses[u.status]}</b>
                </div>
                <div className="ar-note">
                  <small>
                    {intentLabel(u.intent)} · {date(u.submitted)} 提交
                  </small>
                  {u.note}
                </div>
                {filter === 'pending' ? (
                  <>
                    <h3>开通范围</h3>
                    <p className="ar-tip">
                      <ShieldCheck size={16} />
                      默认使用{plans[config.plan][0]}模板，{term(config.days)}。团队任务需要单独指定。
                    </p>
                    <div className="ar-actions">
                      <button className="btn redline" onClick={() => open('rejected')}>
                        驳回
                      </button>
                      <button className="btn" onClick={() => open('returned')}>
                        退回补充
                      </button>
                      <button className="btn primary" onClick={() => open('approve')}>
                        <Check size={16} />
                        配置并审核
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="ar-note">
                    <small>给申请人的留言</small>
                    {u.reply}
                  </div>
                )}
                <small className="ar-time">
                  <Clock3 size={14} />
                  {date(u.expires)} 前有效
                </small>
              </>
            ) : (
              <div className="ar-empty">
                <ShieldCheck size={30} />
                <b>{items ? '当前没有可处理的申请' : '注册审核'}</b>
                <small>已开通的账号可在「功能权限」中调整。</small>
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="panel">
          <div className="ar-toolbar">
            {searchBox}
            <Select
              label="按功能查询"
              value={slot}
              items={[['all', '全部功能'], ...features.map(([k, t]) => [k, t])]}
              on={(x) => {
                slotTo(x);
                show('all');
              }}
            />
            {slot !== 'all' && (
              <Select
                label="筛选权限"
                value={which}
                items={[
                  ['all', '全部权限'],
                  ['0', '不可见'],
                  ['1', '仅查看'],
                  ['2', '可使用'],
                ]}
                on={show}
              />
            )}
          </div>
          <div className="ar-list">
            {users
              .filter((x) => which === 'all' || (usable(x) ? rightsOf(x).m[slot] : '0') === which)
              .map((x) => {
                const r = rightsOf(x),
                  live = usable(x);
                return (
                  <div className="ar-person-row" key={x.id}>
                    <Who u={x} />
                    <div>
                      <b>{slot === 'all' ? planTitle(r) : levels[live ? r.m[slot] : 0]}</b>
                      <small>
                        {live ? features.filter(([i]) => r.m[i] !== '0').length : 0} 项功能 ·{' '}
                        {x.publicSignup ? '公开注册' : '组织成员'}
                      </small>
                    </div>
                    <div>
                      <b>{expired(x) ? '已到期' : statusText[x.status]}</b>
                      <small>
                        {r.until
                          ? new Date(r.until).toLocaleDateString('zh-CN', {
                              timeZone: 'Asia/Shanghai',
                            }) + ' 到期'
                          : '长期有效'}
                      </small>
                    </div>
                    <div className="ar-actions">
                      <button className="btn flat" onClick={() => ctx.open('profile', { id: x.id })}>
                        管理
                      </button>
                      <button className="btn" onClick={() => ctx.open('features', { id: x.id })}>
                        配置权限
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
          <div className="ar-empty ar-no-users">没有匹配的成员。管理员权限由系统保留。</div>
        </section>
      )}
      {review && (
        <button className="ar-link" onClick={() => ctx.go('audit')}>
          查看历史审批记录 →
        </button>
      )}
      {sheet === 'settings' && <Settings {...{ ctx, close }} />}
      {u && sheet === 'approve' && (
        <RightsDialog key={u.id} applicant {...{ ctx, u, close }} done={refresh} />
      )}
      {u && ['returned', 'rejected'].includes(sheet) && (
        <Reason key={u.id} {...{ ctx, u, close }} status={sheet} done={refresh} />
      )}
    </div>
  );
}

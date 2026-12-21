import React, { useState, useMemo, useRef, useEffect, createContext, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ChevronsUpDown,
  ArrowRight,
  UsersRound,
  UserRound,
  UserRoundPlus,
  UserCheck,
  Search,
  FolderKanban,
  ShieldCheck,
  Shield,
  ShieldOff,
  ScanLine,
  BookOpen,
  FileText,
  Layers3,
  LockKeyhole,
  Plus,
  History,
  Network,
  KeyRound,
  Download,
  Upload,
  Eye,
  EyeOff,
  LogOut,
  RefreshCw,
  SlidersHorizontal,
  ArrowUpRight,
  Info,
  Link2,
  Clock3,
  X,
  Menu,
  PanelLeft,
  CalendarDays,
  LayoutGrid,
  ClipboardCheck,
  ArrowLeft,
  Settings2,
  CheckCircle2,
  CircleHelp,
  FileUp,
  ListTree,
  Mail,
  Lock,
  RotateCcw,
  Pencil,
  Trash2,
  UserRoundCog,
  ArrowRightLeft,
  Filter,
  MessagesSquare,
  MonitorSmartphone,
  BriefcaseBusiness,
  FolderClosed,
  UserRoundX,
  TriangleAlert,
  UserPlus,
  FileSpreadsheet,
  GitBranch,
  Globe,
  Boxes,
  Crown,
  CircleDashed,
} from 'lucide-react';
import {
  root,
  OWNER,
  roleList,
  roleNotes,
  statusText,
  person,
  dept,
  project,
  target,
  titleOf,
  isUnder,
  belongs,
  names,
  access,
  visible,
  staff,
  delta,
  setGrant,
} from './model.mjs';
const C = createContext(null),
  useApp = () => useContext(C);
const cx = (...a) => a.filter(Boolean).join(' ');
const uid = () => crypto.randomUUID?.() || Date.now() + '-' + Math.random();
const now = () =>
  new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
const ic = { scan: ScanLine, layers: Layers3, book: BookOpen, lock: Lock, file: FileText };
import { AccessPanel, RightsDialog } from './access.jsx';
import { expired, rightsOf, features, levels, enabledOptions } from '../permissions.mjs';
const pages = {
  review: ['注册审核', UserRoundPlus],
  features: ['功能权限', UserRoundCog],
  projects: ['任务空间', FolderKanban],
  feed: ['进展动态', MessagesSquare],
  week: ['团队周报', CalendarDays],
  members: ['组织与成员', UsersRound],
  grants: ['任务授权', KeyRound],
  inspect: ['权限检查', ShieldCheck],
  sync: ['钉钉同步', RefreshCw],
  audit: ['审计与操作日志', History],
  account: ['账号与安全', UserRoundCog],
};
function Logo({ dark = false }) {
  return (
    <span className={cx('logo', dark && 'dark')}>
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <ellipse
          cx="17"
          cy="19"
          rx="16.5"
          ry="9.1"
          transform="rotate(-38 17 19)"
          stroke="currentColor"
          strokeWidth="3.7"
        />
        <circle cx="17" cy="19" r="4.3" fill="currentColor" />
        <circle
          cx="28.4"
          cy="7.4"
          r="4.7"
          fill={dark ? '#6959ec' : '#aba4ff'}
          stroke={dark ? '#fff' : '#191c38'}
          strokeWidth="2"
        />
      </svg>
      Orbit
    </span>
  );
}
function Btn({ icon: I, kind = '', className = '', children, ...props }) {
  return (
    <button type="button" className={cx('btn', kind, className)} {...props}>
      {I && <I size={16} strokeWidth={1.9} />}
      {children}
    </button>
  );
}
function IconBtn({ i: I, label, ...props }) {
  return (
    <button type="button" title={label} aria-label={label} className="iconbtn" {...props}>
      <I size={17} />
    </button>
  );
}
function Avatar({ u, size = 36 }) {
  return (
    <span
      aria-hidden="true"
      className={'avatar a' + u.color}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.41) }}
    >
      {u.id === OWNER ? 'Z' : u.name.slice(0, 1)}
    </span>
  );
}
function Pic({ p }) {
  const I = ic[p.icon] || FolderClosed;
  return (
    <span className={'pic a' + p.color}>
      <I size={21} />
    </span>
  );
}
function Role({ level }) {
  return (
    <span className={'role r' + level}>
      {level === 4 && <Crown size={13} />}
      {roleList[level]}
    </span>
  );
}
function Status({ u }) {
  if (u.status==='active' && expired(u)) return <span className="state pending">已到期</span>;
  return (
    <span className={'state ' + u.status}>
      <i />
      {statusText[u.status]}
    </span>
  );
}
function Empty({ text = '暂无记录', tip, children }) {
  return (
    <div className="empty">
      <div>
        <FolderClosed size={24} />
      </div>
      <strong>{text}</strong>
      {tip && <p>{tip}</p>}
      {children}
    </div>
  );
}
function Note({ children, warn = false }) {
  return (
    <div className={cx('note', warn && 'warn')}>
      {warn ? <TriangleAlert size={16} /> : <Info size={16} />}
      <div>{children}</div>
    </div>
  );
}
function SearchBox({ q, set, placeholder = '搜索姓名、账号或部门' }) {
  return (
    <div className="search">
      <Search size={16} />
      <input
        placeholder={placeholder}
        value={q}
        aria-label={placeholder}
        onChange={(e) => set(e.target.value)}
      />
      {q && <IconBtn i={X} label="清空搜索" onClick={() => set('')} />}
    </div>
  );
}
function Select({ label, value, on, options, className = '' }) {
  return (
    <label className={'select ' + className}>
      <select aria-label={label} value={value} onChange={(e) => on(e.target.value)}>
        {options.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  );
}
function Field({ title, children, small }) {
  return (
    <div className="field">
      <span>{title}</span>
      {children}
      {small && <small>{small}</small>}
    </div>
  );
}
function Head({ title, hint, children }) {
  return (
    <div className="head">
      <div>
        <h1>{title}</h1>
        {hint && <p>{hint}</p>}
      </div>
      <div className="row wrap">{children}</div>
    </div>
  );
}
function Footer({ onClick, ok = '保存', cancel = '取消', danger = false, disabled = false, children }) {
  const { close } = useApp();
  return (
    <div className="footer">
      {children}
      <span className="grow" />
      <Btn onClick={close}>{cancel}</Btn>
      <Btn disabled={disabled} kind={danger ? 'danger' : 'primary'} onClick={onClick}>
        {ok}
      </Btn>
    </div>
  );
}
function Modal({ title, wide = false, children, drawer = false }) {
  const { close } = useApp(),
    ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={cx('modal', wide && 'wide', drawer && 'drawer')}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <div className="dhead">
          <h2>{title}</h2>
          <IconBtn label="关闭" i={X} onClick={close} />
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Impact({ after }) {
  const { s } = useApp();
  const changes = delta(s, after),
    num = new Set(changes.map((a) => a.u.id)).size;
  return (
    <div className="impact">
      <div className="row">
        <ShieldCheck size={16} />
        <b>权限变化预览</b>
        <span className="grow" />
        <small>
          {num} 人 · {changes.length} 项变化
        </small>
      </div>
      {changes.length ? (
        <div className="changeList">
          {changes.map(({ u, p, before, next }) => (
            <div className="row change" key={u.id + p.id}>
              <span>
                {u.name} · {p.name}
              </span>
              <span className="grow" />
              {before === 0 ? <small>不可见</small> : <Role level={before} />}
              <ArrowRight size={14} />
              {next === 0 ? <small>不可见</small> : <Role level={next} />}
            </div>
          ))}
        </div>
      ) : (
        <p>当前没有成员的任务权限发生变化。</p>
      )}
    </div>
  );
}
function Members() {
  const { s, open, go } = useApp();
  const [d, setD] = useState(root),
    [q, setQ] = useState(''),
    [status, setStatus] = useState('all'),
    [fold, setFold] = useState([]),
    [page, setPage] = useState(0),
    [deep, setDeep] = useState(true);
  const count = (id) => s.users.filter((u) => id===root || belongs(s, u, id)).length;
  const list = s.users.filter(
    (u) =>
      (d===root || belongs(s, u, d, deep)) &&
      [u.name, u.login, u.post, names(s, u)].join(' ').toLowerCase().includes(q.trim().toLowerCase()) &&
      (status === 'all' || u.status === status),
  );
  const max = Math.max(0, Math.ceil(list.length / 8) - 1),
    pageNo = Math.min(max, page);
  function pick(id) {
    setD(id);
    setPage(0);
    setQ('');
    setStatus('all');
  }
  function tree(id, depth = 0) {
    const sub = s.depts.filter((x) => x.parent === id),
      yes = sub.length > 0;
    return (
      <React.Fragment key={id}>
        <div style={{ '--depth': depth }} className={cx('node', id === d && 'sel')}>
          {yes ? (
            <button
              className="expander"
              aria-label={(fold.includes(id) ? '展开' : '折叠') + titleOf(s, id)}
              onClick={() => setFold(fold.includes(id) ? fold.filter((a) => a !== id) : [...fold, id])}
            >
              {fold.includes(id) ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            </button>
          ) : (
            <span className="twig" />
          )}
          <button className="nodetext" onClick={() => pick(id)}>
            {depth === 0 ? <Building2 size={17} /> : <FolderClosed size={16} />}
            <span>{titleOf(s, id)}</span>
            <small>{count(id)}</small>
          </button>
        </div>
        {!fold.includes(id) && sub.map((x) => tree(x.id, depth + 1))}
      </React.Fragment>
    );
  }
  return (
    <>
      <Head
        title="组织与成员"
        hint={s.passwords ? '账号独立登录，团队任务按授权访问。' : '部门随钉钉更新，你决定谁可以登录。'}
      >
        <Btn icon={RefreshCw} onClick={() => go('sync')}>
          {s.bound ? '同步状态' : '接入钉钉'}
        </Btn>
        <Btn
          disabled={s.partial}
          icon={UserRoundPlus}
          kind="primary"
          onClick={() => open(s.passwords ? 'createAccount' : 'activate')}
        >
          {s.passwords ? '新建账号' : '开通账号'}
        </Btn>
      </Head>
      <div className="members panel">
        <section className="tree">
          <div className="treeTitle">
            <h3>组织架构</h3>
            <Network size={16} color="#7d83a0" />
          </div>
          <div className="treeBody">{tree(root)}</div>
          <div className="treebase">
            <button onClick={() => go('sync')} className="dingsmall">
              <span className="dingicon">
                <GitBranch size={17} />
              </span>
              <span>
                <b>钉钉通讯录</b>
                <small>
                  {s.partial
                    ? '异常 · 点击核对'
                    : s.synced
                      ? '自动同步'
                      : s.configured
                        ? '待绑定'
                        : '未配置'}
                </small>
              </span>
              <ChevronRight size={15} />
            </button>
          </div>
        </section>
        <section className="listpane">
          <div className="listhead">
            <div className="row">
              <h2>{d === root ? '全部成员' : titleOf(s, d)}</h2>
              <span className="pill">{list.length}</span>
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={deep}
                onChange={(e) => {
                  setDeep(e.target.checked);
                  setPage(0);
                }}
              />
              包含下级部门
            </label>
          </div>
          <div className="mobileTree">
            <Select
              label="选择部门"
              options={s.depts.map((g) => [g.id, g.id === root ? '全部部门' : g.name])}
              value={d}
              on={pick}
            />
          </div>
          <div className="filters">
            <SearchBox
              q={q}
              set={(v) => {
                setQ(v);
                setPage(0);
              }}
            />
            <Select
              label="账号状态"
              options={Object.entries({ all: '全部状态', ...statusText })}
              value={status}
              on={(v) => {
                setStatus(v);
                setPage(0);
              }}
            />
            <span className="grow" />
            <button className="subtle" onClick={() => open('matrix')}>
              <ShieldCheck size={15} />
              权限说明
            </button>
          </div>
          <div className="memberTable">
            <div className="tr th">
              <span>成员 / 账号</span>
              <span>所属部门</span>
              <span>组织角色</span>
              <span>团队任务</span>
              <span>账号状态</span>
              <span>操作</span>
            </div>
            {list.slice(pageNo * 8, pageNo * 8 + 8).map((u) => {
              const owner = u.id === OWNER,
                see = visible(s, u.id).length;
              return (
                <div className="tr" key={u.id}>
                  <button className="identity" onClick={() => open('profile', { id: u.id })}>
                    <Avatar u={u} />
                    <div>
                      <b>
                        {u.name}
                        {owner && <em>我</em>}
                      </b>
                      <small>@{u.login}</small>
                    </div>
                  </button>
                  <span className="team" title={names(s, u)}>
                    {names(s, u)}
                  </span>
                  <div className="orgRole">{owner ? <Role level={4} /> : <span>普通成员</span>}</div>
                  <button className="count" onClick={() => go('inspect', u.id)}>
                    {owner ? '全部' : see + ' 个'}
                    <ChevronRight size={13} />
                  </button>
                  <Status u={u} />
                  <button className="link op" onClick={() => open('profile', { id: u.id })}>
                    {owner ? '查看' : '管理'}
                  </button>
                </div>
              );
            })}
          </div>
          {!list.length && (
            <Empty text="没有符合条件的成员" tip="可以切换部门或清除筛选条件。">
              <Btn
                onClick={() => {
                  pick(root);
                  setDeep(true);
                }}
              >
                查看全部
              </Btn>
            </Empty>
          )}
          <div className="pagination">
            <span>共 {list.length} 人</span>
            <span className="grow" />
            <IconBtn
              label="上一页"
              i={ChevronLeft}
              disabled={!pageNo}
              onClick={() => setPage(pageNo - 1)}
            />
            <span className="pagenum">{pageNo + 1}</span>
            <span>/ {max + 1}</span>
            <IconBtn
              label="下一页"
              i={ChevronRight}
              disabled={pageNo === max}
              onClick={() => setPage(pageNo + 1)}
            />
          </div>
        </section>
      </div>
    </>
  );
}
function Profile({ id }) {
  const { s, commit, open, go, close } = useApp(),
    u = person(s, id);
  return (
    <Modal title="成员详情" drawer>
      <div className="dmain">
        <div className="userhero">
          <Avatar u={u} size={54} />
          <div className="grow">
            <h2>{u.name}</h2>
            <p>
              @{u.login} · {u.post}
            </p>
          </div>
          <Status u={u} />
        </div>
        <div className="infoRows">
          <div>
            <span>组织角色</span>
            {id === OWNER ? <Role level={4} /> : <b>普通成员</b>}
          </div>
          <div>
            <span>所属部门</span>
            <b>{names(s, u)}</b>
          </div>
          <div>
            <span>身份来源</span>
            <b>{u.left ? '已离职' : u.missing ? '不在范围内' : u.publicSignup ? '公开注册' : s.bound ? '钉钉' : '账号密码'}</b>
          </div>
        </div>
        {s.passwords && (
          <Btn icon={KeyRound} onClick={() => open(id === OWNER ? 'change' : 'reset', { id })}>
            {id === OWNER ? '修改密码' : '重置临时密码'}
          </Btn>
        )}
        {id!==OWNER && !u.left && <Btn icon={UserRoundCog} onClick={()=>open('features',{id})}>配置功能权限</Btn>}
        {id === OWNER ? (
          <Note>你是组织的唯一管理员。钉钉同步、调岗和成员操作均不能更改此身份。</Note>
        ) : (
          <div className="row wrap">
            {u.missing ? (
              <Note>已离开授权范围，重新同步后才可启用。</Note>
            ) : u.left ? (
              <Note>钉钉已确认离职，原账号不能重新启用。</Note>
            ) : u.status === 'pending' ? (
              <Btn kind="soft" disabled={s.partial} onClick={() => open('activate', { id })}>
                开通账号
              </Btn>
            ) : (
              <Btn
                disabled={s.partial && u.status !== 'active'}
                kind={u.status === 'active' ? 'redline' : ''}
                onClick={() => open('confirmStatus', { id })}
              >
                {u.status === 'active' ? '停用账号' : '重新启用'}
              </Btn>
            )}
          </div>
        )}
        <div className="sectionTitle">
          <h3>团队任务 · {visible(s, id).length}</h3>
          <button className="link" onClick={() => go('inspect', id)}>
            检查全部权限
          </button>
        </div>
        {visible(s, id).map((p) => {
          const a = access(s, id, p.id);
          return (
            <div key={p.id} className="slimrow">
              <Pic p={p} />
              <div className="grow">
                <b>{p.name}</b>
                <small>{a.via}</small>
              </div>
              <Role level={a.level} />
            </div>
          );
        })}
        {!visible(s, id).length && (
          <Note>
            {u.left
              ? '原任务记录保留署名。'
              : u.status === 'active'
                ? '此成员尚未获得任务授权。'
                : '此账号无法登录。激活或启用时，系统按当时所在部门重新计算权限。'}
          </Note>
        )}
      </div>
      <div className="footer">
        <Btn onClick={close}>关闭</Btn>
        <span className="grow" />
        {id !== OWNER && !u.left && s.projects.length > 0 && (
          <Btn kind="primary" icon={KeyRound} onClick={() => open('grant', { id })}>
            设置任务权限
          </Btn>
        )}
      </div>
    </Modal>
  );
}
function StatusForm({ id }) {
  const { s, commit } = useApp(),
    u = person(s, id),
    disable = u.status === 'active';
  const next = {
    ...s,
    users: s.users.map((v) => (v.id === id ? { ...v, status: disable ? 'disabled' : 'active' } : v)),
  };
  const act = disable ? '停用' : '启用';
  return (
    <Modal title={act + '账号'}>
      <div className="dmain">
        <h3>
          确认{act} {u.name} 的账号？
        </h3>
        <Note warn={disable}>
          {disable
            ? '退出该成员所有设备，冻结个人和部门授权。已有进展保留署名。'
            : '按最新部门和个人授权恢复访问。'}
        </Note>
        <Impact after={next} />
      </div>
      <Footer
        ok={'确认' + act}
        disabled={id === OWNER || u.left}
        danger={disable}
        onClick={() => commit(next, act, u.name, disable ? '已冻结访问并保留历史记录' : '恢复账号访问')}
      />
    </Modal>
  );
}
function Activate({ id }) {
  const { s, commit, go } = useApp();
  const list = s.users.filter((u) => u.status === 'pending');
  const [ids, setIds] = useState(id ? [id] : []);
  const next = {
    ...s,
    users: s.users.map((u) =>
      ids.includes(u.id) && u.status === 'pending' ? { ...u, status: 'active' } : u,
    ),
  };
  return (
    <Modal title="开通成员账号" wide>
      <div className="dmain">
        {list.length ? (
          <>
            <p>仅列出钉钉已同步、尚未开通的成员。开通后可扫码登录，并自动获得对应部门的任务权限。</p>
            <div>
              {list.map((u) => (
                <label className="slimrow" key={u.id}>
                  <input
                    type="checkbox"
                    aria-label={u.name}
                    checked={ids.includes(u.id)}
                    onChange={() =>
                      setIds(ids.includes(u.id) ? ids.filter((a) => a !== u.id) : [...ids, u.id])
                    }
                  />
                  <Avatar u={u} />
                  <div className="grow">
                    <b>
                      {u.name} · @{u.login}
                    </b>
                    <small>
                      {names(s, u)} · {u.post}
                    </small>
                  </div>
                  <Status u={u} />
                </label>
              ))}
            </div>
            <Impact after={next} />
          </>
        ) : (
          <Empty text="暂无待激活成员" tip="新员工会从钉钉自动同步至这里。">
            <Btn onClick={() => go('sync')}>{s.bound ? '同步状态' : '接入钉钉'}</Btn>
          </Empty>
        )}
      </div>
      <Footer
        ok={'开通账号（' + ids.length + '）'}
        disabled={!ids.length || s.partial}
        onClick={() =>
          commit(
            next,
            '开通',
            ids.map((a) => titleOf(s, a)).join('、'),
            '已允许钉钉登录，按当前任务规则计算权限',
          )
        }
      />
    </Modal>
  );
}
function Sync() {
  const { s, go, bridge } = useApp();
  return (
    <>
      <Head title="钉钉同步" hint="钉钉维护部门和成员，Orbit 管理任务访问。">
        <Btn icon={History} onClick={() => go('audit')}>
          操作记录
        </Btn>
        {s.bound && (
          <Btn kind="primary" icon={RefreshCw} disabled={s.syncing} onClick={() => bridge.sync()}>
            {s.syncing ? '正在同步' : '立即核对'}
          </Btn>
        )}
      </Head>
      <div className="syncs">
        <section className="panel pad">
          <div className="row orgline">
            <span className="dingbig">
              <Network size={25} />
            </span>
            <div className="grow">
              <h2>{s.org}</h2>
              <small>企业内部应用</small>
            </div>
            <span className={'state ' + (s.synced && !s.partial ? 'active' : 'pending')}>
              <i />
              {s.partial
                ? '核对异常'
                : s.syncing
                  ? '同步中'
                  : s.synced
                    ? '已连接'
                    : s.configured
                      ? '待绑定'
                      : '未配置'}
            </span>
          </div>
          {!s.bound ? (
            <>
              <div className="explain">
                <div>
                  <b>首次接入</b>
                  <p>
                    账号密码模式已支持新建成员与单独授权。绑定钉钉会切换全组织的登录方式，已有独立成员请继续使用账号密码。
                  </p>
                </div>
              </div>
              {s.passwords && s.users.length > 1 ? (
                <Note>已有独立成员，暂不允许切换全组织的登录方式。</Note>
              ) : !s.configured ? (
                <Note>
                  请在部署电脑运行「配置 Orbit
                  钉钉.cmd」，用企业内部应用设置管理员和通讯录范围。完成后刷新本页。
                </Note>
              ) : (
                <form method="post" action="/auth/dingtalk/bind" className="bindform">
                  <Note warn>
                    请用预先指定的管理员钉钉账号完成授权。绑定成功后，原个人登录码和旧设备会话将自动失效，原有数据保留。
                  </Note>
                  <label>
                    再次验证个人登录码
                    <input
                      type="password"
                      name="key"
                      autoComplete="current-password"
                      maxLength="128"
                      required
                    />
                  </label>
                  <button className="btn primary" type="submit">
                    验证并绑定钉钉
                  </button>
                </form>
              )}
              <div className="explain">
                <div>
                  <b>应用网页登录回调</b>
                  <p style={{ overflowWrap: 'anywhere' }}>
                    https://zznw.pages.dev/auth/dingtalk/callback
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="stats">
                {[
                  [s.depts.length - 1, '部门'],
                  [s.users.length, '组织成员'],
                  [s.users.filter((u) => u.status === 'pending').length, '待激活'],
                  [s.users.filter((u) => u.status === 'disabled').length, '已停用'],
                ].map(([v, t]) => (
                  <div key={t}>
                    <h2>{v}</h2>
                    <small>{t}</small>
                  </div>
                ))}
              </div>
              <div className="infoRows">
                <div>
                  <span>最近完整同步</span>
                  <b>{s.checked ? new Date(s.checked).toLocaleString('zh-CN') : '尚未完成'}</b>
                </div>
                <div>
                  <span>定时核对</span>
                  <b>每 30 分钟</b>
                </div>
                <div>
                  <span>事件回调配置</span>
                  <b>{s.eventsEnabled ? '已配置' : '未配置'}</b>
                </div>
              </div>
              {s.problem && <Note warn>{s.problem}</Note>}
              <Btn onClick={() => go('members')}>查看组织与成员</Btn>
            </>
          )}
        </section>
        <section className="panel pad">
          <h2>账号与同步规则</h2>
          {[
            [Crown, '唯一管理员 · ' + person(s, OWNER).name, '部门主管不会自动获得管理权限。'],
            [
              UserRoundPlus,
              '新员工待激活',
              '管理员核对后才能登录。团队任务按部门和成员授权，个人任务始终独立。',
            ],
            [ArrowRightLeft, '调岗重算部门权限', '成员的个人授权继续生效，请在操作记录里查看变更。'],
            [
              ShieldOff,
              '离职或离开授权范围',
              '确认离职将撤销个人授权；完整核对后不在范围内的账号会被冻结。',
            ],
          ].map(([I, t, d]) => (
            <div className="explain" key={t}>
              <span>
                <I size={17} />
              </span>
              <div>
                <b>{t}</b>
                <p>{d}</p>
              </div>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

function GrantForm({ id, pid }) {
  const { s, commit } = useApp();
  const [p, setP] = useState(pid || s.projects[0].id),
    [type, setType] = useState(id && person(s, id) ? 'user' : 'dept');
  const [t, setT] = useState(id || s.depts[1]?.id || root);
  const g = s.grants.find((a) => a.id === t && a.p === p);
  const [level, setLevel] = useState(g?.level ?? 1),
    [deep, setDeep] = useState(g?.deep ?? false);
  function choose(p1, t1) {
    setP(p1);
    setT(t1);
    const rule = s.grants.find((a) => a.id === t1 && a.p === p1);
    setLevel(rule?.level ?? 1);
    setDeep(rule?.deep || false);
  }
  const entries = type === 'dept' ? s.depts : s.users.filter((a) => a.id !== OWNER && !a.left);
  const after = setGrant(s, { p, id: t, level, deep: type === 'dept' && deep });
  const unchanged = g && level === g.level && (type === 'user' || deep === g.deep);
  const remove = level === -1;
  const reason = remove
    ? '移除该条授权后将重新计算其他来源，仍可能保留访问。'
    : level === 0
      ? '个人禁止高于所有部门授权，直至手动移除。'
      : type === 'user'
        ? '个人授权优先于部门，即使只读也可降低部门权限。'
        : '部门授权仅对已启用成员生效，多部门重叠时取最高角色。';
  return (
    <Modal title={id && pid ? '编辑授权' : '设置任务权限'} wide>
      <div className="dmain">
        <Field title="目标任务">
          <Select
            label="目标任务"
            options={s.projects.map((v) => [v.id, v.name])}
            value={p}
            on={(v) => choose(v, t)}
          />
        </Field>
        <Field title="授权对象">
          <div className="pair">
            <div className="seg">
              {[
                ['dept', '按部门'],
                ['user', '按成员'],
              ].map(([v, k]) => (
                <button
                  key={v}
                  disabled={v === 'user' && !s.users.some((a) => a.id !== OWNER && !a.left)}
                  className={cx(type === v && 'picked')}
                  onClick={() => {
                    if (type !== v) {
                      setType(v);
                      choose(
                        p,
                        v === 'dept'
                          ? s.depts[1]?.id || root
                          : s.users.find((a) => a.id !== OWNER && !a.left)?.id,
                      );
                    }
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
            <Select
              label="授权对象"
              options={entries.map((v) => [v.id, v.name + (v.login ? ' · @' + v.login : '')])}
              value={t}
              on={(v) => choose(p, v)}
            />
          </div>
        </Field>
        {type === 'dept' && (
          <label className="check">
            <input type="checkbox" checked={deep} onChange={(e) => setDeep(e.target.checked)} />
            包含下级部门 · 覆盖 {
              s.users.filter((u) => u.id !== OWNER && belongs(s, u, t, deep)).length
            }{' '}
            人
          </label>
        )}
        <Field title="任务角色">
          <div className="roleGrid">
            {(type === 'dept' ? [1, 2] : [1, 2, 3, 0]).map((v) => (
              <button
                key={v}
                className={cx('choice', level === v && 'chosen')}
                onClick={() => setLevel(v)}
              >
                <div className="row">
                  <b>{roleList[v]}</b>
                  {level === v && <CheckCircle2 size={16} />}
                </div>
                <small>{roleNotes[v]}</small>
              </button>
            ))}
          </div>
        </Field>
        {g && (
          <button className={cx('link red', remove && 'under')} onClick={() => setLevel(-1)}>
            {remove ? '已选择移除此授权' : '移除此授权'}
          </button>
        )}
        <Note warn={remove || level === 0}>{reason}</Note>
        <Impact after={after} />
      </div>
      <Footer
        disabled={!!unchanged || !!(s.partial && !(level === 0 || (remove && type === 'dept')))}
        danger={remove || level === 0}
        ok={remove ? '确认移除' : '保存授权'}
        onClick={() =>
          commit(
            after,
            '授权',
            project(s, p).name,
            titleOf(s, t) +
              ' · ' +
              (remove ? '移除授权' : roleList[level]) +
              (type === 'dept' && deep ? '（含下级）' : ''),
          )
        }
      />
    </Modal>
  );
}
function Grants() {
  const { s, go, open, refId } = useApp();
  const [pid, setPid] = useState(refId || s.projects[0]?.id),
    p = project(s, pid),
    [tab, setTab] = useState('rules');
  if (!p)
    return (
      <>
        <Head title="任务授权" hint="仅团队任务参与授权。" />
        <Empty text="还没有团队任务" tip="在“我的任务”中选择团队任务后新建，或从个人任务详情建立团队副本。">
          <Btn kind="primary" onClick={() => go('create')}>
            新建团队任务
          </Btn>
        </Empty>
      </>
    );
  const rules = s.grants.filter((g) => g.p === pid),
    users = staff(s, pid);
  return (
    <>
      <Head title="任务授权" hint="先选任务，再为部门或成员设置访问范围。">
        <Btn icon={ShieldCheck} onClick={() => open('matrix')}>
          权限说明
        </Btn>
        <Btn kind="primary" icon={Plus} onClick={() => open('grant', { pid })}>
          添加授权
        </Btn>
      </Head>
      <div className="grantLayout panel">
        <div className="projectsSide">
          <div className="treeTitle">
            <h3>团队任务</h3>
            <small>{s.projects.length}</small>
          </div>
          {s.projects.map((a) => (
            <button
              key={a.id}
              className={cx('pitem', a.id === pid && 'sel')}
              onClick={() => setPid(a.id)}
            >
              <Pic p={a} />
              <div>
                <b>{a.name}</b>
                <small>
                  {s.grants.some((x) => x.p === a.id && x.level > 0)
                    ? staff(s, a.id).length + ' 人可见'
                    : '未分配成员'}
                </small>
              </div>
            </button>
          ))}
        </div>
        <div className="rules">
          <div className="row ph">
            <Pic p={p} />
            <div className="grow">
              <h2>{p.name}</h2>
              <small>{users.length} 人可见，包含你自己</small>
            </div>
            <IconBtn i={ArrowUpRight} label="查看任务" onClick={() => open('project', { pid })} />
          </div>
          <div className="tabs">
            <button className={cx(tab === 'rules' && 'tabon')} onClick={() => setTab('rules')}>
              授权规则 <em>{rules.length}</em>
            </button>
            <button className={cx(tab === 'people' && 'tabon')} onClick={() => setTab('people')}>
              实际可见成员 <em>{users.length}</em>
            </button>
          </div>
          {tab === 'rules' ? (
            <>
              {rules.map((g) => (
                <div className="slimrow" key={g.id}>
                  {person(s, g.id) ? (
                    <Avatar u={person(s, g.id)} />
                  ) : (
                    <span className="pic a1">
                      <Network size={18} />
                    </span>
                  )}
                  <div className="grow">
                    <b>{titleOf(s, g.id)}</b>
                    <small>{dept(s, g.id) ? (g.deep ? '含所有下级部门' : '仅本部门') : '个人授权'}</small>
                  </div>
                  <Role level={g.level} />
                  <button className="link" onClick={() => open('grant', { pid, id: g.id })}>
                    编辑
                  </button>
                </div>
              ))}
              {!rules.length && (
                <Empty text="未分配成员可见" tip="添加授权后，指定成员才可以查看此任务。" />
              )}
            </>
          ) : (
            users.map((u) => {
              const a = access(s, u.id, pid);
              return (
                <div className="slimrow" key={u.id}>
                  <Avatar u={u} />
                  <div className="grow">
                    <b>{u.name}</b>
                    <small>{a.via}</small>
                  </div>
                  <Role level={a.level} />
                  <button className="link" onClick={() => go('inspect', u.id)}>
                    检查
                  </button>
                </div>
              );
            })
          )}
          <Note>这里只管理团队任务。个人任务、需求池、工具库中心和个人备份不参与授权。</Note>
        </div>
      </div>
    </>
  );
}
function Inspect() {
  const { s, refId, open } = useApp(),
    [id, setId] = useState(refId || s.users[1]?.id || OWNER),
    u = person(s, id);
  return (
    <>
      <Head title="权限检查" hint="按成员核对功能、额外操作和团队任务的最终权限。">
        <Btn icon={ShieldCheck} onClick={() => open('matrix')}>
          权限说明
        </Btn>
      </Head>
      <div className="panel pad">
        <div className="inspectTop">
          <Avatar u={u} size={46} />
          <div>
            <Select
              label="选择成员"
              value={id}
              on={setId}
              options={s.users.map((v) => [v.id, v.name + ' · @' + v.login])}
            />
            <small>
              {names(s, u)} · {expired(u)?'已到期':statusText[u.status]}
            </small>
          </div>
          <div className="grow" />
        </div>
        <div className="ar ar-inspect">
          <div className="ar-line">
            <h3>可用功能</h3>
            {u.id!==OWNER&&!u.left&&<Btn kind="flat" onClick={()=>open('features',{id:u.id})}>配置权限</Btn>}
          </div>
          {expired(u)||u.left||u.missing||u.status!=='active'
            ? <small>账号当前无法访问工作区。</small>
            : <><div className="ar-chips">
              {features.filter(([k])=>rightsOf(u).m[k]!=='0').map(([k,label])=>
                <span key={k}>{label} · {levels[rightsOf(u).m[k]]}</span>)}
              {u.id===OWNER&&<><span>问题报告中心 · 管理</span><span>账号与权限 · 管理</span></>}
            </div>
            <small>额外操作　{enabledOptions(rightsOf(u)).join('、')||'未开启'}</small></>}
        </div>
        <div className="sectionTitle">
          <h3>
            可见 {visible(s, id).length} / {s.projects.length} 个团队任务
          </h3>
        </div>
        {s.projects.map((p) => {
          const a = access(s, id, p.id);
          return (
            <div className="slimrow inspectRow" key={p.id}>
              <Pic p={p} />
              <div className="grow">
                <b>{p.name}</b>
                <small>
                  {a.via}
                  {a.sources.length > 1
                    ? ' · 同时命中 ' +
                      a.sources
                        .slice(1)
                        .map((g) => titleOf(s, g.id) + '（' + roleList[g.level] + '）')
                        .join('、')
                    : ''}
                </small>
              </div>
              <Role level={a.level} />
              {id !== OWNER && !u.left && (
                <button className="link" onClick={() => open('grant', { id, pid: p.id })}>
                  调整
                </button>
              )}
            </div>
          );
        })}
        <Note>
          停用账号和待激活账号无法访问。启用后先匹配个人规则，再取所有适用部门的最高权限。没有授权的任务不可见。
        </Note>
      </div>
    </>
  );
}
function Matrix() {
  const data = [
    ['查看共享内容', 1],
    ['写进展、回复、改本人进展', 2],
    ['编辑任务与其他成员的进展', 3],
    ['管理团队任务权限', 4],
    ['同步组织与开通账号', 4],
    ['创建团队任务', 4],
  ];
  return (
    <Modal title="团队权限说明" wide>
      <div className="dmain">
        <Note>组织只有一名管理员。其他人可在不同任务中担任不同角色，部门负责人不会自动成为管理员。</Note>
        <div className="matwrap">
          <table>
            <thead>
              <tr>
                <th>允许的操作</th>
                {[1, 2, 3, 4].map((v) => (
                  <th key={v}>{roleList[v]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map(([label, v]) => (
                <tr key={v + label}>
                  <td>{label}</td>
                  {[1, 2, 3, 4].map((r) => (
                    <td key={r}>
                      {r >= v ? (
                        <Check aria-label="允许" size={17} />
                      ) : (
                        <span aria-label="不允许">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>个人任务与此表独立。个人禁止可阻止部门继承。已停用、待激活或未授权的账号不能读取任务。</p>
      </div>
    </Modal>
  );
}
function Share({ pid }) {
  const { s, commit, open, go } = useApp(),
    p = project(s, pid);
  const [ids, setIds] = useState([]),
    [level, setLevel] = useState(2),
    [q, setQ] = useState('');
  const list = s.users.filter(
    (u) =>
      u.status === 'active' &&
      u.id !== OWNER &&
      [u.name, u.login, names(s, u)].join(' ').toLowerCase().includes(q.toLowerCase().trim()),
  );
  const selected = ids.filter((a) => access(s, a, pid).level !== level);
  const base = s;
  const after = selected.reduce((m, id) => setGrant(m, { p: pid, id, level, deep: false }), base);
  const changes = delta(s, after);
  const decline = changes.some((c) => c.next < c.before);
  return (
    <Modal title={'添加成员 · ' + p.name} wide>
      <div className="dmain sharemain">
        <div className="row wrap">
          <b className="grow">选择同事</b>
          <button className="link" onClick={() => go('grants', pid)}>
            按部门授权或移除成员
            <ChevronRight size={14} />
          </button>
        </div>
        <SearchBox q={q} set={setQ} placeholder="搜索姓名或部门" />
        <div className="picklist">
          {list.map((u) => {
            const a = access(s, u.id, pid);
            return (
              <label className="slimrow" key={u.id}>
                <input
                  aria-label={u.name}
                  type="checkbox"
                  checked={ids.includes(u.id)}
                  onChange={() =>
                    setIds(ids.includes(u.id) ? ids.filter((a) => a !== u.id) : [...ids, u.id])
                  }
                />
                <Avatar u={u} size={33} />
                <div className="grow">
                  <b>{u.name}</b>
                  <small>{names(s, u)}</small>
                </div>
                {a.level ? <Role level={a.level} /> : <small>{a.via}</small>}
              </label>
            );
          })}
          {!list.length && <p>暂无匹配的已开通成员，请先在账号与权限中同步并开通同事的账号。</p>}
        </div>
        <div className="pair sharechoice">
          {[
            [1, '只读', '查看任务和进展'],
            [2, '协作者', '写进展、参与讨论'],
          ].map(([v, t, d]) => (
            <button key={v} className={cx('choice', level === v && 'chosen')} onClick={() => setLevel(v)}>
              <div className="row">
                <b>{t}</b>
                {level === v && <CheckCircle2 size={16} />}
              </div>
              <small>{d}</small>
            </button>
          ))}
        </div>
        {ids.length > 0 && <Impact after={after} />}
        {ids.length > 0 && (
          <small>
            {selected.length
              ? selected.map((a) => titleOf(s, a)).join('、') + ' · 个人授权优先于部门，调岗后仍保留。'
              : '所选成员已拥有该权限，不会新增个人规则。'}
          </small>
        )}
        {decline ? (
          <Note warn>这次操作会降低已有权限，请核对上方变化。</Note>
        ) : (
          <small>成员可查看该团队任务的资料、进展和讨论。个人任务与工具库中心始终独立。</small>
        )}
      </div>
      <Footer
        ok={'确认添加' + (selected.length ? '（' + selected.length + '）' : '')}
        disabled={s.partial || !changes.length}
        onClick={() =>
          commit(
            after,
            '共享',
            p.name,
            selected.map((a) => titleOf(s, a)).join('、') + ' · ' + roleList[level],
          )
        }
      />
    </Modal>
  );
}

function PasswordForm({ action, id }) {
  const { s, bridge, close } = useApp(),
    L = bridge.tr,
    own = action === 'change',
    create = action === 'create';
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if (fields.password !== fields.confirm)
      return setError(L('两次输入不一致。', 'Passwords do not match.'));
    setBusy(true);
    setError('');
    try {
      await bridge.account({ ...fields, action, id });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <Modal
      title={
        own
          ? L('修改密码', 'Change password')
          : create
            ? L('新建账号', 'New account')
            : L('重置临时密码', 'Reset temporary password')
      }
    >
      <form className="secureForm" onSubmit={submit}>
        <div className="dmain">
          <Note warn={!create}>
            {own
              ? L('修改后所有设备都需要重新登录。', 'All devices will be signed out.')
              : create
                ? L(
                    '临时密码 24 小时有效。首次登录须改密。请单独向成员交付临时密码。',
                    'Share the temporary password privately. It expires in 24 hours and must be changed at first sign-in.',
                  )
                : L(
                    '将退出该成员的全部设备，临时密码 24 小时有效。',
                    'All devices will be signed out. The temporary password expires in 24 hours.',
                  ) +
                  ' @' +
                  person(s, id).login}
          </Note>
          {create && (
            <>
              <label>
                {L('登录账号', 'Username')}
                <input
                  name="login"
                  autoComplete="off"
                  required
                  minLength="3"
                  maxLength="32"
                  pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{2,31}"
                  placeholder={L('3–32 位，字母或数字开头，可含 . _ -', '3–32 letters, digits, . _ -')}
                />
              </label>
              <label>
                {L('显示姓名', 'Display name')}
                <input name="name" required maxLength="36" autoComplete="off" />
              </label>
            </>
          )}
          <label>
            {own ? L('当前密码', 'Current password') : L('验证管理员密码', 'Administrator password')}
            <input
              type="password"
              name="current"
              autoComplete="current-password"
              maxLength="128"
              required
            />
          </label>
          <label>
            {own ? L('新密码', 'New password') : L('临时密码', 'Temporary password')}
            <input
              type="password"
              name="password"
              autoComplete="new-password"
              minLength="5"
              maxLength="128"
              required
              placeholder={L('5–128 位，不能与账号相同', '5–128 characters, different from username')}
            />
          </label>
          <label>
            {L('确认密码', 'Confirm password')}
            <input
              type="password"
              name="confirm"
              autoComplete="new-password"
              minLength="5"
              maxLength="128"
              required
            />
          </label>
          {error && (
            <div role="alert">
              <Note warn>{error}</Note>
            </div>
          )}
        </div>
        <div className="footer">
          <Btn onClick={close} disabled={busy}>
            {L('取消', 'Cancel')}
          </Btn>
          <button type="submit" className="btn primary" disabled={busy}>
            {busy
              ? L('正在提交…', 'Saving…')
              : own
                ? L('保存并退出', 'Save & sign out')
                : create
                  ? L('创建账号', 'Create account')
                  : L('确认重置', 'Reset password')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Audit() {
  const { bridge } = useApp(),
    L = bridge.tr;
  const [q, setQ] = useState(''),
    [day, setDay] = useState(''),
    [category, setCategory] = useState('');
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [query, setQuery] = useState({}),
    [cursors, setCursors] = useState([]);
  const labels = [L('安全审计', 'Security'), L('操作日志', 'Activity'), L('拒绝与失败', 'Rejected')];
  function reload() {
    setQuery({ q, day, category });
    setCursors([]);
  }
  useEffect(() => {
    let live = true;
    setBusy(true);
    setError('');
    bridge
      .history({ ...query, before: cursors.at(-1) || '' })
      .then((v) => {
        if (live) setData(v);
      })
      .catch((err) => {
        if (live) {
          setError(err.message);
          setData(null);
        }
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [query, cursors]);
  return (
    <>
      <Head
        title={L('审计与操作日志', 'Audit & activity')}
        hint={L(
          '北京时间 · 相同的高频操作按五分钟合并。来源为脱敏标识。',
          'UTC+8 · Repeated events grouped in five-minute windows. Sources are pseudonymous.',
        )}
      >
        <Btn icon={RefreshCw} onClick={reload} disabled={busy}>
          {L('刷新', 'Refresh')}
        </Btn>
      </Head>
      <div className="panel pad journal">
        <div className="logLimits">
          {data?.limits.map((v, i) => (
            <div key={i}>
              <b>{labels[i]}</b>
              <span>
                {data.counts.find((c) => c.cat === i)?.n || 0} / {v.rows} · {v.days}
                {L(' 天', ' days')}
              </span>
            </div>
          ))}
        </div>
        <form
          className="logFilter"
          onSubmit={(e) => {
            e.preventDefault();
            reload();
          }}
        >
          <SearchBox
            q={q}
            set={setQ}
            placeholder={L('搜索成员、动作、任务或来源', 'Search member, action, task or source')}
          />
          <Select
            value={category}
            label={L('日志类型', 'Category')}
            on={setCategory}
            options={[['', L('全部类型', 'All types')], ...labels.map((v, i) => [String(i), v])]}
          />
          <input
            type="date"
            value={day}
            aria-label={L('日期', 'Date')}
            onChange={(e) => setDay(e.target.value)}
          />
          <button className="btn primary" disabled={busy}>
            {L('查询', 'Search')}
          </button>
        </form>
        {error && <Note warn>{error}</Note>}
        <div className="history" aria-busy={busy}>
          {data?.rows.map((v) => (
            <div className="slimrow" key={v.id}>
              <span className={'tag cat' + v.cat}>{v.action}</span>
              <div className="grow">
                <b>
                  {v.subject} {v.total > 1 ? ' × ' + v.total : ''}
                </b>
                {v.desc && <p>{v.desc}</p>}
                <small>
                  {v.actor} · {labels[v.cat]} ·{' '}
                  {v.code >= 400 ? L('失败 ', 'Failed ') + v.code : L('成功', 'Success')}
                </small>
                <details>
                  <summary>{L('查看详情', 'Details')}</summary>
                  <small>
                    #{v.id} · {L('账号', 'Account')} {v.uid || '—'} · {L('对象', 'Object')}{' '}
                    {v.object || '—'} · {L('来源', 'Source')} {v.src || '—'}
                  </small>
                </details>
              </div>
              <small>{v.time}</small>
            </div>
          ))}
          {!busy && data && !data.rows.length && (
            <Empty text={L('没有匹配的记录', 'No matching events')} />
          )}
        </div>
        <div className="row">
          <span className="grow">
            {busy ? L('查询中…', 'Loading…') : L('第 ', 'Page ') + (cursors.length + 1) + L(' 页', '')}
          </span>
          <Btn disabled={busy || !cursors.length} onClick={() => setCursors(cursors.slice(0, -1))}>
            {L('上一页', 'Previous')}
          </Btn>
          <Btn
            disabled={busy || !data?.more}
            onClick={() => setCursors([...cursors, data.rows.at(-1).id])}
          >
            {L('下一页', 'Next')}
          </Btn>
        </div>
      </div>
    </>
  );
}
function Integration({ bridge: b, view }) {
  const { s, uid1 } = b,
    user = person(s, uid1),
    isAdmin = uid1 === OWNER,
    nav = view.nav,
    refId = view.refId;
  function close() {
    b.draw({ ...view, mod: null });
  }
  function open(type, data = {}) {
    if ((type === 'grant' || type === 'activate') && !s.synced && !s.passwords) return go('sync');
    if (type === 'project') return b.detail(data.pid);
    b.draw({ ...view, mod: { type, ...data } });
  }
  function go(name, id = null) {
    b.admin(name, id);
  }

  function commit(next, action, subject, desc) {
    if (!isAdmin || next.users.filter((u) => u.id === OWNER && u.status === 'active').length !== 1)
      return;
    b.commit(
      {
        ...next,
        events: [{ actor: user.name, action, subject, desc, time: '今天 ' + now() }, ...s.events],
      },
      action + '已记录 · ' + subject,
    );
  }
  const context = { s, user, isAdmin, nav, refId, go, open, close, commit, bridge: b };
  const mod = view.mod;
  function modal() {
    if (!mod) return null;
    const k = mod.type;

    if (k === 'change' && s.passwords) return <PasswordForm action="change" />;
    if (!isAdmin) return null;
    if (s.passwords && (k === 'createAccount' || k === 'reset'))
      return <PasswordForm action={k === 'reset' ? 'reset' : 'create'} id={mod.id} />;
    if (k === 'features') return <RightsDialog ctx={context} u={person(s,mod.id)} close={close} />;
    if (k === 'matrix') return <Matrix />;
    if (k === 'profile') return <Profile {...mod} />;
    if (k === 'confirmStatus') return <StatusForm {...mod} />;
    if (k === 'activate') return <Activate {...mod} />;
    if (k === 'share') return <Share {...mod} />;

    if (k === 'grant') return <GrantForm {...mod} />;
  }
  const accessPage = nav==='features' || (nav==='review' && s.passwords);
  const Page = { members: Members, grants: Grants, inspect: Inspect, sync: Sync, audit: Audit }[nav];
  return (
    <C.Provider value={context}>
      {
        <>
          {nav && isAdmin && (
            <div className="orbitAdmin">
              <div className="adminTabs">
                {['members', ...(s.passwords ? ['review'] : []), 'features', 'grants', 'inspect', ...(!s.passwords ? ['sync'] : []), 'audit'].map((id) => {
                  const [label, Icon] = pages[id];
                  return (
                    <button
                      aria-label={label}
                      className={nav === id ? 'currentAdmin' : ''}
                      key={id}
                      onClick={() => go(id)}
                    >
                      <Icon size={16} />
                      <span className="tablong">{label}</span>
                      <span className="tabshort">
                        {
                          {
                            review: '审核', features:'功能', members: '成员',
                            grants: '授权',
                            inspect: '检查',
                            sync: '同步',
                            audit: '记录',
                          }[id]
                        }
                      </span>
                      {id==='review' && s.reviewCount>0 && <b className="ar-badge">{s.reviewCount}</b>}
                    </button>
                  );
                })}
              </div>
              {s.partial && nav !== 'sync' && (
                <div className="previewbar">
                  <TriangleAlert size={16} />
                  通讯录核对异常，暂停新增授权。
                  <span className="grow" />
                  <button onClick={() => go('sync')}>去核对</button>
                </div>
              )}
              {accessPage ? <AccessPanel key={nav} ctx={context} /> : <Page key={nav + (refId || '')} />}
            </div>
          )}
          {modal()}
        </>
      }
    </C.Provider>
  );
}
import styles from './team.css';
import { flushSync } from 'react-dom';
const host = document.getElementById('teamRoot'),
  shadow = host.attachShadow({ mode: 'open' }),
  style = document.createElement('style'),
  mount = document.createElement('div');
import accessStyles from './access.css';
style.textContent = styles + '\n' + accessStyles;
shadow.append(style, mount);
const rootView = createRoot(mount);
window.teamKit = {
  access,
  staff,
  person,
  roleList,
  OWNER,
  visible,
  render(bridge, view) {
    flushSync(() => rootView.render(<Integration bridge={bridge} view={view} />));
  },
  hasModal() {
    return !!shadow.querySelector('dialog[open]');
  },
};

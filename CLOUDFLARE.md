# Orbit 云端个人与团队版

[账号、权限和恢复指南](cloud/TEAM.md) 说明如何初始化唯一管理员、创建成员和分配权限。已绑定钉钉的组织继续使用钉钉。请勿共享管理员密码或部署密钥。

## 软件问题上报

管理员在「项目管理中心 → [问题报告中心](https://zznw.pages.dev/#reports) → API 接入」复制地址、上报密钥和示例。客户端把 UTF-8 JSON 文件内容直接作为请求体发送，成功返回 HTTP 200 和 `{"ok":true}`。无需工作台账号。

每个软件项目固定使用一个 `product`。在[工具库中心](https://zznw.pages.dev/#library)的工具卡复制工具编号，点「问题汇总」「上报记录」直达对应项目。改名不影响编号。使用旧名称或其他标识的客户端可继续上报，管理员在报告详情的「待关联」里选中工具并确认。同一工具有多个标识时，可在工具卡切换。请先核对历史归属，旧标识曾被多个项目复用时，系统无法隔离这些混在一起的历史记录。只有管理员能查看报告和复制密钥。

```http
POST /ingest/v1/reports HTTP/1.1
Host: zznw.pages.dev
Authorization: Bearer <上报密钥>
Content-Type: application/json

{"product":"vision-inspect","version":"2.4.1","code":"CAM_TIMEOUT","message":"相机采集超时"}
```

仅支持文本字段。示例中四项必填，依次最多 64、43、64、320 个 UTF-16 码元。还可传 `module`（64）和 `detail`（2048）。产品、版本、错误码和模块只用文字、数字、空格及 `._#+():-`。客户端先移除个人信息和凭据。401 请检查密钥，413 表示超过 8 KiB，415 请检查请求格式，422 请检查字段，429 请暂停上报。

相同产品、版本、模块和错误码归为一组，累计上报次数，按接收时间保留最近 5 条真实明细。已处理的问题再次上报后自动重开。每条明细最长保留 30 天。所有产品共用 150 组名额，满额时先移除最久未更新的组，连续 30 天没有上报的组自动过期。旧版唯一的已知样本标为「历史样本」。每个来源每分钟最多 20 份，全站每分钟 60 份、每天 1000 份（北京时间）。报告单独存储，不进入工作台快照。工具卡只请求项目统计，问题列表在服务端筛选和分页，打开问题后按需读取诊断内容。

首次开通或更换上报密钥时，用 `npx wrangler secret put ORBIT_REPORT_TOKEN` 录入新生成的 32 字节随机数的十六进制文本。未配置时上报返回 503。请勿复用登录或部署凭据。分发到客户端的上报密钥可能被提取，它只允许提交，不能证明报告来源。换密钥后需同步更新客户端。

## 我的任务

在[我的任务](https://zznw.pages.dev/#tasks)切换列表和看板，在工作台看排期和甘特图。原「我的项目」的数据、成员授权和时间线继续使用。独立任务卡已撤下，历史记录单独保留，可按原权限导出。详见[任务与守则](cloud/TASKS.md)。

## 本地开发

在仓库根目录使用 Node.js 24 和 npm。已安装依赖的电脑日常只需要运行 `npm run dev`。

```powershell
npm ci
npm run dev
```

打开 [本机预览](http://127.0.0.1:8787/)，开发环境首次设置凭证为 `local-only-orbit-personal`。此凭证仅适用于本机 HTTP 预览，线上禁止使用。测试数据位于本机的 `.wrangler/`，与线上及 Windows 原版相互独立。

- `src/main/resources/static/` 保存 Windows 原版。云端构建从这里复用页面、基础样式和工具图标，由 `cloud/ui/` 提供云端交互。运行 `npm run build:web` 生成 `dist/team/`。开发期间修改源文件后需要重新构建。
- `cloud/worker.mjs` 负责登录、会话、限流和请求路由。网站只发布静态资源目录与 Worker，不发布仓库根目录。
- `cloud/storage.mjs` 用 SQLite Durable Objects 分别保存项目和工具库。每次写入都检查版本号。切换设备后请刷新读取最新数据。遇到冲突时复制尚未保存的内容，刷新后核对再提交。
- `cloud/validate.mjs` 与 Java 端的 Workspace、ToolLibrary 使用相同数据格式。修改格式时同步更新两端和测试。

```powershell
npm test
npm run check
```

测试使用临时存储，覆盖登录保护、并发冲突、恢复、跨块文档与快照保留。第二条命令只检查打包结果。原版仍可用 `build.cmd` 构建。

云端团队逻辑由 `cloud/team.mjs`、`cloud/organization.mjs` 和 `cloud/dingtalk.mjs` 处理。原有个人库仍为 `workspace` 和 `library`，其他成员按内部账号分库。组织、授权和团队项目使用 `org-v2`。不要更改现有对象名称。

## 线上结构与更新

唯一的公开入口是 Cloudflare Pages。项目名为 `zznw`，生产分支为 `main`。Pages 只发布 `pages/public/` 中的入口程序，使用服务绑定 `ORBIT` 把请求交给同一账号的私有 Worker `w`。Worker 校验登录、处理数据库读写并提供界面，关闭了独立的 workers.dev 网址和预览网址。Pages 预览域名也会被入口程序拒绝。

在这台电脑的本地仓库中，正常提交并推送 main 即可。Git 钩子只在成功推送到原仓库的 main、当前分支为 main 且工作区干净时运行。它先执行测试，随后更新 Worker 和 Pages。如果发布失败，GitHub 上的提交仍然有效。在干净的 main 上手动重试可以使用以下命令。

```powershell
npm test
npm run deploy
```

仅需重试 Pages 发布时可运行 `npm run deploy:pages`。Worker Secret 会保留。保留 ORBIT_KEY 用于验证码和来源脱敏。独立部署时可在首次发布时配置 ORBIT_SETUP_SHA256 为独立随机凭证的 SHA-256 小写十六进制摘要。使用 32 个安全随机字节生成凭证，原文仅交部署所有者。未配置此摘要时，首次设置需验证 ORBIT_KEY。管理员初始化成功后两者都不能登录或重设密码。切勿把秘密写入聊天、仓库或命令参数。

账号密码使用 scrypt（N=16384、r=8、p=5），每个密码独立生成 16 字节随机盐。版本标记 s1 与校验值一起存放。旧的本机 PBKDF2 记录仅在支持原参数的运行时验证。验证码有效期 150 秒，验证一次即消耗。同一 IP 的登录请求按 Cloudflare 边缘限速规则每分钟 10 次，连续 5 次认证失败暂停该账号 15 分钟。密码会话最长 7 天，闲置约 24 小时失效，每个账号最多保留 10 个会话。

凭据表与业务目录隔离。审计表按类别和时间清理，半小时定时任务同时清扫过期票据。账号、团队变更与安全审计同事务写入。跨对象操作由 Worker 在响应后异步追加，不能作为强一致交易凭据。日志不会记录个人正文、密码、验证码、原始地址或完整请求。部署前保留原 Worker 版本标识。回退旧程序会恢复旧登录逻辑，须先确认旧密钥仍受控。

### 在其他电脑上开发

首次克隆后执行 `npm ci`。本地开发和测试无需云账号。发布时先验证 Cloudflare 注册邮箱，再运行以下命令并核对账号。

```powershell
npx wrangler login --use-keyring --scopes account:read user:read workers_scripts:write pages:write
npx wrangler whoami
```

如需在新克隆中启用自动发布，先检查 `cloud/reference-transaction`，并确认未设置自定义 Git 钩子目录。钩子只对原仓库 HTTPS 地址生效。

```powershell
if (!(Test-Path -LiteralPath .git/hooks/reference-transaction)) {
  Copy-Item -LiteralPath cloud/reference-transaction -Destination .git/hooks/reference-transaction
  git config --local orbit.deployOnPush true
}
```

GitHub Actions 默认对 main 的每次推送执行测试和打包检查。要让来自任何设备的推送都在 GitHub 自动发布，在仓库 Actions Secrets 中配置 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`，令牌限目标账号的 Workers Scripts 和 Pages 编辑权限。此时请用 `git config --local orbit.deployOnPush false` 关闭本机钩子，避免重复发布。无需把个人登录码交给 GitHub。

### 首次部署到其他账号

在新账号创建独立的 Pages 直接上传项目，生产分支设为 main。检查实际分配的域名，同步调整 `pages/wrangler.jsonc`、`pages/public/_worker.js`、`package.json` 、`cloud/worker.mjs`、钉钉回调及测试中的项目名与域名。切勿覆盖已有站点。依次执行下列命令，使用密码管理器生成至少 32 位的随机字母数字登录码，在第二步的安全提示中输入。

```powershell
npm run build:web
npx wrangler deploy
npx wrangler secret put ORBIT_KEY
npm run deploy:pages
```

请保持后端 Worker 名称、Durable Object 类名、实例名和迁移历史不变，以免后续部署连接到空数据库。

[Cloudflare Pages 服务绑定](https://developers.cloudflare.com/pages/functions/bindings/#service-bindings) · [GitHub Actions 发布](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) · [SQLite 存储和免费用量](https://developers.cloudflare.com/durable-objects/platform/pricing/)

## 从本机迁移

首次上线是空库。Windows 版的 H2 文件不会自动同步。需要迁移时，在 Windows 版「我的空间 → 数据与备份」分别导出项目与需求、代码工具库两份 JSON。在云端「我的空间 → 数据与备份」先导入项目，再导入工具库，核对数量及关联。相同编号保留云端已有记录。导出文件可能包含备忘、内部路径和个人内容，请自行保管。

每个个人库的单份 JSON 上限为 16 MiB，各保留最近 30 次保存及最近 30 个活跃日的末次快照，按北京时间归档。恢复会新建一个版本，上一版仍可恢复。建议另外定期导出两份 JSON。演示空间只存于当前浏览器。

## 个人信息中心

登录后打开 [信息中心](https://zznw.pages.dev/#reader)。首次打开启用目录前 8 个来源，默认每 2 小时检查一次。可在「来源管理」中暂停、恢复、调整频率和精选关键词，在「添加来源」里选择人物和播客。标题和摘要来自订阅源，封面是示意图。

- 「今日精选」默认选取过去 24 小时最多 6 条，按来源轮换，每个来源最多 2 条，聚合渠道各 1 条。近 7 天的较早内容最多补充 1 条机器人动态和 1 条关注回顾。点击「近 24 小时 + 关注回顾」可编辑关注词，也可切回按北京时间自然日选取，最多 12 条。筛选未读后重新选取。全部更新中的相似内容可展开，阅读状态互相独立。
- 「随机读」或底部「随机再来一批」每次最多展示 6 条，优先轮换订阅中的未读文章，跳过当前已展示的标题。没有更多时，从核验目录中未订阅的来源临时拉取。可直接点「拉取新内容」，也可用「随机回顾」重读已读订阅。试读不会自动订阅。可从随机读或更多阅读操作进入「试读记录」，按标题、来源、笔记查找。可用「稍后读」或收藏长期保存。
- 目录探索每次最多请求两个公开来源，每账号每小时最多请求 30 次，同一来源间隔至少 15 分钟。候选缓存最多 300 条、有效期 6 小时。试读记录保留最近 240 条，受保护的文章另行保留。没有新文章时会说明情况。普通订阅的定时更新独立运行。
- 「机器人周读」可一次添加 IEEE Spectrum Robotics、NVIDIA Robotics 与 arXiv cs.RO。新加来源每日更新，仅专题展示，不挤占精选，已有来源的设置保持不变。「开发速读」查看今天的开发工具专题。用 J / K 选择文章，Enter 打开，S 收藏，L 加入稍后读，/ 搜索。
- 订阅、个人视图、阅读状态、笔记和收藏按已登录的账号保存。转为需求只写入该账号的个人需求池，默认不带笔记。旧项目和工具库的备份、还原范围保持原样。
- 「来源管理 → 导入导出」可导入或导出 OPML 地址清单，另可导出含笔记的个人阅读记录 JSON。JSON 供存档，当前不能重新导入。选择本地 XML 时，确认后仅上传最多 50 条的标题、公开链接与时间。请妥善保管导出文件。
- 每个账号最多登记 50 个来源，含已停止的来源。常规记录每源最多 160 条，保留近 90 天并至少保留最近 5 条。收藏、稍后读、笔记、优先标记及关联需求另行保留。页面打开时会检查新版本，跨设备修改发生冲突时可先导出，再重新读取云端记录。
- `cloud/reader.mjs` 通过 `READERS` 为每个账号分配独立的 SQLite Durable Object。每次闹钟只处理一个来源，抓取失败时保留上次成功结果，并按 15 分钟、1 小时、6 小时退避。项目、工具库和钉钉目录不使用这个闹钟。
- `cloud/feed.mjs` 仅抓取 `cloud/reader-catalog.json` 的核验地址、GitHub 仓库的 Releases Atom 地址和运维配置 `READER_URLS` 中以空白分隔的完整公开 HTTPS 地址。新网址默认待接入。核实来源后更新配置并发布，再保存对应来源设置。请勿录入带密钥的订阅地址。

# Orbit 云端个人版

云端版供一个人跨设备使用，所有持有个人登录码的人都能读写同一份数据。请妥善保管登录码，使用共用设备后从「切换空间 → 退出登录」退出。登录有效期为 30 天，重新设置登录码会让所有旧会话失效。

## 本地开发

在仓库根目录使用 Node.js 24 和 npm。已安装依赖的电脑日常只需要运行 `npm run dev`。

```powershell
npm ci
npm run dev
```

打开 [本机预览](http://127.0.0.1:8787/)，开发登录码为 `local-only-orbit-personal`。此登录码仅适用于本机 HTTP 预览，线上禁止使用。测试数据位于本机的 `.wrangler/`，与线上及 Windows 原版相互独立。

- `src/main/resources/static/` 保存两版共用的界面。Worker 在返回 HTML 时添加云端标识，Java 版继续使用本机模式。
- `cloud/worker.mjs` 负责登录、会话、限流和请求路由。网站只发布静态资源目录与 Worker，不发布仓库根目录。
- `cloud/storage.mjs` 用 SQLite Durable Objects 分别保存项目和工具库。每次写入都检查版本号。切换设备后请刷新读取最新数据。遇到冲突时复制尚未保存的内容，刷新后核对再提交。
- `cloud/validate.mjs` 与 Java 端的 Workspace、ToolLibrary 使用相同数据格式。修改格式时同步更新两端和测试。

```powershell
npm test
npm run check
```

测试使用临时存储，覆盖登录保护、并发冲突、恢复、跨块文档与快照保留。第二条命令只检查打包结果。原版仍可用 `build.cmd` 构建。

## 首次发布到自己的 Cloudflare 账户

先验证 Cloudflare 注册邮箱。登录 Wrangler 后检查账号和 `wrangler.jsonc` 内的 Worker 名称。首次部署会创建 SQLite 存储，后续保持 Durable Object 类名、实例名和迁移历史不变。

```powershell
npx wrangler login
npx wrangler whoami
npm run deploy
npx wrangler secret put ORBIT_KEY
```

使用密码管理器生成 32 位随机字母数字登录码，在最后一步按提示输入。没有配置有效的 `ORBIT_KEY` 时网站拒绝访问。以后再次运行最后一条命令可更换登录码。不要在 Git、聊天、构建参数或前端代码中写入真实登录码。已配置好登录码的站点更新时只需 `npm run deploy`，已有的 Secret 会保留。

## 主分支发布

选择一种发布方式，避免同一提交重复部署。

1. 在已经登录 Wrangler 的本机，项目提供可选的 Git 钩子。它只处理本仓库成功推送到 origin/main 的更新，且要求当前处于 main、工作区干净。测试通过后调用本机 Wrangler。它不监听其他电脑或 GitHub 网页上的变更。推送成功后若部署失败，请检查终端输出并在解决问题后运行 `npm run deploy`。在此仓库运行 `git config --local orbit.deployOnPush false` 即可禁用。
2. GitHub Actions 工作流会在 main 更新时测试和检查打包。要让 GitHub 直接发布，在仓库 Settings → Secrets and variables → Actions 添加 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`，令牌限目标账户的 Worker 发布权限。关闭本机钩子，在 Actions 页面手动运行一次 Orbit on Cloudflare，确认 Publish main 成功。没有这两个密钥时工作流跳过发布。站点登录码只存在 Worker Secret 中。
3. 也可以在 Cloudflare 控制台选择该 Worker → Settings → Builds → Connect，只授权目标 GitHub 仓库，生产分支选 main，构建命令填 `npm test`，发布命令填 `npm run deploy`。这种方式下保持 GitHub Actions 仅测试并关闭本机钩子。

需要在新克隆中启用第 1 种方式时，先确认同名钩子不存在，且 Git 使用默认 hooks 目录。此钩子针对原仓库的 HTTPS 地址。其他仓库需要先调整文件中的地址。

```powershell
if (!(Test-Path -LiteralPath .git/hooks/reference-transaction)) {
  Copy-Item -LiteralPath cloud/reference-transaction -Destination .git/hooks/reference-transaction
  git config --local orbit.deployOnPush true
}
```

[Cloudflare GitHub Actions 文档](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) · [Workers Builds 接入 Git](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/) · [SQLite 存储和免费用量](https://developers.cloudflare.com/durable-objects/platform/pricing/)

## 从本机迁移

首次上线是空库。Windows 版的 H2 文件不会自动同步。需要迁移时，在 Windows 版「我的空间 → 数据与备份」分别导出项目与需求、代码工具库两份 JSON。在云端「我的空间 → 数据与备份」先导入项目，再导入工具库，核对数量及关联。相同编号保留云端已有记录。导出文件可能包含备忘、内部路径和个人内容，请自行保管。

每个库的单份 JSON 上限为 16 MiB，各保留最近 30 次保存及最近 30 个活跃日的末次快照，按北京时间归档。恢复会新建一个版本，上一版仍可恢复。建议另外定期导出两份 JSON。演示空间只存于当前浏览器。

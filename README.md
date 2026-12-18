# Orbit 个人项目工作台

本仓库提供 Windows 本机版和 Cloudflare 云端个人版。两者共用界面，分别保存数据。云端开发、登录、发布和迁移步骤见 [Cloudflare 部署说明](CLOUDFLARE.md)。

## Windows 本机版

Orbit 是运行在 Windows 本机的中英文项目管理工具。把想法放入需求池，确定要做时转为项目。工作台按时间线展示节点，日常进展会汇总到周报和会议视图。

1.1 版增加[代码工具库](http://127.0.0.1:17863/#library)。独立记录脚本、应用、智能体与组件库，关联工作项目，跟踪验证、交付和验收。个人备忘单独保留，工具动态按需选入周报。

### 从源码启动

准备 JDK 17 和 Maven 3.9，在 PowerShell 中运行以下命令。首次构建需要下载 Maven 依赖。

```powershell
git clone https://github.com/zhouzhangning/zzn_work.git
Set-Location zzn_work
.\build.cmd
& '.\启动 Orbit.cmd'
```

浏览器会打开 [个人工作台](http://127.0.0.1:17863/)。日常使用直接双击「启动 Orbit.cmd」。关闭网页后服务仍在运行，双击「停止 Orbit.cmd」退出。

### 本机版的数据边界

Spring Boot 提供本机服务，H2 将个人数据写入 `data/`，历史快照保存在 `backups/`。本仓库不包含个人记录、数据库、备份、日志或可执行包。请另行保存数据备份。

原项目和需求继续使用 v2 数据，工具库使用独立的 `data/library.mv.db` 与 `backups/library/`。两类数据分别导出并恢复。工具库仅保存资料引用，请另外备份源代码和制品。

当前为单人版，没有团队登录和权限隔离。请保持本机访问，不要转发服务端口。

[使用与数据迁移](使用说明.md) · [构建与验证](BUILD.md) · [个人版范围](SPEC.md)

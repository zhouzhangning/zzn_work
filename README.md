# Orbit 个人项目工作台

Orbit 是运行在 Windows 本机的中英文项目管理工具。把想法放入需求池，确定要做时转为项目。工作台按时间线展示节点，日常进展会汇总到周报和会议视图。

## 从源码启动

准备 JDK 17 和 Maven 3.9，在 PowerShell 中运行以下命令。首次构建需要下载 Maven 依赖。

```powershell
git clone https://github.com/zhouzhangning/zzn_work.git
Set-Location zzn_work
.\build.cmd
& '.\启动 Orbit.cmd'
```

浏览器会打开 [个人工作台](http://127.0.0.1:17863/)。日常使用直接双击「启动 Orbit.cmd」。关闭网页后服务仍在运行，双击「停止 Orbit.cmd」退出。

## 数据边界

Spring Boot 提供本机服务，H2 将个人数据写入 `data/`，历史快照保存在 `backups/`。本仓库不包含个人记录、数据库、备份、日志或可执行包。请另行保存数据备份。

当前为单人版，没有团队登录和权限隔离。请保持本机访问，不要转发服务端口。

[使用与数据迁移](使用说明.md) · [构建与验证](BUILD.md) · [个人版范围](SPEC.md)

# Orbit Personal 1.0.0

2026-12-17 · Windows / Java 17 / Spring Boot 3.5.16 / H2 2.3.232

## 结构

- src/main/resources/static 包含沿用的原生前端。index.html、orbit.css、orbit.js 由同一进程提供，项目数据通过本机 API 读写。
- src/main/java/local/orbit 包含服务入口、数据校验、回环访问限制、工作空间更新与备份。H2 以单个工作空间文档和版本号保存 JSON，原子条件更新避免旧提交覆盖新记录。正式数据和历史快照均在 JAR 外。
- 当前工作流为个人版。无需独立 Web 服务器、数据库服务、容器、登录系统或外部模型。没有团队同步。
- 可执行包 orbit.jar 由 build.cmd 在本地生成，不纳入源码仓库。

## 构建与验证

停止正在运行的正式服务后，在项目根目录用 JDK 17 和 Maven 3.9 执行 build.cmd。开发构建需要 Maven 中央仓库或已有的依赖缓存。启动和停止脚本使用 Windows PowerShell 与 javaw。

回归测试需要可用的 Node.js 和 Playwright。保留正式 data/ 和 backups/，在项目根目录新建空白 verify-local，复制 JAR 和两个启动停止脚本到其中。关闭其它 Orbit 实例。通过该目录启动脚本的 --quiet 参数启动，运行 node tests/personal.cjs，关闭该目录的服务并重启，运行 node tests/personal.cjs restart。两个测试只允许对 verify-local 目录对应的实例运行。

本次隔离验证通过需求转化、项目修改、失效版本拒绝、进展更正、两代 JSON 导入、导出、周报、会议、双语切换、重启和快照恢复。附加验证包括重复启动复用进程、32 次连续更新及 30 份近期快照保留。

## 回退

停止服务后保存完整 data/ 和 backups/。需要回到旧 HTML 时可以使用本版导出的 v2 JSON，在旧版个人空间导入。相同 ID 的记录只会保留目标处当前版本，恢复前建议在独立浏览器配置中验证副本。新版本部署时应首先核验旧数据兼容性。

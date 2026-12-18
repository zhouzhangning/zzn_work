# Orbit Personal 1.1.0

## 1.1.0 本地升级记录

2026-12-17。代码工具库共用本机 HTTP 访问控制和快照机制，单独保存 H2 文件及修订号。项目和需求继续使用原来的 v2 API 与备份。没有自动扫描仓库、执行程序或多人鉴权。

使用 JDK 17 执行 `mvn.cmd -B -ntp package` 生成 `target/orbit.jar`，检查包内含 ToolLibrary.class、library.js、tool-covers.js 和 library.css。部署前先测试此包。日常从源码直接安装仍可在停止服务后使用 build.cmd。

在项目下准备空的 verify-local 目录。进入该目录启动测试包，另开 PowerShell 到工程根目录执行测试。确保 Node.js 能加载 Playwright。

```powershell
Set-Location verify-local
java -jar ..\target\orbit.jar --server.port=17964 "--orbit.home=$((Get-Location).Path)"
```

```powershell
$env:ORBIT_TEST_PORT = '17964'
node tests/personal.cjs
node tests/library.cjs
# 在测试服务窗口用 Ctrl+C 退出，再按原命令重启测试包
node tests/personal.cjs restart
node tests/library.cjs restart
```

两套测试在写入前检查服务目录。覆盖双语界面、版本冲突、项目与需求导入、项目快照恢复、声明预览、关联项目、验证与交付、退回、验收、周报选入与移出、工具库快照、演示隔离、移动端及重启。工具库测试比较完整项目数据、修订号、快照清单，并检查浏览器没有向原工作区提交请求。

升级前停止正式服务，将旧 JAR、关闭后的数据库与 JSON 快照保存到独立回退目录，核对散列后仅替换应用包。启动后比对 v2 工作区和历史快照。回退程序时先停服务并备份两库，再换回旧 JAR，保留现有 data 与 backups。旧程序会忽略工具库。仅在确认需要恢复数据时使用冷备，避免覆盖升级后的新工作。

## 1.0.0 历史记录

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

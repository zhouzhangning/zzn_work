# 让 Orbit 任务卡接上本机代码

## 放到可信项目中

需要 Git 和 Node.js，建议使用项目现有的 Node.js 24。无需额外依赖，也无需把 Git 密钥或 Orbit 登录码交给脚本。

- 在 Orbit 打开「我的任务 → 换机指南 → 下载换机技能」。先检查项目里有无同名技能。确认后把压缩包解到可信的项目根目录，保留包内的 `.agents` 目录。确认能看到 `.agents/skills/orbit-handoff/SKILL.md`。
- 如果直接从源码安装，把整个 `integrations/orbit-handoff` 目录放入项目的 `.agents/skills/`。若使用 AI Dev System，可在技能部署中选择该目录，预览差异、保留备份后再应用。各电脑使用相同版本。
- 技能目录若未被项目收录，也会出现在未跟踪改动里。临时试用可从工作区外调用可信脚本的绝对路径，当前目录仍选要核对的仓库。
- 在 Project Explorer 中选择实际要交接的克隆。Orca 同时打开多个分支时，在每个工作目录分别核对。查看原机器上的远程会话时，检查也要在执行主机运行。
- Codex 可直接使用 `$orbit-handoff`。例如“请用 $orbit-handoff 给本次月报修改生成交接草稿，说明还有什么只在这台电脑”。在项目 AGENTS.md 约定界面开发先读本项目 DESIGN.md，并要求验收时查看实际页面。

## 带回开发守则检查

这项功能只需 Python 3.10+、Git 和可信的本机 AI 开发守则 v0.10.0，不需要 Node。未使用开发守则时可直接按下一节交接。

1. 从当前任务下载 `orbit-work/v1` JSON，放到 Git 工作区外。打开桌面端「本次工作」，选同一项目、类型、工具和领域。复制网页展示的 `taskId@revision` 作为任务编号，核实实际结果后再登记。
2. 在可信的项目根目录运行以下命令。按本机情况替换下载文件和守则目录。脚本只读本机已有检查，不运行项目测试或上传数据。

```powershell
python -I -B .agents/skills/orbit-handoff/scripts/check_rules.py "D:\handoff\orbit-work.json" --rules "D:\test\AI_project_basic_ruler" --project .
```

3. 预览并粘贴一行 `orbit-check/v1`。它包含任务编号与本次下载的修订、类型、工具、领域、提交号、工作区和守则指纹、检查范围、结果和时间。每种范围只取最新记录，限当前版本，有失败时优先显示失败。退出码 0 或 1 分别表示本项通过或失败。退出码 2 表示无法确认，没有可粘贴的凭证。

任务变化后重新下载并使用最新的组合编号。若私人补充有改动，请先重新检查。此记录只说明某项检查结果，整张任务仍须另行验收。

## 公司收工

在当前项目根目录运行以下命令。默认只查本机。

```powershell
node .agents/skills/orbit-handoff/scripts/handoff.mjs snapshot
```

已确认可信并获准访问远端时，可改用下列命令。脚本只向当前项目的 origin 查询本地同名分支头，不获取代码或推送。

```powershell
node .agents/skills/orbit-handoff/scripts/handoff.mjs snapshot --online
```

输出一行 `orbit-handoff/v1` JSON。分支名和提交号会随快照共享，先检查能否提供。在个人任务卡选择「保存交接」，展开「Git 快照（可选）」，粘贴这一行，另写下一步和验证证据。脚本自身不登录 Orbit。

| 显示值 | 如何理解 |
| --- | --- |
| `verified` | 本次查询时，远端同名分支头正好是这个提交。还要核对未提交的本机改动 |
| `missing` | 远端没有同名分支，或可以证明它落后于本地提交 |
| `unknown` | 没有联网核实、查询失败，或两端版本不同且无法判定。不要据此认定已同步 |
| `staged`、`modified`、`untracked`、`conflicts` | 已暂存、未暂存、未跟踪和冲突的条目数。一个文件可能同时有已暂存和未暂存内容。改名按删除和新增计 |
| `repo` 为空或 `branch` 为空 | 无法确认 origin，或当前未停在分支上。需要手工核实 |

`repo` 是移除网址中的登录信息、查询参数和片段后生成的仓库指纹。常规 HTTPS 与 SSH 地址可对应同一仓库。别名、不同路径或不同端口可能产生不同指纹。指纹只帮助核对，不能证明访问权限或仓库所有权。无初始提交、分支名过于复杂或 Git 操作尚在收尾时按提示人工处理。

## 换电脑接手

打开同一任务，选择「交给 Codex → 下载 Git 核对文件」。可以直接用下载的 `Orbit-git-xxxxxxxx.json`，建议放在工作区外，避免产生额外未跟踪改动。也可提供含 `handoff` 对象的单张卡片，最大 128 KiB。请勿使用整份备份或带说明文字的提示词。下列命令以已确认的本机路径为例。

```powershell
node .agents/skills/orbit-handoff/scripts/handoff.mjs verify "D:\handoff\monthly.json"
```

也可以把单条 JSON 作为标准输入交给 `verify -`。在 PowerShell 7 中已复制纯 JSON 时可以这样做。

```powershell
Get-Clipboard -Raw | node .agents/skills/orbit-handoff/scripts/handoff.mjs verify -
```

在「接手任务」中展开「核对本机 Git 结果（可选）」，粘贴本次 `verify` 返回的整行 `orbit-verify/v1` JSON。此处只在当前页面比对，不上传核对结果。若有阻碍先解决，再重新核对。原电脑生成的 `orbit-handoff/v1` 快照只用于交接，不能代替本机验证。

- `gitReady` 为真表示本机与交接的仓库指纹、分支和提交相符，且两端快照均无待保留的 Git 改动。默认只比对本机副本。显式指定 `--online` 时还要求当前 origin 的同名分支头一致。
- `relation` 标明本机相对目标版本的关系。`same` 为一致，`missing` 为本机缺提交，`ahead` 为本机已有后续提交，`behind` 为本机有目标对象但当前版本较旧，`diverged` 为两端已分叉，`unknown` 为关系无法确定。先看 `blockers` 和 `warnings`。脚本不会切分支、清理改动或更新索引。
- 仍要核对忽略文件、未保存的编辑器内容、Git LFS 实体、子模块、软件授权、依赖、数据和现场设备。运行中的进程、账号和密钥不会随卡片过去。确认条件具备后再在 Orbit 中接手。
- 生成快照或 Git 比对通过时退出码为 0。存在接手阻碍时为 1。输入、Git 或本机环境检查失败时为 2。脚本仅输出检查报告，验收与发布由人确认。

## 可选的本机目录映射

不同电脑的项目目录可能不一样。需要反复在多份克隆间切换时，在各台电脑的个人私有目录各建一个映射文件。用自己选定的别名区分账号、项目和工作区。该文件只留本机，勿上传或放入仓库。例如 `D:\OrbitLocal\projects.json` 可写为以下内容。

```json
{
  "personal-monthly": "D:\\Work\\monthly",
  "personal-monthly-ui": "E:\\Worktrees\\monthly-ui"
}
```

在 PowerShell 会话中设置本机配置文件位置，手动指定选用哪个目录。下面示例从受信的独立技能副本运行。

```powershell
$env:ORBIT_HANDOFF_MAP = 'D:\OrbitLocal\projects.json'
node 'D:\OrbitLocal\orbit-handoff\scripts\handoff.mjs' snapshot --project personal-monthly
node 'D:\OrbitLocal\orbit-handoff\scripts\handoff.mjs' verify 'D:\handoff\monthly.json' --project personal-monthly
```

映射文件和交接文件相互独立。无 `--project` 时只用当前工作目录。任务卡中的地址、目录或命令不会被脚本用于选择工作区或启动程序。

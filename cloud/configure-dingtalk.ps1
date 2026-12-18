#Requires -Version 7.2
$ErrorActionPreference = 'Stop'
$env:CI = 'true'
$env:WRANGLER_SEND_METRICS = 'false'
$env:WRANGLER_LOG = 'log'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$stage = '检查本机依赖'
$exitCode = 1

function Read-OrbitField([string] $Prompt) {
    $value = (Read-Host -Prompt $Prompt).Trim()
    if (-not $value -or $value.Length -gt 256 -or $value -match '[\x00-\x1f]') { throw 'Invalid field' }
    return $value
}
function Read-OrbitSecret([string] $Prompt) {
    $secure = Read-Host -Prompt $Prompt -AsSecureString
    try {
        $plain = (ConvertFrom-SecureString -SecureString $secure -AsPlainText).Trim()
        if (-not $plain -or $plain -match '\s') { throw 'Invalid secret' }
        return $plain
    } finally { $secure.Dispose() }
}
function Invoke-OrbitCheck([string] $Uri, [hashtable] $Fields) {
    $body = $Fields | ConvertTo-Json -Compress
    $reply = Invoke-RestMethod -Method Post -Uri $Uri -ContentType 'application/json; charset=utf-8' -Body $body -MaximumRedirection 0 -TimeoutSec 20
    if ($reply.errcode -or $reply.code) { throw 'API rejected request' }
    return $reply
}

Push-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
try {
    $wrangler = Join-Path $PWD 'node_modules/.bin/wrangler.cmd'
    if (-not (Test-Path -LiteralPath $wrangler)) { throw 'Dependencies missing' }
    Write-Host 'Orbit  ·  连接企业钉钉' -ForegroundColor Cyan
    Write-Host '在钉钉开放平台启用企业内部应用的网页登录和通讯录只读权限。'
    Write-Host '登录回调   https://zznw.pages.dev/auth/dingtalk/callback'
    Write-Host '同步范围应包含你本人及要加入协作的成员。密钥输入时会被遮挡。'
    $stage = '检查 Cloudflare 登录状态和 Worker w 的访问权'
    $items = & $wrangler secret list --name w --format json 2>$null
    if ($LASTEXITCODE -ne 0) { throw 'Cloudflare unavailable' }
    $names = @((($items -join [Environment]::NewLine) | ConvertFrom-Json).name)
    if ($names -notcontains 'ORBIT_KEY') { throw 'No Orbit instance' }
    if ($names -contains 'DING_CONFIG') {
        Write-Host '已有企业配置。绑定后更换企业、AppKey 或管理员 userId 会导致无法登录。' -ForegroundColor Yellow
        if ((Read-Host '仅更新同一应用的密钥或设置时输入 UPDATE，其他输入退出') -cne 'UPDATE') { return }
    }
    $stage = '核对企业与管理员资料'
    $config = [ordered]@{
        org = Read-OrbitField '企业显示名'
        corpId = Read-OrbitField '企业 CorpId'
        appKey = Read-OrbitField '内部应用 AppKey 或 Client ID'
        owner = Read-OrbitField '你在本企业的用户 userId，请核实大小写'
        root = (Read-Host '同步起始部门 ID，回车使用根部门 1').Trim()
        secret = Read-OrbitSecret '内部应用 AppSecret 或 Client Secret'
    }
    if (-not $config.root) { $config.root = '1' }
    if ($config.root -notmatch '^[1-9][0-9]{0,15}$' -or [long]$config.root -gt 9007199254740991) { throw 'Invalid department' }
    Write-Host '每 30 分钟自动同步。可选的加密事件回调能在人员变动后提前核对。'
    Write-Host '事件回调   https://zznw.pages.dev/auth/dingtalk/events'
    if ((Read-Host '已有事件 Token 和 EncodingAESKey 时输入 Y，回车跳过') -eq 'Y') {
        $config.token = Read-OrbitSecret '回调 Token'
        $config.aesKey = Read-OrbitSecret '回调 EncodingAESKey'
        if ($config.aesKey -notmatch '^[a-zA-Z0-9+/]{43}$') { throw 'Invalid key' }
    }
    $stage = '验证 AppKey、AppSecret 和接口访问范围'
    $auth = Invoke-OrbitCheck 'https://api.dingtalk.com/v1.0/oauth2/accessToken' @{appKey=$config.appKey; appSecret=$config.secret}
    if (-not $auth.accessToken) { throw 'Missing token' }
    $query = '?access_token=' + [Uri]::EscapeDataString($auth.accessToken)
    $stage = '核实管理员 userId 及用户详情读取权限'
    $user = (Invoke-OrbitCheck ('https://oapi.dingtalk.com/topapi/v2/user/get' + $query) @{userid=$config.owner}).result
    if ($user.userid -cne $config.owner -or -not $user.unionid -or $false -eq $user.active) { throw 'Invalid owner' }
    $stage = '检查通过 unionId 查询成员的权限'
    $lookup = (Invoke-OrbitCheck ('https://oapi.dingtalk.com/topapi/user/getbyunionid' + $query) @{unionid=$user.unionid}).result
    if ($lookup.userid -cne $config.owner) { throw 'Inconsistent identity' }
    $stage = '检查起始部门和部门列表、成员列表的读取权限'
    $rootId = [long]$config.root
    $children = Invoke-OrbitCheck ('https://oapi.dingtalk.com/topapi/v2/department/listsub' + $query) @{dept_id=$rootId}
    $page = Invoke-OrbitCheck ('https://oapi.dingtalk.com/topapi/v2/user/list' + $query) @{dept_id=$rootId;cursor=0;size=1}
    if ($null -eq $children.result -or $null -eq $page.result.list) { throw 'Incomplete list' }
    Write-Host ("即将把 {0} 的 {1} 指定为唯一管理员。请确认企业和姓名。" -f $config.org, ($user.name -replace '[\x00-\x1f]', '')) -ForegroundColor Cyan
    if ((Read-Host '输入 Y 将配置加密写入 Cloudflare，其他输入退出') -ne 'Y') { return }
    $stage = '向 Cloudflare Worker w 写入 DING_CONFIG'
    $env:WRANGLER_LOG = 'error'
    $config | ConvertTo-Json -Compress | & $wrangler secret put DING_CONFIG --name w *> $null
    if ($LASTEXITCODE -ne 0) { throw 'Publication failed' }
    $exitCode = 0
    Write-Host '已写入应用配置。请用原个人登录码进入 Orbit，刷新「账号与权限 → 钉钉同步」，验证并绑定自己的钉钉。' -ForegroundColor Green
    Write-Host '绑定成功后原登录码失效。请核对同步结果，再开通成员和分配项目。'
} catch {
    Write-Host ("未能完成。请检查下面这一步并重试。`n{0}" -f $stage) -ForegroundColor Yellow
    Write-Host '请勿将密钥、令牌或控制台截图发到聊天或代码仓库。'
} finally {
    $config = $auth = $query = $user = $lookup = $children = $page = $null
    Pop-Location
}
exit $exitCode

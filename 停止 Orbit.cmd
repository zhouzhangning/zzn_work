@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -NonInteractive -Command ^
 "$ErrorActionPreference='Stop';$url='http://127.0.0.1:17863/api/';$h=@{'X-Orbit'='personal-v1'};" ^
 "try {$info=Invoke-RestMethod -UseBasicParsing -Uri ($url+'health') -Headers $h -TimeoutSec 3} catch {Write-Host 'Orbit is not running.';exit 0};" ^
 "if ($info.app -ne 'orbit-personal' -or $info.home -ne (Get-Location).Path) {throw 'This instance belongs to another folder.'};" ^
 "$h['X-Orbit-Pid']=[string]$info.pid; $proc=Get-Process -Id $info.pid; Invoke-RestMethod -UseBasicParsing -Uri ($url+'stop') -Headers $h -Method Post -TimeoutSec 4 | Out-Null;" ^
 "if (-not $proc.WaitForExit(16000)) {throw 'Shutdown delayed. Check logs/orbit.log.'}; Write-Host 'Orbit stopped.'"
if errorlevel 1 (
 if not "%~1"=="--quiet" pause
 exit /b 1
)
exit /b 0

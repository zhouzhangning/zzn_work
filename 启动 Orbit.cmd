@echo off
setlocal
cd /d "%~dp0"
set "ORBIT_NOBROWSER="
if /i "%~1"=="--quiet" set "ORBIT_NOBROWSER=1"
echo Starting Orbit Personal...
powershell.exe -NoProfile -NonInteractive -Command ^
 "$ErrorActionPreference='Stop'; $url='http://127.0.0.1:17863/'; $h=@{'X-Orbit'='personal-v1'}; $dir=(Get-Location).Path;" ^
 "function ReadOrbitHealth {try {Invoke-RestMethod -UseBasicParsing -Uri ($url+'api/health') -Headers $h -TimeoutSec 2} catch {return $null}};" ^
 "function TestOrbitIdentity($info) {return ($info.app -eq 'orbit-personal' -and $info.home -eq $dir)};" ^
 "$info=ReadOrbitHealth; if (-not $info) {" ^
 "if (-not (Test-Path -LiteralPath 'orbit.jar')) {throw 'Missing orbit.jar'};" ^
 "if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains 17863) {throw 'Port 17863 is busy or Orbit is still starting. Please retry.'};" ^
 "$java=(Get-Command javaw.exe).Source; $p=Start-Process -FilePath $java -ArgumentList @('-XX:TieredStopAtLevel=1','-Xms32m','-Xmx384m','-Dfile.encoding=UTF-8','-jar','orbit.jar') -WorkingDirectory $dir -WindowStyle Hidden -PassThru;" ^
 "$timeout=[DateTime]::UtcNow.AddSeconds(120); do {Start-Sleep -Milliseconds 350; if ($p.HasExited) {throw 'Orbit stopped. See logs/orbit.log'}; $info=ReadOrbitHealth} until ($info -or [DateTime]::UtcNow -gt $timeout)};" ^
 "if (-not (TestOrbitIdentity $info)) {throw 'Orbit did not start here. Check port 17863 and logs/orbit.log.'};" ^
 "Write-Host ('Orbit '+$info.version+'  '+$url); if (-not $env:ORBIT_NOBROWSER) {Start-Process -FilePath $url}"
if errorlevel 1 (
 if not defined ORBIT_NOBROWSER pause
 exit /b 1
)
exit /b 0

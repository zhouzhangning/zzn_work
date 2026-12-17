@echo off
setlocal
cd /d "%~dp0"
call mvn.cmd -B -ntp package
if errorlevel 1 exit /b 1
copy /Y "target\orbit.jar" "orbit.jar" >nul
if errorlevel 1 exit /b 1
echo Orbit build ready.

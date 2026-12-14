@echo off
rem Starts the GasGuard RU dashboard (port 3002) and restarts it if it stops.
setlocal
set "BASE=%~dp0.."
cd /d "%~dp0dashboard\apps\ru-frontend"
if not exist "%BASE%\logs" mkdir "%BASE%\logs"
:loop
rem Settings are read again on every start, so a restart picks up changes.
call "%BASE%\config\gasguard-config.cmd"
set "PORT=3002"
set "HOSTNAME=%DASHBOARD_HOST%"
if exist "%BASE%\logs\dashboard.log" move /y "%BASE%\logs\dashboard.log" "%BASE%\logs\dashboard.prev.log" >nul
"%~dp0node\node.exe" server.js >> "%BASE%\logs\dashboard.log" 2>&1
ping -n 6 127.0.0.1 >nul
goto loop

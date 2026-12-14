@echo off
rem Starts the GasGuard backend (GraphQL API, port 4000) and restarts it if it stops.
setlocal
set "BASE=%~dp0.."
call "%BASE%\config\gasguard-config.cmd"
set "PORT=4000"
cd /d "%~dp0backend"
if not exist "%BASE%\logs" mkdir "%BASE%\logs"
:loop
if exist "%BASE%\logs\backend.log" move /y "%BASE%\logs\backend.log" "%BASE%\logs\backend.prev.log" >nul
"%~dp0node\node.exe" dist\main.js >> "%BASE%\logs\backend.log" 2>&1
ping -n 6 127.0.0.1 >nul
goto loop

@echo off
rem Stops and starts both GasGuard services, then checks the MQTT and Node-RED links.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\Set-GasGuardConfig.ps1" -Restart
pause

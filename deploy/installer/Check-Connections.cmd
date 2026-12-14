@echo off
rem Checks the MQTT and Node-RED links of the running GasGuard backend.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\Set-GasGuardConfig.ps1" -Check
pause

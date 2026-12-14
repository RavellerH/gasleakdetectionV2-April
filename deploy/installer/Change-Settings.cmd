@echo off
rem Shows the GasGuard settings and changes one of them.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\Set-GasGuardConfig.ps1" %*
pause

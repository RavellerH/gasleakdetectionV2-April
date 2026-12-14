@echo off
rem Adds or updates this site's devices from a filled-in register file.
rem Usage: Import-Devices.cmd C:\path\to\devices.ru7.json
if "%~1"=="" (
  echo Usage: Import-Devices.cmd C:\path\to\devices.json
  echo Templates are in the device-registers folder of the installer.
  exit /b 1
)
setlocal
cd /d "%~dp0backend"
"%~dp0node\node.exe" prisma\import-register.js "%~f1"

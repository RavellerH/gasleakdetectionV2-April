# GasGuard GLD - RU site uninstaller. Keeps a copy of the database unless you choose to delete everything.
param([string]$InstallDir = 'C:\GasGuard', [switch]$DeleteData)
$ErrorActionPreference = 'Stop'

foreach ($t in 'GasGuard Backend', 'GasGuard Dashboard') {
    if (Get-ScheduledTask -TaskName $t -ErrorAction SilentlyContinue) {
        Stop-ScheduledTask -TaskName $t
        Unregister-ScheduledTask -TaskName $t -Confirm:$false
    }
}
Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like "$InstallDir\*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Remove-NetFirewallRule -Group 'GasGuard GLD' -ErrorAction SilentlyContinue
Remove-Item (Join-Path ([Environment]::GetFolderPath('CommonDesktopDirectory')) 'GasGuard GLD Dashboard.url') -ErrorAction SilentlyContinue
Remove-Item (Join-Path ([Environment]::GetFolderPath('CommonPrograms')) 'GasGuard GLD') -Recurse -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

if (-not (Test-Path $InstallDir)) { Write-Host 'GasGuard is not installed.'; exit 0 }
if (-not $DeleteData) {
    $DeleteData = (Read-Host 'Also delete the database (all readings, alarms and accounts)? Type YES to delete, or press Enter to keep a copy') -ceq 'YES'
}
$db = Join-Path $InstallDir 'app\backend\prisma\dev.db'
if ($DeleteData) {
    Remove-Item $InstallDir -Recurse -Force
    Write-Host 'GasGuard and all its data were removed.'
} else {
    if (Test-Path $db) {
        $bak = Join-Path $InstallDir ('backup\gasguard-uninstalled-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.db')
        Copy-Item $db $bak
    }
    $cfg = Join-Path $InstallDir 'config'
    if (Test-Path $cfg) { Move-Item $cfg (Join-Path $InstallDir ('backup\config-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))) }
    foreach ($p in 'app', 'device-registers', 'GasGuard-GLD-User-Guide.pdf', 'logs', 'Change-Settings.cmd', 'Restart-GasGuard.cmd', 'Check-Connections.cmd') { Remove-Item (Join-Path $InstallDir $p) -Recurse -Force -ErrorAction SilentlyContinue }
    Write-Host "GasGuard was removed. A copy of the database and settings was kept in $InstallDir\backup."
}

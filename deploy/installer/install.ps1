# GasGuard GLD - RU site installer (offline). Run Install.cmd; it asks for everything it needs.
param(
    [string]$Ru,
    [string]$AdminEmail,
    [string]$AdminPassword,
    [string]$MqttUrl,
    [string]$MqttUser,
    [string]$MqttPassword,
    [string]$NodeRedUrl,
    [ValidateSet('', 'Yes', 'No')][string]$LanAccess = '',
    [string]$InstallDir = 'C:\GasGuard',
    [switch]$NoService
)
$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin -and -not $NoService) {
    Write-Host 'Administrator rights are needed. Windows will ask for permission...'
    $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
    foreach ($k in $PSBoundParameters.Keys) { $argList += "-$k"; $argList += "`"$($PSBoundParameters[$k])`"" }
    Start-Process powershell.exe -Verb RunAs -ArgumentList $argList
    exit
}

function Read-Answer([string]$prompt, [string]$default) {
    $a = Read-Host "$prompt$(if ($default) { " [$default]" })"
    if ([string]::IsNullOrWhiteSpace($a)) { $default } else { $a.Trim() }
}
function ConvertTo-Plain([Security.SecureString]$s) {
    [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
}
function Get-CmdValue([string]$v) {
    if ($v -match '"') { throw 'Values cannot contain double quotes (").' }
    $v.Replace('%', '%%')
}

$version = (Get-Content (Join-Path $src 'app\VERSION')).Trim()
Write-Host ''
Write-Host '  ================================================'
Write-Host "   GasGuard GLD - RU site installer  v$version"
Write-Host '  ================================================'
Write-Host ''

$configFile = Join-Path $InstallDir 'config\gasguard-config.cmd'
$upgrade = Test-Path $configFile
$old = @{}
if ($upgrade) {
    Get-Content $configFile | ForEach-Object { if ($_ -match '^set "([^=]+)=(.*)"$') { $old[$matches[1]] = $matches[2].Replace('%%', '%') } }
    Write-Host "Existing installation found in $InstallDir (RU $($old.RU_ID)). It will be upgraded; the database and settings are kept."
    Write-Host ''
}

# 1. Questions
$rus = 'RU2', 'RU3', 'RU4', 'RU5', 'RU6', 'RU7'
if (-not $Ru) { $Ru = if ($upgrade) { $old.RU_ID } else { Read-Answer 'Which refinery unit is this computer for? (RU2, RU3, RU4, RU5, RU6 or RU7)' '' } }
$Ru = $Ru.ToUpper().Replace(' ', '')
if ($Ru -match '^\d$') { $Ru = "RU$Ru" }
if ($rus -notcontains $Ru) { throw "Unknown refinery unit '$Ru'. Use one of: $($rus -join ', ')" }
if ($upgrade -and $old.RU_ID -and $old.RU_ID -ne $Ru) { throw "This computer is already installed for $($old.RU_ID). Uninstall first to change the refinery unit." }

$dbFile = Join-Path $InstallDir 'app\backend\prisma\dev.db'
$needAdmin = -not (Test-Path $dbFile)
if ($needAdmin) {
    if (-not $AdminEmail) { $AdminEmail = Read-Answer 'Email for the first administrator account' "$($Ru.ToLower()).admin@gld.local" }
    while (-not $AdminPassword) {
        $p1 = ConvertTo-Plain (Read-Host 'Password for this administrator (at least 12 characters)' -AsSecureString)
        $p2 = ConvertTo-Plain (Read-Host 'Type the password again' -AsSecureString)
        if ($p1 -ne $p2) { Write-Host 'The passwords do not match. Try again.' -ForegroundColor Yellow }
        elseif ($p1.Length -lt 12) { Write-Host 'The password is shorter than 12 characters. Try again.' -ForegroundColor Yellow }
        else { $AdminPassword = $p1 }
    }
    if ($AdminPassword.Length -lt 12) { throw 'The administrator password must be at least 12 characters.' }
}

function Test-Port([string]$hostName, [int]$port) {
    $c = New-Object Net.Sockets.TcpClient
    try { $c.ConnectAsync($hostName, $port).Wait(1000) -and $c.Connected } catch { $false } finally { $c.Dispose() }
}

$askMqtt = -not $PSBoundParameters.ContainsKey('MqttUrl')
if ($askMqtt -and $upgrade -and $old.MQTT_URL) { $MqttUrl = $old.MQTT_URL; $askMqtt = $false }
if ($askMqtt) {
    Write-Host ''
    Write-Host 'Live data comes from the MQTT broker of the Pertamina GLD field stack. It usually listens on port 1884'
    Write-Host 'on the LAN address of the broker PC (not on 127.0.0.1), for example mqtt://192.168.0.19:1884'
    $MqttUrl = Read-Answer 'MQTT broker address (leave empty to set later with Change-Settings.cmd)' ''
}
if ($MqttUrl -and $MqttUrl -notmatch '^(mqtt|mqtts|ws|wss)://[^\s/:]+(:\d+)?/?$') { throw "MQTT address '$MqttUrl' must look like mqtt://192.168.0.19:1884" }
if ($MqttUrl -and -not $PSBoundParameters.ContainsKey('MqttUser')) {
    if (-not $askMqtt) { $MqttUser = $old.MQTT_USERNAME }
    else {
        $creds = [IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -eq "Fixed" } | ForEach-Object { Get-ChildItem -Path "$($_.RootDirectory)PertaminaGLD*\apps\runtime\operator-hub\credentials.local.json" -ErrorAction SilentlyContinue } | Select-Object -First 1
        if ($creds) { Write-Host "The broker login of the Pertamina GLD stack on this PC is in: $($creds.FullName)" }
        else { Write-Host 'The broker login is in the Pertamina GLD stack: apps\runtime\operator-hub\credentials.local.json (administrators only).' }
        $MqttUser = Read-Answer 'MQTT username (leave empty if none)' ''
    }
}
if ($MqttUrl -and $MqttUser -and -not $PSBoundParameters.ContainsKey('MqttPassword')) {
    $MqttPassword = if (-not $askMqtt -and $old.MQTT_PASSWORD) { $old.MQTT_PASSWORD } else { ConvertTo-Plain (Read-Host 'MQTT password' -AsSecureString) }
}
if (-not $PSBoundParameters.ContainsKey('NodeRedUrl')) {
    if ($upgrade -and $old.NODERED_URL) { $NodeRedUrl = $old.NODERED_URL }
    else {
        $default = if (Test-Port '127.0.0.1' 1880) { 'http://127.0.0.1:1880/pertamina-gld' } else { '' }
        Write-Host ''
        Write-Host 'Node-RED gives the gateway and cluster-head topology. It runs on this PC, usually at http://127.0.0.1:1880/pertamina-gld'
        $NodeRedUrl = Read-Answer 'Node-RED address (leave empty if Node-RED is not on this PC)' $default
    }
}
if ($NodeRedUrl -and $NodeRedUrl -notmatch '^https?://[^\s/:]+(:\d+)?(/\S*)?$') { throw "Node-RED address '$NodeRedUrl' must look like http://127.0.0.1:1880/pertamina-gld" }
if (-not $LanAccess) {
    $LanAccess = if ($upgrade) { if ($old.DASHBOARD_HOST -eq '0.0.0.0') { 'Yes' } else { 'No' } }
                 else { if ((Read-Answer 'Should other computers on the control-room network open the dashboard? (Y/N)' 'Y') -match '^[Yy]') { 'Yes' } else { 'No' } }
}

# 2. Stop a running copy
if (-not $NoService) {
    foreach ($t in 'GasGuard Backend', 'GasGuard Dashboard') {
        if (Get-ScheduledTask -TaskName $t -ErrorAction SilentlyContinue) { Stop-ScheduledTask -TaskName $t }
    }
}
Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like "$InstallDir\*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 2

# 3. Copy the program (the database is never overwritten; it is backed up first on upgrade)
Write-Host 'Copying program files...'
foreach ($d in 'config', 'logs', 'backup') { New-Item -ItemType Directory -Force -Path (Join-Path $InstallDir $d) | Out-Null }
if (Test-Path $dbFile) {
    $bak = Join-Path $InstallDir ("backup\gasguard-before-v$version-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.db')
    Copy-Item $dbFile $bak
    Write-Host "Database backed up to $bak"
}
robocopy (Join-Path $src 'app') (Join-Path $InstallDir 'app') /E /NFL /NDL /NJH /NJS /NP /XF dev.db dev.db-journal | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying files failed (robocopy code $LASTEXITCODE)" }
Copy-Item (Join-Path $src 'GasGuard-GLD-User-Guide.pdf') $InstallDir -Force
New-Item -ItemType Directory -Force -Path (Join-Path $InstallDir 'device-registers') | Out-Null
Copy-Item (Join-Path $src 'device-registers\*') (Join-Path $InstallDir 'device-registers') -Force
Copy-Item (Join-Path $src 'uninstall.ps1'), (Join-Path $src 'Uninstall.cmd'), (Join-Path $src 'Change-Settings.cmd'), (Join-Path $src 'Restart-GasGuard.cmd'), (Join-Path $src 'Check-Connections.cmd') $InstallDir -Force

# 4. Settings (only administrators and the system can read them)
$jwt = if ($old.JWT_SECRET) { $old.JWT_SECRET } else { -join ((1..48) | ForEach-Object { '{0:x2}' -f (Get-Random -Maximum 256) }) }
$lines = @(
    '@echo off',
    'rem GasGuard settings. Change them with Change-Settings.cmd in the GasGuard folder, then restart with Restart-GasGuard.cmd.',
    "set `"NODE_ENV=production`"",
    "set `"RU_ID=$Ru`"",
    "set `"JWT_SECRET=$jwt`"",
    "set `"DASHBOARD_HOST=$(if ($LanAccess -eq 'Yes') { '0.0.0.0' } else { '127.0.0.1' })`"",
    "set `"API_HOST=$(if ($LanAccess -eq 'Yes') { '0.0.0.0' } else { '127.0.0.1' })`"",
    "set `"MQTT_URL=$(Get-CmdValue $MqttUrl)`"",
    "set `"MQTT_USERNAME=$(Get-CmdValue $MqttUser)`"",
    "set `"MQTT_PASSWORD=$(Get-CmdValue $MqttPassword)`"",
    "set `"NODERED_URL=$(Get-CmdValue $NodeRedUrl)`""
)
# Keep any other setting added by hand (NODERED_POLL_MS, DEVICE_OFFLINE_AFTER_SEC, ...)
$written = 'NODE_ENV', 'RU_ID', 'JWT_SECRET', 'DASHBOARD_HOST', 'API_HOST', 'MQTT_URL', 'MQTT_USERNAME', 'MQTT_PASSWORD', 'NODERED_URL'
foreach ($k in $old.Keys) { if ($written -notcontains $k) { $lines += "set `"$k=$(Get-CmdValue $old[$k])`"" } }
Set-Content -Path $configFile -Value $lines -Encoding ASCII
if (-not $NoService) { icacls (Join-Path $InstallDir 'config') /inheritance:r /grant:r '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F' | Out-Null }

# 5. Database: create or upgrade tables, then the first administrator
Write-Host 'Preparing the database...'
$node = Join-Path $InstallDir 'app\node\node.exe'
$env:CHECKPOINT_DISABLE = '1'
Push-Location (Join-Path $InstallDir 'app\backend')
& $node node_modules\prisma\build\index.js migrate deploy --schema prisma\schema.prisma
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { throw 'Database setup failed. See the messages above.' }
if ($needAdmin) {
    $env:GLD_ADMIN_EMAIL = $AdminEmail; $env:GLD_ADMIN_PASSWORD = $AdminPassword; $env:RU_ID = $Ru
    & $node (Join-Path $InstallDir 'app\create-admin.js')
    $code = $LASTEXITCODE
    Remove-Item Env:GLD_ADMIN_PASSWORD
    if ($code -ne 0) { throw 'Creating the administrator failed.' }
}

if ($NoService) { Write-Host "Installed to $InstallDir without services (-NoService)."; exit 0 }

# 6. Start automatically with Windows, restart if stopped
Write-Host 'Registering background services...'
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1)
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$trigger = New-ScheduledTaskTrigger -AtStartup
foreach ($t in @(@{ Name = 'GasGuard Backend'; File = 'run-backend.cmd'; Desc = 'GasGuard GLD backend API (port 4000)' },
                 @{ Name = 'GasGuard Dashboard'; File = 'run-dashboard.cmd'; Desc = 'GasGuard GLD RU dashboard (port 3002)' })) {
    $action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c `"$(Join-Path $InstallDir "app\$($t.File)")`""
    Register-ScheduledTask -TaskName $t.Name -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description $t.Desc -Force | Out-Null
}

# 7. Network access
Remove-NetFirewallRule -Group 'GasGuard GLD' -ErrorAction SilentlyContinue
if ($LanAccess -eq 'Yes') {
    New-NetFirewallRule -DisplayName 'GasGuard GLD Dashboard (3002)' -Group 'GasGuard GLD' -Direction Inbound -Protocol TCP -LocalPort 3002 -Action Allow -Profile Domain, Private | Out-Null
    New-NetFirewallRule -DisplayName 'GasGuard GLD API (4000)' -Group 'GasGuard GLD' -Direction Inbound -Protocol TCP -LocalPort 4000 -Action Allow -Profile Domain, Private | Out-Null
}

# 8. Shortcuts for every user
$shell = New-Object -ComObject WScript.Shell
foreach ($dir in [Environment]::GetFolderPath('CommonDesktopDirectory'), (Join-Path ([Environment]::GetFolderPath('CommonPrograms')) 'GasGuard GLD')) {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $lnk = $shell.CreateShortcut((Join-Path $dir 'GasGuard GLD Dashboard.url'))
    $lnk.TargetPath = 'http://localhost:3002'
    $lnk.Save()
}
$guide = $shell.CreateShortcut((Join-Path (Join-Path ([Environment]::GetFolderPath('CommonPrograms')) 'GasGuard GLD') 'GasGuard GLD User Guide.lnk'))
$guide.TargetPath = Join-Path $InstallDir 'GasGuard-GLD-User-Guide.pdf'
$guide.Save()

# 9. Start and check
Start-ScheduledTask -TaskName 'GasGuard Backend'
Start-ScheduledTask -TaskName 'GasGuard Dashboard'
Write-Host 'Starting GasGuard (this can take up to a minute)...'
$ok = $false
for ($i = 0; $i -lt 60 -and -not $ok; $i++) {
    Start-Sleep -Seconds 2
    try {
        $r = Invoke-RestMethod -Uri 'http://127.0.0.1:4000/graphql' -Method Post -ContentType 'application/json' -Body '{"query":"{ siteRu }"}' -TimeoutSec 3
        $d = Invoke-WebRequest -Uri 'http://127.0.0.1:3002' -UseBasicParsing -TimeoutSec 5
        $ok = ($r.data.siteRu -eq $Ru) -and ($d.StatusCode -eq 200)
    } catch { }
}
Write-Host ''
if ($ok) {
    Write-Host "  GasGuard GLD is running for $Ru." -ForegroundColor Green
    Write-Host '  Open it with the "GasGuard GLD Dashboard" icon on the desktop, or http://localhost:3002'
    if ($LanAccess -eq 'Yes') {
        $ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1).IPAddress
        if ($ip) { Write-Host "  Other control-room computers: http://${ip}:3002" }
    }
    if ($needAdmin) { Write-Host "  Sign in as $AdminEmail with the password you chose." }
    Write-Host ''
    [void](& (Join-Path $InstallDir 'app\Set-GasGuardConfig.ps1') -Check)
    Write-Host ''
    Write-Host "  To change a setting later: $InstallDir\Change-Settings.cmd   To restart: $InstallDir\Restart-GasGuard.cmd"
    Start-Process 'http://localhost:3002'
} else {
    Write-Host '  GasGuard was installed but did not answer yet.' -ForegroundColor Yellow
    Write-Host "  Wait a minute and open http://localhost:3002. If it still fails, see the logs in $InstallDir\logs"
}

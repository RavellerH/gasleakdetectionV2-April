# GasGuard GLD - change a setting, restart, or check the live-data links.
#   Change-Settings.cmd                      list settings, then asks what to change
#   Set-GasGuardConfig.ps1 -Name NODERED_URL -Value http://127.0.0.1:1880/pertamina-gld -Restart
#   Restart-GasGuard.cmd                     (-Restart)   stop and start both services, then -Check
#   Set-GasGuardConfig.ps1 -Check            MQTT and Node-RED connection test
param(
    [string]$Name,
    [string]$Value,
    [switch]$Restart,
    [switch]$Check,
    [switch]$NoPrompt
)
$ErrorActionPreference = 'Stop'
$base = Split-Path $PSScriptRoot -Parent
$configFile = Join-Path $base 'config\gasguard-config.cmd'
$tasks = 'GasGuard Backend', 'GasGuard Dashboard'
$locked = 'NODE_ENV', 'RU_ID', 'JWT_SECRET'

function Test-Links([int]$waitSec) {
    Write-Host 'Checking the live-data links...'
    $s = $null
    for ($i = 0; $i -le $waitSec; $i += 2) {
        try {
            $r = Invoke-RestMethod -Uri 'http://127.0.0.1:4000/graphql' -Method Post -ContentType 'application/json' -TimeoutSec 3 `
                -Body '{"query":"{ systemStatus { version mqtt { enabled ok error } nodeRed { enabled ok error } } }"}'
            $s = $r.data.systemStatus
            if ((-not $s.mqtt.enabled -or $s.mqtt.ok) -and (-not $s.nodeRed.enabled -or $s.nodeRed.ok)) { break }
        } catch { }
        Start-Sleep -Seconds 2
    }
    if (-not $s) {
        Write-Host '  [FAIL] GasGuard backend   not answering on port 4000. See logs\backend.log' -ForegroundColor Red
        return $false
    }
    $all = $true
    foreach ($l in @(@{ N = 'MQTT broker'; S = $s.mqtt; K = 'MQTT_URL'; H = 'check MQTT_URL, MQTT_USERNAME and MQTT_PASSWORD, that the broker listens on that address, and the firewall' },
                     @{ N = 'Node-RED   '; S = $s.nodeRed; K = 'NODERED_URL'; H = 'check NODERED_URL and that the Node-RED flow is running on this PC' })) {
        if (-not $l.S.enabled) { Write-Host "  [ -- ] $($l.N)  not configured ($($l.K) is empty)" -ForegroundColor Yellow }
        elseif ($l.S.ok) { Write-Host "  [ OK ] $($l.N)  connected" -ForegroundColor Green }
        else { $all = $false; Write-Host "  [FAIL] $($l.N)  $($l.S.error) - $($l.H)" -ForegroundColor Red }
    }
    Write-Host "  GasGuard v$($s.version)"
    return $all
}

function Restart-Services {
    Write-Host 'Restarting GasGuard...'
    foreach ($t in $tasks) { Stop-ScheduledTask -TaskName $t -ErrorAction SilentlyContinue }
    Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like "$base\*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 2
    foreach ($t in $tasks) { Start-ScheduledTask -TaskName $t }
    Start-Sleep -Seconds 5
    [void](Test-Links 60)
}

if ($Check -and -not $Name -and -not $Restart) { [void](Test-Links 20); exit 0 }

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host 'Administrator rights are needed. Windows will ask for permission...'
    $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
    foreach ($k in $PSBoundParameters.Keys) {
        if ($PSBoundParameters[$k] -is [switch]) { $argList += "-$k" } else { $argList += "-$k"; $argList += "`"$($PSBoundParameters[$k])`"" }
    }
    Start-Process powershell.exe -Verb RunAs -ArgumentList $argList
    exit
}

if ($Restart -and -not $Name) { Restart-Services; exit 0 }

# Read settings, keeping their order
$settings = [ordered]@{}
foreach ($line in Get-Content $configFile) {
    if ($line -match '^set "([^=]+)=(.*)"$') { $settings[$matches[1]] = $matches[2].Replace('%%', '%') }
}

if (-not $Name) {
    Write-Host ''
    Write-Host "Current settings ($configFile):"
    foreach ($k in $settings.Keys) {
        $v = if ($k -match 'PASSWORD|SECRET') { if ($settings[$k]) { '********' } else { '' } } else { $settings[$k] }
        Write-Host ("  {0,-26} {1}" -f $k, $v)
    }
    Write-Host ''
    Write-Host 'Common settings: MQTT_URL, MQTT_USERNAME, MQTT_PASSWORD, NODERED_URL, DEVICE_OFFLINE_AFTER_SEC'
    $Name = (Read-Host 'Setting to change (leave empty to quit)').Trim()
    if (-not $Name) { exit 0 }
    $Value = if ($Name -match 'PASSWORD') {
        $sec = Read-Host "New value for $Name" -AsSecureString
        [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
    } else { (Read-Host "New value for $Name (leave empty to clear it)").Trim() }
}

$Name = $Name.Trim().ToUpper()
if ($Name -notmatch '^[A-Z][A-Z0-9_]*$') { throw "'$Name' is not a valid setting name." }
if ($locked -contains $Name) { throw "$Name cannot be changed here. To use another refinery unit, uninstall and install again." }
if ($Value -match '"') { throw 'Values cannot contain double quotes (").' }
if ($Value -match '[\r\n]') { throw 'Values must be on one line.' }
if ($Value) {
    if ($Name -eq 'MQTT_URL' -and $Value -notmatch '^(mqtt|mqtts|ws|wss)://[^\s/:]+(:\d+)?/?$') { throw 'MQTT_URL must look like mqtt://192.168.0.19:1884' }
    if ($Name -eq 'NODERED_URL' -and $Value -notmatch '^https?://[^\s/:]+(:\d+)?(/\S*)?$') { throw 'NODERED_URL must look like http://127.0.0.1:1880/pertamina-gld' }
    if ($Name -match '(_MS|_SEC)$' -and $Value -notmatch '^\d+$') { throw "$Name must be a whole number." }
}
$settings[$Name] = $Value

$lines = @('@echo off', 'rem GasGuard settings. Change them with Change-Settings.cmd in the GasGuard folder, then restart with Restart-GasGuard.cmd.')
foreach ($k in $settings.Keys) { $lines += "set `"$k=$($settings[$k].Replace('%', '%%'))`"" }
Set-Content -Path $configFile -Value $lines -Encoding ASCII
Write-Host "$Name saved."

if ($Restart -or (-not $NoPrompt -and (Read-Host 'Restart GasGuard now so the change takes effect? (Y/N) [Y]') -notmatch '^[Nn]')) { Restart-Services }
else { Write-Host 'The change takes effect after Restart-GasGuard.cmd or a computer restart.' }

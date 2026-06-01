$ErrorActionPreference = "Stop"

$taskName = "BaliSampahDailyUpdate"
$root = $PSScriptRoot
$scriptPath = Join-Path $root "update-data.ps1"
$envPath = Join-Path $root ".env"
$powershell = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
$arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$scriptPath`""

if (-not (Test-Path -LiteralPath $scriptPath)) {
  throw "Update script not found: $scriptPath"
}

if (-not (Test-Path -LiteralPath $envPath)) {
  throw "Missing .env. Create it with FIRMS_MAP_KEY=your_nasa_firms_key before installing the daily task."
}

$envText = Get-Content -Raw -LiteralPath $envPath
if ($envText -notmatch "(?m)^FIRMS_MAP_KEY=.+") {
  throw "Missing FIRMS_MAP_KEY in .env."
}

$action = New-ScheduledTaskAction -Execute $powershell -Argument $arguments -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Daily -At '06:00'
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -MultipleInstances IgnoreNew

Register-ScheduledTask `
  -TaskName $taskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Description "Update Bali Sampah NASA FIRMS dashboard data once per day." `
  -Force | Out-Null

Write-Host "Scheduled task '$taskName' installed. It runs daily at 06:00 local time."
Write-Host "Target script: $scriptPath"

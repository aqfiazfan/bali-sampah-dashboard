$ErrorActionPreference = "Stop"

Set-Location -LiteralPath $PSScriptRoot
$logDir = Join-Path $PSScriptRoot "logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$logPath = Join-Path $logDir "daily-update-$stamp.log"

Start-Transcript -Path $logPath -Append | Out-Null
try {
  Write-Host "Starting Bali Sampah data update at $(Get-Date -Format o)"
  node .\scripts\build-data.js
  Write-Host "Finished Bali Sampah data update at $(Get-Date -Format o)"
}
finally {
  Stop-Transcript | Out-Null
}

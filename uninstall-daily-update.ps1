$ErrorActionPreference = "Stop"

$taskName = "BaliSampahDailyUpdate"
$task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue

if ($task) {
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
  Write-Host "Scheduled task '$taskName' removed."
}
else {
  Write-Host "Scheduled task '$taskName' was not installed."
}

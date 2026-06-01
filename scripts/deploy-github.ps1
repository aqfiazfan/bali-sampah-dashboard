$ErrorActionPreference = "Stop"

$repoName = "bali-sampah-dashboard"
$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location -LiteralPath $root

Remove-Item Env:\GH_TOKEN -ErrorAction SilentlyContinue

$status = gh auth status 2>&1
Write-Host $status

$repoExists = $false
try {
  gh repo view "aqfiazfan/$repoName" *> $null
  $repoExists = $true
}
catch {
  $repoExists = $false
}

if (-not $repoExists) {
  gh repo create $repoName --public --source . --remote origin --description "Bali hotspot audit dashboard" --push
}
else {
  $remote = git remote get-url origin 2>$null
  if (-not $remote) {
    git remote add origin "https://github.com/aqfiazfan/$repoName.git"
  }
  git push -u origin main
}

$envPath = Join-Path $root ".env"
if (Test-Path -LiteralPath $envPath) {
  $mapKey = (Get-Content -Raw -LiteralPath $envPath).Trim().Split("=", 2)[1]
  if ($mapKey) {
    $mapKey | gh secret set FIRMS_MAP_KEY --repo "aqfiazfan/$repoName"
  }
}

gh workflow list --repo "aqfiazfan/$repoName"
Write-Host "Repository: https://github.com/aqfiazfan/$repoName"

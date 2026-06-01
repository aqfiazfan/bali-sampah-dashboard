$ErrorActionPreference = "Stop"

$repoName = "bali-sampah-dashboard"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location -LiteralPath $root

Remove-Item Env:\GH_TOKEN -ErrorAction SilentlyContinue
git config --global --add safe.directory $root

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
  gh repo create $repoName --public --description "Bali hotspot audit dashboard"
  if ($LASTEXITCODE -ne 0) { throw "Failed to create GitHub repository." }
}

$remote = git remote get-url origin 2>$null
if (-not $remote) {
  git remote add origin "https://github.com/aqfiazfan/$repoName.git"
}
git push -u origin main
if ($LASTEXITCODE -ne 0) { throw "Failed to push main branch." }

$envPath = Join-Path $root ".env"
if (Test-Path -LiteralPath $envPath) {
  $mapKey = (Get-Content -Raw -LiteralPath $envPath).Trim().Split("=", 2)[1]
  if ($mapKey) {
    $mapKey | gh secret set FIRMS_MAP_KEY --repo "aqfiazfan/$repoName"
  }
}

gh workflow list --repo "aqfiazfan/$repoName"
Write-Host "Repository: https://github.com/aqfiazfan/$repoName"

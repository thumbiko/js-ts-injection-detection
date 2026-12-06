# Semgrep baseline (Windows PowerShell). Run from the repo root.
# Uses a pinned local copy of the public Semgrep rules so results are reproducible:
#   git clone https://github.com/semgrep/semgrep-rules.git ..\semgrep-rules
#   git -C ..\semgrep-rules checkout 8eb1ac1eaf0926a8b0434a68552f74edcda40db4
param(
  [string]$Rules = "..\semgrep-rules",
  [string]$JuiceShop = "..\juice-shop"
)
New-Item -ItemType Directory -Force -Path results, docs | Out-Null
$stamp = Get-Date -Format "yyyy-MM-dd HH:mm"
$version = (semgrep --version)
$rulesCommit = (git -C $Rules rev-parse HEAD)
$cfg = @("--config", "$Rules\javascript", "--config", "$Rules\typescript", "--metrics=off", "--sarif")

semgrep @cfg -o results\semgrep.sarif corpus
Add-Content docs\run-log.md "- $stamp | semgrep $version | rules $rulesCommit | target=corpus | exit=$LASTEXITCODE"

semgrep @cfg -o results\juiceshop-semgrep.sarif "$JuiceShop\routes" "$JuiceShop\frontend\src\app"
Add-Content docs\run-log.md "- $stamp | semgrep $version | rules $rulesCommit | target=juice-shop | exit=$LASTEXITCODE"
Write-Host "Done: results\semgrep.sarif and results\juiceshop-semgrep.sarif"

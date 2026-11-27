# Semgrep baseline runner for Windows PowerShell. Run from the repo root.
# Writes SARIF (for scoring) and appends a line to docs\run-log.md every run.
param(
  [string]$Config = "p/javascript",
  [string]$Target = "corpus",
  [string]$Out = "results\semgrep-$($Config -replace '[\/]','-').sarif"
)
New-Item -ItemType Directory -Force -Path results, docs | Out-Null
$stamp = Get-Date -Format "yyyy-MM-dd HH:mm"
$version = (semgrep --version)
semgrep --config $Config --sarif -o $Out $Target
$code = $LASTEXITCODE
Add-Content -Path docs\run-log.md -Value "- $stamp | semgrep $version | config=$Config | target=$Target | out=$Out | exit=$code"
Write-Host "Done. SARIF: $Out  (exit $code)"

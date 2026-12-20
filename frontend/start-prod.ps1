# E-Commerce Platform - PRODUCTION server (fast/smooth). Builds once, then serves optimized bundles.
# Use this for real use/demos; start-dev.ps1 is only for coding.
$ErrorActionPreference = 'Continue'
Set-Location -LiteralPath $PSScriptRoot

Write-Host ''
Write-Host '=== E-Commerce & SaaS Platform - PRODUCTION server ===' -ForegroundColor Cyan
Write-Host 'Site   : http://localhost:3000'
Write-Host 'Pricing: http://localhost:3000/pricing'
Write-Host 'Stop with Ctrl+C'
Write-Host ''

if (-not (Test-Path 'node_modules')) {
  Write-Host 'Installing dependencies (first run only)...' -ForegroundColor Yellow
  npm install
}

npm run build
if ($LASTEXITCODE -ne 0) {
  Write-Host "Build failed (exit $LASTEXITCODE). Press Enter to close." -ForegroundColor Red
  Read-Host | Out-Null
  exit $LASTEXITCODE
}

npm run start
Write-Host ''
Write-Host 'Production server stopped. Press Enter to close this window.' -ForegroundColor Yellow
Read-Host | Out-Null

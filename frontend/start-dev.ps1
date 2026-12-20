# E-Commerce Platform - dev server launcher (used by Windows Terminal / double-click)
          # Keeps this window open after the server stops so errors stay readable.
          $ErrorActionPreference = 'Continue'
          Set-Location -LiteralPath $PSScriptRoot

          Write-Host ''
          Write-Host '=== E-Commerce & SaaS Platform - Next.js dev server ===' -ForegroundColor Cyan
          Write-Host "Folder : $PSScriptRoot"
          Write-Host 'Site   : http://localhost:3000'
          Write-Host 'Pricing: http://localhost:3000/pricing'
          Write-Host 'Stop with Ctrl+C'
          Write-Host ''

          if (-not (Test-Path 'node_modules')) {
            Write-Host 'Installing dependencies (first run only)...' -ForegroundColor Yellow
            npm install
          }

          npm run dev
          Write-Host ''
          Write-Host 'Dev server stopped. Press Enter to close this window.' -ForegroundColor Yellow
          Read-Host | Out-Null

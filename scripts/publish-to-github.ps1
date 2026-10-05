# Windows: publishes to github.com/davenport22acc/rendezvous and opens a PR feat/v0.1 -> main.
# Usage (in the unzipped repo folder): $env:GITHUB_TOKEN="<PAT>"; .\scripts\publish-to-github.ps1
param([string]$Owner = "davenport22acc", [string]$Repo = "rendezvous")
$ErrorActionPreference = "Stop"
if (-not $env:GITHUB_TOKEN) { throw "Set `$env:GITHUB_TOKEN first" }
$h = @{ Authorization = "Bearer $($env:GITHUB_TOKEN)"; Accept = "application/vnd.github+json" }
try { Invoke-RestMethod -Headers $h "https://api.github.com/repos/$Owner/$Repo" | Out-Null }
catch {
  $me = (Invoke-RestMethod -Headers $h "https://api.github.com/user").login
  $body = @{ name = $Repo; private = $true; description = "Neutral coordination layer: personal AI agents from any vendor agree on group plans" } | ConvertTo-Json
  $endpoint = if ($me -eq $Owner) { "https://api.github.com/user/repos" } else { "https://api.github.com/orgs/$Owner/repos" }
  Invoke-RestMethod -Method Post -Headers $h $endpoint -Body $body | Out-Null
  Write-Host "Created $Owner/$Repo"
}
git push "https://x-access-token:$($env:GITHUB_TOKEN)@github.com/$Owner/$Repo.git" main feat/v0.1
$pr = @{ title = "Rendezvous v0.1"; head = "feat/v0.1"; base = "main"; body = "Full v0.1: product, docs, 57 tests. See docs/04-delivery/test-report.md." } | ConvertTo-Json
(Invoke-RestMethod -Method Post -Headers $h "https://api.github.com/repos/$Owner/$Repo/pulls" -Body $pr).html_url

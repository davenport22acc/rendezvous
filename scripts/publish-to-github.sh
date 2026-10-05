#!/usr/bin/env bash
# Publishes this repo to github.com/davenport22acc/rendezvous and opens a PR feat/v0.1 -> main.
# Usage: GITHUB_TOKEN=<PAT of davenport22acc with repo scope> ./scripts/publish-to-github.sh [owner] [repo]
set -euo pipefail
OWNER=${1:-davenport22acc}; REPO=${2:-rendezvous}
: "${GITHUB_TOKEN:?Set GITHUB_TOKEN}"
api() { curl -fsS -H "Authorization: Bearer $GITHUB_TOKEN" -H "Accept: application/vnd.github+json" "$@"; }
if ! api "https://api.github.com/repos/$OWNER/$REPO" >/dev/null 2>&1; then
  echo "Creating private repo $OWNER/$REPO"
  if [ "$(api https://api.github.com/user | grep -o '"login": *"[^"]*"' | cut -d'"' -f4)" = "$OWNER" ]; then
    api -X POST https://api.github.com/user/repos -d "{\"name\":\"$REPO\",\"private\":true,\"description\":\"Neutral coordination layer: personal AI agents from any vendor agree on group plans\"}" >/dev/null
  else
    api -X POST "https://api.github.com/orgs/$OWNER/repos" -d "{\"name\":\"$REPO\",\"private\":true}" >/dev/null
  fi
fi
URL="https://x-access-token:${GITHUB_TOKEN}@github.com/$OWNER/$REPO.git"
git push "$URL" main feat/v0.1
api -X POST "https://api.github.com/repos/$OWNER/$REPO/pulls" -d '{"title":"Rendezvous v0.1","head":"feat/v0.1","base":"main","body":"Full v0.1: product (MCP, REST, web), solver, execution plan, startup and product documentation, 57 automated tests plus browser journey and 5-agent simulation. See docs/04-delivery/test-report.md."}' | grep -o '"html_url": *"[^"]*pull[^"]*"' | head -1

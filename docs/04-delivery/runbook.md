# Runbook

## Run locally
```bash
npm ci
npm start                       # http://localhost:8787
```
Env: `PORT` (8787), `PUBLIC_URL` (used in links, set to the public https URL in production), `DATA_DIR` (./data), `RDV_RATE_LIMIT` (300/min), `RDV_CREATE_LIMIT` (30/h), `RDV_ALLOW_PRIVATE_FEEDS=1` only for local testing.

## Docker
```bash
docker build -t rendezvous .
docker run -d -p 8787:8787 -e PUBLIC_URL=https://rdv.example.com -v rdv-data:/data rendezvous
```
Put it behind a TLS-terminating proxy (Caddy, Fly.io, Render, Azure Container Apps). MCP clients need https.

## Connect agents
- Claude: Settings, Connectors, Add custom connector, URL `https://<host>/mcp`.
- ChatGPT: developer mode connectors, same URL.
- Discovery: `https://<host>/.well-known/agent-card.json`.

## Operations
| Task | How |
|---|---|
| Health | `GET /health` (Docker healthcheck included) |
| Backup | Snapshot the `/data` volume; each plan is one JSON file |
| Delete a plan on request | Remove `/data/<id>.json` (id is in the plan URL) |
| Retention | Automatic every 6 h: scrub busy data 30 days after window, delete after 180 days |
| Logs | stdout; contains no tokens (they never appear in paths) |
| Scale | Single instance only (file store + in-memory lock). Move to Postgres before running two replicas. |

## Incident: suspected token leak
Tokens cannot be rotated in v0.1. Mitigation: organiser cancels the plan and creates a new one. v0.2 adds token rotation.

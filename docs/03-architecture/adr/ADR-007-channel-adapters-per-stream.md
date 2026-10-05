# ADR-007: Streams are channel adapters on one core
Status: accepted (Oct 2026)

## Context
B2B (Copilot, Teams, Outlook, enterprise auth) and B2C (WhatsApp, web links) need different channels, identity and defaults. Forking the product would double the work.

## Decision
- **Core** (`src/domain`, solver, execution) stays channel-agnostic and stream-agnostic.
- **Stream differences** live in three places only: channel adapters (`src/channels/*`: web, mcp, a2a, m365, whatsapp, email), plan templates (defaults), and the identity layer (ADR-008).
- Notifications go through one `Notifier` port with per-channel adapters; the core emits domain events (proposals_ready, last_missing, agreed, task_assigned).

## Consequences
+ Each stream can ship independently; core tests protect both.
+ New channels (Slack, Telegram) are adapters, not projects.
- Requires a small event mechanism in the core (v0.2).

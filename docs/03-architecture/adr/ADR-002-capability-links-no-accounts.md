# ADR-002: Capability links instead of accounts
Status: accepted

## Context
Every extra step at invite time kills group participation. Agents need a stable handle they can remember.

## Decision
Two links per plan: invite link (`/c/{id}/join#code=...`) and a personal link per participant (`/c/{id}#t=...`). Tokens are 192-bit random, stored as SHA-256, compared in constant time. Secrets live in the URL fragment so they never reach server logs or referrers.

## Consequences
+ Zero-signup joining; agents remember one URL.
- Losing the personal link means losing access (mitigation: localStorage, copy box, v0.2 email recovery).
- Forwarded invite links let anyone join (mitigation: organiser sees all names; v0.2 organiser removal).

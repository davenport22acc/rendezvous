# Roadmap and OKRs

The roadmap runs in three tracks: a shared **core**, a **B2B** track (revenue) and a **B2C** track (funnel). Rule: core changes only when both streams need it; stream work lives in channel adapters (see ADR-007).

## Roadmap by track
| Release | Core (shared) | B2B track | B2C track | Gate |
|---|---|---|---|---|
| v0.1 (done) | Solver, vote loop, execution plan, MCP + REST + web, ICS, retention, 57 tests | | | |
| v0.2 "Pilot-ready" | Notifications service (email first), German UI, Postgres store, plan templates | Microsoft 365 Copilot agent package, Copilot Studio guide, OAuth / Entra ID on MCP, workspace for organisers, DPA + EU hosting + imprint | WhatsApp share with rich preview, email link recovery | Start of 5 B2B pilots |
| v0.3 "Network" | A2A JSON-RPC endpoint, push/webhooks for agents, audit export | Teams notifications and adaptive cards, Outlook free/busy direct (Graph) for people without Copilot, seat billing (Stripe) | WhatsApp 1:1 bot (answer and vote with buttons), reminders | Kill criteria week 6 passed |
| v0.4 "Execution" | Booking adapter interface hardened | Room booking (M365 rooms), Enterprise SSO/SCIM, admin analytics | Live flight booking via aggregator, cost split via licensed PSP | Legal sign-off (package travel, payments) |
| v1.0 | Multi-instance, SLA monitoring | Microsoft 365 agent store listing, partner channel | Consumer niche decision (see 11-streams) | Paying accounts > 50 |

## OKRs, first quarter after launch
**O1: B2B proves willingness to pay**
- KR1: 5 active pilots on Microsoft 365 Copilot, 3 of them planning weekly
- KR2: 2 signed paid plans
- KR3: Median time to agreement < 48 h

**O2: Cross-vendor thesis holds**
- KR1: 20 % of participants via agents from at least 3 vendors (Copilot, Claude, ChatGPT)
- KR2: 30 % of B2B plans involve at least 2 organisations

**O3: B2C feeds the funnel**
- KR1: 100 completed consumer plans
- KR2: 0.3 new organisers per completed plan
- KR3: 10 % of B2B pilot users first met Rendezvous in a private plan (tracked by survey)

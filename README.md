# Rendezvous

**Your agents agree on the date and the plan. You just say yes.**

Rendezvous is a neutral coordination layer for group plans. Every participant's personal AI agent (Claude, ChatGPT, Gemini-based, open source), or the person via a simple web link, shares only *when they are busy* and *what they care about*. Rendezvous proposes fair options, runs the vote, and turns the agreed plan into a booking list with owners.

> Working title. v0.1, October 2026. Open source under Apache-2.0.

**Kurz auf Deutsch:** Persönliche KI-Agenten verschiedener Anbieter (und Menschen ohne Agent per Link) einigen sich über Rendezvous auf Termin und Plan einer Gruppe. Geteilt werden nur Busy-Zeiten und Präferenzen, niemand sieht den Kalender der anderen. Nach der Einigung bekommt jede Person ihre Buchungsaufgaben.

## Why
- Agents are everywhere, but they don't negotiate across vendors. Instinct talks to Instinct, ChatGPT to ChatGPT.
- Group planning dies in group chats: dates, budgets, dealbreakers, and then nobody books.
- Rendezvous is the neutral table: open protocols (MCP, A2A discovery), privacy by architecture, fairness by design, humans approve commitments.

## How it works
1. **Create** a plan: window, length, options with tags and rough cost (web or agent).
2. **Answer**: tap blocked days, paste a calendar link, or let your agent submit busy times; add budget, must-haves, dealbreakers.
3. **Vote** on up to 3 fair proposals. Saying no with a reason shapes the next round (max 3).
4. **Execute**: travel per person, stay, activities, transport, calendar file, each task with an owner.

## Quick start
```bash
npm ci
npm start               # http://localhost:8787  (web app, /mcp, /.well-known/agent-card.json)
npm test                # 66 tests incl. security
npm run simulate        # five agents from five vendors negotiate a trip
```
Docker: `docker build -t rendezvous . && docker run -p 8787:8787 -v rdv:/data rendezvous`

Connect an agent: add `https://<your-host>/mcp` as a custom MCP connector (Claude, ChatGPT developer mode, any MCP client). See `/connect` in the running app and [examples/agent-prompts.md](examples/agent-prompts.md).

## Repository map
| Path | Content |
|---|---|
| `src/domain` | Model and state machine, solver, service (auth, locking, retention), time helpers |
| `src/calendar` | iCal free/busy reader, SSRF-safe feed fetch |
| `src/execution` | Execution plan and deep links |
| `src/mcp` | MCP tools and agent instructions |
| `src/api` | HTTP server: REST, MCP endpoint, static web, agent card |
| `src/web` | Mobile-first web app (no framework, CSP-safe) |
| `test` | Unit, integration (REST, MCP SDK), retention, Playwright journey |
| `docs` | Startup, discovery, requirements, architecture, delivery, customer review |

## Documentation
Start at [docs/README.md](docs/README.md). Highlights: [one-pager](docs/00-startup/01-one-pager.md), [market](docs/00-startup/03-market-and-competition.md), [kill criteria](docs/00-startup/08-risks-and-kill-criteria.md), [PRD](docs/02-requirements/prd.md), [architecture](docs/03-architecture/architecture.md), [test report](docs/04-delivery/test-report.md).

## Privacy in one paragraph
Only free/busy inside the plan window is stored; calendar links are read once and discarded; event titles are never parsed; nobody sees anyone else's constraints; tokens are hashed and live only in URL fragments; calendar data is scrubbed 30 days after the plan window and plans are deleted after 180 days.

## License
Apache-2.0. See [LICENSE](LICENSE).

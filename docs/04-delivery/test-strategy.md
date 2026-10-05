# Test strategy

## Pyramid
| Level | Scope | Tooling | Count (v0.1) |
|---|---|---|---|
| Unit | time/DST, iCal parsing, SSRF guard, solver, state machine, views, planner | `node:test` | 48 |
| Integration | REST journey incl. calendar feed, security headers, concurrency, retention; MCP with official SDK client (3 agent vendors + 1 web user) | `node:test`, MCP SDK client | 9 |
| End-to-end (browser) | Two humans on phones: create, join, answer, vote, agree, tick off tasks | Playwright (Python), 390 px viewport | 1 journey, 9 screenshots |
| Simulation | Five agents, five vendors, rejected first round, learning, agreement | `npm run simulate` | 1 scenario |

## Risk-based focus
1. **Privacy leaks** are tested at every interface: model view, REST response, MCP output, web address bar.
2. **Commitment safety:** yes without human confirmation must fail on REST and MCP.
3. **Time correctness:** DST and time zones are classic scheduling bugs; tested explicitly.
4. **Untrusted input:** calendar feeds (SSRF, size, malformed), JSON bodies, ids, paths.
5. **Negotiation logic:** feasibility, fairness, diversity, learning between rounds, stall, majority finalize.

## Not covered yet (gaps)
- Load test (target: 50 requests/s on one instance).
- Accessibility audit with screen reader.
- Real calendar exports from Google, Outlook, Apple (fixtures to add).
- Live agents (real Claude/ChatGPT) against a hosted instance: manual smoke test in v0.2.

## How to run
```bash
npm test                  # unit + integration
npm run simulate          # 5-agent negotiation demo
npm start & python3 test/e2e/ui_journey.py http://localhost:8787   # browser journey
```
CI runs all of it on Node 20 and 22 plus a Docker build (`.github/workflows/ci.yml`).

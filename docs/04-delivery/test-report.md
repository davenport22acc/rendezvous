# Test report v0.1.1

Date: 5 October 2026. Environment: Node 22.22, Linux, Chromium (Playwright 1.5x).

## Result
| Suite | Tests | Pass | Fail |
|---|---|---|---|
| Unit (`test/unit`) | 49 | 49 | 0 |
| Integration (`test/integration`) | 10 | 10 | 0 |
| Security (`test/security`) | 7 | 7 | 0 |
| **Total `npm test`** | **66** | **66** | **0** |
| Browser journey (`test/e2e/ui_journey.py`) | 1 | 1 | 0 |
| Simulation (`npm run simulate`) | 1 | agreed in round 2 | |

## Highlights
- Cross-vendor MCP test: agents labelled Claude, ChatGPT and Gemini plus a web-only participant reach agreement; Ischgl correctly excluded (budget and dealbreaker); a yes without human confirmation is rejected; Anna's agent cannot see Ben's dealbreakers, busy data, origin or booking reference.
- Simulation: Ben's agent rejects round 1 on dates; round 2 promotes the Thursday start most people liked; plan agreed with all five.
- Calendar feed via REST: one busy block imported, feed URL and event title never echoed or stored.

## Defects found and fixed during testing
| # | Found by | Defect | Fix |
|---|---|---|---|
| D1 | Browser journey | Answering only one of three proposals blocked the round forever | Completion counts only proposals the person can attend; UI requires an answer per proposal |
| D2 | Customer review | Climbing "weekend" proposed Monday to Wednesday | Default weekend lean for short trips without stated weekdays |
| D3 | Simulation | Round 2 repeated a unanimously rejected date first | Penalty now proportional to the share of no votes |
| D4 | MCP leak test | Others' travel task titles revealed the person's origin and booking note | Private task projection: "Travel for {name}", no link, no note |
| D5 | Customer review | "✓ still voting" shown in participant list | Tick reflects the current phase |
| D6 | Customer review | Task rows squeezed on phones; disabled checkboxes looked broken | Mobile layout; status text for others' tasks |
| D7 | Code review | Reopen after 3 rounds would display "round 4 of 3" | Reopen archives rounds |
| D8 | Red team | Solver DoS 2.4 s per worst-case solve | Index + precompute, 0.3 s |
| D9 | Red team | No way to remove an intruder from a forwarded link | Organizer removal |
| D10 | Red team | Rate limit ineffective behind proxy | Trusted proxy setting |
| D11 | Red team | Prompt injection via user text into agents | Sanitising + untrusted-data labelling |

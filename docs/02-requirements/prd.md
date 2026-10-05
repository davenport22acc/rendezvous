# Product requirements (v0.1)

## Problem statement
Groups lose hours and plans fail because availability, preferences and responsibilities are scattered across people and walled-garden agents. Rendezvous gives every participant, with or without an agent, a private way to state constraints and a fair, fast path to an agreed plan and a split booking list.

## Goals
1. Agreement in under 48 hours median for groups of 2 to 10.
2. Answering takes under 60 seconds on a phone.
3. Zero exposure of one participant's constraints to another.
4. Any MCP-capable agent can run the full loop without custom integration.

## Non-goals (v0.1)
- Live booking and payments (legal exposure, see legal doc).
- Native calendar OAuth (ICS links and agents cover it).
- Chat or messaging (stay in the group's existing chat).
- Accounts and login (capability links instead).

## Functional requirements
| ID | Requirement | Acceptance criteria | UC |
|---|---|---|---|
| FR-01 | Create trip (days) or meetup (hours) plan with window, duration, time zone, options (title, location, cost, tags), optional group size and minimum attendance | Invalid windows, durations, zones rejected with readable message; organiser gets invite and personal link | UC-01 |
| FR-02 | Join with invite link and display name, no account | Duplicate names rejected; max 20 participants; wrong code 401 | UC-02 |
| FR-03 | Submit constraints: busy intervals, busy dates, calendar link, budget, must-haves, dealbreakers, preferred weekdays, origin | Replaces previous answer; only allowed while collecting | UC-03 |
| FR-04 | Read calendar links (https/webcal) once, extract free/busy only, never store link or event details | Private IPs, redirects to private IPs, >3 MB, non-iCal rejected | UC-03 |
| FR-05 | Solver: hard constraints availability, budget, dealbreakers, minimum attendance; soft must-haves, weekdays, budget headroom; fairness-weighted score | Tests: common window found, budget and dealbreakers respected, fairness prefers balanced option | UC-04 |
| FR-06 | Up to 3 diverse proposals with privacy-safe reasons | No two proposals with same option and overlapping dates | UC-04 |
| FR-07 | Auto-propose when expected group size answered; organiser can propose any time | | UC-04 |
| FR-08 | Diagnostics when infeasible, no names | Suggestion to extend window / lower attendance / add cheaper option | UC-11 |
| FR-09 | Votes yes/no with reason; yes requires human confirmation flag | Missing flag → 422 human_confirmation_required | UC-05 |
| FR-10 | Agreement when all attendees of a proposal say yes; tie by score | | UC-05 |
| FR-11 | Next round down-weights rejected combos by share of no votes; stall after 3 rounds | Unanimously rejected dates never lead the next round | UC-06 |
| FR-12 | Organiser: finalize majority proposal, reopen (archives rounds), cancel | Minority finalize rejected | UC-07 |
| FR-13 | Execution plan: per-person travel, stay, activity, ground transport (trip) or reservation (meetup), owners, deep links, cost estimate | Travel task skipped if origin equals destination | UC-08 |
| FR-14 | Tasks: claim unowned, mark done/open, note; others' private travel tasks show only name and status | | UC-09 |
| FR-15 | Calendar file (.ics) of the agreed plan | | UC-08 |
| FR-16 | MCP server with 8 tools and usage instructions; A2A agent card | SDK client can complete full loop | UC-10 |
| FR-17 | Late joiner during voting returns plan to collecting | | UC-12 |
| FR-18 | Retention: scrub busy data 30 days after window, delete plan after 180 days | | UC-13 |

## Non-functional requirements
| ID | Requirement | Measure |
|---|---|---|
| NFR-01 Privacy | Views expose only own constraints; tokens hashed; token kept out of URL path and server logs (fragment) | Leak tests on REST and MCP |
| NFR-02 Security | Input validation, body limit 1 MB, rate limits, CSP and security headers, SSRF guard, path traversal guard | Integration tests |
| NFR-03 Performance | Solve 180-day window, 20 people, 12 options < 1 s | Candidate cap 6,000 slots |
| NFR-04 Correctness of time | All instants UTC; DST-safe local conversions | Tests for CET/CEST and switch day |
| NFR-05 Accessibility | Keyboard usable, aria-pressed states, labels, contrast | Manual check |
| NFR-06 Mobile | Usable at 390 px width | Playwright mobile run |
| NFR-07 Portability | Node 20+, 2 runtime dependencies, Docker image | CI matrix |
| NFR-08 Consistency | Concurrent writes per plan serialised | 10 parallel joins test |

## Success metrics
Leading: plans created, answer rate within 24 h, share joined via agent. Lagging: completion rate, time to agreement, tasks completed, repeat organisers.

## Open questions
| Question | Owner |
|---|---|
| Should non-attendees of a proposal be asked at all? | Product |
| Notifications without accounts: email opt-in or rely on agents? | Product, legal |
| Weekend default for short trips: right for B2B offsites? | Product (validate in pilots) |
| Package travel exposure for "linked" deep links? | Legal |

# Architecture

## Context (C4 level 1)
```mermaid
flowchart LR
  subgraph People
    O[Organiser]
    P[Participant without agent]
  end
  subgraph Agents["Personal agents (any vendor)"]
    A1[Claude]
    A2[ChatGPT]
    A3[Gemini / OSS agent]
  end
  O -- web --> R
  P -- web link --> R
  A1 -- MCP --> R
  A2 -- MCP --> R
  A3 -- MCP / REST --> R
  R[Rendezvous]
  R -- read once, https --> C[(Calendar feeds ICS)]
  R -- deep links --> B[Booking sites]
```

## Containers and components (C4 level 2/3)
```mermaid
flowchart TB
  subgraph Rendezvous process (Node 22)
    HTTP[api/server.js\nrouting, headers, rate limit, body limit]
    MCP[mcp/tools.js\n8 tools + instructions]
    WEB[web/*\nstatic app, CSP-safe]
    SVC[domain/service.js\nauth, locking, feeds, retention]
    MODEL[domain/model.js\nvalidation, state machine, views]
    SOLVER[domain/solver.js\nslots, scoring, diagnostics]
    PLAN[execution/planner.js\ntasks + deep links]
    ICS[calendar/ics.js + fetch.js]
    STORE[store/fileStore.js\nJSON per plan, atomic, lock]
  end
  HTTP --> MCP --> SVC
  HTTP --> SVC
  HTTP --> WEB
  SVC --> MODEL --> SOLVER
  MODEL --> PLAN
  SVC --> ICS
  SVC --> STORE
```

Design rule: **one service, three faces.** REST, MCP and the web app call the same `Service`; no business logic sits in transport code.

## State machine
```mermaid
stateDiagram-v2
  [*] --> collecting
  collecting --> voting: all expected answered / organiser proposes
  collecting --> stalled: no feasible proposal
  voting --> agreed: all attendees of a proposal say yes
  voting --> voting: everyone answered, no consensus, round < 3
  voting --> stalled: round 3 without consensus
  voting --> collecting: organiser reopens / late joiner
  stalled --> collecting: reopen
  stalled --> voting: organiser proposes again
  stalled --> agreed: organiser finalizes majority proposal
  voting --> agreed: organiser finalizes majority proposal
  collecting --> cancelled
  voting --> cancelled
  stalled --> cancelled
  agreed --> [*]
```

## Data model (one JSON document per plan)
| Entity | Key fields | Notes |
|---|---|---|
| Coordination | id, inviteCode, status, title, kind, timezone, currency, window, duration, dailyHours, blockingHours, options[], expectedParticipants, minAttendance, rounds[], archivedRounds[], agreed, execution, log[], version | `version` increments on every change; clients poll and skip unchanged |
| Participant | id, name, role, agent, tokenHash, constraints, joinedAt | token stored only as SHA-256 |
| Constraints | busy[{start,end} ms UTC], busyDates[], usedCalendarFeed, budgetMaxPerPerson, mustHaves[], dealbreakers[], preferredWeekdays[], origin, submittedAt | clipped to window |
| Round | n, proposals[], votes{pid:{proposalId:{decision,reason}}}, diagnostics, closedAt | |
| Proposal | id, startDate, endDate, startTime, startMs, endMs, optionId, attendeeIds, score, reasons[] | |
| Execution | mode, calendarPath, tasks[], cost | tasks: id, type, ownerId, title, publicTitle, private, link, status, note |

## Solver
1. **Candidates:** trip = every start date where the stay fits the window; meetup = every 30 min inside daily hours.
2. **Availability:** trip day is blocked if any busy interval touches the day's blocking hours (default 08:00 to 22:00 local); meetup slot blocked on overlap. Unanswered people count as free.
3. **Option acceptability per person:** cost ≤ budget, no tag in dealbreakers.
4. **Satisfaction s_i** = 0.5 must-have coverage + 0.3 weekday fit + 0.2 budget headroom. Short trips without stated weekdays lean to Fri to Sun.
5. **Score** = attendance share × (0.6 min s_i + 0.4 mean s_i) × feedback penalty + tiny earliness tie-break.
6. **Feedback penalty:** a previously proposed combo is multiplied by (1 − 0.65 × share of no votes); same option or same dates with matching reasons by (1 − 0.5 × share).
7. **Diversity:** pick top 3 without same option on overlapping dates.

Complexity: slots × options × people, capped at 6,000 slots. 180 days × 12 options × 20 people solves in milliseconds.

## Key flows
- **Calendar link:** service fetches outside the lock (network), parses, then applies under the lock; the link string is replaced with a marker before validation and never persisted.
- **MCP:** stateless Streamable HTTP; a new McpServer per request, state only in the store. Agents carry identity in the personal link (`/c/{id}#t={token}`).
- **Web:** token in URL fragment (never sent to the server in requests or logs), moved to localStorage, removed from the address bar.

## Deployment
Single container (Dockerfile), volume for `/data`. Scale-out requires replacing FileStore with Postgres and the in-process lock with row locking (see ADR-003).

## Target architecture v0.2 (two streams)
```mermaid
flowchart LR
  subgraph B2B channels
    M365[Microsoft 365 Copilot agent]
    CS[Copilot Studio]
    TEAMS[Teams / email notifications]
  end
  subgraph B2C channels
    WEB[Web link]
    WA[WhatsApp share / 1:1 bot]
  end
  subgraph Both
    MCP[MCP endpoint]
    A2A[A2A endpoint]
  end
  M365 --> MCP
  CS --> MCP
  WEB --> CORE
  WA --> CORE
  MCP --> CORE
  A2A --> CORE
  CORE[Core: service, solver, execution, events] --> NOTIFY[Notifier port]
  NOTIFY --> TEAMS
  NOTIFY --> WA
  CORE --> ID[Identity: capability links + OAuth/Entra for B2B organisers]
  CORE --> DB[(Postgres, EU)]
```
Decisions: ADR-007 (channel adapters), ADR-008 (dual identity), ADR-009 (tenancy).

## What to revisit as it grows
Postgres store, notifications, OAuth free/busy, A2A JSON-RPC endpoint, live booking adapters, i18n (German UI first), observability (structured logs without personal data).

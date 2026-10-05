# Traceability: requirement to implementation to test

| Req | Implementation | Tests |
|---|---|---|
| FR-01 | `domain/model.js` CreateInput, createCoordination | model.test: validation; api.test: full journey |
| FR-02 | model.joinCoordination, service.join/checkCode | model.test: duplicate names; api.test: invite 401, concurrent joins |
| FR-03 | model.setConstraints | model.test: locked during voting, data minimisation |
| FR-04 | calendar/fetch.js, calendar/ics.js, service.submitConstraints | fetch.test (SSRF, size, redirects), ics.test (RRULE, TZID, transparency), api.test (URL not stored) |
| FR-05 | domain/solver.js solve/isFree/satisfaction | solver.test: common window, budget, dealbreakers, fairness, weekdays |
| FR-06 | solver diversity pick, toProposal reasons | solver.test: diversity |
| FR-07 | model.maybeAutoPropose, model.propose | model.test: auto-propose; api.test |
| FR-08 | solver.buildDiagnostics | solver.test: infeasible without names |
| FR-09 | model.vote | model.test: human confirmation; mcp.test: agent rejected without confirmation |
| FR-10 | model.resolveRound | model.test: unanimous agreement |
| FR-11 | solver.penaltyFor, model.resolveRound | model.test: rounds and stall, learning between rounds |
| FR-12 | model.finalize/reopen/cancel | model.test: majority finalize, organizer-only |
| FR-13 | execution/planner.js | planner.test |
| FR-14 | model.updateTask, viewFor task masking | model.test: ownership; mcp.test: privacy of travel tasks |
| FR-15 | service.calendarIcs, ics.toIcs | api.test: ics download; ics.test round-trip |
| FR-16 | mcp/tools.js, api/server.js agentCard | mcp.test: tool list, instructions, cross-vendor loop |
| FR-17 | model.joinCoordination reopen | model.test: late joiner |
| FR-18 | service.purge, index.js schedule | retention.test |
| NFR-01 | model.viewFor, service token hashing, web token handling | model.test leak test; mcp.test leak test; e2e: token removed from address bar |
| NFR-02 | api/server.js headers, limits, rate limiter | api.test: headers, traversal, invalid JSON |
| NFR-04 | domain/time.js | time.test |
| NFR-06 | web/*.css | e2e/ui_journey.py (390 px) |
| NFR-08 | store withLock | api.test: concurrent joins |
| CORE-05 (v0.2) | model allowedWeekdays, solver.candidateSlots filter, MCP allowed_weekdays | solver.test: business meetup Mon-Fri |
| B2C-01 (v0.2) | web/common.js wireShare (WhatsApp, native share) | e2e journey (create screen) |
| B2C-02 (v0.2) | api/server.js servePlanPage Open Graph | api.test: preview with public info only |

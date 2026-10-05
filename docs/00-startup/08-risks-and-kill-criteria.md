# Risks and kill criteria

## Risk register
| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | Agent vendors ship native cross-vendor group coordination | Medium | High | Be the open reference implementation they adopt (A2A/MCP), focus on B2B where neutrality matters |
| R2 | Instinct and Meta own consumer group planning | High | Medium | Do not compete on consumer UX; consumer only as funnel |
| R3 | Cold start: too few people have connected agents | High | High | Web fallback is first-class; value exists without agents |
| R4 | Agents misbehave (invent availability, vote without consent) | Medium | High | Server-side human confirmation rule, tool instructions, audit log |
| R5 | Privacy incident | Low | High | Minimal data, hashed tokens, retention job, no calendar content |
| R6 | Scheduling category fatigue (x.ai, Clara) | Medium | Medium | Measure completion rate early, kill fast |
| R7 | Founder time (side project) | High | Medium | Open core keeps value even if paused |
| R8 | Package travel liability once booking goes live | Medium | High | Stay on deep links until counsel signs off |

## Kill criteria (decision at week 6)
Continue only if **all** hold:
1. At least 3 of 5 B2B pilots create a plan every week for 3 consecutive weeks.
2. Completion rate (agreed / created) of at least 60 %.
3. Median time to agreement under 48 hours.
4. At least 20 % of participants joined through an agent (proves the cross-vendor thesis matters).
5. At least 2 pilots say they would pay 15 EUR per organiser seat.

If 1 to 3 hold but 4 fails: pivot to a "better Doodle with fairness" and drop the agent thesis. If 1 fails: stop, keep the repo as open source reference.

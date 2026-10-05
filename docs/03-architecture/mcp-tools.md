# MCP interface

Endpoint: `POST {base}/mcp` (Streamable HTTP, stateless, JSON responses). Discovery: `{base}/.well-known/agent-card.json`.

| Tool | Who | Input (key fields) | Returns |
|---|---|---|---|
| rendezvous_create_plan | anyone | title, kind, window_from/to, duration_value, options[], expected_participants, organizer_name, agent_name | invite_link, personal_link, plan |
| rendezvous_join_plan | anyone with invite | invite_link, name, agent_name | personal_link, plan |
| rendezvous_get_plan | participant | personal_link | status, next_step, proposals, tally, tasks |
| rendezvous_submit_constraints | participant | personal_link, busy[], busy_dates[], calendar_feed_url, budget_max_per_person, must_haves[], dealbreakers[], preferred_weekdays[], origin | busyBlocksFromCalendar, autoProposed, plan |
| rendezvous_generate_proposals | organiser | personal_link | round with proposals or diagnostics |
| rendezvous_vote | participant | personal_link, votes[{proposal_id, decision, reason}], human_confirmed | outcome: pending, agreed, next_round, stalled |
| rendezvous_finalize | organiser | personal_link, proposal_id | agreed plan |
| rendezvous_update_task | participant | personal_link, task_id, status, note, claim | plan with tasks |

Server instructions (sent on initialize) tell agents: never invent availability, share only busy times, confirm before yes, remember the personal link.

Errors are returned as tool results with `isError: true` and a code (`invalid_input`, `unauthorized`, `wrong_state`, `human_confirmation_required`, `calendar_feed_error`, ...), so agents can recover in conversation.

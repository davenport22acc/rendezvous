# Use cases

| ID | Use case | Primary actor | Channel | Priority |
|---|---|---|---|---|
| UC-01 | Create a group plan (trip or meetup) with window, duration, options | Organiser | Web, MCP, REST | Must |
| UC-02 | Invite and join via link without an account | Participant | Web, MCP | Must |
| UC-03 | Submit availability (tap days, busy intervals, calendar link) and preferences | Participant or agent | Web, MCP, REST | Must |
| UC-04 | Generate fair proposals (auto when complete, or organiser-triggered) | System / organiser | All | Must |
| UC-05 | Vote with reasons; agent votes need human confirmation | Participant or agent | All | Must |
| UC-06 | Next round adapts to rejections; stall after 3 rounds | System | | Must |
| UC-07 | Organiser resolves a stalemate (finalize majority, reopen, cancel) | Organiser | All | Must |
| UC-08 | Execution plan with owners, deep links, cost estimate, calendar file | System | All | Must |
| UC-09 | Track bookings: claim, complete, annotate tasks | Participant or agent | All | Must |
| UC-10 | Agent discovers the service (agent card, MCP instructions) | Agent | A2A card, MCP | Should |
| UC-11 | Explain infeasibility without exposing individuals | System | All | Must |
| UC-12 | Late joiner reopens collecting | Participant | All | Should |
| UC-13 | Data retention and deletion | System | | Must |

## UC-03 detail: submit availability and preferences
- **Pre:** participant joined, plan status collecting.
- **Main flow:** (1) participant taps blocked days or agent sends busy intervals or a calendar link; (2) adds budget, must-haves, dealbreakers, preferred weekdays, origin; (3) system fetches calendar link once (SSRF-protected), extracts busy only, discards the link; (4) system clips data to the plan window, stores, marks "answered"; (5) if the expected group size answered, proposals are generated.
- **Alternatives:** invalid calendar link → readable error, nothing stored. Plan not collecting → error, organiser must reopen.
- **Post:** others see "answered", never the content.

## UC-05 detail: vote
- **Pre:** status voting.
- **Main flow:** participant answers every proposal they can attend with yes or no (with reason). Agent must set human_confirmed for any yes.
- **Rule:** a proposal is agreed as soon as all its attendees said yes; if several, the higher solver score wins.
- **Alternatives:** everyone answered and no proposal unanimous → next round (max 3) → stalled.

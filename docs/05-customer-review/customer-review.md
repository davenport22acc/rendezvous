# Customer perspective review

Method: walked the full journey on a 390 px phone viewport as two personas (Olivia, organiser; Anna, invited friend without an agent), screenshots in CI artefacts; then read every screen asking "would my least technical friend get this?". Agent journeys reviewed through the MCP outputs as an agent would see them.

## What works
- Joining takes one field (name). No account, no app.
- "Only you see these" sits right where people type their budget; this answers the main trust question in place.
- Proposals explain themselves ("All 4 can make it", "Within every stated budget").
- After agreement, "Who books what" removes the classic "who's doing the flat?" thread.

## Findings and status
| # | Severity | Finding (customer words) | Status |
|---|---|---|---|
| C1 | High | "I said yes to one, why is it still waiting for me?" | Fixed (D1) |
| C2 | High | "A climbing weekend from Monday to Wednesday?" | Fixed (D2) |
| C3 | Medium | "It says ✓ but also still voting?" | Fixed (D5) |
| C4 | Medium | "The task list is squashed on my phone and the grey boxes look broken" | Fixed (D6) |
| C5 | Medium | "Can others see where I fly from?" | Fixed (D4) |
| C6 | Medium | "How do I know when everyone answered? I have to keep checking." | Open: notifications (v0.2). Agents can poll today. |
| C7 | Medium | Friends in Austria expect German | Open: German UI (v0.2) |
| C8 | Low | "Generate proposals" was clickable when alone | Fixed |
| C9 | Low | Organiser card sat above "Your answers" | Fixed: answers first |
| C10 | Medium | "I lost the link on my laptop" | Open: email recovery (v0.2) |
| C11 | Low | "Within every stated budget" when only one person gave a budget reads oddly | Open: wording tweak |
| C12 | Medium | B2B: client participants want to know who runs the service and where data lives | Open: imprint, privacy page, EU hosting statement before pilots |

## Agent perspective
- Tool names and the server instructions were enough for an agent to run the loop without extra prompting in the SDK test.
- Error codes are actionable (`human_confirmation_required` tells the agent exactly what to do).
- Open: agents cannot be notified of state changes; they must call `rendezvous_get_plan`. Add webhooks or A2A push in v0.3.

## Screens (390 px, after fixes)

| Landing | Answers | Proposals | Agreed |
|---|---|---|---|
| ![](screens/01-landing.jpg) | ![](screens/04-answers.jpg) | ![](screens/06-proposals.jpg) | ![](screens/08-agreed-friend.jpg) |

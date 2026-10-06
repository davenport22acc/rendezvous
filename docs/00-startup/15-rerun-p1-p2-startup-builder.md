# Re-run with startup-builder: P1 research and P2 red team (5 Oct 2026)

Scope: the idea as repositioned after the first red team (multi-party decisions with constraints across organisations), checked with the new rule "platform built-ins first".

## P1: Is the core job already solved for free or good enough?
| Job | Who solves it today | Free / bundled? | Remaining pain |
|---|---|---|---|
| Find a meeting slot across companies | Microsoft Copilot scheduling and Outlook Scheduling Poll; Google "Help me schedule" for group meetings, where external guests pick from proposed options | Yes, bundled in M365 / Workspace | Externals without shared calendars still vote manually |
| Same, fully delegated to an agent | Blockit (agent-to-agent when both sides use it, group scheduling, SOC 2 Type II, ~1,000 USD per year per person), Howie, Carly, WonderCal | Paid, funded specialists | Cross-vendor agents still do not negotiate with each other |
| Offsite or event with venue, budget, travel | AI event planners: Nowadays, Comtev (sources venues and travel, versioned budget, chases stakeholder decisions), Planwell (constraint solver over vendor combinations), Cvent | Paid, specialised and further along than us | Built for one organiser, not for several organisations deciding jointly |
| Friend trip | Instinct group chats, Meta AI in WhatsApp, Muse (US/CA) | Mostly free | Mixed-vendor groups |

**Answer:** Yes. Every concrete job we target is already covered, either free inside Microsoft/Google or by funded specialists. The only uncovered element is the **cross-vendor, multi-party negotiation itself** (each party with private constraints and its own agent). Its pain grows with agent adoption, but is thin today.

## P2: Red team on the repositioned idea
| Perspective | Top concern | Severity |
|---|---|---|
| Startup | Squeezed from both sides: bundled built-ins below, funded specialists (Blockit for agent scheduling, Nowadays/Comtev for events) above. The offsite wedge from playbook 14 is crowded. | Critical |
| Sellability | Buyers already own a "good enough" tool; our differentiator (neutral cross-vendor negotiation) is not yet a felt need for most buyers | High |
| Moat | None in product; only possible as an open standard or as a vertical workflow nobody else serves | High |
| Exit | Venture exit unlikely; small asset sale possible only with a niche; consulting-asset path realistic | Medium |
| Regulation | Unchanged and manageable (GDPR, deep links instead of package travel) | Low |

## Verdict: stop the venture path, keep the asset
Three options remain, in order of risk-adjusted value for the founder:

| Option | What | Effort | Upside | Decision signal |
|---|---|---|---|---|
| **A. Consulting asset + open source (recommended)** | Position Rendezvous as accilium's reference implementation for agent interoperability and multi-party negotiation (MCP/A2A, privacy by design, human-in-the-loop). Use in client conversations on agentic AI, EU AI Act and agent governance. | Low (exists) | Credibility, leads, reusable accelerator | 3 client conversations where it opens a door |
| B. Infrastructure bet | Open "group negotiation" protocol as an A2A/MCP extension plus hosted reference service for agent builders | Medium to high, long | Large if agents standardise on it; very uncertain timing | 2 agent platforms willing to integrate |
| C. Vertical niche: multi-organisation project consortia | Coordination of consortium workshops and meetings across 4 to 15 organisations | Medium | Small but possibly underserved market [gap: unverified; no evidence found yet] | 5 coordinator interviews, at least 3 report weekly pain and current paid workaround |

**Stop doing:** offsite/event wedge, consumer stream, seat pricing, B2B video around meeting slots.
**If C is pursued:** run the 5 interviews before writing more code (guide in `01-discovery/validation-interview-guide.md`, adapt to consortia).

## Sources
- Google "Help me schedule" for group meetings with external guests (Mar 2026): https://www.androidheadlines.com/2026/03/google-gmail-help-me-schedule-group-meetings-update.html
- Microsoft Copilot scheduling (Feb 2026): https://techcommunity.microsoft.com/blog/microsoft365copilotblog/what%E2%80%99s-new-in-microsoft-365-copilot--february-2026/4496489
- Blockit features and pricing: https://www.blockit.com/ , https://www.usecarly.com/blog/blockit-alternatives/
- AI event planners: https://comtev.com/ , https://www.planwell.co/ , https://superdots.sh/blog/ai-event-planning-tools/

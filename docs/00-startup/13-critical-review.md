# Critical review (red team), 5 Oct 2026

Method: steel-man first, then at most five ranked concerns per perspective, fact-checked against the web; security perspective tested hands-on against the running product (`test/security`). Verdict per perspective and overall.

## Steel-man
Agents are becoming the interface for calendars and bookings, and they are fragmented by vendor. Group decisions with constraints (dates, budgets, options, dealbreakers) are a real, recurring pain. A neutral, privacy-first coordination layer on open protocols is technically sound, cheap to run and already works end to end.

## 1. Startup view (verdict: proceed with changes)
| # | Severity | Concern | Evidence | Consequence |
|---|---|---|---|---|
| S1 | **Critical** | Microsoft already covers the plain "find a slot across companies" job. Copilot schedules meetings from chat and email threads (finds times, books rooms, drafts agendas); Outlook's Scheduling Poll (formerly FindTime) runs cross-company polls and recipients can use any email provider. | Microsoft Tech Community, Feb 2026; Microsoft FindTime page | Our B2B pitch and the B2B video (steering committee slot) sell what customers already have for free. **Reposition** B2B from "meeting slot" to multi-party decisions with constraints: offsites, workshops with venue and travel, consortium meetings, client events. |
| S2 | High | Pain frequency vs. seat pricing. Events with options and budgets happen a few times a year per organiser; monthly seats fit poorly. | Inference from use cases | Test per-event pricing and target people who organise many such events (consortium PMs, EAs, event and offsite planners). |
| S3 | High | The cross-vendor thesis depends on external participants actually using agents in 2026. Today most externals answer by link or email. | Muse US/CA only; Instinct invite-only | Treat agents as accelerator, not prerequisite. Web and email answering must be first-class (they are). |
| S4 | Medium | Founder setup: side project of a partner-track consultant; IP, time and conflict of interest with the employer are unresolved. | | Clarify early; one strong option is running it as an accilium asset (see exit). |
| S5 | Medium | Consumer stream is structurally dominated by Meta and Instinct distribution. | Instinct group chats 5 Oct 2026 | Keep B2C as near-zero-cost funnel only. |

## 2. Sellability (verdict: sellable in a niche, not as a horizontal tool)
| # | Severity | Concern | Consequence |
|---|---|---|---|
| L1 | High | Enterprise IT will run a security review before approving a third-party MCP server that processes calendar data across tenants: questionnaire, DPA, often ISO 27001 or SOC 2. We have none. | Start with SMB and mid-sized professional services, consortia and associations where a DPA plus documented security suffices. Drop "set up in under an hour" for enterprise. |
| L2 | High | Unclear budget owner. Assistants and office managers feel the pain but rarely own budget; IT owns approval. | Sell to the owner of the event or programme budget (consortium coordinator, practice lead, event owner) per event. |
| L3 | Medium | Price anchors are low (Doodle, Calendly, free Scheduling Poll). | Price on outcome (an organised event) not on scheduling. |
| L4 | Medium | Category scepticism after x.ai and Clara. | Lead with a concrete before/after per event: messages, days, people involved. |

## 3. Security (verdict: fine for pilots with non-sensitive plans after fixes; not enterprise-ready)
Tested and **fixed in this pass**:
| Finding | Test | Fix |
|---|---|---|
| Solver DoS: worst-case plan took 2.4 s of blocking CPU per solve, triggerable repeatedly | `security.test`: worst case < 1.5 s | Indexed busy intervals with binary search, precomputed scoring terms: 0.3 s |
| Griefing via forwarded invite link (stranger joins, blocks votes, fills seats) | intruder removal test | Organizer can remove participants (web, REST, MCP); removed tokens die |
| Rate limiting collapses behind a reverse proxy (all users one IP) | clientIp test | `RDV_TRUST_PROXY=1` uses the proxy-observed address |
| Prompt injection into other people's agents via titles, names, notes | instructions + output marker test | Control and bidi characters stripped; server instructions and every tool output label user text as untrusted data |

**Open risks** (accepted for pilots, must close for enterprise):
1. No organiser authentication (OAuth / Entra ID): B2B blocker, planned v0.2.
2. `humanConfirmed` is an agent assertion, not proof. Option: one-tap confirmation link to the human.
3. Personal links sit in agent conversations, so the token is visible to the agent vendor. Disclose; add token rotation.
4. Calendar download uses the token in a query string (logged by proxies). Replace with a separate read-only calendar key.
5. Invite preview shows title, organiser and window to anyone who knows the plan id (72-bit random).
6. Proposal attendee lists let participants infer who is unavailable on given dates (inherent to showing attendees).
7. DNS rebinding window in calendar fetch; in-memory rate limits; no external pen test, no certification.

## 4. Moat (verdict: none durable today)
Honest test: the core was built in one working session. A funded competitor or a platform can rebuild it in weeks.
| Candidate moat | Strength | Why |
|---|---|---|
| Code / algorithm | None | Replicable |
| Network effect | Weak | Plans are ephemeral; participants gain little from others being on the network |
| Neutrality and trust (EU hosting, GDPR, no vendor lock) | Medium in DACH B2B | Real buying criterion, but needs certifications to count |
| Open standard position (reference implementation for group negotiation on MCP/A2A) | Medium, reputational | Helps distribution, not pricing power |
| Vertical workflow depth (e.g. consortia, offsites) plus distribution partners | Medium to strong if built | The only realistic economic moat: owning a niche workflow end to end |

## 5. Exit (verdict: small strategic sale or consulting asset is realistic; venture-scale exit is not, today)
| Path | Realistic value | Condition |
|---|---|---|
| Asset sale or acqui-hire to scheduling, event/MICE or travel-management players | Low | Needs usage and a niche workflow |
| Strategic acquisition at scale | Unlikely now | Needs a cross-org network nobody else has |
| **Consulting asset** (accilium offer: "agentic coordination" accelerator, reference implementation for clients' agent interoperability) | Medium, fastest | Clarify IP; fits the agentic AI positioning |
| Open source reputation | Low money, high visibility | Always available as fallback |

## Overall verdict
**Proceed with changes.** Do not raise money or treat it as a venture bet yet. Run the 6-week validation with a **repositioned B2B wedge**: multi-party events with constraints (consortium meetings, workshops with venue and travel, offsites), not meeting slots. Re-cut the B2B video accordingly. In parallel keep the consulting-asset path open; it is the most probable "exit".

## Sources
- Copilot scheduling in Outlook and Copilot Chat: https://techcommunity.microsoft.com/blog/microsoft365copilotblog/what%E2%80%99s-new-in-microsoft-365-copilot--february-2026/4496489
- FindTime / Scheduling Poll across companies: https://www.microsoft.com/en-us/copilot/blog/2015/12/03/schedule-meetings-faster-with-findtime-a-microsoft-garage-project/
- Instinct group chats: https://techcrunch.com/2026/10/05/instinct-brings-its-ai-agent-to-group-chats-even-for-friends-without-an-account/

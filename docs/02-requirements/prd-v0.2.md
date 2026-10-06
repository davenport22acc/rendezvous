# Product requirements v0.2 "Pilot-ready"

Goal: run 5 B2B pilots on Microsoft 365 Copilot while B2C keeps growing via WhatsApp, without forking the core.

## Product principles per stream
| Principle | B2B | B2C |
|---|---|---|
| Identity | Organisers sign in (Entra ID / OAuth); invitees still join by link | Links only, no accounts |
| Defaults | Meetups in working hours, Mon to Fri, no weekend lean | Trips with weekend lean, evenings for meetups |
| Tone and language | German and English, formal | German and English, casual |
| Execution | Calendar invite, video link or room | Travel, stay, activities |
| Notifications | Email and Teams | WhatsApp and email |
| Data | DPA, EU hosting, audit log, admin deletion | Minimal, automatic deletion |

## Requirements

### Core (both streams)
| ID | Requirement | Acceptance criteria |
|---|---|---|
| CORE-01 | Notifications on state changes (proposals ready, you are the last one missing, agreed, task assigned) | Opt-in per participant; no constraint details in messages; email channel live |
| CORE-02 | German UI (de-AT/de-DE) with English fallback | All web strings externalised; language from browser, switchable |
| CORE-03 | Plan templates: offsite, steering committee, dinner, weekend trip | Template sets kind, duration, hours, weekday defaults and option tags |
| CORE-04 | Postgres store behind the existing Store interface | All tests green against both stores; per-plan row locking |
| CORE-05 | Business-hours mode for meetups | Weekdays and hours configurable; no weekend lean applied |

### B2B track
| ID | Requirement | Acceptance criteria |
|---|---|---|
| B2B-01 | Microsoft 365 Copilot agent package (declarative agent + MCP plugin) | Installs in a test tenant via Agents Toolkit; full loop from Teams/Outlook Copilot |
| B2B-02 | Copilot reads Outlook free/busy and submits busy intervals only | No event titles leave the tenant; verified in network log |
| B2B-03 | Copilot Studio setup guide (MCP wizard) | Admin can connect in < 15 min following the guide |
| B2B-04 | OAuth 2.1 / Entra ID for organisers on MCP and web | Unauthenticated MCP calls limited to join and participant actions via links |
| B2B-05 | Organiser workspace: list of my plans, seats, branding | Organiser sees all plans they created across devices |
| B2B-06 | Compliance pack: DPA template, privacy notice, imprint, EU hosting statement | Reviewed by counsel |
| B2B-07 | Admin deletion and export per workspace | Export JSON, delete within 24 h |

### B2C track
| ID | Requirement | Acceptance criteria |
|---|---|---|
| B2C-01 | Share via WhatsApp (and native share sheet) | One tap opens WhatsApp with prefilled invite text |
| B2C-02 | Rich link preview for invite links | WhatsApp shows organiser, title, date window; no constraint data |
| B2C-03 | Email link recovery | Participant can request their personal link by email they registered |
| B2C-04 | Reminder nudges | "You are the last one missing" via the participant's chosen channel |

## Non-goals v0.2
Live booking, payments, WhatsApp group bot (needs Official Business Account), native mobile apps.

## Open questions
| Question | Owner |
|---|---|
| Does Microsoft allow a third-party MCP server without OAuth in pilot tenants? | B2B, verify with pilot IT |
| Is Teams a better first notification channel than email for B2B? | Pilots |
| Should B2B invitees see the organiser's company branding? | Product |

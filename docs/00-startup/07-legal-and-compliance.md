# Legal and compliance

Status: assessment by the founder team, not legal advice. Items marked "verify" need counsel before launch.

## Data protection (GDPR)
| Topic | Position in v0.1 |
|---|---|
| Role | Rendezvous is controller for account-free plan data. B2B: processor under a DPA. |
| Data categories | Display name, free/busy intervals within the plan window, preferences (budget, tags, weekdays, origin), votes. No event titles, no attendees, no locations from calendars. Calendar links are read once and never stored. |
| Minimisation | Busy data outside the plan window is dropped at write time and clipped. |
| Retention | Calendar data scrubbed 30 days after the plan window ends; full plan deleted after 180 days (automated job). |
| Access control | Capability tokens per participant, stored as SHA-256 hashes; nobody sees another person's constraints. |
| Lawful basis | Contract / pre-contract (the user asks to coordinate); verify wording for consumer ToS. |
| Transfers | Host in the EU; agents' own vendors process data under their terms (document clearly to users). |
| To do | Privacy notice, records of processing, DPA template, DPIA screening (verify whether required given profiling-like preference matching). |

## EU AI Act
Rendezvous v0.1 contains no machine-learning model: the solver is deterministic and explainable. External agents are the AI systems; Rendezvous is a tool they call. Likely outside high-risk categories. Transparency: users are told when another participant acted through an agent (shown as "via ChatGPT" etc.). Verify obligations if an LLM is added on our side.

## Travel law
Combining flights and accommodation for travellers can make a business a package organiser or create linked travel arrangements under the EU Package Travel Directive (2015/2302), with insolvency protection duties. v0.1 avoids this deliberately: execution is deep links only, each person books separately with the provider, no payments flow through Rendezvous. **Verify** before any live booking adapter.

## Payments
No payment handling in v0.1. Any future cost splitting or collection triggers payment services rules (PSD2 and successor) unless done via a licensed provider (e.g. agent-payments protocol extensions or a PSP). Use a licensed partner, never hold funds.

## Platform terms
Connector listings (Claude, ChatGPT) have their own policies; review before submission. Deep links to booking sites are plain links; affiliate programmes need their own agreements.

## Company setup (Austria, verify with advisor)
- Start as open source project; incorporate only when pilots convert.
- Form: FlexCo or GmbH; FlexCo allows employee shares more easily.
- Trademark search for the final name before launch ("Rendezvous" is a working title and likely not registrable).
- Side-project clearance with current employer (IP, non-compete, time).

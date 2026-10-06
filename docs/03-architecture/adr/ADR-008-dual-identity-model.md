# ADR-008: Dual identity model
Status: proposed (v0.2)

## Decision
- **Participants** keep capability links in both streams. Invitees never need an account; this protects the network effect.
- **B2B organisers** sign in via OAuth 2.1 (Entra ID as first provider). Their workspace owns plans, seats and billing.
- **MCP**: enterprise deployments require OAuth for organiser tools (create, finalize, cancel) and accept personal links for participant tools. Consumer deployment keeps today's open mode.

## Consequences
+ Enterprise IT gets the auth it expects without adding friction for external invitees.
- Two code paths for authorisation; both covered by tests.

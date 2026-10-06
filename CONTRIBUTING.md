# Contributing

1. `npm ci && npm test` must stay green; add a test for every behaviour change.
2. Business logic belongs in `src/domain`; transports (`src/api`, `src/mcp`, `src/web`) only translate.
3. Never add a field to a view without asking: could this expose another participant's constraints?
4. Architecture decisions go into `docs/03-architecture/adr` as a new ADR.
5. No runtime dependency without a good reason (currently 2: MCP SDK, zod).

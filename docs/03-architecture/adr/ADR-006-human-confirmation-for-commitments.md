# ADR-006: Server-enforced human confirmation for yes votes
Status: accepted

## Decision
A yes vote is rejected (422) unless the caller asserts `humanConfirmed=true`. Web votes set it implicitly. MCP tool descriptions instruct agents to ask first.

## Consequences
+ An over-eager agent cannot commit its human silently; failure is explicit and recoverable.
- It is an assertion, not proof. v0.2 option: one-tap confirmation link sent to the human.

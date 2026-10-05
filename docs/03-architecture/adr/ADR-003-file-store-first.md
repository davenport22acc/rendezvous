# ADR-003: JSON file store for v0.1
Status: accepted, revisit at v1.0

## Decision
One JSON document per plan, atomic write via rename, per-plan in-process mutex. No database dependency.

## Consequences
+ Zero ops, trivially inspectable, easy deletion for retention.
- Single instance only. Migration path: Postgres with one JSONB row per plan and `SELECT ... FOR UPDATE`; `Store` interface already isolates it.

# ADR-009: Workspaces own organisers, not participants
Status: proposed (v0.2)

## Decision
A workspace (company) has organiser seats. A plan belongs to the organiser's workspace. Participants are never workspace members, even if they belong to another paying company. Data processing for a plan follows the organiser's workspace (DPA), which keeps cross-company plans legally simple: one controller, one processor contract.

## Consequences
+ Clean billing (per organiser seat) and clean data responsibility.
- A participant from company B cannot see plans across workspaces; acceptable for v0.2.

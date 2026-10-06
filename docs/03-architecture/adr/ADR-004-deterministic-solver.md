# ADR-004: Deterministic, explainable solver instead of an LLM on our side
Status: accepted

## Context
LLM-based negotiation would be flexible but opaque, costly and harder to justify to participants and under the EU AI Act.

## Decision
Deterministic constraint scoring with a fairness objective; natural-language reasoning stays with the users' own agents.

## Consequences
+ Same input, same output; reasons are generated from the actual scoring terms.
+ No model cost, no data sent to a model provider by us.
- Preferences must be expressed as tags, budgets and weekdays; free-text wishes are translated by the user's agent.

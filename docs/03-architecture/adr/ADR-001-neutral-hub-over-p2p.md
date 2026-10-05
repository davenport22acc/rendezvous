# ADR-001: Neutral hub instead of peer-to-peer agent negotiation
Status: accepted (Oct 2026)

## Context
Agents could negotiate directly (A2A peer-to-peer) or through a neutral service. Consumer agents (ChatGPT, Gemini, Instinct, Meta) do not expose inbound A2A endpoints; they can call tools via MCP.

## Decision
Rendezvous is a hub: agents call it as an MCP tool; humans use the web. Negotiation happens as structured rounds on the hub.

## Consequences
+ Works today with every MCP-capable assistant and with people without agents.
+ Fairness and privacy are enforced centrally, not trusted to each agent.
- We are a trusted third party for free/busy data (mitigated by minimisation, see privacy doc).
- If vendors open A2A endpoints, we add a JSON-RPC face to the same service (no redesign).

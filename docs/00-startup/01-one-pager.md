# Rendezvous: one-pager

Working title. Status: v0.1 prototype, October 2026. Owner: David Schneiderbauer.

## Problem
Every group plan (a weekend trip, a team offsite, a dinner across two companies) costs one person hours of chasing: who is free when, who can afford what, who refuses what, and then who books what. Personal AI agents now exist for almost everyone, but each lives in its own walled garden. Agents from different vendors cannot negotiate with each other, so the chasing stays manual.

## Solution
A neutral coordination layer. Every participant's agent (Claude, ChatGPT, Gemini-based, open source) connects through an open protocol (MCP, A2A discovery). People without an agent use a web link. Each side shares only busy times and preferences, Rendezvous computes fair proposals, the group votes, and the agreed plan turns into booking tasks with owners.

## Why now
- Personal agents went mainstream in 2026; Instinct launched group chats on 5 Oct 2026 but only works Instinct-to-Instinct.
- MCP is supported by the large assistants; A2A became the cross-vendor agent standard under the Linux Foundation.
- Agent-to-agent scheduling has proven investor appetite (Blockit, Sequoia-led 5 M USD seed, Jan 2026), but only inside its own network and only for B2B meetings.

## What is different
1. **Cross-vendor by design.** We do not own the agent; we own the negotiation.
2. **Privacy by architecture.** Only free/busy leaves your calendar, preferences stay private, nobody sees anyone else's constraints.
3. **Fairness, not majority.** The solver maximises the worst-off person's satisfaction first.
4. **Humans approve commitments.** An agent cannot say yes for you without confirmation.

## Business model (hypothesis)
Open core. Protocol, MCP server and self-hosting are free (Apache-2.0). Paid: hosted B2B plans (cross-company scheduling, offsites) per seat, and usage-based API for agent platforms. Consumer stays free, monetised later via booking commissions.

## Ask / next 90 days
- 5 B2B pilots (cross-company meeting and offsite coordination), 20 consumer groups.
- Kill or continue decision after 6 weeks against the criteria in `08-risks-and-kill-criteria.md`.

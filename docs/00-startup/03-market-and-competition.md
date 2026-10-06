# Market and competition

Research date: 5 October 2026. Sources at the end.

## Market map (MECE by coordination model)

| Model | Players | What they do | Gap vs Rendezvous |
|---|---|---|---|
| **Single-vendor group agent** | Instinct (group chats since 5 Oct 2026), Meta AI in WhatsApp/Messenger groups, ChatGPT Dots and Spaces | One shared agent in a group chat; personal agents of the same vendor feed it on permission | Only works inside one vendor; guests without the app have no agent; calendar integration announced, not shipped |
| **Agent-to-agent scheduling (B2B)** | Blockit | Each user has an agent; if both sides use Blockit, agents settle meeting times directly | Same network only; meetings only; no group preferences or execution |
| **Microsoft 365 built-ins** | Copilot scheduling in Outlook and Copilot Chat; Outlook Scheduling Poll (formerly FindTime) | Finds slots from free/busy, books rooms, cross-company polls, recipients on any email provider | Covers the plain slot-finding job for free; no options, budgets, preferences, fairness or execution split |
| **AI scheduling assistants** | Reclaim, Clockwise, Calendly, Clara, Motion | Optimise one calendar or one team; booking links; email negotiation | Personal or single-org; no cross-vendor agent negotiation |
| **Group trip planners** | Roamly, MonkeyTravel, Wanderlog, Mindtrip, Layla (acquired by Expedia, 31 Jul 2026) | Central planner collects preferences, builds itineraries, some book | One central agent; no personal agents; dates mostly manual |
| **Protocols** | MCP, A2A (Linux Foundation, AP2 payments extension) | Plumbing for agents to use tools and talk to each other | No consumer-grade group coordination product on top |

## Key observations
0. **Most important (added after red-team review):** for a single meeting across companies, Microsoft already offers a free, good-enough answer. Our B2B value only holds for multi-party decisions with constraints. See 13-critical-review.md.
1. The consumer group-planning UX pattern is set by Instinct: work inside the existing group chat, consent before sharing, guests without accounts. Competing head-on is not sensible.
2. Cross-vendor is the open space. It matters most where participants are guaranteed to use different stacks: across company borders.
3. Scheduling is a graveyard (x.ai, Clara struggled), yet investors still bet big (Sequoia on Blockit). Variance is high; differentiation must be structural.

## Pricing benchmarks
| Product | Price point (2026) |
|---|---|
| Reclaim | Free plan, from 12 USD per seat per month |
| Calendly | Free plan, from 24 USD per month for AI features |
| Clara | From 80 USD per month |

## Sources
- TechCrunch, "Instinct brings its AI agent to group chats, even for friends without an account", 5 Oct 2026: https://techcrunch.com/2026/10/05/instinct-brings-its-ai-agent-to-group-chats-even-for-friends-without-an-account/
- Blockit launch and funding: https://yespress.io/blockit-ai , https://www.chatai.com/posts/blockit-raises-5m-seed-to-automate-calendar-scheduling-with-ai-agents
- Expedia acquisition of Layla and booking capabilities overview: https://monkeytravel.app/blog/best-ai-travel-agents-2026
- Group travel apps: https://travelvient.com/guides/best-group-travel-planning-apps/ , https://www.lindy.ai/blog/trip-planner-app
- Scheduling pricing: https://zapier.com/blog/best-ai-scheduling/
- A2A status: https://aiagentrank.io/blog/what-is-a2a-protocol-2026 , https://stellagent.ai/insights/a2a-protocol-google-agent-to-agent

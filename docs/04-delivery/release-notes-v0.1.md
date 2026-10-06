# Release notes v0.1.0 (October 2026)

First usable version.

- Group plans for trips (days) and meetups (hours), up to 20 people, up to 12 options
- Three ways in: web app (no account), MCP server for any AI agent, REST API; A2A agent card
- Availability by tapping days, busy intervals, or a calendar link (iCal/ICS, free/busy only)
- Fair proposals with reasons, up to 3 negotiation rounds that learn from rejections
- Yes votes require human confirmation
- Execution plan: travel per person, stay, activities, transport, cost estimate, calendar file, task owners
- Privacy: nobody sees anyone else's constraints, automatic retention
- 57 automated tests, browser journey, 5-agent simulation, CI and Docker

Known limitations: no notifications, English UI only, single instance, deep links instead of live booking.

# Release notes v0.1.1

- B2B: allowed weekdays as hard constraint (business meetups Mon to Fri in working hours), also via MCP (`allowed_weekdays`, `daily_from`, `daily_to`)
- B2C: "Share in WhatsApp" and native share sheet on create and organiser screens
- B2C: rich link preview (Open Graph) for invite links, public info only
- Docs: streams B2B/B2C, stream-based roadmap, PRD v0.2, ADR-007 to ADR-009, backlog v0.2
- 59 automated tests

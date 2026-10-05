# Privacy and security design

## Privacy principles
1. **Collect less:** free/busy only; titles, attendees, locations of calendar events are never parsed into the model. Calendar links are used once and not stored.
2. **Keep it inside the window:** busy data outside the plan window is dropped at write time.
3. **Show less:** each person sees only their own constraints; others see "answered", "voted", names of attendees per proposal, tallies. Personal travel tasks show only "Travel for {name}" to others.
4. **Explain without blaming:** diagnostics are aggregate ("best date fits 3 of 5"), never "Anna is busy".
5. **Forget on schedule:** 30-day scrub, 180-day deletion.

## Threat model (STRIDE, condensed)
| Threat | Vector | Control | Test |
|---|---|---|---|
| Spoofing a participant | Guess or steal token | 192-bit tokens, hashed at rest, constant-time compare, fragment-only transport, Referrer-Policy no-referrer | api.test 401 cases |
| Tampering with another's answers | Call with own token on other id | All mutations resolve participant from token within the plan | model/api tests |
| Repudiation | "My agent voted, not me" | Event log per plan with actor and timestamp; human_confirmed flag | model.test |
| Information disclosure | View leaks, logs, referrers | Explicit view projection, no tokens in paths, CSP | leak tests REST and MCP |
| SSRF via calendar link | Link to metadata service or intranet | https only, DNS resolution checked against private ranges, redirects re-checked, size and time limits | fetch.test |
| Denial of service | Large bodies, many plans, huge feeds | 1 MB body limit, rate limits (300/min, 30 creates/h per IP), feed 3 MB / 8 s, slot cap | api.test |
| Elevation of privilege | Member acting as organiser | Role checks in model | model.test |
| Path traversal | `/static/../` or crafted ids | Path normalisation, id regex | api.test |
| XSS | Names, titles rendered in web | DOM built with textContent only, CSP without inline script | code review |

## Known limitations (v0.1)
- DNS rebinding between check and connect is possible in theory; fix: pin resolved IP via custom dispatcher (v0.2).
- Rate limiter is per-process memory.
- Invite links are bearer secrets; forwarding lets others join.
- `humanConfirmed` is an agent assertion, not cryptographic proof.

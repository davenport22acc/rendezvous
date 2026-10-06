#!/usr/bin/env node
// Simulation: five personal agents with different personas negotiate over MCP against an in-process server.
// Shows the full loop incl. a rejected first round. Run: npm run simulate
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { MemoryStore } from '../src/store/fileStore.js';
import { Service } from '../src/domain/service.js';
import { createServer } from '../src/api/server.js';

const service = new Service({ store: new MemoryStore(), baseUrl: 'http://localhost' });
const server = createServer({ service, baseUrl: 'http://localhost' });
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
service.baseUrl = base;

async function agent(vendor) {
  const c = new Client({ name: vendor, version: '1.0.0' });
  await c.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`)));
  return async (tool, args) => {
    const r = await c.callTool({ name: tool, arguments: args });
    if (r.isError) throw new Error(r.content[0].text);
    return r.structuredContent;
  };
}

const days = (from, to) => { const o = []; for (let d = from; d <= to; d++) o.push(`2027-05-${String(d).padStart(2, '0')}`); return o; };
const personas = [
  { name: 'David', vendor: 'Claude', origin: 'VIE', c: { busy_dates: days(1, 6), must_haves: ['sea'] }, picky: false },
  { name: 'Anna', vendor: 'ChatGPT', origin: 'MUC', c: { busy_dates: days(24, 31), budget_max_per_person: 900 }, picky: false },
  { name: 'Ben', vendor: 'Gemini', origin: 'ZRH', c: { dealbreakers: ['party'], preferred_weekdays: [4, 5, 6, 0] }, picky: true },
  { name: 'Mia', vendor: 'Mistral Le Chat', origin: 'VIE', c: { busy_dates: days(13, 17) }, picky: false },
  { name: 'Leo', vendor: 'open-source agent', origin: 'BER', c: { budget_max_per_person: 1100, must_haves: ['food'] }, picky: false },
];

const call = {};
for (const p of personas) call[p.name] = await agent(p.vendor);
const log = (...a) => console.log(...a);

const created = await call.David('rendezvous_create_plan', {
  title: 'May long weekend', kind: 'trip', window_from: '2027-05-01', window_to: '2027-05-31', duration_value: 4,
  options: [
    { title: 'Split', location: 'Split', est_cost_per_person: 800, tags: ['sea', 'food', 'party'] },
    { title: 'Porto', location: 'Porto', est_cost_per_person: 750, tags: ['sea', 'food', 'city'] },
    { title: 'Sardinia', location: 'Olbia', est_cost_per_person: 1000, tags: ['sea', 'nature'] },
  ],
  expected_participants: 5, organizer_name: 'David', agent_name: 'Claude',
});
log('Invite link:', created.invite_link);
const links = { David: created.personal_link };
for (const p of personas.slice(1)) links[p.name] = (await call[p.name]('rendezvous_join_plan', { invite_link: created.invite_link, name: p.name, agent_name: p.vendor })).personal_link;
for (const p of personas) await call[p.name]('rendezvous_submit_constraints', { personal_link: links[p.name], origin: p.origin, ...p.c });

for (let round = 1; round <= 3; round++) {
  const s = await call.David('rendezvous_get_plan', { personal_link: links.David });
  if (s.status !== 'voting') break;
  log(`\nRound ${s.round.n}:`);
  for (const pr of s.round.proposals) log(`  ${pr.proposal_id}  ${pr.dates}  ${pr.option?.title}  score-reasons: ${pr.reasons.join(' | ')}`);
  for (const p of personas) {
    // Ben's agent rejects the first round on dates (his human wants a Thursday start); everyone else accepts the top pick.
    const votes = s.round.proposals.map((pr, i) => (p.picky && round === 1
      ? { proposal_id: pr.proposal_id, decision: 'no', reason: 'dates' }
      : { proposal_id: pr.proposal_id, decision: i === 0 ? 'yes' : 'no', reason: i === 0 ? undefined : 'other' }));
    // Simulated human confirmation step before any yes.
    await call[p.name]('rendezvous_vote', { personal_link: links[p.name], votes, human_confirmed: true });
  }
}
const final = await call.Ben('rendezvous_get_plan', { personal_link: links.Ben });
log(`\nStatus: ${final.status}`);
if (final.agreed) {
  log(`Agreed: ${final.agreed.option} ${final.agreed.dates} with ${final.agreed.attendees.join(', ')}`);
  log('Ben sees these tasks:');
  for (const t of final.execution.tasks) log(`  [${t.status}] ${t.title} (owner: ${t.owner || 'open'})`);
}
server.close();
process.exit(final.status === 'agreed' ? 0 : 1);

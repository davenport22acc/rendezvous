// End-to-end: four personal agents from different "vendors" coordinate through the MCP endpoint,
// one human uses REST only (the web fallback path). Uses the official MCP client SDK.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { startServer } from './harness.js';

let h;
before(async () => { h = await startServer(); });
after(() => h.close());

async function agent(name) {
  const client = new Client({ name: `${name}-agent`, version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${h.baseUrl}/mcp`)));
  const call = async (tool, args) => {
    const r = await client.callTool({ name: tool, arguments: args });
    if (r.isError) throw new Error(r.content[0].text);
    return r.structuredContent;
  };
  return { client, call };
}

test('MCP server lists tools with instructions', async () => {
  const a = await agent('probe');
  const { tools } = await a.client.listTools();
  const names = tools.map((t) => t.name).sort();
  assert.deepEqual(names, ['rendezvous_create_plan', 'rendezvous_finalize', 'rendezvous_generate_proposals', 'rendezvous_get_plan', 'rendezvous_join_plan', 'rendezvous_remove_participant', 'rendezvous_submit_constraints', 'rendezvous_update_task', 'rendezvous_vote']);
  assert.match(a.client.getInstructions(), /never invent/);
  await a.client.close();
});

test('cross-vendor negotiation: Claude, ChatGPT, Gemini agents plus one web user reach agreement', async () => {
  const claude = await agent('claude');
  const chatgpt = await agent('chatgpt');
  const gemini = await agent('gemini');

  const created = await claude.call('rendezvous_create_plan', {
    title: 'Ski opening', kind: 'trip', window_from: '2026-12-01', window_to: '2026-12-20', duration_value: 3,
    options: [
      { title: 'Ischgl', location: 'Ischgl', est_cost_per_person: 700, tags: ['skiing', 'party'] },
      { title: 'Kaprun', location: 'Kaprun', est_cost_per_person: 500, tags: ['skiing', 'quiet'] },
    ],
    expected_participants: 4, organizer_name: 'David', agent_name: 'Claude',
  });
  assert.match(created.invite_link, /\/join#code=/);

  const anna = await chatgpt.call('rendezvous_join_plan', { invite_link: created.invite_link, name: 'Anna', agent_name: 'ChatGPT' });
  const ben = await gemini.call('rendezvous_join_plan', { invite_link: created.invite_link, name: 'Ben', agent_name: 'Gemini' });

  // Mia has no agent and joins through the web/REST fallback.
  const u = new URL(created.invite_link);
  const code = new URLSearchParams(u.hash.slice(1)).get('code');
  const id = u.pathname.split('/')[2];
  const mia = await h.api('POST', `/api/c/${id}/join`, { body: { code, name: 'Mia', agent: 'Web' } });
  assert.equal(mia.status, 201);

  // Constraints: only the 11-13 Dec weekend works for everyone; Ben vetoes party; Anna budget 600.
  const busyExcept = (keep) => {
    const out = [];
    for (let d = 1; d <= 20; d++) { const s = `2026-12-${String(d).padStart(2, '0')}`; if (!keep.includes(s)) out.push(s); }
    return out;
  };
  await claude.call('rendezvous_submit_constraints', { personal_link: created.personal_link, busy_dates: busyExcept(['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-18', '2026-12-19', '2026-12-20']), origin: 'VIE', must_haves: ['skiing'] });
  await chatgpt.call('rendezvous_submit_constraints', { personal_link: anna.personal_link, busy: [{ start: '2026-12-04T08:00:00+01:00', end: '2026-12-06T20:00:00+01:00' }, { start: '2026-12-18T08:00:00+01:00', end: '2026-12-20T20:00:00+01:00' }], budget_max_per_person: 600, origin: 'Munich' });
  await gemini.call('rendezvous_submit_constraints', { personal_link: ben.personal_link, dealbreakers: ['party'], preferred_weekdays: [5, 6, 0], origin: 'Zurich' });
  const last = await h.api('PUT', `/api/c/${id}/constraints`, { token: mia.body.token, body: { busyDates: busyExcept(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']) } });
  assert.equal(last.body.view.status, 'voting');

  const status = await chatgpt.call('rendezvous_get_plan', { personal_link: anna.personal_link });
  const top = status.round.proposals[0];
  assert.equal(top.dates, '2026-12-11 to 2026-12-13');
  assert.equal(top.option.title, 'Kaprun');
  assert.ok(status.round.proposals.every((p) => p.option.title !== 'Ischgl'), 'Ischgl breaks budget and dealbreaker');

  // Agent tries to commit without asking its human: rejected.
  await assert.rejects(gemini.call('rendezvous_vote', { personal_link: ben.personal_link, votes: [{ proposal_id: top.proposal_id, decision: 'yes' }], human_confirmed: false }), /human_confirmation_required/);

  for (const [ag, link] of [[claude, created.personal_link], [chatgpt, anna.personal_link], [gemini, ben.personal_link]]) {
    await ag.call('rendezvous_vote', { personal_link: link, votes: [{ proposal_id: top.proposal_id, decision: 'yes' }], human_confirmed: true });
  }
  const done = await h.api('POST', `/api/c/${id}/vote`, { token: mia.body.token, body: { votes: [{ proposalId: top.proposal_id, decision: 'yes' }], humanConfirmed: true } });
  assert.equal(done.body.view.status, 'agreed');

  const plan = await gemini.call('rendezvous_get_plan', { personal_link: ben.personal_link });
  assert.equal(plan.status, 'agreed');
  const myTravel = plan.execution.tasks.find((t) => t.yours && /Zurich/.test(t.title));
  assert.ok(myTravel, 'Ben gets his own travel task');
  assert.match(myTravel.link, /google\.com\/travel\/flights/);
  const upd = await gemini.call('rendezvous_update_task', { personal_link: ben.personal_link, task_id: myTravel.task_id, status: 'done', note: 'Train booked, ref 4711' });
  assert.equal(upd.execution.tasks.find((t) => t.task_id === myTravel.task_id).status, 'done');

  // Privacy: Anna's agent can't see Ben's dealbreakers or Mia's busy days.
  const annaView = JSON.stringify(await chatgpt.call('rendezvous_get_plan', { personal_link: anna.personal_link }));
  for (const secret of ['dealbreaker', 'busy', 'Zurich', 'budget_max', 'ref 4711']) assert.ok(!annaView.includes(secret), `leaked: ${secret}`);
  assert.ok(annaView.includes('Travel for Ben'), 'others see that Ben has a travel task');

  for (const a of [claude, chatgpt, gemini]) await a.client.close();
});

test('MCP errors are returned as tool errors, not crashes', async () => {
  const a = await agent('broken');
  const r = await a.client.callTool({ name: 'rendezvous_get_plan', arguments: { personal_link: 'https://example.com/c/abcdefgh#t=wrong' } });
  assert.equal(r.isError, true);
  assert.match(r.content[0].text, /not_found|unauthorized/);
  await a.client.close();
});

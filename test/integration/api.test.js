import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './harness.js';
import { base } from '../helpers.js';

let h;
const ICS = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nSUMMARY:Dentist\r\nDTSTART:20261106T090000Z\r\nDTEND:20261112T100000Z\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n';
before(async () => { h = await startServer({ fetchFeed: async () => ICS }); });
after(() => h.close());

test('full REST journey: create, join, constraints (incl. calendar feed), vote, agree, tasks, ics', async () => {
  const created = await h.api('POST', '/api/c', { body: base({ expectedParticipants: 3 }) });
  assert.equal(created.status, 201);
  const { coordinationId: id, inviteCode } = created.body.links;
  assert.match(created.body.links.inviteUrl, /\/join#code=/);
  assert.match(created.body.links.personalUrl, /#t=/);
  const tOrg = created.body.token;

  const inv = await h.api('POST', `/api/c/${id}/invite`, { body: { code: inviteCode } });
  assert.equal(inv.body.organizer, 'David');
  assert.equal((await h.api('POST', `/api/c/${id}/invite`, { body: { code: 'wrong' } })).status, 401);

  const anna = await h.api('POST', `/api/c/${id}/join`, { body: { code: inviteCode, name: 'Anna', agent: 'ChatGPT' } });
  const ben = await h.api('POST', `/api/c/${id}/join`, { body: { code: inviteCode, name: 'Ben' } });
  assert.equal(anna.status, 201);

  assert.equal((await h.api('GET', `/api/c/${id}`)).status, 401);
  assert.equal((await h.api('GET', `/api/c/${id}`, { token: 'nope' })).status, 401);

  await h.api('PUT', `/api/c/${id}/constraints`, { token: tOrg, body: { origin: 'VIE', mustHaves: ['food'] } });
  const a = await h.api('PUT', `/api/c/${id}/constraints`, { token: anna.body.token, body: { icsUrl: 'https://cal.example/feed.ics', budgetMaxPerPerson: 700 } });
  assert.equal(a.status, 200);
  assert.equal(a.body.result.busyBlocksFromCalendar, 1);
  assert.ok(!JSON.stringify(a.body).includes('cal.example'), 'feed URL must not be stored or echoed');
  assert.ok(!JSON.stringify(a.body).includes('Dentist'));
  const b = await h.api('PUT', `/api/c/${id}/constraints`, { token: ben.body.token, body: { dealbreakers: ['hiking'] } });
  assert.equal(b.body.view.status, 'voting', 'auto-proposes once expected participants answered');

  const proposals = b.body.view.round.proposals;
  assert.ok(proposals.length >= 1);
  assert.ok(proposals.every((p) => p.startDate >= '2026-11-13'), 'calendar feed block respected');
  const pid = proposals[0].id;

  const noConfirm = await h.api('POST', `/api/c/${id}/vote`, { token: tOrg, body: { votes: [{ proposalId: pid, decision: 'yes' }] } });
  assert.equal(noConfirm.status, 422);

  for (const t of [tOrg, anna.body.token]) await h.api('POST', `/api/c/${id}/vote`, { token: t, body: { votes: [{ proposalId: pid, decision: 'yes' }], humanConfirmed: true } });
  const last = await h.api('POST', `/api/c/${id}/vote`, { token: ben.body.token, body: { votes: [{ proposalId: pid, decision: 'yes' }], humanConfirmed: true } });
  assert.equal(last.body.result.outcome, 'agreed');
  assert.equal(last.body.view.status, 'agreed');

  const tasks = last.body.view.execution.tasks;
  const mine = tasks.find((t) => t.mine);
  const upd = await h.api('PATCH', `/api/c/${id}/tasks/${mine.id}`, { token: ben.body.token, body: { status: 'done', note: 'ABC123' } });
  assert.equal(upd.status, 200);

  const ics = await fetch(`${h.baseUrl}/api/c/${id}/calendar.ics?t=${encodeURIComponent(tOrg)}`);
  assert.equal(ics.status, 200);
  assert.match(ics.headers.get('content-type'), /text\/calendar/);
  assert.match(await ics.text(), /BEGIN:VEVENT/);
});

test('validation errors are 400 with a message', async () => {
  const r = await h.api('POST', '/api/c', { body: { title: '' } });
  assert.equal(r.status, 400);
  assert.equal(r.body.error, 'invalid_input');
});

test('security headers, health, agent card, static pages', async () => {
  const health = await h.api('GET', '/health');
  assert.equal(health.status, 200);
  assert.match(health.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(health.headers.get('referrer-policy'), 'no-referrer');
  const card = await h.api('GET', '/.well-known/agent-card.json');
  assert.equal(card.body.name, 'Rendezvous');
  assert.match(card.body.url, /\/mcp$/);
  for (const p of ['/', '/c/abcdefgh', '/c/abcdefgh/join', '/connect']) assert.equal((await fetch(h.baseUrl + p)).status, 200, p);
  assert.equal((await fetch(h.baseUrl + '/static/../../package.json')).status, 404);
});

test('invalid JSON and unknown ids', async () => {
  const r = await fetch(`${h.baseUrl}/api/c`, { method: 'POST', body: '{bad', headers: { 'content-type': 'application/json' } });
  assert.equal(r.status, 400);
  assert.equal((await h.api('GET', '/api/c/zzzzzzzzzz', { token: 'x' })).status, 404);
  assert.equal((await h.api('GET', '/api/c/../etc', { token: 'x' })).status, 404);
});

test('concurrent joins are serialized (no lost updates)', async () => {
  const c = await h.api('POST', '/api/c', { body: base() });
  const { coordinationId: id, inviteCode } = c.body.links;
  await Promise.all(Array.from({ length: 10 }, (_, i) => h.api('POST', `/api/c/${id}/join`, { body: { code: inviteCode, name: `P${i}` } })));
  const v = await h.api('GET', `/api/c/${id}`, { token: c.body.token });
  assert.equal(v.body.participants.length, 11);
});

test('invite pages carry Open Graph preview with public info only', async () => {
  const c = await h.api('POST', '/api/c', { body: base({ title: 'Ski <opening>' }) });
  const html = await (await fetch(`${h.baseUrl}/c/${c.body.links.coordinationId}/join`)).text();
  assert.match(html, /property="og:title" content="David invites you: Ski &lt;opening&gt;"/);
  assert.ok(!html.includes(c.body.links.inviteCode), 'invite code must not appear in the preview');
  const unknown = await (await fetch(`${h.baseUrl}/c/zzzzzzzzzz/join`)).text();
  assert.ok(!unknown.includes('og:title'));
});

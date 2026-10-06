import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildExecutionPlan, links } from '../../src/execution/planner.js';

const c = (kind, opt) => ({
  id: 'abc123def', kind, currency: 'EUR',
  options: opt ? [opt] : [],
  participants: [
    { id: 'p1', role: 'organizer', name: 'David', constraints: { origin: 'VIE' } },
    { id: 'p2', role: 'member', name: 'Anna', constraints: { origin: 'Lisbon' } },
    { id: 'p3', role: 'member', name: 'Ben', constraints: null },
  ],
  agreed: { startDate: '2026-11-13', endDate: '2026-11-15', optionId: opt ? 'o1' : null, attendeeIds: ['p1', 'p2', 'p3'] },
});

test('trip plan: travel per person (skips locals), one stay, activity, ground transport, cost', () => {
  const plan = buildExecutionPlan(c('trip', { id: 'o1', title: 'Lisbon', location: 'Lisbon', estCostPerPerson: 600, tags: [] }));
  const travel = plan.tasks.filter((t) => t.type === 'travel');
  assert.equal(travel.length, 2); // Anna lives in Lisbon
  assert.ok(travel.some((t) => t.title === 'Book travel VIE to Lisbon'));
  const stay = plan.tasks.find((t) => t.type === 'stay');
  assert.equal(stay.ownerId, 'p1');
  assert.match(stay.link, /checkin=2026-11-13&checkout=2026-11-16&group_adults=3/);
  assert.deepEqual(plan.cost, { perPerson: 600, total: 1800, currency: 'EUR', basis: plan.cost.basis });
  assert.equal(plan.calendarPath, '/api/c/abc123def/calendar.ics');
});

test('meetup plan: one reservation task with maps link', () => {
  const plan = buildExecutionPlan(c('meetup', { id: 'o1', title: 'Trattoria Sole', location: 'Wien 7' }));
  assert.equal(plan.tasks.length, 1);
  assert.match(plan.tasks[0].link, /google\.com\/maps/);
});

test('links are URL-encoded', () => {
  assert.match(links.flights('Wien', 'São Paulo', '2026-01-01', '2026-01-05'), /S%C3%A3o%20Paulo/);
});

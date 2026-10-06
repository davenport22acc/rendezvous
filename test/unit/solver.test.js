import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCoordination, joinCoordination, setConstraints } from '../../src/domain/model.js';
import { solve, candidateSlots, isFree } from '../../src/domain/solver.js';
import { base, day } from '../helpers.js';

function group(over = {}) {
  const { coordination: c, organizerId } = createCoordination(base(over));
  const anna = joinCoordination(c, { name: 'Anna', agent: 'ChatGPT' });
  const ben = joinCoordination(c, { name: 'Ben' });
  return { c, ids: { david: organizerId, anna: anna.id, ben: ben.id } };
}

test('candidate slots for a 3-day trip in a 17-day window', () => {
  const { c } = group();
  const s = candidateSlots(c);
  assert.equal(s.length, 15);
  assert.deepEqual(s[0].dates, ['2026-11-06', '2026-11-07', '2026-11-08']);
});

test('meetup slots respect daily hours and 30 min steps', () => {
  const { c } = group({ kind: 'meetup', window: { from: '2026-11-10', to: '2026-11-10' }, duration: { unit: 'hours', value: 2 }, dailyHours: { from: '18:00', to: '22:00' }, options: [] });
  const s = candidateSlots(c);
  assert.deepEqual(s.map((x) => x.startTime), ['18:00', '18:30', '19:00', '19:30', '20:00']);
});

test('a busy block during the day blocks that trip day; an early-morning one does not', () => {
  const { c, ids } = group();
  setConstraints(c, ids.anna, { busy: [{ start: '2026-11-07T09:00:00Z', end: '2026-11-07T10:00:00Z' }, { start: '2026-11-14T04:00:00Z', end: '2026-11-14T05:00:00Z' }] });
  const anna = c.participants.find((p) => p.id === ids.anna);
  const s = candidateSlots(c);
  assert.equal(isFree(anna, s.find((x) => x.startDate === '2026-11-06'), c), false);
  assert.equal(isFree(anna, s.find((x) => x.startDate === '2026-11-13'), c), true);
});

test('finds the only common window and respects budget and dealbreakers', () => {
  const { c, ids } = group();
  const blockAllBut = (keep) => {
    const out = [];
    for (let d = 6; d <= 22; d++) {
      const ds = `2026-11-${String(d).padStart(2, '0')}`;
      if (!keep.includes(ds)) out.push(ds);
    }
    return out;
  };
  const free = ['2026-11-13', '2026-11-14', '2026-11-15'];
  setConstraints(c, ids.david, { busyDates: blockAllBut([...free, '2026-11-20', '2026-11-21', '2026-11-22']), mustHaves: ['food'] });
  setConstraints(c, ids.anna, { busyDates: blockAllBut(free), budgetMaxPerPerson: 700, mustHaves: ['beach'] });
  setConstraints(c, ids.ben, { busyDates: blockAllBut([...free, '2026-11-16']), dealbreakers: ['hiking'] });
  const { proposals } = solve(c);
  assert.ok(proposals.length >= 1);
  assert.equal(proposals[0].startDate, '2026-11-13');
  assert.equal(proposals[0].optionId, 'o1'); // Lisbon: in budget, beach + food, no hiking
  assert.ok(proposals.every((p) => p.optionId !== 'o3')); // Copenhagen over Anna's budget
  assert.ok(proposals.every((p) => p.optionId !== 'o2')); // Dolomites hits Ben's dealbreaker
  assert.match(proposals[0].reasons[0], /All 3/);
});

test('fairness: prefers the option where nobody loses out', () => {
  const { coordination: c, organizerId } = createCoordination(base({
    options: [
      { title: 'A', tags: ['x', 'y'] },
      { title: 'B', tags: ['x', 'z'] },
    ],
  }));
  const p2 = joinCoordination(c, { name: 'P2' });
  const p3 = joinCoordination(c, { name: 'P3' });
  setConstraints(c, organizerId, { mustHaves: ['x', 'y'] });
  setConstraints(c, p2.id, { mustHaves: ['x', 'y'] });
  setConstraints(c, p3.id, { mustHaves: ['z'] });
  // A: sats 1,1,0 -> min 0 ; B: 0.5,0.5,1 -> min 0.5. Fairness favours B.
  const { proposals } = solve(c);
  assert.equal(proposals[0].optionId, 'o2');
});

test('infeasible: diagnostics explain why, without naming people', () => {
  const { c, ids } = group();
  const all = Array.from({ length: 17 }, (_, i) => `2026-11-${String(6 + i).padStart(2, '0')}`);
  setConstraints(c, ids.anna, { busyDates: all.filter((d) => d < '2026-11-14') });
  setConstraints(c, ids.ben, { busyDates: all.filter((d) => d >= '2026-11-13') });
  const { proposals, diagnostics } = solve(c);
  assert.equal(proposals.length, 0);
  assert.equal(diagnostics.bestAttendance, 2);
  assert.ok(diagnostics.suggestions.some((s) => /Extend the date window/.test(s)));
  assert.ok(!JSON.stringify(diagnostics).includes('Anna'));
});

test('minAttendance allows a plan without everyone', () => {
  const { c, ids } = group({ minAttendance: 2 });
  const all = Array.from({ length: 17 }, (_, i) => `2026-11-${String(6 + i).padStart(2, '0')}`);
  setConstraints(c, ids.ben, { busyDates: all });
  const { proposals } = solve(c);
  assert.ok(proposals.length);
  assert.equal(proposals[0].attendeeIds.length, 2);
  assert.match(proposals[0].reasons[0], /2 of 3/);
});

test('proposals are diverse (no near-duplicates of the same option)', () => {
  const { c } = group();
  const { proposals } = solve(c);
  for (let i = 0; i < proposals.length; i++) for (let j = i + 1; j < proposals.length; j++) {
    const a = proposals[i]; const b = proposals[j];
    const overlap = a.startDate <= b.endDate && b.startDate <= a.endDate;
    assert.ok(!(a.optionId === b.optionId && overlap));
  }
});

test('preferred weekdays steer the trip to the weekend', () => {
  const { c, ids } = group({ options: [] });
  for (const id of Object.values(ids)) setConstraints(c, id, { preferredWeekdays: [5, 6, 0] });
  const { proposals } = solve(c);
  assert.equal(proposals[0].startDate, '2026-11-06'); // Fri-Sun
});

test('allowed weekdays: business meetup only Mon-Fri in working hours', () => {
  const { coordination: c } = createCoordination(base({
    kind: 'meetup', window: { from: '2026-11-06', to: '2026-11-12' }, duration: { unit: 'hours', value: 2 },
    dailyHours: { from: '09:00', to: '17:00' }, allowedWeekdays: [1, 2, 3, 4, 5], options: [],
  }));
  const s = candidateSlots(c);
  assert.ok(s.length > 0);
  assert.ok(s.every((x) => ![0, 6].includes(new Date(x.startDate + 'T12:00:00Z').getUTCDay())));
  assert.ok(s.every((x) => x.startTime >= '09:00' && x.startTime <= '15:00'));
});

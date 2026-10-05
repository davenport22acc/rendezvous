import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/domain/model.js';
import { base } from '../helpers.js';

function setup(over = {}) {
  const { coordination: c, organizerId } = M.createCoordination(base(over));
  const a = M.joinCoordination(c, { name: 'Anna', agent: 'ChatGPT' });
  const b = M.joinCoordination(c, { name: 'Ben' });
  return { c, org: organizerId, a: a.id, b: b.id };
}

test('validation rejects bad input with readable messages', () => {
  assert.throws(() => M.createCoordination(base({ window: { from: '2026-11-10', to: '2026-11-01' } })), /window.to must be on or after/);
  assert.throws(() => M.createCoordination(base({ timezone: 'Nowhere/City' })), /time zone/);
  assert.throws(() => M.createCoordination(base({ duration: { unit: 'days', value: 2.5 } })), /integer/);
});

test('duplicate names are rejected', () => {
  const { c } = setup();
  assert.throws(() => M.joinCoordination(c, { name: 'anna' }), /already joined/);
});

test('auto-propose when expected participants answered', () => {
  const { c, org, a, b } = setup({ expectedParticipants: 3 });
  M.setConstraints(c, org, {});
  M.setConstraints(c, a, {});
  assert.equal(c.status, 'collecting');
  M.setConstraints(c, b, {});
  assert.equal(c.status, 'voting');
  assert.ok(M.currentRound(c).proposals.length > 0);
});

test('only organizer can propose, finalize, reopen, cancel', () => {
  const { c, a } = setup();
  assert.throws(() => M.propose(c, a), /Only the organizer/);
  assert.throws(() => M.cancel(c, a), /Only the organizer/);
});

test('yes votes require human confirmation', () => {
  const { c, org } = setup();
  M.propose(c, org);
  const pid = M.currentRound(c).proposals[0].id;
  assert.throws(() => M.vote(c, org, { votes: [{ proposalId: pid, decision: 'yes' }] }), (e) => e.code === 'human_confirmation_required');
  // A "no" is allowed without confirmation
  M.vote(c, org, { votes: [{ proposalId: pid, decision: 'no', reason: 'dates' }] });
});

test('unanimous yes on a proposal leads to agreement and an execution plan', () => {
  const { c, org, a, b } = setup();
  M.setConstraints(c, a, { origin: 'Berlin' });
  M.propose(c, org);
  const pid = M.currentRound(c).proposals[0].id;
  for (const p of [org, a]) M.vote(c, p, { votes: [{ proposalId: pid, decision: 'yes' }], humanConfirmed: true });
  assert.equal(c.status, 'voting');
  const r = M.vote(c, b, { votes: [{ proposalId: pid, decision: 'yes' }], humanConfirmed: true });
  assert.equal(r.outcome, 'agreed');
  assert.equal(c.status, 'agreed');
  assert.ok(c.execution.tasks.length >= 3);
  assert.ok(c.execution.tasks.some((t) => t.title.includes('Berlin')));
});

test('all no votes start a new round that avoids rejected combos; after 3 rounds it stalls', () => {
  const { c, org, a, b } = setup();
  M.propose(c, org);
  const first = M.currentRound(c).proposals.map((p) => `${p.optionId}@${p.startDate}`);
  const rejectAll = () => {
    const ids = M.currentRound(c).proposals.map((p) => p.id);
    for (const p of [org, a, b]) M.vote(c, p, { votes: ids.map((id) => ({ proposalId: id, decision: 'no', reason: 'dates' })) });
  };
  rejectAll();
  assert.equal(M.currentRound(c).n, 2);
  const second = M.currentRound(c).proposals.map((p) => `${p.optionId}@${p.startDate}`);
  assert.notDeepEqual(second, first);
  rejectAll();
  rejectAll();
  assert.equal(c.status, 'stalled');
});

test('organizer can finalize a majority proposal, not a minority one', () => {
  const { c, org, a, b } = setup();
  M.propose(c, org);
  const [p1, p2] = M.currentRound(c).proposals.map((p) => p.id);
  M.vote(c, org, { votes: [{ proposalId: p1, decision: 'yes' }, { proposalId: p2, decision: 'yes' }], humanConfirmed: true });
  M.vote(c, a, { votes: [{ proposalId: p1, decision: 'yes' }, { proposalId: p2, decision: 'no' }], humanConfirmed: true });
  M.vote(c, b, { votes: [{ proposalId: p1, decision: 'no' }, { proposalId: p2, decision: 'no' }] });
  assert.throws(() => M.finalize(c, org, p2), /majority/);
  M.finalize(c, org, p1);
  assert.equal(c.status, 'agreed');
  assert.equal(c.agreed.byOrganizer, true);
});

test('constraints are locked during voting; reopen unlocks them', () => {
  const { c, org, a } = setup();
  M.propose(c, org);
  assert.throws(() => M.setConstraints(c, a, {}), /reopen/);
  M.reopen(c, org);
  M.setConstraints(c, a, {});
});

test('a late joiner reopens collecting', () => {
  const { c, org } = setup();
  M.propose(c, org);
  M.joinCoordination(c, { name: 'Late Larry' });
  assert.equal(c.status, 'collecting');
});

test('data minimisation: busy outside the window is dropped and clipped', () => {
  const { c, a } = setup();
  M.setConstraints(c, a, { busy: [{ start: '2026-01-01T10:00:00Z', end: '2026-01-01T11:00:00Z' }, { start: '2026-11-22T20:00:00Z', end: '2026-11-25T10:00:00Z' }] });
  const k = c.participants.find((p) => p.id === a).constraints;
  assert.equal(k.busy.length, 1);
  assert.equal(new Date(k.busy[0].end).toISOString(), '2026-11-22T23:00:00.000Z');
});

test('views never leak other participants constraints or token hashes', () => {
  const { c, org, a } = setup();
  c.participants.forEach((p) => { p.tokenHash = 'deadbeef'; });
  M.setConstraints(c, a, { budgetMaxPerPerson: 321, mustHaves: ['secret-tag'], busyDates: ['2026-11-10'] });
  const v = JSON.stringify(M.viewFor(c, org));
  assert.ok(!v.includes('321'));
  assert.ok(!v.includes('secret-tag'));
  assert.ok(!v.includes('deadbeef'));
  assert.ok(JSON.stringify(M.viewFor(c, a)).includes('secret-tag'));
});

test('task ownership: claim, done, foreign task protection', () => {
  const { c, org, a, b } = setup();
  M.propose(c, org);
  const pid = M.currentRound(c).proposals[0].id;
  for (const p of [org, a, b]) M.vote(c, p, { votes: [{ proposalId: pid, decision: 'yes' }], humanConfirmed: true });
  const stay = c.execution.tasks.find((t) => t.type === 'stay');
  assert.equal(stay.ownerId, org);
  assert.throws(() => M.updateTask(c, a, stay.id, { status: 'done' }), /someone else/);
  const act = c.execution.tasks.find((t) => t.type === 'activity');
  M.updateTask(c, a, act.id, { claim: true, status: 'done', note: 'GYG #123' });
  assert.equal(act.ownerId, a);
  assert.equal(act.status, 'done');
});

test('learning between rounds: a mostly-liked proposal outranks unanimously rejected ones', () => {
  const { c, org, a, b } = setup({ options: [{ title: 'Only', tags: [] }] });
  M.propose(c, org);
  const props = M.currentRound(c).proposals;
  const liked = props[props.length - 1]; // 2 yes, 1 no ; all others: 3 no
  const ballot = (yes) => props.map((p) => (yes && p.id === liked.id ? { proposalId: p.id, decision: 'yes' } : { proposalId: p.id, decision: 'no', reason: 'dates' }));
  M.vote(c, org, { votes: ballot(true), humanConfirmed: true });
  M.vote(c, a, { votes: ballot(true), humanConfirmed: true });
  M.vote(c, b, { votes: ballot(false) });
  const next = M.currentRound(c);
  assert.equal(next.n, 2);
  const overlaps = (x, y) => x.startDate <= y.endDate && y.startDate <= x.endDate;
  const rejected = props.filter((p) => p.id !== liked.id);
  assert.ok(!rejected.some((r) => overlaps(next.proposals[0], r)), 'unanimously rejected dates must not lead round 2');
  assert.ok(next.proposals.some((p) => overlaps(p, liked)), 'the mostly-liked dates stay on the table');
});

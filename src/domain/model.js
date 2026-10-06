// Coordination domain model and state machine.
// States: collecting -> voting -> agreed | stalled ; any -> cancelled ; voting/stalled -> collecting (reopen)
import { z } from 'zod';
import { randomBytes } from 'node:crypto';
import { daysBetween, isDateStr, isTimeStr, isValidTimeZone, localToUtc, addDays } from './time.js';
import { solve } from './solver.js';
import { buildExecutionPlan } from '../execution/planner.js';

export const MAX_ROUNDS = 3;
export const MAX_PARTICIPANTS = 20;

export class DomainError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

// Free text from users reaches other people's agents: strip control and bidi-override characters.
const clean = (v) => v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim();
const text = (max) => z.string().transform(clean).pipe(z.string().min(1).max(max));
const tag = z.string().trim().min(1).max(32).transform((s) => s.toLowerCase().replace(/\s+/g, '-'));
const name = text(60);
const agent = z.string().trim().max(40).optional();

export const OptionInput = z.object({
  title: text(100),
  kind: z.enum(['destination', 'venue', 'activity']).default('destination'),
  location: text(100).optional(),
  estCostPerPerson: z.number().nonnegative().max(100000).optional(),
  tags: z.array(tag).max(15).default([]),
  url: z.string().url().max(500).optional(),
});

export const CreateInput = z.object({
  title: text(120),
  kind: z.enum(['trip', 'meetup']).default('trip'),
  timezone: z.string().default('Europe/Vienna').refine(isValidTimeZone, 'Unknown IANA time zone'),
  currency: z.string().trim().length(3).default('EUR').transform((s) => s.toUpperCase()),
  window: z.object({ from: z.string().refine(isDateStr, 'YYYY-MM-DD'), to: z.string().refine(isDateStr, 'YYYY-MM-DD') }),
  duration: z.object({ unit: z.enum(['days', 'hours']), value: z.number().positive() }),
  dailyHours: z.object({ from: z.string().refine(isTimeStr), to: z.string().refine(isTimeStr) }).default({ from: '09:00', to: '22:00' }),
  blockingHours: z.object({ from: z.string().refine(isTimeStr), to: z.string().refine(isTimeStr) }).default({ from: '08:00', to: '22:00' }),
  options: z.array(OptionInput).max(12).default([]),
  allowedWeekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
  expectedParticipants: z.number().int().min(2).max(MAX_PARTICIPANTS).optional(),
  minAttendance: z.number().int().min(1).max(MAX_PARTICIPANTS).optional(),
  organizer: z.object({ name, agent }),
}).superRefine((v, ctx) => {
  const span = daysBetween(v.window.from, v.window.to);
  if (span < 0) ctx.addIssue({ code: 'custom', message: 'window.to must be on or after window.from', path: ['window'] });
  if (span > 180) ctx.addIssue({ code: 'custom', message: 'window can span at most 180 days', path: ['window'] });
  if (v.duration.unit === 'days' && (!Number.isInteger(v.duration.value) || v.duration.value > 21)) ctx.addIssue({ code: 'custom', message: 'days must be an integer between 1 and 21', path: ['duration'] });
  if (v.duration.unit === 'hours' && v.duration.value > 12) ctx.addIssue({ code: 'custom', message: 'hours must be at most 12', path: ['duration'] });
  if (v.dailyHours.from >= v.dailyHours.to) ctx.addIssue({ code: 'custom', message: 'dailyHours.from must be before dailyHours.to', path: ['dailyHours'] });
});

const iso = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'ISO 8601 date-time expected');
export const ConstraintsInput = z.object({
  busy: z.array(z.object({ start: iso, end: iso })).max(5000).default([]),
  busyDates: z.array(z.string().refine(isDateStr)).max(400).default([]),
  icsUrl: z.string().max(2000).optional(),
  budgetMaxPerPerson: z.number().nonnegative().max(100000).nullable().optional(),
  mustHaves: z.array(tag).max(10).default([]),
  dealbreakers: z.array(tag).max(10).default([]),
  preferredWeekdays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
  origin: z.string().trim().max(60).optional(),
});

export const VoteInput = z.object({
  votes: z.array(z.object({
    proposalId: z.string(),
    decision: z.enum(['yes', 'no']),
    reason: z.enum(['dates', 'option', 'budget', 'other']).optional(),
  })).min(1).max(10),
  humanConfirmed: z.boolean().default(false),
});

export function parse(schema, input) {
  const r = schema.safeParse(input);
  if (!r.success) {
    const msg = r.error.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ');
    throw new DomainError('invalid_input', msg);
  }
  return r.data;
}

export const newId = (bytes = 9) => randomBytes(bytes).toString('base64url');

export function createCoordination(input, now = Date.now()) {
  const v = parse(CreateInput, input);
  const organizerId = newId(6);
  const c = {
    id: newId(9),
    inviteCode: newId(9),
    version: 1,
    createdAt: new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
    status: 'collecting',
    title: v.title,
    kind: v.kind,
    timezone: v.timezone,
    currency: v.currency,
    window: v.window,
    duration: v.duration,
    dailyHours: v.dailyHours,
    blockingHours: v.blockingHours,
    options: v.options.map((o, i) => ({ id: `o${i + 1}`, ...o })),
    allowedWeekdays: v.allowedWeekdays ? [...new Set(v.allowedWeekdays)].sort() : null,
    expectedParticipants: v.expectedParticipants ?? null,
    minAttendance: v.minAttendance ?? null,
    participants: [{ id: organizerId, name: v.organizer.name, role: 'organizer', agent: v.organizer.agent || null, constraints: null, joinedAt: new Date(now).toISOString() }],
    rounds: [],
    agreed: null,
    execution: null,
    log: [],
  };
  logEvent(c, 'created', organizerId, now);
  return { coordination: c, organizerId };
}

export function logEvent(c, type, by, now = Date.now(), extra = {}) {
  c.log.push({ at: new Date(now).toISOString(), type, by: by || null, ...extra });
  if (c.log.length > 500) c.log.splice(0, c.log.length - 500);
}

function touch(c, now) {
  c.version += 1;
  c.updatedAt = new Date(now).toISOString();
}

export function requireParticipant(c, pid) {
  const p = c.participants.find((x) => x.id === pid);
  if (!p) throw new DomainError('not_found', 'Participant not found', 404);
  return p;
}

function requireOrganizer(c, pid) {
  const p = requireParticipant(c, pid);
  if (p.role !== 'organizer') throw new DomainError('forbidden', 'Only the organizer can do this', 403);
  return p;
}

export function joinCoordination(c, { name: n, agent: a } = {}, now = Date.now()) {
  if (c.status === 'cancelled' || c.status === 'agreed') throw new DomainError('closed', `This plan is ${c.status}; no new participants`, 409);
  const nm = parse(name, n);
  if (c.participants.length >= MAX_PARTICIPANTS) throw new DomainError('full', 'Participant limit reached', 409);
  if (c.participants.some((p) => p.name.toLowerCase() === nm.toLowerCase())) throw new DomainError('duplicate_name', 'Someone with this name already joined. Use a distinct name (e.g. add an initial).', 409);
  const p = { id: newId(6), name: nm, role: 'member', agent: parse(agent, a) || null, constraints: null, joinedAt: new Date(now).toISOString() };
  c.participants.push(p);
  if (c.status === 'voting' || c.status === 'stalled') {
    // A new person invalidates the current round: back to collecting so their constraints count.
    archiveRounds(c);
    c.status = 'collecting';
    logEvent(c, 'reopened_by_join', p.id, now);
  }
  logEvent(c, 'joined', p.id, now, { agent: p.agent });
  touch(c, now);
  return p;
}

/** Store normalized constraints. `busyFromFeed` are intervals already extracted from an ICS feed. */
export function setConstraints(c, pid, input, { busyFromFeed = [] } = {}, now = Date.now()) {
  const p = requireParticipant(c, pid);
  if (c.status !== 'collecting') throw new DomainError('wrong_state', `Constraints can only change while collecting (now: ${c.status}). Ask the organizer to reopen.`, 409);
  const v = parse(ConstraintsInput, input);
  // Data minimisation: keep only busy intervals that intersect the planning window.
  const winStart = localToUtc(c.window.from, '00:00', c.timezone);
  const winEnd = localToUtc(addDays(c.window.to, 1), '00:00', c.timezone);
  const busy = [...v.busy.map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) })), ...busyFromFeed]
    .filter((b) => b.end > b.start && b.end > winStart && b.start < winEnd)
    .map((b) => ({ start: Math.max(b.start, winStart), end: Math.min(b.end, winEnd) }));
  p.constraints = {
    busy,
    busyDates: [...new Set(v.busyDates)].filter((d) => d >= c.window.from && d <= c.window.to).sort(),
    usedCalendarFeed: busyFromFeed.length > 0 || Boolean(v.icsUrl),
    budgetMaxPerPerson: v.budgetMaxPerPerson ?? null,
    mustHaves: v.mustHaves,
    dealbreakers: v.dealbreakers,
    preferredWeekdays: v.preferredWeekdays,
    origin: v.origin || null,
    submittedAt: new Date(now).toISOString(),
  };
  logEvent(c, 'constraints_submitted', p.id, now);
  touch(c, now);
  return maybeAutoPropose(c, now);
}

export function allSubmitted(c) {
  return c.participants.every((p) => p.constraints);
}

function maybeAutoPropose(c, now) {
  const enough = c.expectedParticipants ? c.participants.length >= c.expectedParticipants : false;
  if (c.status === 'collecting' && enough && allSubmitted(c)) return startRound(c, null, now);
  return null;
}

/** Organizer (or auto) starts a voting round with fresh proposals. */
export function propose(c, pid, now = Date.now()) {
  requireOrganizer(c, pid);
  if (c.status !== 'collecting' && c.status !== 'stalled') throw new DomainError('wrong_state', `Cannot propose while ${c.status}`, 409);
  if (c.participants.length < 2) throw new DomainError('too_few', 'Invite at least one more person first', 409);
  return startRound(c, pid, now);
}

function startRound(c, by, now) {
  const { proposals, diagnostics } = solve(c);
  const round = { n: c.rounds.length + 1, startedAt: new Date(now).toISOString(), proposals, votes: {}, diagnostics, closedAt: null };
  c.rounds.push(round);
  c.status = proposals.length ? 'voting' : 'stalled';
  logEvent(c, proposals.length ? 'round_started' : 'no_solution', by, now, { round: round.n });
  touch(c, now);
  return round;
}

/** Discard the live negotiation (kept for audit) so a fresh set of rounds can start. */
function archiveRounds(c) {
  c.archivedRounds = [...(c.archivedRounds || []), ...c.rounds].slice(-20);
  c.rounds = [];
}

export function currentRound(c) {
  return c.rounds[c.rounds.length - 1] || null;
}

export function vote(c, pid, input, now = Date.now()) {
  const p = requireParticipant(c, pid);
  if (c.status !== 'voting') throw new DomainError('wrong_state', `No open vote (status: ${c.status})`, 409);
  const v = parse(VoteInput, input);
  const round = currentRound(c);
  const ids = new Set(round.proposals.map((x) => x.id));
  for (const x of v.votes) if (!ids.has(x.proposalId)) throw new DomainError('invalid_input', `Unknown proposal ${x.proposalId} in round ${round.n}`);
  if (v.votes.some((x) => x.decision === 'yes') && !v.humanConfirmed) {
    throw new DomainError('human_confirmation_required', 'A "yes" commits the person to the plan. Confirm with your human first, then resend with humanConfirmed=true.', 422);
  }
  round.votes[p.id] = { ...(round.votes[p.id] || {}) };
  for (const x of v.votes) round.votes[p.id][x.proposalId] = { decision: x.decision, reason: x.reason || null, at: new Date(now).toISOString() };
  logEvent(c, 'voted', p.id, now, { round: round.n });
  touch(c, now);
  return resolveRound(c, now);
}

/** Agreement = a proposal every one of its attendees said yes to. Ties go to the higher solver score. */
export function resolveRound(c, now = Date.now()) {
  const round = currentRound(c);
  const unanimous = round.proposals.filter((prop) => prop.attendeeIds.every((id) => round.votes[id]?.[prop.id]?.decision === 'yes'));
  if (unanimous.length) {
    unanimous.sort((a, b) => b.score - a.score);
    agree(c, unanimous[0], null, now);
    return { outcome: 'agreed', proposalId: unanimous[0].id };
  }
  const everyoneDone = round.proposals.every((prop) => prop.attendeeIds.every((id) => round.votes[id]?.[prop.id]));
  if (!everyoneDone) return { outcome: 'pending' };
  round.closedAt = new Date(now).toISOString();
  if (c.rounds.length >= MAX_ROUNDS) {
    c.status = 'stalled';
    logEvent(c, 'stalled', null, now);
    touch(c, now);
    return { outcome: 'stalled' };
  }
  const next = startRound(c, null, now);
  return { outcome: next.proposals.length ? 'next_round' : 'stalled', round: next.n };
}

export function finalize(c, pid, proposalId, now = Date.now()) {
  requireOrganizer(c, pid);
  if (!['voting', 'stalled'].includes(c.status)) throw new DomainError('wrong_state', `Cannot finalize while ${c.status}`, 409);
  for (let i = c.rounds.length - 1; i >= 0; i--) {
    const prop = c.rounds[i].proposals.find((x) => x.id === proposalId);
    if (!prop) continue;
    const yes = Object.values(c.rounds[i].votes).filter((v) => v[prop.id]?.decision === 'yes').length;
    if (yes * 2 <= prop.attendeeIds.length) throw new DomainError('no_majority', 'The organizer can only finalize a proposal that a majority of its attendees accepted', 409);
    agree(c, prop, pid, now, true);
    return prop;
  }
  throw new DomainError('not_found', 'Unknown proposal', 404);
}

function agree(c, prop, by, now, byOrganizer = false) {
  c.status = 'agreed';
  c.agreed = { ...prop, agreedAt: new Date(now).toISOString(), byOrganizer };
  const r = currentRound(c);
  if (r && !r.closedAt) r.closedAt = new Date(now).toISOString();
  c.execution = buildExecutionPlan(c);
  logEvent(c, 'agreed', by, now, { proposalId: prop.id });
  touch(c, now);
}

export function reopen(c, pid, now = Date.now()) {
  requireOrganizer(c, pid);
  if (!['voting', 'stalled'].includes(c.status)) throw new DomainError('wrong_state', `Cannot reopen while ${c.status}`, 409);
  archiveRounds(c);
  c.status = 'collecting';
  logEvent(c, 'reopened', pid, now);
  touch(c, now);
}

/** Organizer removes a participant (e.g. a stranger who got a forwarded invite link). */
export function removeParticipant(c, pid, targetId, now = Date.now()) {
  requireOrganizer(c, pid);
  if (targetId === pid) throw new DomainError('invalid_input', 'The organizer cannot remove themselves; cancel the plan instead');
  if (c.status === 'agreed' || c.status === 'cancelled') throw new DomainError('wrong_state', `Cannot remove people when the plan is ${c.status}`, 409);
  const idx = c.participants.findIndex((x) => x.id === targetId);
  if (idx < 0) throw new DomainError('not_found', 'Participant not found', 404);
  const [gone] = c.participants.splice(idx, 1);
  if (c.status === 'voting' || c.status === 'stalled') { archiveRounds(c); c.status = 'collecting'; }
  logEvent(c, 'participant_removed', pid, now, { removed: gone.id });
  touch(c, now);
  return { removed: gone.name };
}

export function cancel(c, pid, now = Date.now()) {
  requireOrganizer(c, pid);
  c.status = 'cancelled';
  logEvent(c, 'cancelled', pid, now);
  touch(c, now);
}

export function updateTask(c, pid, taskId, { status, note, claim } = {}, now = Date.now()) {
  requireParticipant(c, pid);
  if (c.status !== 'agreed' || !c.execution) throw new DomainError('wrong_state', 'No execution plan yet', 409);
  const t = c.execution.tasks.find((x) => x.id === taskId);
  if (!t) throw new DomainError('not_found', 'Unknown task', 404);
  if (t.ownerId && t.ownerId !== pid && !claim) throw new DomainError('forbidden', 'This task belongs to someone else', 403);
  if (claim) t.ownerId = pid;
  if (status) {
    if (!['open', 'done'].includes(status)) throw new DomainError('invalid_input', 'status must be open or done');
    t.status = status;
    t.doneAt = status === 'done' ? new Date(now).toISOString() : null;
  }
  if (note !== undefined) t.note = String(note).slice(0, 300);
  logEvent(c, 'task_updated', pid, now, { taskId, status: t.status });
  touch(c, now);
  return t;
}

// ---------- Views (privacy boundary) ----------

/** What a participant may see. Other people's constraints are never exposed, only whether they answered. */
export function viewFor(c, pid) {
  const me = requireParticipant(c, pid);
  const round = currentRound(c);
  const nameOf = Object.fromEntries(c.participants.map((p) => [p.id, p.name]));
  const view = {
    id: c.id,
    title: c.title,
    kind: c.kind,
    status: c.status,
    timezone: c.timezone,
    currency: c.currency,
    window: c.window,
    duration: c.duration,
    dailyHours: c.kind === 'meetup' ? c.dailyHours : undefined,
    allowedWeekdays: c.allowedWeekdays || null,
    options: c.options,
    expectedParticipants: c.expectedParticipants,
    minAttendance: c.minAttendance,
    inviteCode: c.inviteCode,
    me: { id: me.id, name: me.name, role: me.role, constraints: me.constraints ? publicConstraints(me.constraints) : null },
    participants: c.participants.map((p) => ({
      id: p.id, name: p.name, role: p.role, agent: p.agent,
      answered: Boolean(p.constraints),
      voted: round && c.status === 'voting' ? hasVoted(round, p.id) : undefined,
    })),
    round: round ? {
      n: round.n,
      maxRounds: MAX_ROUNDS,
      diagnostics: round.diagnostics,
      proposals: round.proposals.map((prop) => ({
        ...prop,
        startMs: undefined, endMs: undefined,
        start: prop.startMs ? new Date(prop.startMs).toISOString() : undefined,
        end: prop.endMs ? new Date(prop.endMs).toISOString() : undefined,
        option: c.options.find((o) => o.id === prop.optionId) || null,
        attendees: prop.attendeeIds.map((id) => nameOf[id]),
        attendeeIds: undefined,
        iAttend: prop.attendeeIds.includes(me.id),
        tally: tally(round, prop, c),
        myVote: round.votes[me.id]?.[prop.id]?.decision || null,
      })),
    } : null,
    agreed: c.agreed ? {
      ...c.agreed,
      startMs: undefined, endMs: undefined, attendeeIds: undefined,
      start: c.agreed.startMs ? new Date(c.agreed.startMs).toISOString() : undefined,
      end: c.agreed.endMs ? new Date(c.agreed.endMs).toISOString() : undefined,
      option: c.options.find((o) => o.id === c.agreed.optionId) || null,
      attendees: c.agreed.attendeeIds.map((id) => nameOf[id]),
    } : null,
    execution: c.execution ? {
      ...c.execution,
      tasks: c.execution.tasks.map((t) => {
        const mine = t.ownerId === me.id;
        // Personal travel tasks reveal the owner's origin: others only see that the task exists and its status.
        const hidden = t.private && !mine;
        return { id: t.id, type: t.type, status: t.status, doneAt: t.doneAt, note: hidden ? '' : t.note,
          title: hidden ? t.publicTitle : t.title, link: hidden ? null : t.link, owner: t.ownerId ? nameOf[t.ownerId] : null, mine };
      }),
    } : null,
    nextStep: nextStepFor(c, me),
    updatedAt: c.updatedAt,
    version: c.version,
  };
  return view;
}

/** A participant is done when they answered every proposal they could attend. */
export function hasVoted(round, pid) {
  return round.proposals.filter((prop) => prop.attendeeIds.includes(pid)).every((prop) => round.votes[pid]?.[prop.id]);
}

function publicConstraints(k) {
  return { ...k, busy: k.busy.map((b) => ({ start: new Date(b.start).toISOString(), end: new Date(b.end).toISOString() })) };
}

function tally(round, prop, c) {
  let yes = 0;
  let no = 0;
  for (const p of c.participants) {
    const v = round.votes[p.id]?.[prop.id];
    if (v?.decision === 'yes') yes++;
    else if (v?.decision === 'no') no++;
  }
  return { yes, no, pending: c.participants.length - yes - no };
}

export function nextStepFor(c, me) {
  const round = currentRound(c);
  switch (c.status) {
    case 'collecting':
      if (!me.constraints) return 'Share your availability and preferences.';
      if (me.role === 'organizer') {
        const missing = c.participants.filter((p) => !p.constraints).length;
        if (c.participants.length < 2) return 'Share the invite link with the group.';
        return missing ? `Waiting for ${missing} answer(s). You can also generate proposals now.` : 'Everyone answered. Generate proposals.';
      }
      return 'Waiting for the others. Proposals appear once everyone has answered.';
    case 'voting':
      return hasVoted(round, me.id) ? 'You voted. Waiting for the others.' : 'Answer each proposal you can attend.';
    case 'stalled':
      return me.role === 'organizer' ? 'No agreement yet. Reopen to adjust constraints, or finalize a majority option.' : 'No agreement yet. The organizer will decide how to continue.';
    case 'agreed': {
      const open = (c.execution?.tasks || []).filter((t) => t.ownerId === me.id && t.status !== 'done').length;
      return open ? `Plan agreed. You have ${open} open task(s).` : 'Plan agreed. Nothing left for you to do.';
    }
    case 'cancelled':
      return 'This plan was cancelled.';
    default:
      return '';
  }
}

export function publicInviteView(c) {
  const org = c.participants.find((p) => p.role === 'organizer');
  return {
    id: c.id, title: c.title, kind: c.kind, status: c.status, organizer: org?.name,
    window: c.window, duration: c.duration, participantCount: c.participants.length,
    names: c.participants.map((p) => p.name),
  };
}

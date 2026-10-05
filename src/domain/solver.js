// Rendezvous solver.
// Hard constraints: availability (calendar), budget, dealbreakers, minimum attendance.
// Soft constraints: must-haves, preferred weekdays, budget headroom.
// Objective: fairness-weighted satisfaction = 0.6 * min(s_i) + 0.4 * mean(s_i), scaled by attendance.
import { addDays, daysBetween, localToUtc, weekdayOf, localDateOf } from './time.js';

const W_MUST = 0.5;
const W_DAYS = 0.3;
const W_BUDGET = 0.2;
const MAX_CANDIDATES = 6000;

/** Build candidate time slots for a coordination. */
export function candidateSlots(c) {
  const slots = candidateSlotsAll(c);
  // Hard constraint set by the organiser, e.g. Mon-Fri for business meetups.
  if (!c.allowedWeekdays?.length) return slots;
  return slots.filter((s) => s.dates.every((d) => c.allowedWeekdays.includes(weekdayOf(d))));
}

function candidateSlotsAll(c) {
  const slots = [];
  const total = daysBetween(c.window.from, c.window.to);
  if (c.duration.unit === 'days') {
    const len = c.duration.value;
    for (let i = 0; i + len - 1 <= total; i++) {
      const startDate = addDays(c.window.from, i);
      const endDate = addDays(startDate, len - 1);
      const dates = Array.from({ length: len }, (_, k) => addDays(startDate, k));
      slots.push({ key: startDate, startDate, endDate, dates });
    }
  } else {
    const stepMin = 30;
    const durMin = Math.round(c.duration.value * 60);
    const [fh, fm] = c.dailyHours.from.split(':').map(Number);
    const [th, tm] = c.dailyHours.to.split(':').map(Number);
    const dayStart = fh * 60 + fm;
    const dayEnd = th * 60 + tm;
    for (let i = 0; i <= total && slots.length < MAX_CANDIDATES; i++) {
      const date = addDays(c.window.from, i);
      for (let m = dayStart; m + durMin <= dayEnd; m += stepMin) {
        const hhmm = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
        const startMs = localToUtc(date, hhmm, c.timezone);
        const endMs = startMs + durMin * 60_000;
        slots.push({ key: `${date}T${hhmm}`, startDate: date, endDate: localDateOf(endMs - 1, c.timezone), dates: [date], startMs, endMs, startTime: hhmm });
      }
    }
  }
  return slots;
}

/** Per-solve index: merged, sorted busy intervals and a busy-date set per participant. */
const indexCache = new WeakMap();
function busyIndex(p) {
  const k = p.constraints;
  if (!k) return null;
  let ix = indexCache.get(k);
  if (!ix) {
    const sorted = [...(k.busy || [])].sort((a, b) => a.start - b.start);
    const merged = [];
    for (const iv of sorted) {
      const last = merged[merged.length - 1];
      if (last && iv.start <= last.end) last.end = Math.max(last.end, iv.end);
      else merged.push({ start: iv.start, end: iv.end });
    }
    ix = { merged, dates: new Set(k.busyDates || []) };
    indexCache.set(k, ix);
  }
  return ix;
}

/** O(log n) overlap test on merged, sorted intervals. */
function overlapsAny(merged, s, e) {
  let lo = 0;
  let hi = merged.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (merged[mid].end <= s) lo = mid + 1; else hi = mid; }
  return lo < merged.length && merged[lo].start < e;
}

/** Is participant p free for slot? Unknown (no constraints yet) counts as free. */
export function isFree(p, slot, c) {
  const ix = busyIndex(p);
  if (!ix) return true;
  if (slot.dates.some((d) => ix.dates.has(d))) return false;
  if (c.duration.unit === 'days') {
    // A day counts as blocked if any busy block touches the "blocking hours" of that day.
    for (const d of slot.dates) {
      if (overlapsAny(ix.merged, localToUtc(d, c.blockingHours.from, c.timezone), localToUtc(d, c.blockingHours.to, c.timezone))) return false;
    }
    return true;
  }
  return !overlapsAny(ix.merged, slot.startMs, slot.endMs);
}

export function optionAcceptable(p, opt) {
  const k = p.constraints;
  if (!k || !opt) return { ok: true };
  if (k.budgetMaxPerPerson != null && opt.estCostPerPerson != null && opt.estCostPerPerson > k.budgetMaxPerPerson) return { ok: false, why: 'budget' };
  const tags = new Set(opt.tags || []);
  if ((k.dealbreakers || []).some((t) => tags.has(t))) return { ok: false, why: 'dealbreaker' };
  return { ok: true };
}

const WEEKEND = [5, 6, 0];

function dayTerm(p, slot, c) {
  const pref = p.constraints?.preferredWeekdays || [];
  if (pref.length) return slot.dates.filter((d) => pref.includes(weekdayOf(d))).length / slot.dates.length;
  if (c && c.kind === 'trip' && c.duration.value <= 4) return 0.7 + 0.3 * (slot.dates.filter((d) => WEEKEND.includes(weekdayOf(d))).length / slot.dates.length);
  return 1;
}

export function satisfaction(p, slot, opt, c = null) {
  const k = p.constraints || {};
  const tags = new Set(opt?.tags || []);
  const must = k.mustHaves || [];
  const covered = must.filter((t) => tags.has(t));
  const mustScore = must.length && opt ? covered.length / must.length : 1;
  const pref = k.preferredWeekdays || [];
  // Short trips without stated weekdays lean towards Fri-Sun (fewer days off); see dayTerm.
  const dayScore = slot.dates.length ? dayTerm(p, slot, c) : 1;
  let budgetScore = 1;
  if (k.budgetMaxPerPerson && opt?.estCostPerPerson != null) {
    budgetScore = 0.5 + 0.5 * Math.max(0, Math.min(1, 1 - opt.estCostPerPerson / k.budgetMaxPerPerson));
  }
  return { s: W_MUST * mustScore + W_DAYS * dayScore + W_BUDGET * budgetScore, covered, must, dayScore };
}

function penaltyFor(c, slot, opt) {
  // Feedback from earlier rounds: combos are down-weighted in proportion to how many people rejected them,
  // so a proposal that most of the group liked stays near the top while a unanimous "no" drops away.
  let f = 1;
  for (const r of c.rounds || []) {
    for (const prop of r.proposals) {
      const votes = Object.values(r.votes || {}).map((v) => v[prop.id]).filter(Boolean);
      const nos = votes.filter((v) => v.decision === 'no');
      if (!nos.length) continue;
      const share = nos.length / Math.max(1, prop.attendeeIds.length);
      const reasons = nos.map((v) => v.reason || 'other');
      const sameOpt = (prop.optionId || null) === (opt?.id || null);
      const dateClash = prop.startDate <= slot.endDate && slot.startDate <= prop.endDate;
      if (sameOpt && dateClash) f *= 1 - 0.65 * share;
      else if (sameOpt && reasons.some((x) => x === 'option' || x === 'budget')) f *= 1 - 0.5 * share;
      else if (dateClash && reasons.includes('dates')) f *= 1 - 0.5 * share;
    }
  }
  return f;
}

/**
 * Solve a coordination. Returns ranked, diverse proposals plus privacy-safe diagnostics.
 * @param {object} c coordination
 * @param {{max?:number}} opts
 */
export function solve(c, { max = 3 } = {}) {
  const people = c.participants;
  const n = people.length;
  const required = Math.min(c.minAttendance || n, n);
  const options = c.options.length ? c.options : [null];
  const slots = candidateSlots(c);
  const results = [];
  let bestAttendance = 0;
  const optStats = Object.fromEntries(options.map((o) => [o?.id || '_', { budget: 0, dealbreaker: 0 }]));
  for (const o of options) {
    for (const p of people) {
      const a = optionAcceptable(p, o);
      if (!a.ok) optStats[o?.id || '_'][a.why]++;
    }
  }
  const lastIdx = Math.max(1, slots.length - 1);
  // Precompute per (option, person): acceptability, must-have and budget terms. Per (slot, person): weekday term.
  const pre = options.map((opt) => people.map((p) => {
    const ok = optionAcceptable(p, opt).ok;
    const full = satisfaction(p, { dates: [] }, opt, null);
    return { ok, base: full.s - W_DAYS * full.dayScore }; // s without the weekday part
  }));
  const penalties = new Map();
  slots.forEach((slot, idx) => {
    const freeIdx = [];
    people.forEach((p, i) => { if (isFree(p, slot, c)) freeIdx.push(i); });
    bestAttendance = Math.max(bestAttendance, freeIdx.length);
    if (freeIdx.length < required) return;
    const day = people.map((p) => dayTerm(p, slot, c));
    options.forEach((opt, oi) => {
      const att = freeIdx.filter((i) => pre[oi][i].ok);
      if (att.length < required) return;
      let min = Infinity;
      let sum = 0;
      for (const i of att) { const v = pre[oi][i].base + W_DAYS * day[i]; if (v < min) min = v; sum += v; }
      const fairness = 0.6 * min + 0.4 * (sum / att.length);
      const key = `${oi}|${slot.startDate}|${slot.endDate}`;
      let pen = penalties.get(key);
      if (pen === undefined) { pen = penaltyFor(c, slot, opt); penalties.set(key, pen); }
      const score = (att.length / n) * fairness * pen + 0.01 * (1 - idx / lastIdx);
      results.push({ slot, opt, attIdx: att, score });
    });
  });
  results.sort((a, b) => b.score - a.score);

  // Diversity: avoid near-duplicate proposals (same option with overlapping dates).
  const picked = [];
  for (const r of results) {
    if (picked.length >= max) break;
    const dup = picked.some((p) => (p.opt?.id || null) === (r.opt?.id || null)
      && p.slot.startDate <= r.slot.endDate && r.slot.startDate <= p.slot.endDate);
    if (!dup) picked.push(r);
  }

  for (const r of picked) {
    r.attendees = r.attIdx.map((i) => people[i]);
    r.sats = r.attendees.map((p) => satisfaction(p, r.slot, r.opt, c));
  }
  const proposals = picked.map((r, i) => toProposal(c, r, i));
  const diagnostics = buildDiagnostics(c, { results, bestAttendance, required, optStats, slots });
  return { proposals, diagnostics };
}

function toProposal(c, r, i) {
  const n = c.participants.length;
  const pending = c.participants.filter((p) => !p.constraints).length;
  const reasons = [];
  reasons.push(r.attendees.length === n ? `All ${n} can make it` : `${r.attendees.length} of ${n} can make it`);
  if (r.opt?.estCostPerPerson != null) {
    const withBudget = r.attendees.filter((p) => p.constraints?.budgetMaxPerPerson != null).length;
    if (withBudget) reasons.push(`Within every stated budget (~${r.opt.estCostPerPerson} ${c.currency} p.p.)`);
  }
  const mustTotal = r.sats.reduce((a, s) => a + s.must.length, 0);
  if (mustTotal && r.opt) reasons.push(`Covers ${r.sats.reduce((a, s) => a + s.covered.length, 0)} of ${mustTotal} must-haves`);
  const prefCount = r.attendees.filter((p) => (p.constraints?.preferredWeekdays || []).length).length;
  if (prefCount) {
    const happy = r.sats.filter((s, k) => (r.attendees[k].constraints?.preferredWeekdays || []).length && s.dayScore === 1).length;
    reasons.push(`${happy} of ${prefCount} get their preferred days`);
  }
  if (pending) reasons.push(`${pending} not answered yet (assumed free)`);
  return {
    id: `r${(c.rounds?.length || 0) + 1}p${i + 1}`,
    startDate: r.slot.startDate,
    endDate: r.slot.endDate,
    startTime: r.slot.startTime || null,
    startMs: r.slot.startMs ?? null,
    endMs: r.slot.endMs ?? null,
    optionId: r.opt?.id || null,
    attendeeIds: r.attendees.map((p) => p.id),
    score: Math.round(r.score * 1000) / 1000,
    reasons,
  };
}

function buildDiagnostics(c, { results, bestAttendance, required, optStats, slots }) {
  const n = c.participants.length;
  const d = { candidateSlots: slots.length, feasibleCombinations: results.length, bestAttendance, required, suggestions: [] };
  if (results.length) return d;
  if (!slots.length) {
    d.suggestions.push('The date window is shorter than the planned duration. Extend the window or shorten the duration.');
    return d;
  }
  if (bestAttendance < required) {
    d.suggestions.push(`No date works for ${required} people; the best date fits ${bestAttendance} of ${n}.`);
    d.suggestions.push('Extend the date window, shorten the duration, or lower the minimum attendance.');
  } else {
    d.suggestions.push('Dates work, but no option is acceptable to enough people.');
  }
  for (const o of c.options) {
    const st = optStats[o.id];
    if (st.budget) d.suggestions.push(`"${o.title}" exceeds ${st.budget} budget(s). Add a cheaper option.`);
    if (st.dealbreaker) d.suggestions.push(`"${o.title}" hits ${st.dealbreaker} dealbreaker(s).`);
  }
  return d;
}

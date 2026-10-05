// Application service: the single entry point for REST, web UI and MCP.
// Handles auth (capability tokens, stored only as SHA-256 hashes), locking, calendar feeds and retention.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import * as M from './model.js';
import { busyFromIcs, toIcs } from '../calendar/ics.js';
import { fetchCalendarFeed } from '../calendar/fetch.js';
import { addDays, localToUtc } from './time.js';

const hash = (t) => createHash('sha256').update(String(t)).digest();
const newToken = () => randomBytes(24).toString('base64url');
export const RETENTION_DAYS = 30;

export class Service {
  /** @param {{store:any, baseUrl:string, fetchFeed?:Function, now?:()=>number}} deps */
  constructor({ store, baseUrl, fetchFeed = fetchCalendarFeed, now = () => Date.now() }) {
    this.store = store;
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.fetchFeed = fetchFeed;
    this.now = now;
  }

  links(c, token) {
    return {
      inviteUrl: `${this.baseUrl}/c/${c.id}/join#code=${c.inviteCode}`,
      personalUrl: token ? `${this.baseUrl}/c/${c.id}#t=${token}` : undefined,
      inviteCode: c.inviteCode,
      coordinationId: c.id,
    };
  }

  async load(id) {
    const c = await this.store.get(id);
    if (!c) throw new M.DomainError('not_found', 'Plan not found', 404);
    return c;
  }

  authenticate(c, token) {
    if (!token) throw new M.DomainError('unauthorized', 'Missing participant token', 401);
    const h = hash(token);
    const p = c.participants.find((x) => x.tokenHash && timingSafeEqual(Buffer.from(x.tokenHash, 'hex'), h));
    if (!p) throw new M.DomainError('unauthorized', 'Invalid participant token', 401);
    return p;
  }

  async create(input) {
    const { coordination: c, organizerId } = M.createCoordination(input, this.now());
    const token = newToken();
    c.participants[0].tokenHash = hash(token).toString('hex');
    await this.store.save(c);
    return { token, participantId: organizerId, links: this.links(c, token), view: M.viewFor(c, organizerId) };
  }

  async invite(id, code) {
    const c = await this.load(id);
    this.checkCode(c, code);
    return M.publicInviteView(c);
  }

  checkCode(c, code) {
    const a = Buffer.from(String(code || ''));
    const b = Buffer.from(c.inviteCode);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new M.DomainError('unauthorized', 'Invalid invite code', 401);
  }

  async join(id, code, { name, agent } = {}) {
    return this.store.withLock(id, async () => {
      const c = await this.load(id);
      this.checkCode(c, code);
      const p = M.joinCoordination(c, { name, agent }, this.now());
      const token = newToken();
      p.tokenHash = hash(token).toString('hex');
      await this.store.save(c);
      return { token, participantId: p.id, links: this.links(c, token), view: M.viewFor(c, p.id) };
    });
  }

  async view(id, token) {
    const c = await this.load(id);
    const p = this.authenticate(c, token);
    return M.viewFor(c, p.id);
  }

  /** Mutating command wrapper: lock, load, auth, run, save, return fresh view. */
  async mutate(id, token, fn) {
    return this.store.withLock(id, async () => {
      const c = await this.load(id);
      const p = this.authenticate(c, token);
      const result = await fn(c, p);
      await this.store.save(c);
      return { result, view: M.viewFor(c, p.id) };
    });
  }

  async submitConstraints(id, token, input = {}) {
    // Fetch the calendar feed outside the lock (network), then apply atomically.
    let busyFromFeed = [];
    if (input.icsUrl) {
      const c0 = await this.load(id);
      this.authenticate(c0, token);
      const from = localToUtc(c0.window.from, '00:00', c0.timezone);
      const to = localToUtc(addDays(c0.window.to, 1), '00:00', c0.timezone);
      let text;
      try {
        text = await this.fetchFeed(input.icsUrl);
      } catch (e) {
        throw new M.DomainError('calendar_feed_error', `Could not read the calendar link: ${e.message}`, 422);
      }
      try {
        busyFromFeed = busyFromIcs(text, from, to, c0.timezone);
      } catch (e) {
        throw new M.DomainError('calendar_feed_error', `Calendar link is not a valid iCalendar feed: ${e.message}`, 422);
      }
    }
    const { icsUrl, ...rest } = input; // the URL itself is never stored
    return this.mutate(id, token, (c, p) => {
      const round = M.setConstraints(c, p.id, { ...rest, icsUrl: icsUrl ? 'provided' : undefined }, { busyFromFeed }, this.now());
      return { busyBlocksFromCalendar: busyFromFeed.length, autoProposed: Boolean(round) };
    });
  }

  propose(id, token) { return this.mutate(id, token, (c, p) => M.propose(c, p.id, this.now())); }
  vote(id, token, input) { return this.mutate(id, token, (c, p) => M.vote(c, p.id, input, this.now())); }
  finalize(id, token, proposalId) { return this.mutate(id, token, (c, p) => M.finalize(c, p.id, proposalId, this.now())); }
  reopen(id, token) { return this.mutate(id, token, (c, p) => M.reopen(c, p.id, this.now())); }
  cancel(id, token) { return this.mutate(id, token, (c, p) => M.cancel(c, p.id, this.now())); }
  removeParticipant(id, token, targetId) { return this.mutate(id, token, (c, p) => M.removeParticipant(c, p.id, targetId, this.now())); }
  updateTask(id, token, taskId, patch) { return this.mutate(id, token, (c, p) => M.updateTask(c, p.id, taskId, patch, this.now())); }

  async calendarIcs(id, token) {
    const c = await this.load(id);
    this.authenticate(c, token);
    if (!c.agreed) throw new M.DomainError('wrong_state', 'No agreed plan yet', 409);
    const a = c.agreed;
    const opt = c.options.find((o) => o.id === a.optionId);
    const names = c.participants.filter((p) => a.attendeeIds.includes(p.id)).map((p) => p.name).join(', ');
    const description = `Agreed via Rendezvous. With: ${names}.${opt?.url ? ` ${opt.url}` : ''}`;
    const base = { uid: `${c.id}@rendezvous`, title: opt ? `${c.title}: ${opt.title}` : c.title, description, location: opt?.location || opt?.title || '' };
    return a.startMs
      ? toIcs({ ...base, startMs: a.startMs, endMs: a.endMs })
      : toIcs({ ...base, startDate: a.startDate, endDateExclusive: addDays(a.endDate, 1) });
  }

  /** Data minimisation: drop calendar data RETENTION_DAYS after the plan window ends; delete stale plans after 180 days. */
  async purge() {
    const now = this.now();
    let scrubbed = 0;
    let deleted = 0;
    for (const id of await this.store.ids()) {
      await this.store.withLock(id, async () => {
        const c = await this.store.get(id);
        if (!c) return;
        const endMs = localToUtc(addDays(c.window.to, 1), '00:00', c.timezone);
        if (now - endMs > 180 * 86_400_000) { await this.store.delete(id); deleted++; return; }
        if (now - endMs > RETENTION_DAYS * 86_400_000 && c.participants.some((p) => p.constraints?.busy?.length || p.constraints?.busyDates?.length)) {
          for (const p of c.participants) if (p.constraints) { p.constraints.busy = []; p.constraints.busyDates = []; }
          await this.store.save(c);
          scrubbed++;
        }
      });
    }
    return { scrubbed, deleted };
  }
}

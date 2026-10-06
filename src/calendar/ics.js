// Minimal, dependency-free iCalendar (RFC 5545) reader that extracts FREE/BUSY only.
// Event titles, descriptions, attendees and locations are ignored on purpose (privacy by design).
import { localToUtc } from '../domain/time.js';

const MAX_OCCURRENCES = 5000;
const DAY = 86_400_000;
const WEEKDAYS = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

function unfold(text) {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '');
}

function parseLine(line) {
  const idx = line.indexOf(':');
  if (idx < 0) return null;
  const left = line.slice(0, idx);
  const value = line.slice(idx + 1);
  const [name, ...paramParts] = left.split(';');
  const params = {};
  for (const p of paramParts) {
    const eq = p.indexOf('=');
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '');
  }
  return { name: name.toUpperCase(), params, value: value.trim() };
}

/** Parse DATE or DATE-TIME value into { ms, allDay } */
export function parseIcsDate(value, params = {}, defaultTz = 'UTC') {
  if (params.VALUE === 'DATE' || /^\d{8}$/.test(value)) {
    const d = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
    return { ms: safeLocal(d, '00:00', params.TZID || defaultTz), allDay: true };
  }
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  if (z) return { ms: Date.UTC(+y, +mo - 1, +d, +h, +mi, +s), allDay: false };
  return { ms: safeLocal(`${y}-${mo}-${d}`, `${h}:${mi}`, params.TZID || defaultTz) + (+s) * 1000, allDay: false };
}

function safeLocal(date, time, tz) {
  try {
    return localToUtc(date, time, tz);
  } catch {
    return localToUtc(date, time, 'UTC'); // unknown Windows-style TZID: fall back to UTC
  }
}

export function parseDuration(v) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v || '');
  if (!m) return null;
  const sign = m[1] === '-' ? -1 : 1;
  const n = (i) => +(m[i] || 0);
  return sign * ((n(2) * 7 + n(3)) * DAY + n(4) * 3_600_000 + n(5) * 60_000 + n(6) * 1000);
}

function parseRRule(v) {
  const r = {};
  for (const part of v.split(';')) {
    const [k, val] = part.split('=');
    if (k) r[k.toUpperCase()] = val;
  }
  return r;
}

function expand(ev, rangeStart, rangeEnd) {
  const dur = ev.end - ev.start;
  if (!ev.rrule) return [{ start: ev.start, end: ev.end }];
  const r = parseRRule(ev.rrule);
  const interval = Math.max(1, parseInt(r.INTERVAL || '1', 10));
  const count = r.COUNT ? parseInt(r.COUNT, 10) : Infinity;
  const until = r.UNTIL ? parseIcsDate(r.UNTIL)?.ms ?? Infinity : Infinity;
  const byDay = r.BYDAY ? r.BYDAY.split(',').map((x) => WEEKDAYS[x.slice(-2)]).filter((x) => x !== undefined) : null;
  const out = [];
  let n = 0;
  const push = (t) => {
    n++;
    if (ev.exdates.has(t)) return;
    if (t + dur > rangeStart && t < rangeEnd) out.push({ start: t, end: t + dur });
  };
  if (r.FREQ === 'DAILY' || r.FREQ === 'WEEKLY') {
    const startDow = new Date(ev.start).getUTCDay();
    for (let i = 0; n < count && out.length < MAX_OCCURRENCES; i++) {
      const t = ev.start + i * DAY; // wall-clock drift across DST is tolerated (busy granularity is coarse)
      if (t > until || t >= rangeEnd) break;
      let match;
      if (r.FREQ === 'DAILY') match = i % interval === 0;
      else {
        const dow = new Date(t).getUTCDay();
        match = Math.floor(i / 7) % interval === 0 && (byDay ? byDay.includes(dow) : dow === startDow);
      }
      if (match) push(t);
    }
  } else if (r.FREQ === 'MONTHLY' || r.FREQ === 'YEARLY') {
    const base = new Date(ev.start);
    for (let i = 0; n < count && i < 1200; i++) {
      const d = new Date(base);
      if (r.FREQ === 'MONTHLY') d.setUTCMonth(base.getUTCMonth() + i * interval);
      else d.setUTCFullYear(base.getUTCFullYear() + i * interval);
      const t = d.getTime();
      if (t > until || t >= rangeEnd) break;
      push(t);
    }
  } else {
    out.push({ start: ev.start, end: ev.end });
  }
  return out;
}

/**
 * Extract busy intervals from ICS text within [rangeStart, rangeEnd).
 * TRANSP:TRANSPARENT and STATUS:CANCELLED events are treated as free.
 * Supports VEVENT (incl. DAILY/WEEKLY/MONTHLY/YEARLY RRULE, EXDATE) and VFREEBUSY.
 * @returns {{start:number,end:number}[]}
 */
export function busyFromIcs(text, rangeStart, rangeEnd, defaultTz = 'UTC') {
  if (typeof text !== 'string' || !text.includes('BEGIN:VCALENDAR')) throw new Error('Not an iCalendar document');
  const lines = unfold(text).split('\n');
  const events = [];
  const busy = [];
  let cur = null;
  let inFb = false;
  let calTz = defaultTz;
  for (const raw of lines) {
    const line = parseLine(raw);
    if (!line) continue;
    if (line.name === 'X-WR-TIMEZONE' && line.value) calTz = line.value;
    if (line.name === 'BEGIN' && line.value === 'VEVENT') { cur = { exdates: new Set(), transparent: false, cancelled: false }; continue; }
    if (line.name === 'BEGIN' && line.value === 'VFREEBUSY') { inFb = true; continue; }
    if (line.name === 'END' && line.value === 'VFREEBUSY') { inFb = false; continue; }
    if (inFb && line.name === 'FREEBUSY' && (!line.params.FBTYPE || line.params.FBTYPE.startsWith('BUSY'))) {
      for (const period of line.value.split(',')) {
        const [a, b] = period.split('/');
        const s = parseIcsDate(a, {}, calTz);
        if (!s || !b) continue;
        const e = /^[+-]?P/.test(b) ? { ms: s.ms + (parseDuration(b) || 0) } : parseIcsDate(b, {}, calTz);
        if (e && e.ms > s.ms) busy.push({ start: s.ms, end: e.ms });
      }
      continue;
    }
    if (!cur) continue;
    if (line.name === 'END' && line.value === 'VEVENT') {
      if (cur.start !== undefined && !cur.transparent && !cur.cancelled) {
        if (cur.end === undefined) cur.end = cur.durationMs != null ? cur.start + cur.durationMs : cur.start + (cur.allDay ? DAY : 0);
        if (cur.end > cur.start) events.push(cur);
      }
      cur = null;
      continue;
    }
    switch (line.name) {
      case 'DTSTART': { const p = parseIcsDate(line.value, line.params, calTz); if (p) { cur.start = p.ms; cur.allDay = p.allDay; } break; }
      case 'DTEND': { const p = parseIcsDate(line.value, line.params, calTz); if (p) cur.end = p.ms; break; }
      case 'DURATION': cur.durationMs = parseDuration(line.value); break;
      case 'RRULE': cur.rrule = line.value; break;
      case 'EXDATE': for (const v of line.value.split(',')) { const p = parseIcsDate(v, line.params, calTz); if (p) cur.exdates.add(p.ms); } break;
      case 'TRANSP': cur.transparent = line.value.toUpperCase() === 'TRANSPARENT'; break;
      case 'STATUS': cur.cancelled = line.value.toUpperCase() === 'CANCELLED'; break;
      default: break;
    }
  }
  for (const ev of events) busy.push(...expand(ev, rangeStart, rangeEnd));
  return mergeIntervals(
    busy.filter((b) => b.end > rangeStart && b.start < rangeEnd)
      .map((b) => ({ start: Math.max(b.start, rangeStart), end: Math.min(b.end, rangeEnd) })),
  );
}

export function mergeIntervals(list) {
  const s = [...list].sort((a, b) => a.start - b.start);
  const out = [];
  for (const iv of s) {
    const last = out[out.length - 1];
    if (last && iv.start <= last.end) last.end = Math.max(last.end, iv.end);
    else out.push({ start: iv.start, end: iv.end });
  }
  return out;
}

/** Serialize one all-day or timed event as ICS (used for the agreed plan). */
export function toIcs({ uid, title, description = '', location = '', startDate, endDateExclusive, startMs, endMs }) {
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const fmt = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rendezvous//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${uid}`, `DTSTAMP:${fmt(Date.now())}`];
  if (startDate) lines.push(`DTSTART;VALUE=DATE:${startDate.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${endDateExclusive.replace(/-/g, '')}`);
  else lines.push(`DTSTART:${fmt(startMs)}`, `DTEND:${fmt(endMs)}`);
  lines.push(`SUMMARY:${esc(title)}`);
  if (description) lines.push(`DESCRIPTION:${esc(description)}`);
  if (location) lines.push(`LOCATION:${esc(location)}`);
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

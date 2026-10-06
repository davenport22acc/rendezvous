import { test } from 'node:test';
import assert from 'node:assert/strict';
import { busyFromIcs, mergeIntervals, toIcs, parseDuration } from '../../src/calendar/ics.js';

const range = [Date.parse('2026-11-01T00:00:00Z'), Date.parse('2026-12-01T00:00:00Z')];
const cal = (body) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nX-WR-TIMEZONE:Europe/Vienna\r\n${body}\r\nEND:VCALENDAR\r\n`;

test('timed event with TZID becomes a UTC busy block, title is ignored', () => {
  const b = busyFromIcs(cal('BEGIN:VEVENT\r\nSUMMARY:Secret board meeting\r\nDTSTART;TZID=Europe/Vienna:20261110T090000\r\nDTEND;TZID=Europe/Vienna:20261110T110000\r\nEND:VEVENT'), ...range);
  assert.deepEqual(b, [{ start: Date.parse('2026-11-10T08:00:00Z'), end: Date.parse('2026-11-10T10:00:00Z') }]);
  assert.ok(!JSON.stringify(b).includes('Secret'));
});

test('all-day event blocks the local day', () => {
  const b = busyFromIcs(cal('BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20261112\r\nDTEND;VALUE=DATE:20261113\r\nEND:VEVENT'), ...range);
  assert.equal(b.length, 1);
  assert.equal(new Date(b[0].start).toISOString(), '2026-11-11T23:00:00.000Z');
});

test('transparent and cancelled events are free', () => {
  const b = busyFromIcs(cal('BEGIN:VEVENT\r\nDTSTART:20261110T090000Z\r\nDTEND:20261110T100000Z\r\nTRANSP:TRANSPARENT\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:20261111T090000Z\r\nDTEND:20261111T100000Z\r\nSTATUS:CANCELLED\r\nEND:VEVENT'), ...range);
  assert.deepEqual(b, []);
});

test('weekly RRULE with BYDAY, COUNT and EXDATE', () => {
  const b = busyFromIcs(cal('BEGIN:VEVENT\r\nDTSTART:20261102T170000Z\r\nDTEND:20261102T180000Z\r\nRRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4\r\nEXDATE:20261104T170000Z\r\nEND:VEVENT'), ...range);
  assert.deepEqual(b.map((x) => new Date(x.start).toISOString().slice(0, 10)), ['2026-11-02', '2026-11-09', '2026-11-11']);
});

test('daily RRULE with UNTIL and DURATION', () => {
  const b = busyFromIcs(cal('BEGIN:VEVENT\r\nDTSTART:20261120T060000Z\r\nDURATION:PT30M\r\nRRULE:FREQ=DAILY;UNTIL=20261122T235959Z\r\nEND:VEVENT'), ...range);
  assert.equal(b.length, 3);
  assert.equal(b[0].end - b[0].start, 30 * 60_000);
});

test('VFREEBUSY periods are read', () => {
  const b = busyFromIcs(cal('BEGIN:VFREEBUSY\r\nFREEBUSY;FBTYPE=BUSY:20261105T100000Z/20261105T120000Z,20261106T100000Z/PT1H\r\nFREEBUSY;FBTYPE=FREE:20261107T100000Z/20261107T120000Z\r\nEND:VFREEBUSY'), ...range);
  assert.equal(b.length, 2);
});

test('folded lines and events outside range are handled', () => {
  const b = busyFromIcs(cal('BEGIN:VEVENT\r\nSUMMARY:Long\r\n  folded title\r\nDTSTART:20250101T100000Z\r\nDTEND:20250101T110000Z\r\nEND:VEVENT'), ...range);
  assert.deepEqual(b, []);
});

test('rejects non-calendar input', () => {
  assert.throws(() => busyFromIcs('<html>login</html>', ...range), /iCalendar/);
});

test('mergeIntervals merges overlaps', () => {
  assert.deepEqual(mergeIntervals([{ start: 5, end: 9 }, { start: 1, end: 3 }, { start: 2, end: 6 }]), [{ start: 1, end: 9 }]);
});

test('parseDuration', () => {
  assert.equal(parseDuration('P1DT2H'), 26 * 3_600_000);
  assert.equal(parseDuration('P1W'), 7 * 86_400_000);
});

test('toIcs writes an all-day event that round-trips', () => {
  const ics = toIcs({ uid: 'x@y', title: 'Trip, Lisbon', startDate: '2026-11-13', endDateExclusive: '2026-11-16' });
  assert.match(ics, /SUMMARY:Trip\\, Lisbon/);
  const b = busyFromIcs(ics, ...range, 'Europe/Vienna');
  assert.equal(b.length, 1);
});

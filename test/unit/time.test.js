import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localToUtc, localDateOf, addDays, daysBetween, weekdayOf, isDateStr, isValidTimeZone } from '../../src/domain/time.js';

test('localToUtc handles CET and CEST (DST) in Vienna', () => {
  assert.equal(new Date(localToUtc('2026-01-15', '10:00', 'Europe/Vienna')).toISOString(), '2026-01-15T09:00:00.000Z');
  assert.equal(new Date(localToUtc('2026-07-15', '10:00', 'Europe/Vienna')).toISOString(), '2026-07-15T08:00:00.000Z');
});

test('localToUtc across the DST switch day (29 Mar 2026)', () => {
  assert.equal(new Date(localToUtc('2026-03-29', '12:00', 'Europe/Vienna')).toISOString(), '2026-03-29T10:00:00.000Z');
});

test('localDateOf returns the local calendar date', () => {
  assert.equal(localDateOf(Date.parse('2026-06-30T22:30:00Z'), 'Europe/Vienna'), '2026-07-01');
  assert.equal(localDateOf(Date.parse('2026-06-30T22:30:00Z'), 'America/New_York'), '2026-06-30');
});

test('date arithmetic', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(daysBetween('2026-02-27', '2026-03-02'), 3);
  assert.equal(weekdayOf('2026-10-05'), 1); // Monday
});

test('validators', () => {
  assert.ok(isDateStr('2026-02-28'));
  assert.ok(!isDateStr('2026-02-30'));
  assert.ok(!isDateStr('05.10.2026'));
  assert.ok(isValidTimeZone('Europe/Vienna'));
  assert.ok(!isValidTimeZone('Mars/Olympus'));
});

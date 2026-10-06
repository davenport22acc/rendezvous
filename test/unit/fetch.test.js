import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPrivateIp, normalizeFeedUrl, fetchCalendarFeed } from '../../src/calendar/fetch.js';

test('private and special IP ranges are detected', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '::1', 'fd00::1', '::ffff:127.0.0.1']) assert.ok(isPrivateIp(ip), ip);
  for (const ip of ['8.8.8.8', '142.250.1.1', '2a00:1450::1']) assert.ok(!isPrivateIp(ip), ip);
});

test('only https/webcal URLs without credentials', () => {
  assert.equal(normalizeFeedUrl('webcal://example.com/a.ics').href, 'https://example.com/a.ics');
  assert.throws(() => normalizeFeedUrl('http://example.com/a.ics'), /https/);
  assert.throws(() => normalizeFeedUrl('file:///etc/passwd'), /https/);
  assert.throws(() => normalizeFeedUrl('https://u:p@example.com/a.ics'), /Credentials/);
});

test('SSRF: IP-literal private hosts are rejected before any request', async () => {
  let called = false;
  await assert.rejects(fetchCalendarFeed('https://169.254.169.254/latest', { fetchImpl: async () => { called = true; } }), /not publicly reachable/);
  assert.equal(called, false);
});

test('redirect to a private address is rejected', async () => {
  const fetchImpl = async () => new Response(null, { status: 302, headers: { location: 'https://127.0.0.1/x.ics' } });
  await assert.rejects(fetchCalendarFeed('https://8.8.8.8/cal.ics', { fetchImpl }), /not publicly reachable/);
});

test('size limit is enforced while streaming', async () => {
  const big = 'x'.repeat(4 * 1024 * 1024);
  const fetchImpl = async () => new Response(big, { status: 200 });
  await assert.rejects(fetchCalendarFeed('https://8.8.8.8/cal.ics', { fetchImpl }), /too large/);
});

test('returns body text on success', async () => {
  const fetchImpl = async () => new Response('BEGIN:VCALENDAR\nEND:VCALENDAR', { status: 200 });
  assert.match(await fetchCalendarFeed('https://8.8.8.8/cal.ics', { fetchImpl }), /VCALENDAR/);
});

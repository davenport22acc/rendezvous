// Fetches a user-supplied calendar feed (ICS URL) with SSRF protection.
// Only https (or webcal, rewritten to https), public IPs, max 3 MB, 8 s timeout, max 3 redirects.
import { lookup } from 'node:dns/promises';
import net from 'node:net';

const MAX_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 8000;

export function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
}

export function normalizeFeedUrl(raw) {
  let s = String(raw || '').trim();
  if (s.startsWith('webcal://')) s = 'https://' + s.slice(9);
  const u = new URL(s);
  if (u.protocol !== 'https:') throw new Error('Only https:// or webcal:// calendar links are allowed');
  if (u.username || u.password) throw new Error('Credentials in URL are not allowed');
  return u;
}

async function assertPublicHost(hostname, allowPrivate) {
  if (allowPrivate) return;
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error('Calendar host is not publicly reachable');
    return;
  }
  const addrs = await lookup(hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error('Calendar host is not publicly reachable');
}

export async function fetchCalendarFeed(raw, { allowPrivate = process.env.RDV_ALLOW_PRIVATE_FEEDS === '1', fetchImpl = fetch } = {}) {
  let url = normalizeFeedUrl(raw);
  if (allowPrivate && url.protocol !== 'https:') url = new URL(url);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublicHost(url.hostname, allowPrivate);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    let res;
    try {
      res = await fetchImpl(url, { redirect: 'manual', signal: ctrl.signal, headers: { accept: 'text/calendar, */*' } });
    } finally {
      clearTimeout(timer);
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = normalizeFeedUrl(new URL(res.headers.get('location'), url).toString());
      continue;
    }
    if (!res.ok) throw new Error(`Calendar link returned HTTP ${res.status}`);
    const len = Number(res.headers.get('content-length') || 0);
    if (len > MAX_BYTES) throw new Error('Calendar feed too large');
    const reader = res.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BYTES) { ctrl.abort(); throw new Error('Calendar feed too large'); }
      chunks.push(value);
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  throw new Error('Too many redirects');
}

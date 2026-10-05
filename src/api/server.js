// HTTP layer (node:http, no framework): REST API, MCP Streamable HTTP endpoint, static web app.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { buildMcpServer } from '../mcp/tools.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(here, '..', 'web');
const ROOT = path.join(here, '..', '..');
const MAX_BODY = 1_000_000;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.yaml': 'text/yaml; charset=utf-8', '.webmanifest': 'application/manifest+json' };

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
};

class RateLimiter {
  constructor(limit, windowMs) { this.limit = limit; this.windowMs = windowMs; this.hits = new Map(); }
  allow(key, now = Date.now()) {
    const e = this.hits.get(key);
    if (!e || now - e.start > this.windowMs) { this.hits.set(key, { start: now, n: 1 }); if (this.hits.size > 50_000) this.hits.clear(); return true; }
    e.n += 1;
    return e.n <= this.limit;
  }
}

function send(res, status, body, headers = {}) {
  const isStr = typeof body === 'string' || Buffer.isBuffer(body);
  res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': isStr ? 'text/plain; charset=utf-8' : 'application/json', 'Cache-Control': 'no-store', ...headers });
  res.end(isStr ? body : JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const ch of req) {
    size += ch.length;
    if (size > MAX_BODY) throw Object.assign(new Error('Request body too large'), { status: 413, code: 'too_large' });
    chunks.push(ch);
  }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw Object.assign(new Error('Invalid JSON'), { status: 400, code: 'invalid_json' }); }
}

function bearer(req, url) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7).trim();
  return url.searchParams.get('t');
}

async function serveFile(res, file, cache = 'no-cache') {
  try {
    const data = await readFile(file);
    send(res, 200, data, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': cache });
  } catch {
    send(res, 404, { error: 'not_found', message: 'Not found' });
  }
}

export function agentCard(baseUrl) {
  return {
    protocolVersion: '0.3.0',
    name: 'Rendezvous',
    description: 'Neutral coordination service: personal agents from any vendor submit availability and preferences, Rendezvous proposes fair options, collects votes and produces a booking task list.',
    url: `${baseUrl}/mcp`,
    preferredTransport: 'MCP-STREAMABLE-HTTP',
    version: '0.1.0',
    documentationUrl: `${baseUrl}/docs`,
    capabilities: { streaming: false, pushNotifications: false },
    defaultInputModes: ['application/json'],
    defaultOutputModes: ['application/json'],
    skills: [
      { id: 'create_plan', name: 'Create group plan', description: 'Start a trip or meetup coordination and get an invite link', tags: ['scheduling', 'group', 'travel'] },
      { id: 'negotiate', name: 'Negotiate dates and options', description: 'Submit free/busy and preferences, receive fair proposals, vote', tags: ['negotiation', 'calendar'] },
      { id: 'execute', name: 'Execution plan', description: 'Booking tasks with owners and deep links after agreement', tags: ['booking'] },
    ],
  };
}

const escHtml = (v) => String(v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/** Client IP for rate limiting. Behind a reverse proxy set RDV_TRUST_PROXY=1, otherwise all users share one bucket. */
export function clientIp(req, trustProxy = process.env.RDV_TRUST_PROXY === '1') {
  if (trustProxy) {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',').map((x) => x.trim()).filter(Boolean);
    if (xff.length) return xff[xff.length - 1]; // the address seen by our proxy (last hop), not client-controlled entries
  }
  return req.socket.remoteAddress;
}

export function createServer({ service, baseUrl }) {
  // Invite pages get Open Graph tags so WhatsApp, Teams, iMessage show a rich preview.
  // Only public invite info is used (title, organiser, window); never constraints or names of others.
  const servePlanPage = async (res, p) => {
    let html = await readFile(path.join(WEB, 'plan.html'), 'utf8');
    const id = p.split('/')[2];
    if (/\/join\/?$/.test(p)) {
      let c = null;
      try { c = await service.store.get(id); } catch { c = null; }
      if (c && c.status !== 'cancelled') {
        const org = c.participants.find((x) => x.role === 'organizer')?.name || 'Someone';
        const len = c.duration.unit === 'days' ? `${c.duration.value} days` : `${c.duration.value} hours`;
        const title = `${org} invites you: ${c.title}`;
        const desc = `${len} between ${c.window.from} and ${c.window.to}. Tap to say when you can and what matters to you. Nobody sees your calendar.`;
        const tags = [
          ['og:title', title], ['og:description', desc], ['og:type', 'website'], ['og:site_name', 'Rendezvous'],
          ['og:image', `${baseUrl}/static/og.png`],
        ].map(([k, v]) => `<meta property="${k}" content="${escHtml(v)}">`).join('\n');
        html = html.replace('<title>Rendezvous plan</title>', `<title>${escHtml(title)}</title>\n${tags}\n<meta name="description" content="${escHtml(desc)}">`);
      }
    }
    send(res, 200, html, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  };

  const general = new RateLimiter(Number(process.env.RDV_RATE_LIMIT || 300), 60_000);
  const creates = new RateLimiter(Number(process.env.RDV_CREATE_LIMIT || 30), 3_600_000);

  const api = async (req, res, url) => {
    const parts = url.pathname.split('/').filter(Boolean); // ['api','c',id,...]
    const m = req.method;
    if (parts.length === 2 && parts[1] === 'c' && m === 'POST') {
      if (!creates.allow(clientIp(req))) return send(res, 429, { error: 'rate_limited', message: 'Too many plans created, try later' });
      const r = await service.create(await readJson(req));
      return send(res, 201, r);
    }
    if (parts[1] !== 'c' || !parts[2]) return send(res, 404, { error: 'not_found', message: 'Unknown endpoint' });
    const id = parts[2];
    const sub = parts.slice(3).join('/');
    const tok = () => bearer(req, url);
    const body = () => readJson(req);
    if (sub === 'invite' && m === 'POST') return send(res, 200, await service.invite(id, (await body()).code));
    if (sub === 'join' && m === 'POST') { const b = await body(); return send(res, 201, await service.join(id, b.code, b)); }
    if (sub === '' && m === 'GET') return send(res, 200, await service.view(id, tok()));
    if (sub === 'constraints' && m === 'PUT') return send(res, 200, await service.submitConstraints(id, tok(), await body()));
    if (sub === 'propose' && m === 'POST') return send(res, 200, await service.propose(id, tok()));
    if (sub === 'vote' && m === 'POST') return send(res, 200, await service.vote(id, tok(), await body()));
    if (sub === 'finalize' && m === 'POST') return send(res, 200, await service.finalize(id, tok(), (await body()).proposalId));
    if (sub === 'reopen' && m === 'POST') return send(res, 200, await service.reopen(id, tok()));
    if (sub === 'cancel' && m === 'POST') return send(res, 200, await service.cancel(id, tok()));
    if (parts[3] === 'participants' && parts[4] && m === 'DELETE') return send(res, 200, await service.removeParticipant(id, tok(), parts[4]));
    if (parts[3] === 'tasks' && parts[4] && m === 'PATCH') return send(res, 200, await service.updateTask(id, tok(), parts[4], await body()));
    if (sub === 'calendar.ics' && m === 'GET') {
      const ics = await service.calendarIcs(id, tok());
      return send(res, 200, ics, { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="rendezvous.ics"' });
    }
    return send(res, 404, { error: 'not_found', message: 'Unknown endpoint' });
  };

  const mcp = async (req, res) => {
    // Stateless Streamable HTTP: a fresh server+transport per request; all state lives in the store.
    if (req.method !== 'POST') return send(res, 405, { jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed (stateless server, use POST)' }, id: null });
    const body = await readJson(req);
    const server = buildMcpServer(service);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => { transport.close(); server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  };

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (!general.allow(clientIp(req))) return send(res, 429, { error: 'rate_limited', message: 'Slow down' });
      const p = url.pathname;
      if (p === '/health') return send(res, 200, { ok: true, version: '0.1.0' });
      if (p === '/mcp') return await mcp(req, res);
      if (p.startsWith('/api/')) return await api(req, res, url);
      if (p === '/.well-known/agent-card.json' || p === '/.well-known/agent.json') return send(res, 200, agentCard(baseUrl));
      if (p === '/openapi.yaml') return serveFile(res, path.join(ROOT, 'docs', '03-architecture', 'openapi.yaml'));
      if (p === '/' ) return serveFile(res, path.join(WEB, 'index.html'));
      if (p === '/docs' || p === '/connect') return serveFile(res, path.join(WEB, 'connect.html'));
      if (/^\/c\/[A-Za-z0-9_-]+(\/join)?\/?$/.test(p)) return servePlanPage(res, p);
      if (p.startsWith('/static/')) {
        const f = path.normalize(path.join(WEB, p.slice('/static/'.length)));
        if (!f.startsWith(WEB)) return send(res, 404, 'Not found');
        return serveFile(res, f, 'public, max-age=300');
      }
      return send(res, 404, { error: 'not_found', message: 'Not found' });
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error(e);
      if (!res.headersSent) send(res, status, { error: e.code || 'server_error', message: status >= 500 ? 'Internal error' : e.message });
    }
  });
}

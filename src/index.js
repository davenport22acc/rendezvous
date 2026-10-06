#!/usr/bin/env node
// Rendezvous entry point. Config via env:
//   PORT (default 8787), PUBLIC_URL (default http://localhost:PORT), DATA_DIR (default ./data)
import path from 'node:path';
import { FileStore } from './store/fileStore.js';
import { Service } from './domain/service.js';
import { createServer } from './api/server.js';

const port = Number(process.env.PORT || 8787);
const baseUrl = process.env.PUBLIC_URL || `http://localhost:${port}`;
const dataDir = process.env.DATA_DIR || path.join(process.cwd(), 'data');

const service = new Service({ store: new FileStore(dataDir), baseUrl });
const server = createServer({ service, baseUrl });

server.listen(port, () => {
  console.log(`Rendezvous listening on ${baseUrl}`);
  console.log(`  Web app:      ${baseUrl}/`);
  console.log(`  MCP endpoint: ${baseUrl}/mcp`);
  console.log(`  Agent card:   ${baseUrl}/.well-known/agent-card.json`);
});

// Retention job: scrub calendar data 30 days after a plan window, delete plans after 180 days.
const purge = () => service.purge().then((r) => (r.scrubbed || r.deleted) && console.log('retention', r)).catch((e) => console.error('purge failed', e));
setTimeout(purge, 5_000).unref();
setInterval(purge, 6 * 3_600_000).unref();

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));

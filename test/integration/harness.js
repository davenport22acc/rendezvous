import { MemoryStore } from '../../src/store/fileStore.js';
import { Service } from '../../src/domain/service.js';
import { createServer } from '../../src/api/server.js';

export async function startServer({ fetchFeed } = {}) {
  const store = new MemoryStore();
  let baseUrl = 'http://localhost';
  const service = new Service({ store, baseUrl, fetchFeed });
  const server = createServer({ service, baseUrl });
  await new Promise((r) => server.listen(0, r));
  baseUrl = `http://localhost:${server.address().port}`;
  service.baseUrl = baseUrl;
  const api = async (method, path, { token, body } = {}) => {
    const res = await fetch(baseUrl + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json, headers: res.headers };
  };
  return { baseUrl, api, service, store, close: () => new Promise((r) => server.close(r)) };
}

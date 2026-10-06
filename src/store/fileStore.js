// Persistence: one JSON document per coordination, atomic writes (tmp + rename),
// in-process mutex per coordination id. Swap for Postgres when running more than one instance.
import { mkdir, readFile, writeFile, rename, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';

const ID_RE = /^[A-Za-z0-9_-]{6,32}$/;

export class FileStore {
  constructor(dir) {
    this.dir = dir;
    this.locks = new Map();
    this.ready = mkdir(dir, { recursive: true });
  }

  file(id) {
    if (!ID_RE.test(id)) throw Object.assign(new Error('Invalid id'), { status: 404, code: 'not_found' });
    return path.join(this.dir, `${id}.json`);
  }

  async get(id) {
    await this.ready;
    try {
      return JSON.parse(await readFile(this.file(id), 'utf8'));
    } catch (e) {
      if (e.code === 'ENOENT') return null;
      throw e;
    }
  }

  async save(c) {
    await this.ready;
    const f = this.file(c.id);
    const tmp = `${f}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmp, JSON.stringify(c), 'utf8');
    await rename(tmp, f);
  }

  async delete(id) {
    await this.ready;
    try { await unlink(this.file(id)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }

  async ids() {
    await this.ready;
    return (await readdir(this.dir)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  }

  /** Serialize read-modify-write per id. */
  async withLock(id, fn) {
    const prev = this.locks.get(id) || Promise.resolve();
    let release;
    const next = new Promise((r) => { release = r; });
    const chain = prev.then(() => next);
    this.locks.set(id, chain);
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (this.locks.get(id) === chain) this.locks.delete(id);
    }
  }
}

export class MemoryStore {
  constructor() { this.m = new Map(); this._locks = new Map(); }
  async get(id) { const v = this.m.get(id); return v ? structuredClone(v) : null; }
  async save(c) { this.m.set(c.id, structuredClone(c)); }
  async delete(id) { this.m.delete(id); }
  async ids() { return [...this.m.keys()]; }
  async withLock(id, fn) { return FileStore.prototype.withLock.call({ locks: this._locks }, id, fn); }
}
